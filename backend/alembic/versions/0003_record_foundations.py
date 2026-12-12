"""Add record sets, backfill apex defaults, and store zone metadata."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "hosted_zones",
        sa.Column(
            "tier",
            sa.String(),
            sa.CheckConstraint(
                "tier IN ('standard', 'advanced')", name="ck_hosted_zones_tier"
            ),
            server_default="standard",
            nullable=False,
        ),
    )
    op.add_column(
        "hosted_zones",
        sa.Column("tags", sa.JSON(), server_default="{}", nullable=False),
    )
    op.create_table(
        "dns_record_sets",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column(
            "zone_id",
            sa.String(),
            sa.ForeignKey("hosted_zones.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=254), nullable=False),
        sa.Column("record_type", sa.String(), nullable=False),
        sa.Column("ttl", sa.Integer(), nullable=False),
        sa.Column("values", sa.JSON(), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.Integer(), nullable=False),
        sa.UniqueConstraint(
            "zone_id", "name", "record_type", name="uq_dns_record_sets_rrset"
        ),
        sa.CheckConstraint(
            "ttl BETWEEN 0 AND 2147483647", name="ck_dns_record_sets_ttl"
        ),
        sa.CheckConstraint(
            "record_type IN ('A', 'AAAA', 'CAA', 'CNAME', 'MX', 'NS', 'PTR', 'SOA', 'SRV', 'TXT', 'SPF', 'NAPTR', 'HTTPS', 'SVCB')",
            name="ck_dns_record_sets_type",
        ),
        sa.CheckConstraint(
            "(is_default = 1 AND record_type IN ('NS', 'SOA')) OR "
            "(is_default = 0 AND record_type <> 'SOA')",
            name="ck_dns_record_sets_default",
        ),
    )
    # Keep migration fixtures independent of application code.
    op.execute(
        """
        INSERT INTO dns_record_sets
            (id, zone_id, name, record_type, ttl, "values", is_default, created_at, updated_at)
        SELECT lower(hex(randomblob(16))), id, name, 'NS', 172800,
               '["ns1.example.net.","ns2.example.net."]', 1, unixepoch(), unixepoch()
        FROM hosted_zones
        """
    )
    op.execute(
        """
        INSERT INTO dns_record_sets
            (id, zone_id, name, record_type, ttl, "values", is_default, created_at, updated_at)
        SELECT lower(hex(randomblob(16))), id, name, 'SOA', 900,
               '["ns1.example.net. hostmaster.example.net. 1 7200 900 1209600 86400"]',
               1, unixepoch(), unixepoch()
        FROM hosted_zones
        """
    )


def downgrade() -> None:
    op.drop_table("dns_record_sets")
    op.drop_column("hosted_zones", "tags")
    op.drop_column("hosted_zones", "tier")
