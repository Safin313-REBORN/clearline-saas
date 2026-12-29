from datetime import UTC, datetime, timedelta
from urllib.parse import urlsplit

from fastapi import HTTPException, Request, Response, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.deps import get_client_ip
from app.models import RefreshToken, User
from app.schemas import AuthTokenResponse, UserResponse
from app.security import create_access_token, generate_refresh_token, hash_token


def assert_trusted_origin(request: Request) -> None:
    """Defense-in-depth CSRF Origin/Referer check for cookie-authenticated endpoints."""
    settings = get_settings()
    if not settings.is_production:
        return

    allowed = {origin.lower().rstrip("/") for origin in settings.cors_origin_list}
    origin = request.headers.get("origin")
    candidate: str | None = None
    if origin:
        parsed = urlsplit(origin.strip())
        candidate = (
            f"{parsed.scheme}://{parsed.netloc}".lower()
            if parsed.scheme and parsed.netloc
            else "__invalid__"
        )
    else:
        referer = request.headers.get("referer")
        if referer:
            parsed = urlsplit(referer.strip())
            candidate = (
                f"{parsed.scheme}://{parsed.netloc}".lower()
                if parsed.scheme and parsed.netloc
                else "__invalid__"
            )

    if candidate is None or candidate not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "CSRF_ORIGIN_MISMATCH",
                "message": "Trusted Origin or Referer header is required for session mutation.",
            },
        )


def set_refresh_cookie(response: Response, raw_token: str) -> None:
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


def clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path="/api/v1/auth",
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


async def issue_session_tokens(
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

    set_refresh_cookie(response, raw_refresh)
    return AuthTokenResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


async def rotate_refresh_session(
    db: AsyncSession,
    request: Request,
    response: Response,
    raw_cookie: str | None,
) -> AuthTokenResponse:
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


async def revoke_refresh_token(db: AsyncSession, raw_cookie: str | None) -> None:
    if not raw_cookie:
        return
    token_hash = hash_token(raw_cookie)
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.token_hash == token_hash, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=datetime.now(UTC))
    )
    await db.commit()
