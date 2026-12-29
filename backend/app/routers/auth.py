from datetime import UTC, datetime, timedelta
from urllib.parse import urlsplit

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_client_ip, get_current_user
from app.models import Household, HouseholdMember, RefreshToken, User, Warranty
from app.schemas import (
    AuthTokenResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    UserResponse,
)
from app.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    rate_limiter,
    verify_password,
)
from app.storage import delete_receipt

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


def _assert_trusted_origin(request: Request) -> None:
    """Defense-in-depth CSRF Origin/Referer check for cookie-authenticated endpoints."""
    settings = get_settings()
    if not settings.is_production:
        return

    allowed = {origin.lower().rstrip("/") for origin in settings.cors_origin_list}
    origin = request.headers.get("origin")
    candidate: str | None = None
    if origin:
        parsed = urlsplit(origin.strip())
        if parsed.scheme and parsed.netloc:
            candidate = f"{parsed.scheme}://{parsed.netloc}".lower()
        else:
            candidate = "__invalid__"
    else:
        referer = request.headers.get("referer")
        if referer:
            parsed = urlsplit(referer.strip())
            if parsed.scheme and parsed.netloc:
                candidate = f"{parsed.scheme}://{parsed.netloc}".lower()
            else:
                candidate = "__invalid__"

    if candidate is not None and candidate not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "CSRF_ORIGIN_MISMATCH",
                "message": "Cross-site origin is not permitted for session mutation.",
            },
        )


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path="/api/v1/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path="/api/v1/auth",
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


async def _issue_session_tokens(
    db: AsyncSession, user: User, request: Request, response: Response
) -> AuthTokenResponse:
    settings = get_settings()
    access_token, expires_in = create_access_token(user.id)
    raw_refresh = generate_refresh_token()
    expires_at = datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

    token_row = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(raw_refresh),
        expires_at=expires_at,
        user_agent=(request.headers.get("user-agent") or "")[:255],
        ip_address=get_client_ip(request)[:64],
    )
    db.add(token_row)
    await db.commit()

    _set_refresh_cookie(response, raw_refresh)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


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

    # Provision default household workspace for the new owner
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

    return await _issue_session_tokens(db, user, request, response)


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

    return await _issue_session_tokens(db, user, request, response)


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh_session(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    clearline_refresh: str | None = Cookie(default=None),
):
    _assert_trusted_origin(request)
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
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_REFRESH_TOKEN", "message": "Refresh session is invalid."},
        )

    now = datetime.now(UTC)
    if stored.revoked_at is not None:
        # Refresh token reuse detected -> revoke ALL sessions for this user immediately!
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == stored.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        await db.commit()
        _clear_refresh_cookie(response)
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
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "REFRESH_TOKEN_EXPIRED", "message": "Refresh session has expired."},
        )

    # Rotate token: revoke old token and issue new pair
    stored.revoked_at = now
    user_result = await db.execute(select(User).where(User.id == stored.user_id))
    user = user_result.scalar_one_or_none()
    if user is None:
        await db.commit()
        _clear_refresh_cookie(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "USER_NOT_FOUND", "message": "User no longer exists."},
        )

    return await _issue_session_tokens(db, user, request, response)


@router.post("/logout", response_model=LogoutResponse)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    clearline_refresh: str | None = Cookie(default=None),
):
    _assert_trusted_origin(request)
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
    _clear_refresh_cookie(response)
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
    # Clean up stored receipt objects owned by this user before cascading deletion.
    war_res = await db.execute(
        select(Warranty.id, Warranty.receipt_storage_key).where(
            Warranty.owner_id == current_user.id,
            Warranty.receipt_storage_key.is_not(None),
        )
    )
    for war_id, key in war_res.all():
        await delete_receipt(db, war_id, key)

    await db.delete(current_user)
    await db.commit()
    _clear_refresh_cookie(response)
