import secrets
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user
from app.models import Household, HouseholdMember, User
from app.schemas import (
    HouseholdInviteAcceptRequest,
    HouseholdInviteCreatedResponse,
    HouseholdInviteRequest,
    HouseholdMemberResponse,
    HouseholdResponse,
)
from app.security import hash_token, rate_limiter

router = APIRouter(prefix="/api/v1/household", tags=["Household"])


async def _get_or_create_owned_household(db: AsyncSession, user: User) -> Household:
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


async def _get_owned_household(
    db: AsyncSession, user: User, target_household_id: uuid.UUID | None = None
) -> Household:
    """Enforce owner-only RBAC for household mutations."""
    if target_household_id is not None:
        res = await db.execute(select(Household).where(Household.id == target_household_id))
        target = res.scalar_one_or_none()
        if target is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Household not found."
            )
        if target.owner_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "OWNER_REQUIRED",
                    "message": "Only the vault owner can manage members.",
                },
            )
        return target
    household = await _get_or_create_owned_household(db, user)
    if household.owner_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "OWNER_REQUIRED",
                "message": "Only the vault owner can manage members.",
            },
        )
    return household


@router.get("", response_model=HouseholdResponse)
async def get_household(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    owned_res = await db.execute(select(Household).where(Household.owner_id == current_user.id))
    household = owned_res.scalar_one_or_none()
    if household is None:
        joined_res = await db.execute(
            select(Household)
            .join(HouseholdMember, HouseholdMember.household_id == Household.id)
            .where(HouseholdMember.user_id == current_user.id)
            .limit(1)
        )
        household = joined_res.scalar_one_or_none()
    if household is None:
        household = await _get_or_create_owned_household(db, current_user)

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


@router.post(
    "/invites",
    response_model=HouseholdInviteCreatedResponse,
    status_code=status.HTTP_201_CREATED,
)
async def invite_member(
    payload: HouseholdInviteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rate_limiter.check(f"household_invite:user:{current_user.id}", 10, 3600)
    household = await _get_owned_household(db, current_user, payload.household_id)
    email = payload.email.strip().lower()

    existing = await db.execute(
        select(HouseholdMember).where(
            HouseholdMember.household_id == household.id, HouseholdMember.email == email
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "ALREADY_INVITED",
                "message": "This email is already in your household.",
            },
        )

    raw_token = secrets.token_urlsafe(32)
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
    base = HouseholdMemberResponse.model_validate(member)
    return HouseholdInviteCreatedResponse(**base.model_dump(), invite_token=raw_token)


@router.post("/invites/accept", response_model=HouseholdMemberResponse)
async def accept_invite(
    payload: HouseholdInviteAcceptRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Redeem a single-use, expiring, email-bound hashed invite token."""
    token_hash = hash_token(payload.token.strip())
    result = await db.execute(
        select(HouseholdMember).where(HouseholdMember.invite_token_hash == token_hash)
    )
    member = result.scalar_one_or_none()
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "INVALID_INVITE",
                "message": "Invitation token is invalid or already used.",
            },
        )

    now = datetime.now(UTC)
    expires_at = member.invite_expires_at
    if expires_at is not None and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at is None or expires_at <= now:
        member.invite_token_hash = None
        member.invite_expires_at = None
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail={"code": "INVITE_EXPIRED", "message": "Invitation token has expired."},
        )

    if member.email.strip().lower() != current_user.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "INVITE_EMAIL_MISMATCH",
                "message": "Invitation belongs to a different email address.",
            },
        )

    member.user_id = current_user.id
    member.invite_token_hash = None
    member.invite_expires_at = None
    await db.commit()
    await db.refresh(member)
    return HouseholdMemberResponse.model_validate(member)


@router.delete("/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(
    member_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(HouseholdMember, Household.owner_id)
        .join(Household, Household.id == HouseholdMember.household_id)
        .where(HouseholdMember.id == member_id)
    )
    row = result.first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found.")
    member, owner_id = row
    if owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "OWNER_REQUIRED",
                "message": "Only the vault owner can remove members.",
            },
        )
    if member.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CANNOT_REMOVE_OWNER", "message": "Cannot remove the vault owner."},
        )
    await db.delete(member)
    await db.commit()
