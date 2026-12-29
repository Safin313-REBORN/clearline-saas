import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import (
    assert_record_access,
    enforce_plan_item_limit,
    get_current_user,
    get_user_household_ids,
    scope_filter,
)
from app.models import Subscription, User
from app.schemas import (
    PaginatedSubscriptionsResponse,
    SubscriptionCreate,
    SubscriptionResponse,
    SubscriptionUpdate,
)

router = APIRouter(prefix="/api/v1/subscriptions", tags=["Subscriptions"])


@router.get("", response_model=PaginatedSubscriptionsResponse)
async def list_subscriptions(
    search: str | None = Query(default=None, max_length=120),
    status_filter: str | None = Query(default=None, alias="status"),
    billing_cycle: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    household_ids = await get_user_household_ids(db, current_user.id)
    base_filter = [scope_filter(Subscription, current_user.id, household_ids)]

    if status_filter:
        base_filter.append(Subscription.status == status_filter)
    if billing_cycle:
        base_filter.append(Subscription.billing_cycle == billing_cycle)
    if search and search.strip():
        like = f"%{search.strip()}%"
        base_filter.append(
            or_(Subscription.vendor_name.ilike(like), Subscription.category.ilike(like))
        )

    total = await db.scalar(select(func.count(Subscription.id)).where(*base_filter))
    result = await db.execute(
        select(Subscription)
        .where(*base_filter)
        .order_by(Subscription.next_billing_date.asc(), Subscription.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    items = [SubscriptionResponse.model_validate(r) for r in result.scalars().all()]
    return PaginatedSubscriptionsResponse(
        items=items, total=int(total or 0), limit=limit, offset=offset
    )


@router.post("", response_model=SubscriptionResponse, status_code=status.HTTP_201_CREATED)
async def create_subscription(
    payload: SubscriptionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await enforce_plan_item_limit(db, current_user)
    if payload.household_id is not None:
        h_ids = await get_user_household_ids(db, current_user.id)
        if payload.household_id not in h_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "INVALID_HOUSEHOLD", "message": "Not a member of this household."},
            )

    record = Subscription(
        owner_id=current_user.id,
        household_id=payload.household_id,
        vendor_name=payload.vendor_name.strip(),
        category=payload.category.strip(),
        amount_cents=payload.amount_cents,
        currency=payload.currency.upper(),
        billing_cycle=payload.billing_cycle,
        next_billing_date=payload.next_billing_date,
        trial_end_date=payload.trial_end_date,
        auto_renew=payload.auto_renew,
        status=payload.status,
        cancel_url=payload.cancel_url,
        notes=payload.notes,
        alert_days_before=sorted({int(d) for d in payload.alert_days_before if d >= 0}, reverse=True)
        or [30, 7, 1],
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return SubscriptionResponse.model_validate(record)


@router.get("/{subscription_id}", response_model=SubscriptionResponse)
async def get_subscription(
    subscription_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Subscription).where(Subscription.id == subscription_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found.")
    await assert_record_access(db, record, current_user)
    return SubscriptionResponse.model_validate(record)


@router.patch("/{subscription_id}", response_model=SubscriptionResponse)
async def update_subscription(
    subscription_id: uuid.UUID,
    payload: SubscriptionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Subscription).where(Subscription.id == subscription_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found.")
    await assert_record_access(db, record, current_user)

    updates = payload.model_dump(exclude_unset=True)
    if "currency" in updates and updates["currency"]:
        updates["currency"] = updates["currency"].upper()
    if "alert_days_before" in updates and updates["alert_days_before"] is not None:
        updates["alert_days_before"] = sorted(
            {int(d) for d in updates["alert_days_before"] if d >= 0}, reverse=True
        )
    for key, val in updates.items():
        setattr(record, key, val)

    await db.commit()
    await db.refresh(record)
    return SubscriptionResponse.model_validate(record)


@router.delete("/{subscription_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_subscription(
    subscription_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Subscription).where(Subscription.id == subscription_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found.")
    await assert_record_access(db, record, current_user)
    await db.delete(record)
    await db.commit()
