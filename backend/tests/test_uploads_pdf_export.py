import io
import zipfile
from datetime import date, timedelta

from httpx import AsyncClient

from tests.conftest import register_and_auth

# Minimal valid PNG magic-byte header payload
VALID_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\rIHDR" + b"\x00" * 32


async def test_receipt_upload_magic_bytes_pdf_and_export(client: AsyncClient):
    _, token = await register_and_auth(client, email="files@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    today = date.today()

    w = await client.post(
        "/api/v1/warranties",
        headers=headers,
        json={
            "item_name": "MacBook Pro 14",
            "brand": "Apple",
            "model_number": "MX2H3LL/A",
            "serial_number": "C02YW49PQ05D",
            "merchant": "Apple Store",
            "purchase_date": today.isoformat(),
            "purchase_price_cents": 239900,
            "warranty_expiry_date": (today + timedelta(days=365)).isoformat(),
            "notes": "Trackpad test note.",
        },
    )
    assert w.status_code == 201
    war_id = w.json()["id"]

    # Reject spoofed executable pretending to be PNG
    spoof = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=headers,
        files={"file": ("evil.png", b"MZ\x90\x00not-a-png", "image/png")},
    )
    assert spoof.status_code == 400
    assert spoof.json()["detail"]["code"] == "INVALID_FILE_TYPE"

    # Reject oversized payload (> 10MB)
    huge = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=headers,
        files={"file": ("huge.pdf", b"%PDF-1.4\n" + b"0" * (10 * 1024 * 1024 + 5), "application/pdf")},
    )
    assert huge.status_code == 413

    # Accept genuine PNG and randomize storage key
    ok = await client.post(
        f"/api/v1/warranties/{war_id}/receipt",
        headers=headers,
        files={"file": ("../../etc/passwd.png", VALID_PNG, "application/octet-stream")},
    )
    assert ok.status_code == 200
    storage_key = ok.json()["receipt_storage_key"]
    assert storage_key.endswith(".png")
    assert "passwd" not in storage_key
    assert ok.json()["receipt_mime_type"] == "image/png"

    # Download genuine ReportLab Claim PDF
    pdf = await client.get(f"/api/v1/warranties/{war_id}/claim-pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF-")

    # Download complete Export Archive ZIP
    archive = await client.get("/api/v1/export/archive", headers=headers)
    assert archive.status_code == 200
    assert archive.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(archive.content)) as zf:
        names = set(zf.namelist())
        assert "vault.json" in names
        assert "subscriptions.csv" in names
        assert "warranties.csv" in names
        assert "documents.csv" in names
        assert f"receipts/{storage_key}" in names
