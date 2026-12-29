from datetime import date, timedelta

from httpx import AsyncClient
from sqlalchemy import update

from app.database import get_session_factory
from app.models import User
from tests.conftest import register_and_auth


async def test_free_plan_five_item_cap_and_upgrade(client: AsyncClient):
    data, token = await register_and_auth(client, email="cap@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    today = date.today()

    # Create 5 items across subscriptions, warranties, and documents
    for i in range(3):
        r = await client.post(
            "/api/v1/subscriptions",
            headers=headers,
            json={
                "vendor_name": f"Service {i}",
                "amount_cents": 1500,
                "billing_cycle": "monthly",
                "next_billing_date": (today + timedelta(days=5 + i)).isoformat(),
            },
        )
        assert r.status_code == 201, r.text

    w = await client.post(
        "/api/v1/warranties",
        headers=headers,
        json={
            "item_name": "Monitor",
            "brand": "Dell",
            "serial_number": "SN-001",
            "merchant": "Best Buy",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 50000,
            "warranty_expiry_date": (today + timedelta(days=300)).isoformat(),
        },
    )
    assert w.status_code == 201

    d = await client.post(
        "/api/v1/documents",
        headers=headers,
        json={
            "doc_title": "US Passport",
            "doc_type": "passport",
            "issuer": "State Dept",
            "identifier_masked": "A****1111",
            "expiry_date": (today + timedelta(days=120)).isoformat(),
        },
    )
    assert d.status_code == 201

    # 6th item must be blocked server-side with HTTP 402
    blocked = await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "vendor_name": "Blocked Service",
            "amount_cents": 999,
            "billing_cycle": "monthly",
            "next_billing_date": (today + timedelta(days=10)).isoformat(),
        },
    )
    assert blocked.status_code == 402
    assert blocked.json()["detail"]["code"] == "FREE_PLAN_LIMIT_REACHED"

    # Verify dashboard summary math (3 * $15 = $45/mo, $540/yr, $500 warranty, 3 due within 14d)
    summary = await client.get("/api/v1/dashboard/summary", headers=headers)
    assert summary.status_code == 200
    s = summary.json()
    assert s["monthly_recurring_cents"] == 4500
    assert s["annualized_spend_cents"] == 54000
    assert s["active_warranty_value_cents"] == 50000
    assert s["deadlines_next_14_days"] == 3
    assert len(s["cashflow_projection"]) == 6

    # Upgrade to personal -> 6th item now allowed
    async with get_session_factory()() as db:
        await db.execute(
            update(User).where(User.email == "cap@example.com").values(plan_tier="personal")
        )
        await db.commit()

    allowed = await client.post(
        "/api/v1/subscriptions",
        headers=headers,
        json={
            "vendor_name": "Allowed Service",
            "amount_cents": 999,
            "billing_cycle": "monthly",
            "next_billing_date": (today + timedelta(days=10)).isoformat(),
        },
    )
    assert allowed.status_code == 201


async def test_rbac_isolation_and_crud(client: AsyncClient):
    _, token_a = await register_and_auth(client, email="alice@example.com")
    _, token_b = await register_and_auth(client, email="bob@example.com")
    ha = {"Authorization": f"Bearer {token_a}"}
    hb = {"Authorization": f"Bearer {token_b}"}

    created = await client.post(
        "/api/v1/subscriptions",
        headers=ha,
        json={
            "vendor_name": "Private Tool",
            "category": "Security",
            "amount_cents": 5999,
            "billing_cycle": "yearly",
            "next_billing_date": (date.today() + timedelta(days=20)).isoformat(),
        },
    )
    assert created.status_code == 201
    sub_id = created.json()["id"]

    # Bob cannot see or mutate Alice's record (strictly 404 to prevent UUID enumeration)
    bob_list = await client.get("/api/v1/subscriptions", headers=hb)
    assert bob_list.status_code == 200
    assert bob_list.json()["total"] == 0

    bob_patch = await client.patch(
        f"/api/v1/subscriptions/{sub_id}", headers=hb, json={"status": "canceled"}
    )
    assert bob_patch.status_code == 404

    bob_del = await client.delete(f"/api/v1/subscriptions/{sub_id}", headers=hb)
    assert bob_del.status_code == 404

    # Alice updates and filters cleanly
    alice_patch = await client.patch(
        f"/api/v1/subscriptions/{sub_id}", headers=ha, json={"status": "canceled"}
    )
    assert alice_patch.status_code == 200
    assert alice_patch.json()["status"] == "canceled"

    search = await client.get("/api/v1/subscriptions?search=Private&status=canceled", headers=ha)
    assert search.status_code == 200
    assert search.json()["total"] == 1
