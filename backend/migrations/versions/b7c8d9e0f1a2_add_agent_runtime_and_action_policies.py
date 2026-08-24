"""add agent runtime metadata and action policies

Revision ID: b7c8d9e0f1a2
Revises: a9b1c2d3e4f7
Create Date: 2026-08-24 12:00:00.000000

"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "b7c8d9e0f1a2"
down_revision = "a9b1c2d3e4f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("agents", sa.Column("provider", sa.String(), nullable=True))
    op.add_column("agents", sa.Column("model_name", sa.String(), nullable=True))
    op.create_index("ix_agents_provider", "agents", ["provider"])

    op.create_table(
        "agent_action_policies",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column(
            "agent_id",
            sa.Uuid(),
            sa.ForeignKey("agents.id"),
            nullable=False,
        ),
        sa.Column("action_class", sa.String(), nullable=False),
        sa.Column("autonomy_level", sa.String(), nullable=False),
        sa.Column("approved_count", sa.Integer(), nullable=False),
        sa.Column("rejected_count", sa.Integer(), nullable=False),
        sa.Column("auto_count", sa.Integer(), nullable=False),
        sa.Column("last_decided_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint("agent_id", "action_class", name="uq_agent_action_policy"),
    )
    op.create_index(
        "ix_agent_action_policies_agent_id",
        "agent_action_policies",
        ["agent_id"],
    )
    op.create_index(
        "ix_agent_action_policies_action_class",
        "agent_action_policies",
        ["action_class"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_agent_action_policies_action_class",
        table_name="agent_action_policies",
    )
    op.drop_index(
        "ix_agent_action_policies_agent_id",
        table_name="agent_action_policies",
    )
    op.drop_table("agent_action_policies")
    op.drop_index("ix_agents_provider", table_name="agents")
    op.drop_column("agents", "model_name")
    op.drop_column("agents", "provider")
