import os
import secrets
import subprocess
import sys
import tempfile
import time
from collections.abc import AsyncGenerator, Callable
from datetime import UTC, datetime, timedelta

import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

from app.config import get_settings, normalize_async_database_url
from app.database import dispose_engine, get_engine
from app.main import create_app
from app.security import rate_limiter

_PG_SERVER = None
_PG_TMPDIR = None
_UPLOAD_TMPDIR = None

TEST_FIXTURE_PASSWORD = f"TestFixture-{secrets.token_urlsafe(12)}!"


def _ensure_postgres_url() -> str:
    """Use external DATABASE_URL when provided (e.g. CI), else launch pgserver."""
    global _PG_SERVER, _PG_TMPDIR
    existing = os.environ.get("DATABASE_URL")
    if existing:
        return normalize_async_database_url(existing)

    import pgserver

    _PG_TMPDIR = tempfile.TemporaryDirectory(prefix="clearline_pg_")
    _PG_SERVER = pgserver.get_server(_PG_TMPDIR.name)
    uri = _PG_SERVER.get_uri()
    return normalize_async_database_url(uri)


@pytest.fixture(scope="session", autouse=True)
def bootstrap_test_db():
    global _UPLOAD_TMPDIR
    db_url = _ensure_postgres_url()
    _UPLOAD_TMPDIR = tempfile.TemporaryDirectory(prefix="clearline_uploads_")

    os.environ["DATABASE_URL"] = db_url
    os.environ["ENV"] = "test"
    os.environ["JWT_SECRET"] = "test-jwt-secret-key-at-least-32-characters-long"
    os.environ["CRON_SECRET"] = "test-cron-secret-key-at-least-32-characters-long"
    os.environ["CORS_ORIGINS"] = "https://clearline.example,http://localhost:3000"
    os.environ["COOKIE_SECURE"] = "false"
    os.environ["UPLOAD_DIR"] = _UPLOAD_TMPDIR.name
    os.environ["STRIPE_WEBHOOK_SECRET"] = "whsec_test_secret_12345"
    os.environ["STRIPE_TEST_MODE"] = "true"
    os.environ["RATE_LIMIT_AUTH_MAX"] = "100"

    get_settings.cache_clear()

    # Run Alembic upgrade head against real PostgreSQL
    backend_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    res = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=backend_root,
        env={**os.environ, "DATABASE_URL": db_url},
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        raise RuntimeError(f"Alembic migration failed:\nSTDOUT:{res.stdout}\nSTDERR:{res.stderr}")

    yield

    if _PG_SERVER is not None:
        _PG_SERVER.cleanup()
    if _PG_TMPDIR is not None:
        _PG_TMPDIR.cleanup()
    if _UPLOAD_TMPDIR is not None:
        _UPLOAD_TMPDIR.cleanup()


@pytest_asyncio.fixture(autouse=True)
async def reset_state():
    rate_limiter.reset()
    engine = get_engine()
    async with engine.begin() as conn:
        await conn.execute(
            text(
                "TRUNCATE TABLE receipt_blobs, alert_logs, refresh_tokens, stripe_events, documents, warranties, subscriptions, household_members, households, users CASCADE"
            )
        )
    yield
    await dispose_engine()


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


async def register_and_auth(
    client: AsyncClient,
    email: str = "elena@example.com",
    password: str = TEST_FIXTURE_PASSWORD,
    full_name: str = "Elena Novak",
) -> tuple[dict, str]:
    resp = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name, "currency": "USD"},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data, data["access_token"]


@pytest.fixture
def make_token() -> Callable[..., str]:
    """Factory fixture producing valid, expired, or tampered JWT access tokens."""

    def _build(
        user_id: str,
        *,
        expired: bool = False,
        tamper: bool = False,
    ) -> str:
        settings = get_settings()
        if expired:
            exp_ts = int((datetime.now(UTC) - timedelta(minutes=30)).timestamp())
            iat_ts = exp_ts - 900
        else:
            iat_ts = int(time.time())
            exp_ts = iat_ts + 900
        secret = "wrong-attacker-secret-key-32bytes-minimum" if tamper else settings.JWT_SECRET
        return jwt.encode(
            {"sub": user_id, "type": "access", "iat": iat_ts, "exp": exp_ts},
            secret,
            algorithm=settings.JWT_ALGORITHM,
        )

    return _build
