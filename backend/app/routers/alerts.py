import logging
import secrets
import uuid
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


@router.post(
    "/api/v1/internal/run-alerts",
    response_model=RunAlertsResponse,
    include_in_schema=False,
)
async def run_alerts_cron(
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    if (
        not settings.CRON_SECRET
        or not x_cron_secret
        or not secrets.compare_digest(
            x_cron_secret.encode("utf-8"), settings.CRON_SECRET.encode("utf-8")
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CRON_SECRET", "message": "Unauthorized cron trigger."},
        )

    today = date.today()
    # Batched JOIN queries (no full-table User load, no N+1 loops).
    candidates: list[tuple[str, uuid.UUID, uuid.UUID, str, date, str, str]] = []

    sub_rows = (
        await db.execute(
            select(
                Subscription.id,
                Subscription.owner_id,
                Subscription.vendor_name,
                Subscription.billing_cycle,
                Subscription.next_billing_date,
                Subscription.trial_end_date,
                Subscription.alert_days_before,
                User.email,
            )
            .join(User, Subscription.owner_id == User.id)
            .where(Subscription.status == "active")
        )
    ).all()
    for sub_id, owner_id, vendor, cycle, next_bill, trial_end, alert_days, email in sub_rows:
        due = trial_end if cycle == "trial" and trial_end else next_bill
        days_left = (due - today).days
        if days_left in (alert_days or [30, 7, 1]):
            idem_key = f"subscription:{sub_id}:{due.isoformat()}:{today.isoformat()}"
            candidates.append(
                (
                    "subscription",
                    sub_id,
                    owner_id,
                    email,
                    due,
                    f"{vendor} due in {days_left}d",
                    idem_key,
                )
            )

    war_rows = (
        await db.execute(
            select(
                Warranty.id,
                Warranty.owner_id,
                Warranty.item_name,
                Warranty.warranty_expiry_date,
                User.email,
            ).join(User, Warranty.owner_id == User.id)
        )
    ).all()
    for war_id, owner_id, item_name, expiry_date, email in war_rows:
        days_left = (expiry_date - today).days
        if days_left in (30, 7, 1):
            idem_key = f"warranty:{war_id}:{expiry_date.isoformat()}:{today.isoformat()}"
            candidates.append(
                (
                    "warranty",
                    war_id,
                    owner_id,
                    email,
                    expiry_date,
                    f"{item_name} warranty ends in {days_left}d",
                    idem_key,
                )
            )

    doc_rows = (
        await db.execute(
            select(
                Document.id,
                Document.owner_id,
                Document.doc_title,
                Document.expiry_date,
                Document.alert_days_before,
                User.email,
            ).join(User, Document.owner_id == User.id)
        )
    ).all()
    for doc_id, owner_id, doc_title, expiry_date, alert_days, email in doc_rows:
        days_left = (expiry_date - today).days
        if days_left in (alert_days or [30, 7, 1]):
            idem_key = f"document:{doc_id}:{expiry_date.isoformat()}:{today.isoformat()}"
            candidates.append(
                (
                    "document",
                    doc_id,
                    owner_id,
                    email,
                    expiry_date,
                    f"{doc_title} expires in {days_left}d",
                    idem_key,
                )
            )

    if not candidates:
        return RunAlertsResponse(date=today.isoformat(), dispatched=0, skipped_idempotent=0)

    # Single batched idempotency lookup
    all_keys = [c[6] for c in candidates]
    existing_keys = set(
        (
            await db.execute(
                select(AlertLog.idempotency_key).where(AlertLog.idempotency_key.in_(all_keys))
            )
        )
        .scalars()
        .all()
    )

    dispatched = 0
    skipped = 0
    for entity_type, entity_id, owner_id, email, due_date, summary, idem_key in candidates:
        if idem_key in existing_keys:
            skipped += 1
            continue

        delivery_status = await _dispatch_email(
            to_email=email,
            subject=f"[Clearline] {summary}",
            body=f"Reminder: {summary} (target date {due_date.isoformat()}).",
        )
        db.add(
            AlertLog(
                user_id=owner_id,
                entity_type=entity_type,
                entity_id=entity_id,
                trigger_date=today,
                channel="email",
                status=delivery_status,
                idempotency_key=idem_key,
            )
        )
        try:
            await db.commit()
            existing_keys.add(idem_key)
            dispatched += 1
        except IntegrityError:
            await db.rollback()
            skipped += 1

    return RunAlertsResponse(
        date=today.isoformat(), dispatched=dispatched, skipped_idempotent=skipped
    )
