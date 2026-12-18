"""add user pin_hash for backup attendance

Revision ID: c3d4e5f6a7b8
Revises: b2c1d4e5f6a7
Create Date: 2026-12-17 20:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, Sequence[str], None] = "b2c1d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add salted pin_hash column to users for backup PIN check-in/out."""
    op.add_column("users", sa.Column("pin_hash", sa.String(), nullable=True))


def downgrade() -> None:
    """Remove pin_hash column from users."""
    op.drop_column("users", "pin_hash")
