"""Agent-facing endpoints for governed action requests.

External agent runtimes (any vendor) call these with their agent token to ask
"may I do this?" before performing a governed action. The server answers from
the agent's autonomy policy:

- execute: proceed now; the run is counted on the track record.
- propose: a pending approval was created for the human queue.
- manual_required: the agent may not initiate this action class.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.action_classes import get_action_class
from app.core.agent_auth import AgentAuthContext, get_agent_auth_context
from app.db.session import get_session
from app.models.approvals import Approval
from app.schemas.agent_policies import (
    ActionRequestCreate,
    ActionRequestResult,
    AgentActionPolicyRead,
)
from app.services import agent_policies as policy_service
from app.services.approval_task_links import replace_approval_task_links

if TYPE_CHECKING:
    from sqlmodel.ext.asyncio.session import AsyncSession

router = APIRouter(prefix="/agent/actions", tags=["agent"])

SESSION_DEP = Depends(get_session)
AGENT_CTX_DEP = Depends(get_agent_auth_context)


@router.get(
    "/policies",
    response_model=list[AgentActionPolicyRead],
    summary="List my autonomy policies",
    description="Return the calling agent's autonomy level and ceiling per action class.",
)
async def list_my_policies(
    session: AsyncSession = SESSION_DEP,
    agent_ctx: AgentAuthContext = AGENT_CTX_DEP,
) -> list[AgentActionPolicyRead]:
    policies = await policy_service.list_policies(session, agent_ctx.agent.id)
    return [
        AgentActionPolicyRead(**policy_service.policy_read_fields(policy)) for policy in policies
    ]


@router.post(
    "/requests",
    response_model=ActionRequestResult,
    status_code=status.HTTP_200_OK,
    summary="Request a governed action",
    description=(
        "Ask whether the calling agent may perform an action of the given class. "
        "Depending on the agent's earned autonomy the request executes, becomes a "
        "pending approval, or is refused as manual-only."
    ),
)
async def request_action(
    payload: ActionRequestCreate,
    session: AsyncSession = SESSION_DEP,
    agent_ctx: AgentAuthContext = AGENT_CTX_DEP,
) -> ActionRequestResult:
    agent = agent_ctx.agent
    try:
        spec = get_action_class(payload.action_class)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    policy = await policy_service.get_policy(session, agent.id, payload.action_class)
    decision = policy_service.decide(policy.autonomy_level)

    if decision == policy_service.EXECUTE:
        await policy_service.record_auto_execution(session, policy)
        return ActionRequestResult(
            decision=decision,
            action_class=payload.action_class,
            autonomy_level=policy.autonomy_level,
            ceiling=spec.ceiling,
        )

    if decision == policy_service.PROPOSE:
        if agent.board_id is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="agent has no board; proposals require a board-scoped agent",
            )
        approval_payload: dict[str, object] = {"summary": payload.summary}
        if payload.payload:
            approval_payload.update(payload.payload)
        approval = Approval(
            board_id=agent.board_id,
            task_id=payload.task_id,
            agent_id=agent.id,
            action_type=payload.action_class,
            payload=approval_payload,
            confidence=payload.confidence,
            status="pending",
        )
        session.add(approval)
        await session.flush()
        if payload.task_id is not None:
            await replace_approval_task_links(
                session,
                approval_id=approval.id,
                task_ids=[payload.task_id],
            )
        await session.commit()
        await session.refresh(approval)
        return ActionRequestResult(
            decision=decision,
            action_class=payload.action_class,
            autonomy_level=policy.autonomy_level,
            ceiling=spec.ceiling,
            approval_id=approval.id,
        )

    return ActionRequestResult(
        decision=policy_service.MANUAL_REQUIRED,
        action_class=payload.action_class,
        autonomy_level=policy.autonomy_level,
        ceiling=spec.ceiling,
    )
