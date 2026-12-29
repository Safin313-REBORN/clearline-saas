import hashlib
import hmac
import json
import time
from datetime import date, timedelta

from httpx import AsyncClient

from app.config import get_settings
from tests.conftest import register_and_auth


def _sign_stripe(payload: bytes, secret: str) -> str:
    ts = int(time.time())
    signed = f"{ts}.".encode() + payload
    sig = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return f"t={ts},v1={sig}"


async def test_stripe_webhook_signature_and_idempotency(client: AsyncClient, monkeypatch):
    data, token = await register_and_auth(client, email="billing@example.com")
    user_id = data["user"]["id"]
    settings = get_settings()
    secret = settings.STRIPE_WEBHOOK_SECRET

    event_payload = json.dumps(
        {
            "id": "evt_test_upgrade_001",
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "customer": "cus_test_123",
                    "subscription": "sub_test_456",
                    "metadata": {"user_id": user_id, "plan_tier": "household"},
                }
            },
        }
    ).encode("utf-8")

    # Invalid signature must be rejected (400)
    bad = await client.post(
        "/api/v1/billing/webhook",
        content=event_payload,
        headers={"Stripe-Signature": "t=123,v1=deadbeef"},
    )
    assert bad.status_code == 400

    # Missing webhook secret MUST also return 400 (fail closed)
    monkeypatch.setattr(settings, "STRIPE_WEBHOOK_SECRET", "")
    unset = await client.post(
        "/api/v1/billing/webhook",
        content=event_payload,
        headers={"Stripe-Signature": "t=123,v1=deadbeef"},
    )
    assert unset.status_code == 400
    monkeypatch.setattr(settings, "STRIPE_WEBHOOK_SECRET", secret)

    # Valid signature upgrades user plan_tier
    sig = _sign_stripe(event_payload, secret)
    ok = await client.post(
        "/api/v1/billing/webhook",
        content=event_payload,
        headers={"Stripe-Signature": sig},
    )
    assert ok.status_code == 200
    assert ok.json()["duplicate"] is False

    # Replaying identical event is idempotent
    dup = await client.post(
        "/api/v1/billing/webhook",
        content=event_payload,
        headers={"Stripe-Signature": sig},
    )
    assert dup.status_code == 200
    assert dup.json()["duplicate"] is True

    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["plan_tier"] == "household"


async def test_internal_alerts_cron_secret_and_idempotency(client: AsyncClient):
    _, token = await register_and_auth(client, email="alerts@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    today = date.today()

    # Subscription due in exactly 7 days matches default [30, 7, 1] ladder
    await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "vendor_name": "Domain Renewal",
            "amount_cents": 1200,
            "billing_cycle": "yearly",
            "next_billing_date": (today + timedelta(days=7)).isoformat(),
            "alert_days_before": [30, 7, 1],
        },
    )

    # Missing or wrong cron secret rejected (401)
    missing = await client.post("/api/v1/internal/run-alerts")
    assert missing.status_code == 401
    unauth = await client.post("/api/v1/internal/run-alerts", headers={"X-Cron-Secret": "wrong"})
    assert unauth.status_code == 401

    cron_secret = get_settings().CRON_SECRET
    first = await client.post("/api/v1/internal/run-alerts", headers={"X-Cron-Secret": cron_secret})
    assert first.status_code == 200
    assert first.json()["dispatched"] == 1
    assert first.json()["skipped_idempotent"] == 0

    # Second run same day is idempotent -> 0 dispatched, 1 skipped
    second = await client.post(
        "/api/v1/internal/run-alerts", headers={"X-Cron-Secret": cron_secret}
    )
    assert second.status_code == 200
    assert second.json()["dispatched"] == 0
    assert second.json()["skipped_idempotent"] == 1

    logs = await client.get("/api/v1/alerts/logs", headers=headers)
    assert logs.status_code == 200
    assert len(logs.json()) == 1
    assert logs.json()[0]["status"] == "logged_sandbox"
