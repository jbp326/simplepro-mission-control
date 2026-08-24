"""Schemas for agent autonomy policies and governed action requests."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import Field
from sqlmodel import SQLModel

_RUNTIME_TYPE_REFERENCES = (datetime, UUID)


class AgentActionPolicyRead(SQLModel):
    """One agent's autonomy policy for one action class."""

    action_class: str = Field(description="Governed action class key.")
    label: str = Field(description="Human-readable class label.")
    description: str = Field(description="What this class covers.")
    autonomy_level: str = Field(
        description="Current level: manual, propose, auto, or silent.",
    )
    ceiling: str = Field(
        description="Hard maximum level for this class; policy can never exceed it.",
    )
    approved_count: int = Field(description="Approvals of this class approved unchanged.")
    rejected_count: int = Field(description="Approvals of this class rejected.")
    auto_count: int = Field(description="Auto/silent executions recorded.")
    last_decided_at: datetime | None = Field(
        default=None,
        description="Timestamp of the most recent decision or execution.",
    )


class AgentActionPolicyUpdate(SQLModel):
    """Payload to change one policy's autonomy level."""

    autonomy_level: str = Field(
        description="Target level: manual, propose, auto, or silent (ceiling permitting).",
    )


class ActionRequestCreate(SQLModel):
    """Agent request to perform a governed action."""

    action_class: str = Field(description="Governed action class key.")
    summary: str = Field(
        description="One-line human-readable description of the intended action.",
        min_length=1,
        max_length=500,
    )
    task_id: UUID | None = Field(
        default=None,
        description="Task this action relates to, when applicable.",
    )
    confidence: float = Field(
        default=50.0,
        ge=0,
        le=100,
        description="Agent's confidence in the drafted action.",
    )
    payload: dict[str, Any] | None = Field(
        default=None,
        description="Structured action details, stored on the approval when proposed.",
    )


class ActionRequestResult(SQLModel):
    """Decision returned for a governed action request."""

    decision: str = Field(
        description="execute (proceed now), propose (approval created), or manual_required (a human must initiate).",
    )
    action_class: str = Field(description="Echo of the requested class.")
    autonomy_level: str = Field(description="Policy level that produced the decision.")
    ceiling: str = Field(description="Hard ceiling for this class.")
    approval_id: UUID | None = Field(
        default=None,
        description="Pending approval id when decision is propose.",
    )
