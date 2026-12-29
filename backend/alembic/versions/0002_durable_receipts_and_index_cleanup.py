"""add durable receipt_blobs table and drop duplicate refresh_tokens index

Revision ID: 0002_durable_receipts_and_index_cleanup
Revises: 0001_initial_schema
Create Date: 2026-12-29
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002_receipts_and_index_cleanup"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "receipt_blobs",
        sa.Column(
            "warranty_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("warranties.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
        sa.Column("storage_key", sa.String(length=255), nullable=False, unique=True),
        sa.Column("content_type", sa.String(length=64), nullable=False),
        sa.Column("byte_size", sa.Integer(), nullable=False),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    # Remove duplicate unique B-tree index; keep unique constraint refresh_tokens_token_hash_key.
    op.execute("DROP INDEX IF EXISTS ix_refresh_tokens_token_hash")


def downgrade() -> None:
    op.create_index(
        "ix_refresh_tokens_token_hash", "refresh_tokens", ["token_hash"], unique=True
    )
    op.drop_table("receipt_blobs")
