from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, Warranty
from app.storage import delete_receipt


async def delete_user_account(db: AsyncSession, user: User) -> None:
    """Remove all stored receipts owned by the user, then cascade-delete the user."""
    war_res = await db.execute(
        select(Warranty.id, Warranty.receipt_storage_key).where(
            Warranty.owner_id == user.id,
            Warranty.receipt_storage_key.is_not(None),
        )
    )
    for war_id, key in war_res.all():
        await delete_receipt(db, war_id, key)

    await db.delete(user)
    await db.commit()
