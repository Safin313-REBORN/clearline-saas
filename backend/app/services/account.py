from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, Warranty
from app.storage import delete_external_receipt_object


async def delete_user_account(db: AsyncSession, user: User) -> None:
    """Delete user and all owned records atomically (ON DELETE CASCADE), then remove external receipts."""
    war_res = await db.execute(
        select(Warranty.receipt_storage_key).where(
            Warranty.owner_id == user.id,
            Warranty.receipt_storage_key.is_not(None),
        )
    )
    external_keys = [k for k in war_res.scalars().all() if k]

    # Single atomic DELETE scoped strictly to current user's id; Postgres ON DELETE CASCADE
    # removes households, subscriptions, warranties, receipt_blobs, documents, alert_logs, and refresh_tokens.
    await db.execute(delete(User).where(User.id == user.id))
    await db.commit()

    # Clean up any S3 / dev-local receipt objects only after the DB transaction commits.
    for key in external_keys:
        await delete_external_receipt_object(key)
