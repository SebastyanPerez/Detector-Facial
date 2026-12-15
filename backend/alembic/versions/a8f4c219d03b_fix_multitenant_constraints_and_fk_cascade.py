"""fix multitenant constraints and fk cascade

Revision ID: a8f4c219d03b
Revises: 63b767d8926a
Create Date: 2026-12-14 19:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "a8f4c219d03b"
down_revision: Union[str, Sequence[str], None] = "63b767d8926a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Scope user email/name uniqueness per tenant and ensure CASCADE on attendance.user_id."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    existing_uqs = {
        uq["name"]: uq["column_names"]
        for uq in inspector.get_unique_constraints("users")
        if uq.get("name")
    }
    existing_idxs = {
        idx["name"]: idx
        for idx in inspector.get_indexes("users")
        if idx.get("name")
    }

    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("users") as batch_op:
            for uq_name, cols in existing_uqs.items():
                if cols == ["email"]:
                    batch_op.drop_constraint(uq_name, type_="unique")
            if "ix_users_email" in existing_idxs and existing_idxs["ix_users_email"].get("unique"):
                batch_op.drop_index("ix_users_email")
                batch_op.create_index("ix_users_email", ["email"], unique=False)
            if "uq_users_owner_email" not in existing_uqs:
                batch_op.create_unique_constraint(
                    "uq_users_owner_email", ["owner_id", "email"]
                )
            if "uq_users_owner_name" not in existing_uqs:
                batch_op.create_unique_constraint(
                    "uq_users_owner_name", ["owner_id", "name"]
                )
    else:
        for uq_name, cols in existing_uqs.items():
            if cols == ["email"]:
                op.drop_constraint(uq_name, "users", type_="unique")
        if "ix_users_email" in existing_idxs and existing_idxs["ix_users_email"].get("unique"):
            op.drop_index("ix_users_email", table_name="users")
            op.create_index("ix_users_email", "users", ["email"], unique=False)

        if "uq_users_owner_email" not in existing_uqs:
            op.create_unique_constraint(
                "uq_users_owner_email", "users", ["owner_id", "email"]
            )
        if "uq_users_owner_name" not in existing_uqs:
            op.create_unique_constraint(
                "uq_users_owner_name", "users", ["owner_id", "name"]
            )

        for fk in inspector.get_foreign_keys("attendance"):
            if fk.get("constrained_columns") == ["user_id"]:
                ondelete = (fk.get("options") or {}).get("ondelete", "")
                if str(ondelete).upper() != "CASCADE" and fk.get("name"):
                    op.drop_constraint(fk["name"], "attendance", type_="foreignkey")
                    op.create_foreign_key(
                        fk["name"],
                        "attendance",
                        "users",
                        ["user_id"],
                        ["id"],
                        ondelete="CASCADE",
                    )


def downgrade() -> None:
    """Revert tenant-scoped unique constraints back to global email constraint."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_uqs = {
        uq["name"]
        for uq in inspector.get_unique_constraints("users")
        if uq.get("name")
    }

    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("users") as batch_op:
            if "uq_users_owner_name" in existing_uqs:
                batch_op.drop_constraint("uq_users_owner_name", type_="unique")
            if "uq_users_owner_email" in existing_uqs:
                batch_op.drop_constraint("uq_users_owner_email", type_="unique")
            batch_op.create_unique_constraint("users_email_key", ["email"])
    else:
        if "uq_users_owner_name" in existing_uqs:
            op.drop_constraint("uq_users_owner_name", "users", type_="unique")
        if "uq_users_owner_email" in existing_uqs:
            op.drop_constraint("uq_users_owner_email", "users", type_="unique")
        op.create_unique_constraint("users_email_key", "users", ["email"])
