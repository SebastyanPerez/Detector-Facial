"""add manual attendance and justification fields

Revision ID: b2c1d4e5f6a7
Revises: a8f4c219d03b
Create Date: 2026-12-17 13:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2c1d4e5f6a7"
down_revision: Union[str, Sequence[str], None] = "a8f4c219d03b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add manual punch / absence justification audit columns to attendance."""
    op.add_column(
        "attendance",
        sa.Column(
            "is_manual",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column("attendance", sa.Column("reason", sa.String(), nullable=True))
    op.add_column("attendance", sa.Column("created_by", sa.String(), nullable=True))


def downgrade() -> None:
    """Remove manual punch / absence justification columns from attendance."""
    op.drop_column("attendance", "created_by")
    op.drop_column("attendance", "reason")
    op.drop_column("attendance", "is_manual")
