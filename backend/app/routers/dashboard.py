from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import Document, HouseholdMember, Subscription, User, Warranty
from app.schemas import CashflowPoint, DashboardSummaryResponse, TimelineItem

router = APIRouter(prefix="/api/v1/dashboard", tags=["Dashboard"])


def _add_months(year: int, month: int, offset: int) -> tuple[int, int]:
    total = (year * 12 + (month - 1)) + offset
    return total // 12, (total % 12) + 1


@router.get("/summary", response_model=DashboardSummaryResponse)
async def dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    today = date.today()
    household_subq = select(HouseholdMember.household_id).where(
        HouseholdMember.user_id == current_user.id
    )

    subs_res = await db.execute(
        select(
            Subscription.id,
            Subscription.vendor_name,
            Subscription.category,
            Subscription.amount_cents,
            Subscription.currency,
            Subscription.billing_cycle,
            Subscription.next_billing_date,
            Subscription.trial_end_date,
            Subscription.status,
        ).where(
            or_(
                Subscription.owner_id == current_user.id,
                Subscription.household_id.in_(household_subq),
            )
        )
    )
    subs = list(subs_res.all())

    wars_res = await db.execute(
        select(
            Warranty.id,
            Warranty.item_name,
            Warranty.brand,
            Warranty.merchant,
            Warranty.serial_number,
            Warranty.warranty_expiry_date,
            Warranty.purchase_price_cents,
            Warranty.currency,
        ).where(
            or_(
                Warranty.owner_id == current_user.id,
                Warranty.household_id.in_(household_subq),
            )
        )
    )
    wars = list(wars_res.all())

    docs_res = await db.execute(
        select(
            Document.id,
            Document.doc_title,
            Document.doc_type,
            Document.issuer,
            Document.identifier_masked,
            Document.expiry_date,
        ).where(
            or_(
                Document.owner_id == current_user.id,
                Document.household_id.in_(household_subq),
            )
        )
    )
    docs = list(docs_res.all())

    # Annualized & monthly spend calculation
    annualized_cents = 0
    monthly_base_cents = 0
    for s in subs:
        if s.status != "active":
            continue
        if s.billing_cycle == "monthly":
            annualized_cents += s.amount_cents * 12
            monthly_base_cents += s.amount_cents
        elif s.billing_cycle == "quarterly":
            annualized_cents += s.amount_cents * 4
        else:  # yearly or trial conversion
            annualized_cents += s.amount_cents

    monthly_recurring_cents = round(annualized_cents / 12)

    active_warranty_value_cents = sum(
        w.purchase_price_cents for w in wars if w.warranty_expiry_date >= today
    )

    # Unified chronological timeline
    timeline: list[TimelineItem] = []
    for s in subs:
        if s.status == "canceled":
            continue
        due = (
            s.trial_end_date
            if s.billing_cycle == "trial" and s.trial_end_date
            else s.next_billing_date
        )
        days_left = (due - today).days
        timeline.append(
            TimelineItem(
                id=f"sub-{s.id}",
                record_id=s.id,
                entity_type="subscription",
                title=s.vendor_name,
                subtitle=f"{s.category} · {s.billing_cycle}",
                reference=s.status.upper(),
                due_date=due,
                days_remaining=days_left,
                amount_cents=s.amount_cents,
                currency=s.currency,
                action_label="Trial Cutoff" if s.billing_cycle == "trial" else "Renewal",
                status=s.status,
            )
        )

    for w in wars:
        days_left = (w.warranty_expiry_date - today).days
        timeline.append(
            TimelineItem(
                id=f"war-{w.id}",
                record_id=w.id,
                entity_type="warranty",
                title=w.item_name,
                subtitle=f"{w.brand or 'Asset'} · {w.merchant or 'Retail'}",
                reference=w.serial_number,
                due_date=w.warranty_expiry_date,
                days_remaining=days_left,
                amount_cents=w.purchase_price_cents,
                currency=w.currency,
                action_label="Warranty Expiry",
                status="active" if days_left >= 0 else "expired",
            )
        )

    for d in docs:
        days_left = (d.expiry_date - today).days
        timeline.append(
            TimelineItem(
                id=f"doc-{d.id}",
                record_id=d.id,
                entity_type="document",
                title=d.doc_title,
                subtitle=f"{d.doc_type.title()} · {d.issuer or 'Issuer'}",
                reference=d.identifier_masked or d.doc_type.upper(),
                due_date=d.expiry_date,
                days_remaining=days_left,
                amount_cents=None,
                currency=current_user.currency,
                action_label="Renewal Due",
                status="active" if days_left >= 0 else "expired",
            )
        )

    timeline.sort(key=lambda item: item.days_remaining)
    deadlines_next_14 = sum(
        1 for item in timeline if 0 <= item.days_remaining <= 14 and item.status != "canceled"
    )

    # 6-month cashflow projection
    month_names = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
    ]
    cashflow: list[CashflowPoint] = []
    for i in range(6):
        yr, mo = _add_months(today.year, today.month, i)
        annual_cents = 0
        for s in subs:
            if s.status != "active" or s.billing_cycle == "monthly":
                continue
            due = (
                s.trial_end_date
                if s.billing_cycle == "trial" and s.trial_end_date
                else s.next_billing_date
            )
            if s.billing_cycle == "quarterly":
                diff = (yr - due.year) * 12 + (mo - due.month)
                if diff >= 0 and diff % 3 == 0:
                    annual_cents += s.amount_cents
            else:
                if due.month == mo:
                    annual_cents += s.amount_cents

        cashflow.append(
            CashflowPoint(
                month=f"{month_names[mo - 1]} '{str(yr)[-2:]}",
                recurring_cents=monthly_base_cents,
                annual_cents=annual_cents,
                total_cents=monthly_base_cents + annual_cents,
            )
        )

    # Ensure 14-day urgent window prioritizes upcoming items + overdue
    urgent_window_end = today + timedelta(days=14)
    urgent_items = [item for item in timeline if item.due_date <= urgent_window_end][:10]
    display_timeline = urgent_items if len(urgent_items) >= 5 else timeline[:10]

    return DashboardSummaryResponse(
        monthly_recurring_cents=monthly_recurring_cents,
        annualized_spend_cents=annualized_cents,
        active_warranty_value_cents=active_warranty_value_cents,
        deadlines_next_14_days=deadlines_next_14,
        urgent_timeline=display_timeline,
        cashflow_projection=cashflow,
        counts={
            "subscriptions": len(subs),
            "warranties": len(wars),
            "documents": len(docs),
            "total": len(subs) + len(wars) + len(docs),
        },
        plan_tier=current_user.plan_tier,
        free_plan_limit=settings.FREE_PLAN_ITEM_LIMIT,
    )
