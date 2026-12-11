"""add employee fields and attendance tracking

Revision ID: 63b767d8926a
Revises:
Create Date: 2026-12-11 17:26:12.910530

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "63b767d8926a"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Apply employee metadata fields and daily attendance tracking columns."""
    op.add_column("users", sa.Column("department_id", sa.String(), nullable=True))
    op.add_column("users", sa.Column("phone", sa.String(), nullable=True))
    op.create_index("ix_users_department_id", "users", ["department_id"], unique=False)
    op.create_foreign_key(
        "fk_users_department_id",
        "users",
        "departments",
        ["department_id"],
        ["id"],
        ondelete="SET NULL",
    )

    op.add_column(
        "attendance",
        sa.Column(
            "event_type",
            sa.String(),
            nullable=False,
            server_default="CHECK_IN",
        ),
    )
    op.add_column(
        "attendance",
        sa.Column("punctuality_status", sa.String(), nullable=True),
    )
    op.add_column(
        "attendance",
        sa.Column(
            "late_minutes",
            sa.Integer(),
            nullable=False,
            server_default="0",
        ),
    )
    op.add_column(
        "attendance",
        sa.Column("worked_hours", sa.Float(), nullable=True),
    )
    op.create_index("ix_attendance_timestamp", "attendance", ["timestamp"], unique=False)


def downgrade() -> None:
    """Revert employee metadata fields and daily attendance tracking columns."""
    op.drop_index("ix_attendance_timestamp", table_name="attendance")
    op.drop_column("attendance", "worked_hours")
    op.drop_column("attendance", "late_minutes")
    op.drop_column("attendance", "punctuality_status")
    op.drop_column("attendance", "event_type")

    op.drop_constraint("fk_users_department_id", "users", type_="foreignkey")
    op.drop_index("ix_users_department_id", table_name="users")
    op.drop_column("users", "phone")
    op.drop_column("users", "department_id")
