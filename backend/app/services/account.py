from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Household, HouseholdMember, User, Warranty
from app.security import hash_password, normalize_email
from app.storage import delete_external_receipt_object


async def get_user_by_email(db: AsyncSession, email: str) -> User | None:
    normalized = normalize_email(email)
    result = await db.execute(select(User).where(User.email == normalized))
    return result.scalar_one_or_none()


async def create_user_account(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    full_name: str,
    currency: str = "USD",
) -> User:
    """Create User + default Household + owner HouseholdMember; maps unique collisions to 409."""
    normalized = normalize_email(email)
    user = User(
        email=normalized,
        password_hash=hash_password(password),
        full_name=full_name.strip(),
        currency=currency.upper(),
        plan_tier="free",
    )
    try:
        db.add(user)
        await db.flush()

        household = Household(name=f"{user.full_name}'s Vault", owner_id=user.id)
        db.add(household)
        await db.flush()
        db.add(
            HouseholdMember(
                household_id=household.id,
                user_id=user.id,
                email=user.email,
                role="owner",
            )
        )
        await db.flush()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "EMAIL_EXISTS",
                "message": "An account with this email already exists.",
            },
        ) from exc
    return user


async def delete_user_account(db: AsyncSession, user: User) -> None:
    """Delete user and all owned records atomically (ON DELETE CASCADE), then remove external receipts."""
    war_res = await db.execute(
        select(Warranty.receipt_storage_key).where(
            Warranty.owner_id == user.id,
            Warranty.receipt_storage_key.is_not(None),
        )
    )
    external_keys = [k for k in war_res.scalars().all() if k]

    await db.execute(delete(User).where(User.id == user.id))
    await db.commit()

    for key in external_keys:
        await delete_external_receipt_object(key)
