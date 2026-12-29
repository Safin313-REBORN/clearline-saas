from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_client_ip, get_current_user, get_refresh_cookie
from app.models import User
from app.schemas import (
    AuthTokenResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    UserResponse,
)
from app.security import (
    AuthRateLimitScope,
    check_auth_rate_limits,
    normalize_email,
    verify_password,
)
from app.services.account import create_user_account, delete_user_account, get_user_by_email
from app.sessions import (
    assert_trusted_origin,
    clear_refresh_cookie,
    issue_session_tokens,
    revoke_refresh_token,
    rotate_refresh_session,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Auth"])


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    client_ip = get_client_ip(request)
    normalized_email = normalize_email(payload.email)
    check_auth_rate_limits(AuthRateLimitScope.REGISTER, client_ip, normalized_email)

    # Intentional 409 conflict UX vs email-enumeration tradeoff, mitigated by IP + account rate limits.
    if await get_user_by_email(db, normalized_email) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "EMAIL_EXISTS",
                "message": "An account with this email already exists.",
            },
        )

    user = await create_user_account(
        db,
        email=normalized_email,
        password=payload.password,
        full_name=payload.full_name,
        currency=payload.currency,
    )
    return await issue_session_tokens(db, user, request, response)


@router.post("/login", response_model=AuthTokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    client_ip = get_client_ip(request)
    normalized_email = normalize_email(payload.email)
    check_auth_rate_limits(AuthRateLimitScope.LOGIN, client_ip, normalized_email)

    user = await get_user_by_email(db, normalized_email)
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
    raw_refresh: str | None = Depends(get_refresh_cookie),
):
    assert_trusted_origin(request)
    check_auth_rate_limits(AuthRateLimitScope.REFRESH, get_client_ip(request), multiplier=2)

    return await rotate_refresh_session(db, request, response, raw_refresh)


@router.post("/logout", response_model=LogoutResponse)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    raw_refresh: str | None = Depends(get_refresh_cookie),
):
    assert_trusted_origin(request)
    await revoke_refresh_token(db, raw_refresh)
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
