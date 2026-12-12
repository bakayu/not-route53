"""Add workspace-owned hosted zones and private VPC associations."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "hosted_zones",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column(
            "workspace_id",
            sa.String(),
            sa.ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=254), nullable=False),
        sa.Column("description", sa.String(length=256), nullable=False),
        sa.Column("zone_type", sa.String(), nullable=False),
        sa.Column("created_at", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "zone_type in ('public', 'private')", name="ck_hosted_zones_type"
        ),
    )
    op.create_index("ix_hosted_zones_workspace_id", "hosted_zones", ["workspace_id"])
    op.create_table(
        "zone_vpc_associations",
        sa.Column(
            "zone_id",
            sa.String(),
            sa.ForeignKey("hosted_zones.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("vpc_id", sa.String(), primary_key=True),
    )


def downgrade() -> None:
    op.drop_table("zone_vpc_associations")
    op.drop_table("hosted_zones")
