from httpx import AsyncClient
from sqlalchemy import select

from app.config import get_settings
from app.database import get_session_factory
from app.models import User
from tests.conftest import TEST_FIXTURE_PASSWORD


async def test_register_login_argon2id_and_me(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "Owner@Example.com",
            "password": TEST_FIXTURE_PASSWORD,
            "full_name": "Elena Novak",
        },
    )
    assert reg.status_code == 201
    reg_body = reg.json()
    assert reg_body["user"]["email"] == "owner@example.com"
    assert reg_body["user"]["plan_tier"] == "free"
    assert "clearline_refresh" in reg.cookies

    # Verify password stored with Argon2id
    async with get_session_factory()() as db:
        user = (
            await db.execute(select(User).where(User.email == "owner@example.com"))
        ).scalar_one()
        assert user.password_hash.startswith("$argon2id$")

    # Duplicate email rejected
    dup = await client.post(
        "/api/v1/auth/register",
        json={"email": "owner@example.com", "password": TEST_FIXTURE_PASSWORD, "full_name": "Dup"},
    )
    assert dup.status_code == 409

    # Wrong password rejected
    bad = await client.post(
        "/api/v1/auth/login",
        json={"email": "owner@example.com", "password": "WrongPassword!"},
    )
    assert bad.status_code == 401

    # Valid /me with bearer access token
    me = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {reg_body['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "owner@example.com"


async def test_refresh_rotation_and_reuse_detection(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "rot@example.com",
            "password": TEST_FIXTURE_PASSWORD,
            "full_name": "Rot User",
        },
    )
    assert reg.status_code == 201
    old_refresh = reg.cookies.get("clearline_refresh")
    assert old_refresh

    # Rotate once -> succeeds and yields a brand-new refresh token
    client.cookies.set("clearline_refresh", old_refresh)
    ref1 = await client.post("/api/v1/auth/refresh")
    assert ref1.status_code == 200
    new_refresh = ref1.cookies.get("clearline_refresh")
    assert new_refresh and new_refresh != old_refresh

    # Replay the old rotated refresh token -> reuse detection triggers 401 and revokes ALL tokens
    client.cookies.set("clearline_refresh", old_refresh)
    replay = await client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401
    assert replay.json()["detail"]["code"] == "REFRESH_TOKEN_REUSE_DETECTED"

    # The newer refresh token must now also be revoked!
    client.cookies.set("clearline_refresh", new_refresh)
    after_revoke = await client.post("/api/v1/auth/refresh")
    assert after_revoke.status_code == 401


async def test_auth_rate_limiting(client: AsyncClient, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_MAX", 3)

    for _ in range(3):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "rate@example.com", "password": "WrongPassword!"},
        )
        assert resp.status_code == 401

    limited = await client.post(
        "/api/v1/auth/login",
        json={"email": "rate@example.com", "password": "WrongPassword!"},
    )
    assert limited.status_code == 429
    assert "retry-after" in limited.headers


async def test_concurrent_duplicate_register_maps_integrity_error_to_409(
    client: AsyncClient, monkeypatch
):
    from fastapi import HTTPException

    from app.database import get_session_factory
    from app.services.account import create_user_account

    first = await client.post(
        "/api/v1/auth/register",
        json={"email": "race@example.com", "password": TEST_FIXTURE_PASSWORD, "full_name": "First"},
    )
    assert first.status_code == 201

    # Bypass pre-check and invoke create_user_account directly to simulate a concurrent insert race
    async with get_session_factory()() as db:
        try:
            await create_user_account(
                db,
                email="RACE@example.com",
                password=TEST_FIXTURE_PASSWORD,
                full_name="Second",
                currency="USD",
            )
            raise AssertionError("Expected HTTP 409 EMAIL_EXISTS on IntegrityError")
        except HTTPException as exc:
            assert exc.status_code == 409
            assert exc.detail["code"] == "EMAIL_EXISTS"
