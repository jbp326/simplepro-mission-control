"""Autonomy-policy engine for governed agent actions.

Decisions:
- ``manual``  -> the agent may not initiate this class at all ("manual_required").
- ``propose`` -> the action becomes a pending approval (the "Needs you" queue).
- ``auto`` / ``silent`` -> the agent may execute immediately; the run is counted.

Track record: when an approval created for a governed action class is resolved,
the outcome is recorded on the policy so promotion decisions can be data-driven.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlmodel import col, select

from app.core.action_classes import (
    ACTION_CLASSES,
    DEFAULT_AUTONOMY_LEVEL,
    get_action_class,
    is_level_allowed,
    level_rank,
)
from app.core.time import utcnow
from app.models.agent_action_policies import AgentActionPolicy

if TYPE_CHECKING:
    from uuid import UUID

    from sqlmodel.ext.asyncio.session import AsyncSession

    from app.models.approvals import Approval

EXECUTE = "execute"
PROPOSE = "propose"
MANUAL_REQUIRED = "manual_required"


def policy_read_fields(policy: AgentActionPolicy) -> dict[str, object]:
    """Serializable fields for a policy read model, including class metadata."""
    spec = get_action_class(policy.action_class)
    return {
        "action_class": policy.action_class,
        "label": spec.label,
        "description": spec.description,
        "autonomy_level": policy.autonomy_level,
        "ceiling": spec.ceiling,
        "approved_count": policy.approved_count,
        "rejected_count": policy.rejected_count,
        "auto_count": policy.auto_count,
        "last_decided_at": policy.last_decided_at,
    }


def decide(autonomy_level: str) -> str:
    """Map a policy level to a request decision."""
    rank = level_rank(autonomy_level)
    if rank >= level_rank("auto"):
        return EXECUTE
    if rank == level_rank("propose"):
        return PROPOSE
    return MANUAL_REQUIRED


async def list_policies(
    session: AsyncSession,
    agent_id: UUID,
) -> list[AgentActionPolicy]:
    """Return the agent's policies, creating defaults for missing classes."""
    existing = list(
        await session.exec(
            select(AgentActionPolicy).where(
                col(AgentActionPolicy.agent_id) == agent_id,
            ),
        ),
    )
    by_class = {policy.action_class: policy for policy in existing}
    created = False
    for key in ACTION_CLASSES:
        if key not in by_class:
            policy = AgentActionPolicy(
                agent_id=agent_id,
                action_class=key,
                autonomy_level=DEFAULT_AUTONOMY_LEVEL,
            )
            session.add(policy)
            by_class[key] = policy
            created = True
    if created:
        await session.commit()
        for policy in by_class.values():
            await session.refresh(policy)
    return [by_class[key] for key in ACTION_CLASSES]


async def get_policy(
    session: AsyncSession,
    agent_id: UUID,
    action_class: str,
) -> AgentActionPolicy:
    """Return one policy row, creating the default if missing.

    Raises ValueError for an unknown action class.
    """
    get_action_class(action_class)
    policy = (
        await session.exec(
            select(AgentActionPolicy)
            .where(col(AgentActionPolicy.agent_id) == agent_id)
            .where(col(AgentActionPolicy.action_class) == action_class),
        )
    ).first()
    if policy is None:
        policy = AgentActionPolicy(
            agent_id=agent_id,
            action_class=action_class,
            autonomy_level=DEFAULT_AUTONOMY_LEVEL,
        )
        session.add(policy)
        await session.commit()
        await session.refresh(policy)
    return policy


async def set_policy_level(
    session: AsyncSession,
    agent_id: UUID,
    action_class: str,
    autonomy_level: str,
) -> AgentActionPolicy:
    """Set a policy level, enforcing the class ceiling.

    Raises ValueError for unknown class/level or a level above the ceiling.
    """
    if not is_level_allowed(action_class, autonomy_level):
        spec = get_action_class(action_class)
        raise ValueError(
            f"{autonomy_level} exceeds the {spec.ceiling} ceiling for {action_class}",
        )
    policy = await get_policy(session, agent_id, action_class)
    policy.autonomy_level = autonomy_level
    policy.updated_at = utcnow()
    session.add(policy)
    await session.commit()
    await session.refresh(policy)
    return policy


async def record_auto_execution(
    session: AsyncSession,
    policy: AgentActionPolicy,
) -> None:
    """Count an auto/silent execution on the policy's track record."""
    policy.auto_count += 1
    policy.last_decided_at = utcnow()
    policy.updated_at = utcnow()
    session.add(policy)
    await session.commit()


async def record_approval_resolution(
    session: AsyncSession,
    approval: Approval,
) -> None:
    """Record an approval outcome on the matching policy, if any.

    Only approvals attributed to an agent whose action_type is a governed
    action class contribute to the track record. Unknown types are ignored.
    """
    if approval.agent_id is None:
        return
    if approval.action_type not in ACTION_CLASSES:
        return
    if approval.status not in {"approved", "rejected"}:
        return
    policy = await get_policy(session, approval.agent_id, approval.action_type)
    if approval.status == "approved":
        policy.approved_count += 1
    else:
        policy.rejected_count += 1
    policy.last_decided_at = utcnow()
    policy.updated_at = utcnow()
    session.add(policy)
    await session.commit()
