"""Per-agent autonomy policy for governed action classes."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import UniqueConstraint
from sqlmodel import Field

from app.core.action_classes import DEFAULT_AUTONOMY_LEVEL
from app.core.time import utcnow
from app.models.base import QueryModel

RUNTIME_ANNOTATION_TYPES = (datetime,)


class AgentActionPolicy(QueryModel, table=True):
    """Earned autonomy level and track record for one agent + action class."""

    __tablename__ = "agent_action_policies"  # pyright: ignore[reportAssignmentType]
    __table_args__ = (UniqueConstraint("agent_id", "action_class", name="uq_agent_action_policy"),)

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    agent_id: UUID = Field(foreign_key="agents.id", index=True)
    action_class: str = Field(index=True)
    autonomy_level: str = Field(default=DEFAULT_AUTONOMY_LEVEL)
    approved_count: int = Field(default=0)
    rejected_count: int = Field(default=0)
    auto_count: int = Field(default=0)
    last_decided_at: datetime | None = Field(default=None)
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
