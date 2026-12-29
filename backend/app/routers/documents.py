import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.deps import (
    assert_record_access,
    enforce_plan_item_limit,
    get_current_user,
    get_user_household_ids,
    scope_filter,
)
from app.models import Document, User
from app.schemas import (
    DocumentCreate,
    DocumentResponse,
    DocumentUpdate,
    PaginatedDocumentsResponse,
)

router = APIRouter(prefix="/api/v1/documents", tags=["Documents"])


@router.get("", response_model=PaginatedDocumentsResponse)
async def list_documents(
    search: str | None = Query(default=None, max_length=120),
    doc_type: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    household_ids = await get_user_household_ids(db, current_user.id)
    base_filter = [scope_filter(Document, current_user.id, household_ids)]

    if doc_type:
        base_filter.append(Document.doc_type == doc_type)
    if search and search.strip():
        like = f"%{search.strip()}%"
        base_filter.append(
            or_(
                Document.doc_title.ilike(like),
                Document.issuer.ilike(like),
                Document.identifier_masked.ilike(like),
            )
        )

    total = await db.scalar(select(func.count(Document.id)).where(*base_filter))
    result = await db.execute(
        select(Document)
        .where(*base_filter)
        .order_by(Document.expiry_date.asc(), Document.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    items = [DocumentResponse.model_validate(r) for r in result.scalars().all()]
    return PaginatedDocumentsResponse(
        items=items, total=int(total or 0), limit=limit, offset=offset
    )


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def create_document(
    payload: DocumentCreate,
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

    record = Document(
        owner_id=current_user.id,
        household_id=payload.household_id,
        doc_title=payload.doc_title.strip(),
        doc_type=payload.doc_type,
        issuer=payload.issuer.strip(),
        identifier_masked=payload.identifier_masked.strip(),
        expiry_date=payload.expiry_date,
        renewal_url=payload.renewal_url,
        alert_days_before=sorted({int(d) for d in payload.alert_days_before if d >= 0}, reverse=True)
        or [30, 7, 1],
        notes=payload.notes,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return DocumentResponse.model_validate(record)


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Document).where(Document.id == document_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    await assert_record_access(db, record, current_user)
    return DocumentResponse.model_validate(record)


@router.patch("/{document_id}", response_model=DocumentResponse)
async def update_document(
    document_id: uuid.UUID,
    payload: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Document).where(Document.id == document_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    await assert_record_access(db, record, current_user)

    updates = payload.model_dump(exclude_unset=True)
    if "alert_days_before" in updates and updates["alert_days_before"] is not None:
        updates["alert_days_before"] = sorted(
            {int(d) for d in updates["alert_days_before"] if d >= 0}, reverse=True
        )
    for key, val in updates.items():
        setattr(record, key, val)

    await db.commit()
    await db.refresh(record)
    return DocumentResponse.model_validate(record)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Document).where(Document.id == document_id))
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    await assert_record_access(db, record, current_user)
    await db.delete(record)
    await db.commit()
