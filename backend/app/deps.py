import uuid

from fastapi import Cookie, Depends, Header, HTTPException, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.models import Document, HouseholdMember, Subscription, User, Warranty
from app.security import decode_access_token


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def get_refresh_cookie(
    request: Request,
    clearline_refresh: str | None = Cookie(default=None),
) -> str | None:
    return clearline_refresh or request.cookies.get(get_settings().REFRESH_COOKIE_NAME)


async def get_current_user(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "AUTH_REQUIRED", "message": "Bearer access token required."},
        )
    token = authorization.split(" ", 1)[1].strip()
    user_id = decode_access_token(token)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "USER_NOT_FOUND", "message": "Authenticated user does not exist."},
        )
    return user


async def get_user_household_ids(db: AsyncSession, user_id: uuid.UUID) -> list[uuid.UUID]:
    result = await db.execute(
        select(HouseholdMember.household_id).where(HouseholdMember.user_id == user_id)
    )
    return list(result.scalars().all())


def scope_filter(model, user_id: uuid.UUID, household_ids: list[uuid.UUID]):
    if household_ids:
        return or_(model.owner_id == user_id, model.household_id.in_(household_ids))
    return model.owner_id == user_id


async def get_scoped_record(
    db: AsyncSession,
    model,
    record_id: uuid.UUID,
    user: User,
    not_found_detail: str = "Record not found.",
):
    """Fetch a record strictly scoped to owner_id or verified household membership; 404 otherwise."""
    household_ids = await get_user_household_ids(db, user.id)
    result = await db.execute(
        select(model).where(
            model.id == record_id,
            scope_filter(model, user.id, household_ids),
        )
    )
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=not_found_detail,
        )
    return record


async def count_user_items(db: AsyncSession, user_id: uuid.UUID) -> int:
    sub_count = await db.scalar(
        select(func.count(Subscription.id)).where(Subscription.owner_id == user_id)
    )
    war_count = await db.scalar(select(func.count(Warranty.id)).where(Warranty.owner_id == user_id))
    doc_count = await db.scalar(select(func.count(Document.id)).where(Document.owner_id == user_id))
    return int((sub_count or 0) + (war_count or 0) + (doc_count or 0))


async def enforce_plan_item_limit(db: AsyncSession, user: User) -> None:
    settings = get_settings()
    if user.plan_tier != "free":
        return
    total = await count_user_items(db, user.id)
    if total >= settings.FREE_PLAN_ITEM_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "code": "FREE_PLAN_LIMIT_REACHED",
                "message": (
                    f"Free Starter plan is limited to {settings.FREE_PLAN_ITEM_LIMIT} tracked items. "
                    "Upgrade to Personal or Household for unlimited tracking."
                ),
                "limit": settings.FREE_PLAN_ITEM_LIMIT,
                "current_count": total,
            },
        )
