import logging
from datetime import date

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import AlertLog, Document, Subscription, User, Warranty
from app.schemas import AlertLogResponse, RunAlertsResponse
from app.security import constant_time_equals

logger = logging.getLogger("clearline.alerts")
router = APIRouter(tags=["Alerts"])


@router.get("/api/v1/alerts/logs", response_model=list[AlertLogResponse])
async def list_alert_logs(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AlertLog)
        .where(AlertLog.user_id == current_user.id)
        .order_by(AlertLog.created_at.desc())
        .limit(100)
    )
    return [AlertLogResponse.model_validate(r) for r in result.scalars().all()]


async def _dispatch_email(to_email: str, subject: str, body: str) -> str:
    settings = get_settings()
    if not settings.RESEND_API_KEY:
        logger.info("[SANDBOX ALERT] to=%s subject=%s", to_email, subject)
        return "logged_sandbox"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
                json={
                    "from": settings.EMAIL_FROM,
                    "to": [to_email],
                    "subject": subject,
                    "text": body,
                },
            )
            return "sent" if resp.is_success else f"failed_{resp.status_code}"
    except Exception:
        logger.exception("Failed dispatching alert email to %s", to_email)
        return "failed_network"


@router.post("/api/v1/internal/run-alerts", response_model=RunAlertsResponse)
async def run_alerts_cron(
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if not x_cron_secret or not constant_time_equals(x_cron_secret, settings.CRON_SECRET):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CRON_SECRET", "message": "Unauthorized cron trigger."},
        )

    today = date.today()
    users_res = await db.execute(select(User))
    users = {u.id: u for u in users_res.scalars().all()}

    dispatched = 0
    skipped = 0

    candidates: list[tuple[str, str, date, Subscription | Warranty | Document, str]] = []

    subs = (await db.execute(select(Subscription).where(Subscription.status == "active"))).scalars().all()
    for s in subs:
        due = s.trial_end_date if s.billing_cycle == "trial" and s.trial_end_date else s.next_billing_date
        days_left = (due - today).days
        if days_left in (s.alert_days_before or [30, 7, 1]):
            candidates.append(("subscription", str(s.id), due, s, f"{s.vendor_name} due in {days_left}d"))

    wars = (await db.execute(select(Warranty))).scalars().all()
    for w in wars:
        days_left = (w.warranty_expiry_date - today).days
        if days_left in (30, 7, 1):
            candidates.append(
                ("warranty", str(w.id), w.warranty_expiry_date, w, f"{w.item_name} warranty ends in {days_left}d")
            )

    docs = (await db.execute(select(Document))).scalars().all()
    for d in docs:
        days_left = (d.expiry_date - today).days
        if days_left in (d.alert_days_before or [30, 7, 1]):
            candidates.append(("document", str(d.id), d.expiry_date, d, f"{d.doc_title} expires in {days_left}d"))

    for entity_type, entity_id_str, due_date, record, summary in candidates:
        user = users.get(record.owner_id)
        if user is None:
            continue
        idem_key = f"{entity_type}:{entity_id_str}:{due_date.isoformat()}:{today.isoformat()}"
        exists = await db.execute(select(AlertLog.id).where(AlertLog.idempotency_key == idem_key))
        if exists.scalar_one_or_none() is not None:
            skipped += 1
            continue

        delivery_status = await _dispatch_email(
            to_email=user.email,
            subject=f"[Clearline] {summary}",
            body=f"Reminder: {summary} (target date {due_date.isoformat()}).",
        )
        log = AlertLog(
            user_id=user.id,
            entity_type=entity_type,
            entity_id=record.id,
            trigger_date=today,
            channel="email",
            status=delivery_status,
            idempotency_key=idem_key,
        )
        db.add(log)
        try:
            await db.commit()
            dispatched += 1
        except IntegrityError:
            await db.rollback()
            skipped += 1

    return RunAlertsResponse(
        date=today.isoformat(), dispatched=dispatched, skipped_idempotent=skipped
    )
