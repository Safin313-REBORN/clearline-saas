import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models import Household, HouseholdMember, User
from app.schemas import HouseholdInviteRequest, HouseholdMemberResponse, HouseholdResponse
from app.security import hash_token, rate_limiter

router = APIRouter(prefix="/api/v1/household", tags=["Household"])


async def _get_or_create_household(db: AsyncSession, user: User) -> Household:
    result = await db.execute(select(Household).where(Household.owner_id == user.id))
    household = result.scalar_one_or_none()
    if household is None:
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
        await db.commit()
        await db.refresh(household)
    return household


@router.get("", response_model=HouseholdResponse)
async def get_household(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    household = await _get_or_create_household(db, current_user)
    members_res = await db.execute(
        select(HouseholdMember)
        .where(HouseholdMember.household_id == household.id)
        .order_by(HouseholdMember.created_at.asc())
    )
    members = [HouseholdMemberResponse.model_validate(m) for m in members_res.scalars().all()]
    return HouseholdResponse(
        id=household.id,
        name=household.name,
        owner_id=household.owner_id,
        members=members,
    )


async def _get_owned_household(db: AsyncSession, user: User) -> Household:
    """Return the household owned by the user; enforces owner-only mutation RBAC."""
    household = await _get_or_create_household(db, user)
    if household.owner_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "OWNER_REQUIRED", "message": "Only the vault owner can manage members."},
        )
    return household


@router.post("/invites", response_model=HouseholdMemberResponse, status_code=status.HTTP_201_CREATED)
async def invite_member(
    payload: HouseholdInviteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rate_limiter.check(f"household_invite:user:{current_user.id}", 10, 3600)
    household = await _get_owned_household(db, current_user)
    email = payload.email.strip().lower()

    existing = await db.execute(
        select(HouseholdMember).where(
            HouseholdMember.household_id == household.id, HouseholdMember.email == email
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "ALREADY_INVITED", "message": "This email is already in your household."},
        )

    raw_token = secrets.token_urlsafe(24)
    member = HouseholdMember(
        household_id=household.id,
        email=email,
        role=payload.role,
        invite_token_hash=hash_token(raw_token),
        invite_expires_at=datetime.now(UTC) + timedelta(days=7),
    )
    db.add(member)
    await db.commit()
    await db.refresh(member)
    return HouseholdMemberResponse.model_validate(member)


@router.delete("/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(
    member_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    household = await _get_owned_household(db, current_user)
    result = await db.execute(
        select(HouseholdMember).where(
            HouseholdMember.id == member_id, HouseholdMember.household_id == household.id
        )
    )
    member = result.scalar_one_or_none()
    if member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    if member.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CANNOT_REMOVE_OWNER", "message": "Cannot remove the vault owner."},
        )
    await db.delete(member)
    await db.commit()
