from datetime import UTC, datetime

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_client_ip, get_current_user
from app.models import Household, HouseholdMember, RefreshToken, User
from app.schemas import (
    AuthTokenResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    UserResponse,
)
from app.security import hash_password, hash_token, rate_limiter, verify_password
from app.services.account import delete_user_account
from app.sessions import assert_trusted_origin, clear_refresh_cookie, issue_session_tokens

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    client_ip = get_client_ip(request)
    rate_limiter.check(
        f"auth:register:ip:{client_ip}",
        settings.RATE_LIMIT_AUTH_MAX,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )
    normalized_email = payload.email.strip().lower()
    rate_limiter.check(
        f"auth:register:acct:{normalized_email}",
        settings.RATE_LIMIT_AUTH_MAX,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )

    existing = await db.execute(select(User).where(User.email == normalized_email))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "EMAIL_EXISTS", "message": "An account with this email already exists."},
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        currency=payload.currency.upper(),
        plan_tier="free",
    )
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

    return await issue_session_tokens(db, user, request, response)


@router.post("/login", response_model=AuthTokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    client_ip = get_client_ip(request)
    normalized_email = payload.email.strip().lower()
    rate_limiter.check(
        f"auth:login:ip:{client_ip}",
        settings.RATE_LIMIT_AUTH_MAX,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )
    rate_limiter.check(
        f"auth:login:acct:{normalized_email}",
        settings.RATE_LIMIT_AUTH_MAX,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )

    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Invalid email or password."},
        )

    return await issue_session_tokens(db, user, request, response)


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh_session(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    clearline_refresh: str | None = Cookie(default=None),
):
    assert_trusted_origin(request)
    settings = get_settings()
    rate_limiter.check(
        f"auth:refresh:ip:{get_client_ip(request)}",
        settings.RATE_LIMIT_AUTH_MAX * 2,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )

    raw_cookie = clearline_refresh or request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if not raw_cookie:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "MISSING_REFRESH_TOKEN", "message": "No refresh session cookie found."},
        )

    token_hash = hash_token(raw_cookie)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    stored = result.scalar_one_or_none()
    if stored is None:
        clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_REFRESH_TOKEN", "message": "Refresh session is invalid."},
        )

    now = datetime.now(UTC)
    if stored.revoked_at is not None:
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == stored.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "REFRESH_TOKEN_REUSE_DETECTED",
                "message": "Session revoked for security. Please sign in again.",
            },
        )

    expires_at = stored.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at <= now:
        stored.revoked_at = now
        await db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "REFRESH_TOKEN_EXPIRED", "message": "Refresh session has expired."},
        )

    stored.revoked_at = now
    user_result = await db.execute(select(User).where(User.id == stored.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        await db.commit()
        clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "USER_NOT_FOUND", "message": "User no longer exists."},
        )

    return await issue_session_tokens(db, user, request, response)


@router.post("/logout", response_model=LogoutResponse)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    clearline_refresh: str | None = Cookie(default=None),
):
    assert_trusted_origin(request)
    settings = get_settings()
    raw_cookie = clearline_refresh or request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if raw_cookie:
        token_hash = hash_token(raw_cookie)
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.token_hash == token_hash, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=datetime.now(UTC))
        )
        await db.commit()
    clear_refresh_cookie(response)
    return LogoutResponse(status="logged_out")


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await delete_user_account(db, current_user)
    clear_refresh_cookie(response)
