from httpx import AsyncClient


async def test_health_and_ready(client: AsyncClient):
    h = await client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    r = await client.get("/ready")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ready"
    assert body["database"] == "connected"

    # Security headers asserted
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert r.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "strict-transport-security" in r.headers


async def test_cors_allowlist(client: AsyncClient):
    allowed = await client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://clearline.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert allowed.headers.get("access-control-allow-origin") == "https://clearline.example"

    denied = await client.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://evil-attacker.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert denied.headers.get("access-control-allow-origin") is None
