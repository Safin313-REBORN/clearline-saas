"""add index on subscriptions.trial_end_date

Revision ID: 0003_index_trial_end_date
Revises: 0002_receipts_and_index_cleanup
Create Date: 2026-12-30
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003_index_trial_end_date"
down_revision: str | None = "0002_receipts_and_index_cleanup"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index("ix_subscriptions_trial_end_date", "subscriptions", ["trial_end_date"])


def downgrade() -> None:
    op.drop_index("ix_subscriptions_trial_end_date", table_name="subscriptions")
