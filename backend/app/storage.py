import asyncio
import os
import uuid
from pathlib import Path
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import ReceiptBlob

_s3_client: Any | None = None


def _get_s3_client() -> Any:
    global _s3_client
    if _s3_client is None:
        import boto3

        settings = get_settings()
        _s3_client = boto3.client(
            "s3",
            endpoint_url=settings.S3_ENDPOINT_URL or None,
            aws_access_key_id=settings.S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
            region_name=settings.S3_REGION or "auto",
        )
    return _s3_client


def _local_upload_dir() -> Path:
    settings = get_settings()
    base = Path(settings.UPLOAD_DIR).resolve()
    base.mkdir(parents=True, exist_ok=True)
    return base


async def put_receipt(
    db: AsyncSession,
    warranty_id: uuid.UUID,
    storage_key: str,
    content_type: str,
    data: bytes,
    previous_storage_key: str | None = None,
) -> None:
    """Persist receipt bytes using the configured durable storage backend."""
    settings = get_settings()
    backend = settings.effective_storage_backend
    safe_key = os.path.basename(storage_key)

    if backend == "s3":
        client = _get_s3_client()
        await asyncio.to_thread(
            client.put_object,
            Bucket=settings.S3_BUCKET,
            Key=f"receipts/{safe_key}",
            Body=data,
            ContentType=content_type,
        )
        if previous_storage_key:
            prev_safe = os.path.basename(previous_storage_key)
            await asyncio.to_thread(
                client.delete_object,
                Bucket=settings.S3_BUCKET,
                Key=f"receipts/{prev_safe}",
            )
        return

    if backend == "db":
        existing = (
            await db.execute(select(ReceiptBlob).where(ReceiptBlob.warranty_id == warranty_id))
        ).scalar_one_or_none()
        if existing is None:
            db.add(
                ReceiptBlob(
                    warranty_id=warranty_id,
                    storage_key=safe_key,
                    content_type=content_type,
                    byte_size=len(data),
                    data=data,
                )
            )
        else:
            existing.storage_key = safe_key
            existing.content_type = content_type
            existing.byte_size = len(data)
            existing.data = data
        return

    if settings.is_production:
        raise RuntimeError("Local ephemeral receipt storage is forbidden in production.")
    dest = _local_upload_dir() / safe_key
    dest.write_bytes(data)
    if previous_storage_key:
        prev = _local_upload_dir() / os.path.basename(previous_storage_key)
        if prev.exists():
            prev.unlink(missing_ok=True)


async def get_receipt(
    db: AsyncSession,
    warranty_id: uuid.UUID,
    storage_key: str,
    fallback_mime: str | None = None,
) -> tuple[bytes, str] | None:
    """Retrieve (data, content_type) for a warranty receipt, or None if missing."""
    settings = get_settings()
    backend = settings.effective_storage_backend
    safe_key = os.path.basename(storage_key)

    if backend == "s3":
        client = _get_s3_client()
        try:

            def _fetch() -> tuple[bytes, str]:
                obj = client.get_object(Bucket=settings.S3_BUCKET, Key=f"receipts/{safe_key}")
                body = obj["Body"].read()
                ctype = obj.get("ContentType") or fallback_mime or "application/octet-stream"
                return body, ctype

            return await asyncio.to_thread(_fetch)
        except Exception:
            return None

    if backend == "db":
        blob = (
            await db.execute(select(ReceiptBlob).where(ReceiptBlob.warranty_id == warranty_id))
        ).scalar_one_or_none()
        if blob is None:
            return None
        return bytes(blob.data), blob.content_type

    if settings.is_production:
        raise RuntimeError("Local ephemeral receipt storage is forbidden in production.")
    target = _local_upload_dir() / safe_key
    if not target.exists():
        return None
    return target.read_bytes(), fallback_mime or "application/octet-stream"


async def delete_external_receipt_object(storage_key: str | None) -> None:
    """Delete an external receipt object (S3 or dev local disk) after DB commit."""
    if not storage_key:
        return
    settings = get_settings()
    backend = settings.effective_storage_backend
    safe_key = os.path.basename(storage_key)

    if backend == "s3":
        client = _get_s3_client()
        await asyncio.to_thread(
            client.delete_object,
            Bucket=settings.S3_BUCKET,
            Key=f"receipts/{safe_key}",
        )
        return

    if backend == "db":
        return

    if settings.is_production:
        raise RuntimeError("Local ephemeral receipt storage is forbidden in production.")
    target = _local_upload_dir() / safe_key
    if target.exists():
        target.unlink(missing_ok=True)


async def delete_receipt(
    db: AsyncSession,
    warranty_id: uuid.UUID,
    storage_key: str | None,
) -> None:
    """Delete a stored receipt object across the active backend."""
    if not storage_key:
        return
    settings = get_settings()
    backend = settings.effective_storage_backend

    if backend == "db":
        await db.execute(delete(ReceiptBlob).where(ReceiptBlob.warranty_id == warranty_id))
        return

    await delete_external_receipt_object(storage_key)
