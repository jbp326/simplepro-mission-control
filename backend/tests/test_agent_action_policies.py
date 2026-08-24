from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.api import agent_actions as agent_actions_api
from app.core.action_classes import (
    ACTION_CLASSES,
    AUTONOMY_LEVELS,
    get_action_class,
    is_level_allowed,
    level_rank,
)
from app.core.agent_auth import AgentAuthContext
from app.models.agent_action_policies import AgentActionPolicy
from app.models.agents import Agent
from app.schemas.agent_policies import ActionRequestCreate
from app.services import agent_policies as policy_service


def _agent(*, board_id=None) -> Agent:
    return Agent(
        id=uuid4(),
        board_id=board_id,
        gateway_id=uuid4(),
        name="Finance Bot",
        provider="xai",
        model_name="grok-4",
    )


def _policy(agent: Agent, action_class: str, level: str) -> AgentActionPolicy:
    return AgentActionPolicy(
        agent_id=agent.id,
        action_class=action_class,
        autonomy_level=level,
    )


class TestRegistry:
    def test_levels_are_ordered(self) -> None:
        ranks = [level_rank(level) for level in AUTONOMY_LEVELS]
        assert ranks == sorted(ranks)

    def test_every_class_ceiling_is_a_valid_level(self) -> None:
        for spec in ACTION_CLASSES.values():
            assert spec.ceiling in AUTONOMY_LEVELS

    def test_money_movement_can_never_be_silent(self) -> None:
        assert not is_level_allowed("money_movement", "silent")
        assert is_level_allowed("money_movement", "auto")

    def test_external_send_capped_at_auto(self) -> None:
        assert not is_level_allowed("external_send", "silent")

    def test_fab_release_requires_human_decision(self) -> None:
        assert not is_level_allowed("fab_release", "auto")
        assert is_level_allowed("fab_release", "propose")

    def test_unknown_class_raises(self) -> None:
        with pytest.raises(ValueError):
            get_action_class("world_domination")


class TestDecide:
    def test_manual_blocks(self) -> None:
        assert policy_service.decide("manual") == policy_service.MANUAL_REQUIRED

    def test_propose_routes_to_queue(self) -> None:
        assert policy_service.decide("propose") == policy_service.PROPOSE

    def test_auto_and_silent_execute(self) -> None:
        assert policy_service.decide("auto") == policy_service.EXECUTE
        assert policy_service.decide("silent") == policy_service.EXECUTE

    def test_unknown_level_raises(self) -> None:
        with pytest.raises(ValueError):
            policy_service.decide("yolo")


class TestTrackRecord:
    @pytest.mark.asyncio
    async def test_resolution_ignores_non_governed_action_types(self) -> None:
        from app.models.approvals import Approval

        approval = Approval(
            board_id=uuid4(),
            agent_id=uuid4(),
            action_type="legacy_custom_action",
            confidence=50.0,
            status="approved",
        )
        # Must be a no-op: no session access should happen for unknown classes.
        await policy_service.record_approval_resolution(None, approval)  # type: ignore[arg-type]

    @pytest.mark.asyncio
    async def test_resolution_ignores_human_initiated_approvals(self) -> None:
        from app.models.approvals import Approval

        approval = Approval(
            board_id=uuid4(),
            agent_id=None,
            action_type="money_movement",
            confidence=50.0,
            status="approved",
        )
        await policy_service.record_approval_resolution(None, approval)  # type: ignore[arg-type]


class TestRequestActionEndpoint:
    @pytest.mark.asyncio
    async def test_unknown_action_class_is_422(self, monkeypatch) -> None:
        agent = _agent()
        ctx = AgentAuthContext(actor_type="agent", agent=agent)
        with pytest.raises(HTTPException) as excinfo:
            await agent_actions_api.request_action(
                payload=ActionRequestCreate(
                    action_class="world_domination",
                    summary="definitely fine",
                ),
                session=None,  # type: ignore[arg-type]
                agent_ctx=ctx,
            )
        assert excinfo.value.status_code == 422

    @pytest.mark.asyncio
    async def test_manual_level_returns_manual_required(self, monkeypatch) -> None:
        agent = _agent()
        ctx = AgentAuthContext(actor_type="agent", agent=agent)
        policy = _policy(agent, "money_movement", "manual")

        async def fake_get_policy(session, agent_id, action_class):
            return policy

        monkeypatch.setattr(policy_service, "get_policy", fake_get_policy)
        result = await agent_actions_api.request_action(
            payload=ActionRequestCreate(
                action_class="money_movement",
                summary="Pay vendor invoice",
            ),
            session=None,  # type: ignore[arg-type]
            agent_ctx=ctx,
        )
        assert result.decision == policy_service.MANUAL_REQUIRED
        assert result.ceiling == "auto"

    @pytest.mark.asyncio
    async def test_auto_level_executes_and_counts(self, monkeypatch) -> None:
        agent = _agent()
        ctx = AgentAuthContext(actor_type="agent", agent=agent)
        policy = _policy(agent, "doc_filing", "auto")
        recorded: list[AgentActionPolicy] = []

        async def fake_get_policy(session, agent_id, action_class):
            return policy

        async def fake_record(session, target):
            recorded.append(target)

        monkeypatch.setattr(policy_service, "get_policy", fake_get_policy)
        monkeypatch.setattr(policy_service, "record_auto_execution", fake_record)
        result = await agent_actions_api.request_action(
            payload=ActionRequestCreate(
                action_class="doc_filing",
                summary="File mill certs",
            ),
            session=None,  # type: ignore[arg-type]
            agent_ctx=ctx,
        )
        assert result.decision == policy_service.EXECUTE
        assert recorded == [policy]

    @pytest.mark.asyncio
    async def test_propose_without_board_is_409(self, monkeypatch) -> None:
        agent = _agent(board_id=None)
        ctx = AgentAuthContext(actor_type="agent", agent=agent)
        policy = _policy(agent, "external_send", "propose")

        async def fake_get_policy(session, agent_id, action_class):
            return policy

        monkeypatch.setattr(policy_service, "get_policy", fake_get_policy)
        with pytest.raises(HTTPException) as excinfo:
            await agent_actions_api.request_action(
                payload=ActionRequestCreate(
                    action_class="external_send",
                    summary="Send client update",
                ),
                session=None,  # type: ignore[arg-type]
                agent_ctx=ctx,
            )
        assert excinfo.value.status_code == 409
