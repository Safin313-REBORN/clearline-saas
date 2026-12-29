import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse, Response
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import (
    assert_record_access,
    enforce_plan_item_limit,
    get_client_ip,
    get_current_user,
    get_user_household_ids,
    scope_filter,
)
from app.models import User, Warranty
from app.pdf_generator import build_claim_pdf_bytes
from app.schemas import WarrantyCreate, WarrantyResponse, WarrantyUpdate
from app.security import generate_storage_key, rate_limiter, validate_receipt_bytes

router = APIRouter(prefix="/api/v1/warranties", tags=["Warranties"])


def _upload_dir() -> Path:
    settings = get_settings()
    base = Path(settings.UPLOAD_DIR).resolve()
    base.mkdir(parents=True, exist_ok=True)
    return base


@router.get("")
async def list_warranties(
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    household_ids = await get_user_household_ids(db, current_user.id)
    base_filter = [scope_filter(Warranty, current_user.id, household_ids)]

    if search and search.strip():
        like = f"%{search.strip()}%"
        base_filter.append(
            or_(
                Warranty.item_name.ilike(like),
                Warranty.brand.ilike(like),
                Warranty.serial_number.ilike(like),
                Warranty.merchant.ilike(like),
            )
        )

    total = await db.scalar(select(func.count(Warranty.id)).where(*base_filter))
    result = await db.execute(
        select(Warranty)
        .where(*base_filter)
        .order_by(Warranty.warranty_expiry_date.asc(), Warranty.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    items = [WarrantyResponse.model_validate(r) for r in result.scalars().all()]
    return {"items": items, "total": int(total or 0), "limit": limit, "offset": offset}


@router.post("", response_model=WarrantyResponse, status_code=status.HTTP_201_CREATED)
async def create_warranty(
    payload: WarrantyCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await enforce_plan_item_limit(db, current_user)
    if payload.household_id is not None:
        h_ids = await get_user_household_ids(db, current_user.id)
        if payload.household_id not in h_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "INVALID_HOUSEHOLD", "message": "Not a member of this household."},
            )

    record = Warranty(
        owner_id=current_user.id,
        household_id=payload.household_id,
        item_name=payload.item_name.strip(),
        brand=payload.brand.strip(),
        model_number=payload.model_number,
        serial_number=payload.serial_number.strip(),
        merchant=payload.merchant.strip(),
        purchase_date=payload.purchase_date,
        purchase_price_cents=payload.purchase_price_cents,
        currency=payload.currency.upper(),
        warranty_expiry_date=payload.warranty_expiry_date,
        return_window_end=payload.return_window_end,
        notes=payload.notes,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return WarrantyResponse.model_validate(record)


@router.get("/{warranty_id}", response_model=WarrantyResponse)
async def get_warranty(
    warranty_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)
    return WarrantyResponse.model_validate(record)


@router.patch("/{warranty_id}", response_model=WarrantyResponse)
async def update_warranty(
    warranty_id: uuid.UUID,
    payload: WarrantyUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)

    updates = payload.model_dump(exclude_unset=True)
    if "currency" in updates and updates["currency"]:
        updates["currency"] = updates["currency"].upper()
    for key, val in updates.items():
        setattr(record, key, val)

    await db.commit()
    await db.refresh(record)
    return WarrantyResponse.model_validate(record)


@router.delete("/{warranty_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_warranty(
    warranty_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)

    if record.receipt_storage_key:
        target = _upload_dir() / os.path.basename(record.receipt_storage_key)
        if target.exists():
            target.unlink(missing_ok=True)

    await db.delete(record)
    await db.commit()


@router.post("/{warranty_id}/receipt", response_model=WarrantyResponse)
async def upload_receipt(
    warranty_id: uuid.UUID,
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    rate_limiter.check(
        f"upload:ip:{get_client_ip(request)}",
        settings.RATE_LIMIT_UPLOAD_MAX,
        settings.RATE_LIMIT_UPLOAD_WINDOW_SECONDS,
    )
    rate_limiter.check(
        f"upload:user:{current_user.id}",
        settings.RATE_LIMIT_UPLOAD_MAX,
        settings.RATE_LIMIT_UPLOAD_WINDOW_SECONDS,
    )

    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)

    # Read up to MAX_UPLOAD_BYTES + 1 to enforce cap without exhausting memory
    raw = await file.read(settings.MAX_UPLOAD_BYTES + 1)
    canonical_mime, ext = validate_receipt_bytes(raw, settings.MAX_UPLOAD_BYTES)

    storage_key = generate_storage_key(ext)
    dest = _upload_dir() / storage_key
    dest.write_bytes(raw)

    # Clean up previous receipt file if present
    if record.receipt_storage_key:
        prev = _upload_dir() / os.path.basename(record.receipt_storage_key)
        if prev.exists():
            prev.unlink(missing_ok=True)

    record.receipt_storage_key = storage_key
    record.receipt_mime_type = canonical_mime
    await db.commit()
    await db.refresh(record)
    return WarrantyResponse.model_validate(record)


@router.get("/{warranty_id}/receipt")
async def download_receipt(
    warranty_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)
    if not record.receipt_storage_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No receipt attached.")

    target = _upload_dir() / os.path.basename(record.receipt_storage_key)
    if not target.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receipt file not found.")
    return FileResponse(
        path=target,
        media_type=record.receipt_mime_type or "application/octet-stream",
        filename=record.receipt_storage_key,
    )


@router.get("/{warranty_id}/claim-pdf")
async def get_claim_pdf(
    warranty_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Warranty).where(Warranty.id == warranty_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warranty not found.")
    await assert_record_access(db, record, current_user)

    pdf_bytes = build_claim_pdf_bytes(record, current_user)
    safe_ref = str(record.id).split("-")[0]
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="clearline-claim-{safe_ref}.pdf"'
        },
    )
