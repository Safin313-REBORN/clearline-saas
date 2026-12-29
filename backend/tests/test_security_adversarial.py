import base64
import hashlib
import hmac
import json
import time
import uuid
from datetime import date, timedelta

import pytest
from httpx import AsyncClient
from pydantic import ValidationError
from sqlalchemy import func, select

from app.config import Settings, get_settings
from app.database import get_session_factory
from app.models import (
    AlertLog,
    Document,
    Household,
    HouseholdMember,
    ReceiptBlob,
    RefreshToken,
    Subscription,
    User,
    Warranty,
)
from app.security import rate_limiter
from tests.conftest import TEST_FIXTURE_PASSWORD, register_and_auth

VALID_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


def _sign_stripe(payload: bytes, secret: str) -> str:
    ts = int(time.time())
    signed = f"{ts}.".encode() + payload
    sig = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


async def test_idor_blocked_across_all_resources(client: AsyncClient):
    _, token_a = await register_and_auth(client, email="victim@example.com", full_name="Victim A")
    _, token_b = await register_and_auth(
        client, email="attacker@example.com", full_name="Attacker B"
    )
    ha = {"Authorization": f"Bearer {token_a}"}
    hb = {"Authorization": f"Bearer {token_b}"}
    today = date.today()

    sub = await client.post(
        "/api/v1/subscriptions",
        headers=ha,
        json={
            "vendor_name": "Secret Sub",
            "amount_cents": 4900,
            "billing_cycle": "monthly",
            "next_billing_date": (today + timedelta(days=5)).isoformat(),
        },
    )
    assert sub.status_code == 201
    sub_id = sub.json()["id"]

    war = await client.post(
        "/api/v1/warranties",
        headers=ha,
        json={
            "item_name": "Secret Laptop",
            "serial_number": "VICTIM-SN-1",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 250000,
            "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
        },
    )
    assert war.status_code == 201
    war_id = war.json()["id"]

    up = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=ha,
        files={"file": ("receipt.png", VALID_PNG, "image/png")},
    )
    assert up.status_code == 200

    doc = await client.post(
        "/api/v1/documents",
        headers=ha,
        json={
            "doc_title": "Secret Passport",
            "doc_type": "passport",
            "expiry_date": (today + timedelta(days=200)).isoformat(),
        },
    )
    assert doc.status_code == 201
    doc_id = doc.json()["id"]

    # Every single cross-account access attempt must return strictly 404 (no UUID leak).
    for method, path, kwargs in [
        ("GET", f"/api/v1/subscriptions/{sub_id}", {}),
        ("PATCH", f"/api/v1/subscriptions/{sub_id}", {"json": {"vendor_name": "Hacked"}}),
        ("DELETE", f"/api/v1/subscriptions/{sub_id}", {}),
        ("GET", f"/api/v1/warranties/{war_id}", {}),
        ("PATCH", f"/api/v1/warranties/{war_id}", {"json": {"item_name": "Hacked"}}),
        ("DELETE", f"/api/v1/warranties/{war_id}", {}),
        ("GET", f"/api/v1/warranties/{war_id}/receipt", {}),
        ("GET", f"/api/v1/warranties/{war_id}/claim-pdf", {}),
        ("GET", f"/api/v1/documents/{doc_id}", {}),
        ("PATCH", f"/api/v1/documents/{doc_id}", {"json": {"doc_title": "Hacked"}}),
        ("DELETE", f"/api/v1/documents/{doc_id}", {}),
    ]:
        res = await client.request(method, path, headers=hb, **kwargs)
        assert res.status_code == 404, (
            f"Expected 404 on cross-user {method} {path}, got {res.status_code}"
        )


async def test_household_owner_rbac_and_single_use_email_bound_invite(client: AsyncClient):
    _, token_owner = await register_and_auth(
        client, email="hh_owner@example.com", full_name="Owner"
    )
    _, token_partner = await register_and_auth(
        client, email="partner@example.com", full_name="Partner"
    )
    _, token_stranger = await register_and_auth(
        client, email="stranger@example.com", full_name="Stranger"
    )
    ho = {"Authorization": f"Bearer {token_owner}"}
    hp = {"Authorization": f"Bearer {token_partner}"}
    hs = {"Authorization": f"Bearer {token_stranger}"}

    hh = await client.get("/api/v1/household", headers=ho)
    assert hh.status_code == 200
    hh_id = hh.json()["id"]

    # Non-owner cannot invite into owner's household
    denied_inv = await client.post(
        "/api/v1/household/invites",
        headers=hs,
        json={"email": "evil@example.com", "role": "member", "household_id": hh_id},
    )
    assert denied_inv.status_code == 403

    # Owner creates invite bound to partner@example.com
    inv = await client.post(
        "/api/v1/household/invites",
        headers=ho,
        json={"email": "partner@example.com", "role": "member"},
    )
    assert inv.status_code == 201
    member_id = inv.json()["id"]
    raw_token = inv.json()["invite_token"]
    assert raw_token and "invite_token_hash" not in inv.json()

    # Stranger with different email cannot accept partner's invite (403)
    wrong_email = await client.post(
        "/api/v1/household/invites/accept",
        headers=hs,
        json={"token": raw_token},
    )
    assert wrong_email.status_code == 403

    # Partner accepts invite successfully once (200)
    accepted = await client.post(
        "/api/v1/household/invites/accept",
        headers=hp,
        json={"token": raw_token},
    )
    assert accepted.status_code == 200
    assert accepted.json()["user_id"] is not None

    # Active non-owner household member still cannot invite into owner's household (403)
    member_inv = await client.post(
        "/api/v1/household/invites",
        headers=hp,
        json={"email": "another@example.com", "role": "member", "household_id": hh_id},
    )
    assert member_inv.status_code == 403

    # Replay of single-use invite token fails (404)
    replayed = await client.post(
        "/api/v1/household/invites/accept",
        headers=hp,
        json={"token": raw_token},
    )
    assert replayed.status_code == 404

    # Non-owner member cannot remove members from owner's household (403)
    non_owner_rm = await client.delete(f"/api/v1/household/members/{member_id}", headers=hp)
    assert non_owner_rm.status_code == 403

    # Owner can remove non-owner member (204)
    owner_rm = await client.delete(f"/api/v1/household/members/{member_id}", headers=ho)
    assert owner_rm.status_code == 204


async def test_expired_and_tampered_jwt_and_refresh_family_revocation(
    client: AsyncClient, monkeypatch, make_token
):
    data, _ = await register_and_auth(client, email="tokenabuse@example.com")
    user_id = data["user"]["id"]
    settings = get_settings()

    # 1. Expired JWT rejected (401)
    expired_token = make_token(user_id, expired=True)
    res_exp = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert res_exp.status_code == 401

    # 2. Tampered JWT signature rejected (401)
    tampered_token = make_token(user_id, tamper=True)
    res_tamp = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {tampered_token}"}
    )
    assert res_tamp.status_code == 401

    # 3. Logged-out refresh token rejected and triggers refresh-family revocation on replay
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "tokenabuse@example.com", "password": TEST_FIXTURE_PASSWORD},
    )
    assert login.status_code == 200
    rt = login.cookies.get("clearline_refresh")
    assert rt
    client.cookies.set("clearline_refresh", rt)
    lo = await client.post("/api/v1/auth/logout")
    assert lo.status_code == 200

    client.cookies.set("clearline_refresh", rt)
    replay = await client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401
    assert replay.json()["detail"]["code"] == "REFRESH_TOKEN_REUSE_DETECTED"

    # 4. Brute-force login burst triggers 429
    rate_limiter.reset()
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_MAX", 4)
    for _ in range(4):
        bad = await client.post(
            "/api/v1/auth/login",
            json={"email": "bruteforce@example.com", "password": "WrongPassword!"},
        )
        assert bad.status_code == 401
    burst = await client.post(
        "/api/v1/auth/login",
        json={"email": "bruteforce@example.com", "password": "WrongPassword!"},
    )
    assert burst.status_code == 429


async def test_sql_injection_and_mass_assignment_defense(client: AsyncClient):
    # Mass assignment on /register MUST be rejected with 422
    mass_reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "mass@example.com",
            "password": TEST_FIXTURE_PASSWORD,
            "full_name": "Mass Assign",
            "plan_tier": "household",
        },
    )
    assert mass_reg.status_code == 422

    _, token = await register_and_auth(client, email="sqli@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    today = date.today()

    sub = await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "vendor_name": "Legit Service",
            "amount_cents": 1000,
            "billing_cycle": "monthly",
            "next_billing_date": (today + timedelta(days=5)).isoformat(),
        },
    )
    assert sub.status_code == 201
    sub_id = sub.json()["id"]

    # Mass assignment of owner_id on PATCH MUST be rejected with 422
    mass_patch = await client.patch(
        f"/api/v1/subscriptions/{sub_id}",
        headers=headers,
        json={"owner_id": str(uuid.uuid4())},
    )
    assert mass_patch.status_code == 422

    # SQL injection payloads in search/filter queries return safely without leaking/dropping data
    for payload in ["' OR '1'='1", '"; DROP TABLE users; --', "1' UNION SELECT null--"]:
        r = await client.get("/api/v1/subscriptions", headers=headers, params={"search": payload})
        assert r.status_code == 200
        assert r.json()["total"] == 0

    async with get_session_factory()() as db:
        users = (await db.execute(select(User))).scalars().all()
        assert len(users) >= 1


async def test_malicious_file_uploads_rejected(client: AsyncClient):
    _, token = await register_and_auth(client, email="uploadsec@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    today = date.today()

    war = await client.post(
        "/api/v1/warranties",
        headers=headers,
        json={
            "item_name": "Router",
            "serial_number": "RTR-01",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 19900,
            "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
        },
    )
    assert war.status_code == 201
    war_id = war.json()["id"]

    for fname, body, mime in [
        ("xss.html", b"<script>alert(1)</script>", "text/html"),
        ("xss.svg", b'<svg onload="alert(1)"></svg>', "image/svg+xml"),
        ("receipt.pdf", b"MZ\x90\x00\x03\x00\x00\x00fake-pe-exe", "application/pdf"),
    ]:
        res = await client.post(
            f"/api/v1/warranties/{war_id}/receipt",
            headers=headers,
            files={"file": (fname, body, mime)},
        )
        assert res.status_code in (400, 415), f"Accepted dangerous file {fname}: {res.status_code}"

    # >10MB file rejected with 413
    oversized = b"%PDF-1.4\n" + b"A" * (10 * 1024 * 1024 + 128)
    big = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=headers,
        files={"file": ("big.pdf", oversized, "application/pdf")},
    )
    assert big.status_code == 413


async def test_plan_cap_webhook_forgery_and_account_self_deletion(client: AsyncClient):
    data, token = await register_and_auth(client, email="selfdel@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    user_id = data["user"]["id"]
    today = date.today()

    # Fill free 5-item cap (1 warranty w/ receipt + 4 subs)
    w = await client.post(
        "/api/v1/warranties",
        headers=headers,
        json={
            "item_name": "Keyboard",
            "serial_number": "KB-001",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 15000,
            "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
        },
    )
    assert w.status_code == 201
    war_id = w.json()["id"]
    up = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=headers,
        files={"file": ("kb.png", VALID_PNG, "image/png")},
    )
    assert up.status_code == 200
    receipt_key = up.json()["receipt_storage_key"]
    async with get_session_factory()() as db:
        blob_before = (
            await db.execute(select(ReceiptBlob).where(ReceiptBlob.storage_key == receipt_key))
        ).scalar_one_or_none()
        assert blob_before is not None

    for i in range(4):
        s = await client.post(
            "/api/v1/subscriptions",
            headers=headers,
            json={
                "vendor_name": f"Sub {i}",
                "amount_cents": 500,
                "billing_cycle": "monthly",
                "next_billing_date": (today + timedelta(days=10)).isoformat(),
            },
        )
        assert s.status_code == 201

    # 6th item blocked with 402
    sixth = await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "vendor_name": "Sixth Sub",
            "amount_cents": 500,
            "billing_cycle": "monthly",
            "next_billing_date": (today + timedelta(days=10)).isoformat(),
        },
    )
    assert sixth.status_code == 402

    # Forged Stripe webhook rejected (400)
    payload = json.dumps(
        {
            "id": "evt_adv_001",
            "type": "checkout.session.completed",
            "data": {"object": {"metadata": {"user_id": user_id, "plan_tier": "household"}}},
        }
    ).encode("utf-8")
    forged = await client.post(
        "/api/v1/billing/webhook",
        content=payload,
        headers={"Stripe-Signature": "t=9999999999,v1=forged"},
    )
    assert forged.status_code == 400

    # Valid signed webhook accepted once and idempotent on replay
    sig = _sign_stripe(payload, get_settings().STRIPE_WEBHOOK_SECRET)
    ok1 = await client.post(
        "/api/v1/billing/webhook", content=payload, headers={"Stripe-Signature": sig}
    )
    assert ok1.status_code == 200 and ok1.json()["duplicate"] is False
    ok2 = await client.post(
        "/api/v1/billing/webhook", content=payload, headers={"Stripe-Signature": sig}
    )
    assert ok2.status_code == 200 and ok2.json()["duplicate"] is True

    # Self-deletion removes user AND durable receipt_blobs row
    deleted = await client.delete("/api/v1/auth/me", headers=headers)
    assert deleted.status_code == 204
    async with get_session_factory()() as db:
        blob_after = (
            await db.execute(select(ReceiptBlob).where(ReceiptBlob.storage_key == receipt_key))
        ).scalar_one_or_none()
        assert blob_after is None
    me_after = await client.get("/api/v1/auth/me", headers=headers)
    assert me_after.status_code == 401


async def test_csrf_origin_check_and_endpoint_rate_limits(client: AsyncClient, monkeypatch):
    settings = get_settings()
    data, token = await register_and_auth(client, email="csrf@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    refresh_cookie = client.cookies.get("clearline_refresh")
    assert refresh_cookie

    # Production missing Origin+Referer MUST return 403 on /refresh and /logout
    monkeypatch.setattr(settings, "ENV", "production")
    monkeypatch.setattr(settings, "CORS_ORIGINS", "https://clearline.example")
    missing_refresh = await client.post("/api/v1/auth/refresh")
    assert missing_refresh.status_code == 403
    assert missing_refresh.json()["detail"]["code"] == "CSRF_ORIGIN_MISMATCH"

    missing_logout = await client.post("/api/v1/auth/logout")
    assert missing_logout.status_code == 403
    assert missing_logout.json()["detail"]["code"] == "CSRF_ORIGIN_MISMATCH"

    # Production Origin mismatch MUST return 403 on /refresh and /logout
    bad_refresh = await client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://evil-attacker.example"},
    )
    assert bad_refresh.status_code == 403
    assert bad_refresh.json()["detail"]["code"] == "CSRF_ORIGIN_MISMATCH"

    bad_logout = await client.post(
        "/api/v1/auth/logout",
        headers={"Referer": "https://evil-attacker.example/exploit"},
    )
    assert bad_logout.status_code == 403
    assert bad_logout.json()["detail"]["code"] == "CSRF_ORIGIN_MISMATCH"

    # Trusted origin succeeds on /refresh
    ok_refresh = await client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://clearline.example"},
    )
    assert ok_refresh.status_code == 200
    monkeypatch.setattr(settings, "ENV", "test")

    # Production validator MUST reject weak or placeholder JWT/CRON secrets
    with pytest.raises(ValidationError):
        Settings(
            ENV="production",
            JWT_SECRET="replace-with-openssl-rand-hex-32-placeholder",
            CRON_SECRET="a" * 40,
        )
    with pytest.raises(ValidationError):
        Settings(
            ENV="production",
            JWT_SECRET="a" * 40,
            CRON_SECRET="short",
        )

    # Rate limit checks: claim-pdf (15/min), export/archive (5/min), household/invites (10/hr)
    today = date.today()
    w = await client.post(
        "/api/v1/warranties",
        headers=headers,
        json={
            "item_name": "Monitor",
            "serial_number": "MON-RL-1",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 50000,
            "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
        },
    )
    assert w.status_code == 201
    war_id = w.json()["id"]

    rate_limiter.reset()
    for _ in range(15):
        r = await client.get(f"/api/v1/warranties/{war_id}/claim-pdf", headers=headers)
        assert r.status_code == 200
    r_limited = await client.get(f"/api/v1/warranties/{war_id}/claim-pdf", headers=headers)
    assert r_limited.status_code == 429

    rate_limiter.reset()
    for _ in range(5):
        r = await client.get("/api/v1/export/archive", headers=headers)
        assert r.status_code == 200
    r_exp_limited = await client.get("/api/v1/export/archive", headers=headers)
    assert r_exp_limited.status_code == 429

    rate_limiter.reset()
    for i in range(10):
        r = await client.post(
            "/api/v1/household/invites",
            headers=headers,
            json={"email": f"member{i}@example.com", "role": "member"},
        )
        assert r.status_code == 201
    r_inv_limited = await client.post(
        "/api/v1/household/invites",
        headers=headers,
        json={"email": "member10@example.com", "role": "member"},
    )
    assert r_inv_limited.status_code == 429


async def test_webhook_empty_secret_fail_closed_in_sandbox_and_zero_orphan_delete(
    client: AsyncClient, monkeypatch
):
    settings = get_settings()
    monkeypatch.setattr(settings, "STRIPE_TEST_MODE", True)
    monkeypatch.setattr(settings, "STRIPE_WEBHOOK_SECRET", "")
    fail_closed = await client.post(
        "/api/v1/billing/webhook",
        content=b'{"id":"evt_sandbox_empty","type":"checkout.session.completed","data":{"object":{}}}',
        headers={"Stripe-Signature": "t=123,v1=deadbeef"},
    )
    assert fail_closed.status_code == 400
    assert fail_closed.json()["detail"]["code"] == "INVALID_SIGNATURE"

    data_a, token_a = await register_and_auth(client, email="orphan_a@example.com")
    data_b, token_b = await register_and_auth(client, email="orphan_b@example.com")
    user_a = uuid.UUID(data_a["user"]["id"])
    user_b = uuid.UUID(data_b["user"]["id"])
    ha = {"Authorization": f"Bearer {token_a}"}
    hb = {"Authorization": f"Bearer {token_b}"}
    today = date.today()

    war_ids: dict[str, uuid.UUID] = {}
    hh_ids: dict[str, uuid.UUID] = {}
    for label, hdrs in [("a", ha), ("b", hb)]:
        sub = await client.post(
            "/api/v1/subscriptions",
            headers=hdrs,
            json={
                "vendor_name": f"Sub-{label}",
                "amount_cents": 1500,
                "billing_cycle": "monthly",
                "next_billing_date": (today + timedelta(days=7)).isoformat(),
                "alert_days_before": [30, 7, 1],
            },
        )
        assert sub.status_code == 201
        war = await client.post(
            "/api/v1/warranties",
            headers=hdrs,
            json={
                "item_name": f"Item-{label}",
                "serial_number": f"SN-{label}",
                "purchase_date": today.isoformat(),
                "purchase_price_cents": 20000,
                "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
            },
        )
        assert war.status_code == 201
        war_id = war.json()["id"]
        war_ids[label] = uuid.UUID(war_id)
        up = await client.post(
            f"/api/v1/warranties/{war_id}/receipt",
            headers=hdrs,
            files={"file": (f"r-{label}.png", VALID_PNG, "image/png")},
        )
        assert up.status_code == 200
        doc = await client.post(
            "/api/v1/documents",
            headers=hdrs,
            json={
                "doc_title": f"Doc-{label}",
                "doc_type": "passport",
                "expiry_date": (today + timedelta(days=60)).isoformat(),
            },
        )
        assert doc.status_code == 201
        hh = await client.get("/api/v1/household", headers=hdrs)
        assert hh.status_code == 200
        hh_ids[label] = uuid.UUID(hh.json()["id"])
        inv = await client.post(
            "/api/v1/household/invites",
            headers=hdrs,
            json={"email": f"guest_{label}@example.com", "role": "member"},
        )
        assert inv.status_code == 201

    cron = await client.post(
        "/api/v1/internal/run-alerts", headers={"X-Cron-Secret": settings.CRON_SECRET}
    )
    assert cron.status_code == 200
    assert cron.json()["dispatched"] == 2

    deleted = await client.delete("/api/v1/auth/me", headers=ha)
    assert deleted.status_code == 204

    async with get_session_factory()() as db:
        for model, col, val in [
            (Subscription, Subscription.owner_id, user_a),
            (Warranty, Warranty.owner_id, user_a),
            (ReceiptBlob, ReceiptBlob.warranty_id, war_ids["a"]),
            (Document, Document.owner_id, user_a),
            (RefreshToken, RefreshToken.user_id, user_a),
            (AlertLog, AlertLog.user_id, user_a),
            (Household, Household.owner_id, user_a),
            (HouseholdMember, HouseholdMember.household_id, hh_ids["a"]),
        ]:
            count_a = await db.scalar(select(func.count()).select_from(model).where(col == val))
            assert count_a == 0, f"Orphan rows left for User A in {model.__tablename__}: {count_a}"

        for model, col, val in [
            (Subscription, Subscription.owner_id, user_b),
            (Warranty, Warranty.owner_id, user_b),
            (ReceiptBlob, ReceiptBlob.warranty_id, war_ids["b"]),
            (Document, Document.owner_id, user_b),
            (RefreshToken, RefreshToken.user_id, user_b),
            (AlertLog, AlertLog.user_id, user_b),
            (Household, Household.owner_id, user_b),
            (HouseholdMember, HouseholdMember.household_id, hh_ids["b"]),
        ]:
            count_b = await db.scalar(select(func.count()).select_from(model).where(col == val))
            assert (count_b or 0) >= 1, f"User B data unexpectedly removed in {model.__tablename__}"
