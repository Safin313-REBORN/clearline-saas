import csv
import io
import json
import os
import zipfile
from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import get_current_user, get_user_household_ids, scope_filter
from app.models import Document, Subscription, User, Warranty
from app.security import rate_limiter
from app.storage import get_receipt

router = APIRouter(prefix="/api/v1/export", tags=["Export"])


@router.get("/archive")
async def export_archive(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rate_limiter.check(f"export:user:{current_user.id}", 5, 60)
    household_ids = await get_user_household_ids(db, current_user.id)

    subs = list(
        (
            await db.execute(
                select(Subscription).where(
                    scope_filter(Subscription, current_user.id, household_ids)
                )
            )
        )
        .scalars()
        .all()
    )
    wars = list(
        (
            await db.execute(
                select(Warranty).where(scope_filter(Warranty, current_user.id, household_ids))
            )
        )
        .scalars()
        .all()
    )
    docs = list(
        (
            await db.execute(
                select(Document).where(scope_filter(Document, current_user.id, household_ids))
            )
        )
        .scalars()
        .all()
    )

    bundle = {
        "schema": "clearline.vault.v1",
        "exported_at": datetime.now(UTC).isoformat(),
        "user": {
            "id": str(current_user.id),
            "email": current_user.email,
            "full_name": current_user.full_name,
            "currency": current_user.currency,
            "plan_tier": current_user.plan_tier,
        },
        "subscriptions": [
            {
                "id": str(s.id),
                "vendor_name": s.vendor_name,
                "category": s.category,
                "amount_cents": s.amount_cents,
                "currency": s.currency,
                "billing_cycle": s.billing_cycle,
                "next_billing_date": s.next_billing_date.isoformat(),
                "trial_end_date": s.trial_end_date.isoformat() if s.trial_end_date else None,
                "auto_renew": s.auto_renew,
                "status": s.status,
                "alert_days_before": s.alert_days_before,
            }
            for s in subs
        ],
        "warranties": [
            {
                "id": str(w.id),
                "item_name": w.item_name,
                "brand": w.brand,
                "model_number": w.model_number,
                "serial_number": w.serial_number,
                "merchant": w.merchant,
                "purchase_date": w.purchase_date.isoformat(),
                "purchase_price_cents": w.purchase_price_cents,
                "currency": w.currency,
                "warranty_expiry_date": w.warranty_expiry_date.isoformat(),
                "return_window_end": w.return_window_end.isoformat()
                if w.return_window_end
                else None,
                "receipt_storage_key": w.receipt_storage_key,
            }
            for w in wars
        ],
        "documents": [
            {
                "id": str(d.id),
                "doc_title": d.doc_title,
                "doc_type": d.doc_type,
                "issuer": d.issuer,
                "identifier_masked": d.identifier_masked,
                "expiry_date": d.expiry_date.isoformat(),
                "alert_days_before": d.alert_days_before,
            }
            for d in docs
        ],
    }

    receipt_entries: list[tuple[str, bytes]] = []
    for w in wars:
        if w.receipt_storage_key:
            loaded = await get_receipt(
                db=db,
                warranty_id=w.id,
                storage_key=w.receipt_storage_key,
                fallback_mime=w.receipt_mime_type,
            )
            if loaded is not None:
                receipt_entries.append((os.path.basename(w.receipt_storage_key), loaded[0]))

    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("vault.json", json.dumps(bundle, indent=2))

        sub_csv = io.StringIO()
        writer = csv.writer(sub_csv)
        writer.writerow(
            [
                "vendor_name",
                "category",
                "amount_cents",
                "currency",
                "billing_cycle",
                "next_billing_date",
                "status",
            ]
        )
        for s in subs:
            writer.writerow(
                [
                    s.vendor_name,
                    s.category,
                    s.amount_cents,
                    s.currency,
                    s.billing_cycle,
                    s.next_billing_date.isoformat(),
                    s.status,
                ]
            )
        zf.writestr("subscriptions.csv", sub_csv.getvalue())

        war_csv = io.StringIO()
        writer = csv.writer(war_csv)
        writer.writerow(
            [
                "item_name",
                "brand",
                "serial_number",
                "merchant",
                "purchase_date",
                "purchase_price_cents",
                "currency",
                "warranty_expiry_date",
            ]
        )
        for w in wars:
            writer.writerow(
                [
                    w.item_name,
                    w.brand,
                    w.serial_number,
                    w.merchant,
                    w.purchase_date.isoformat(),
                    w.purchase_price_cents,
                    w.currency,
                    w.warranty_expiry_date.isoformat(),
                ]
            )
        zf.writestr("warranties.csv", war_csv.getvalue())

        doc_csv = io.StringIO()
        writer = csv.writer(doc_csv)
        writer.writerow(["doc_title", "doc_type", "issuer", "identifier_masked", "expiry_date"])
        for d in docs:
            writer.writerow(
                [d.doc_title, d.doc_type, d.issuer, d.identifier_masked, d.expiry_date.isoformat()]
            )
        zf.writestr("documents.csv", doc_csv.getvalue())

        for safe_name, payload in receipt_entries:
            zf.writestr(f"receipts/{safe_name}", payload)

    zip_buf.seek(0)
    filename = f"clearline-archive-{datetime.now(UTC).strftime('%Y%m%d')}.zip"
    return StreamingResponse(
        zip_buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
