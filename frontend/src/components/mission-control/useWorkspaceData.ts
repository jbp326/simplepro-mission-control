"use client";

import { useMemo } from "react";

import { useQueries } from "@tanstack/react-query";

import { useAuth } from "@/auth/clerk";
import { useListAgentsApiV1AgentsGet } from "@/api/generated/agents/agents";
import { getListApprovalsApiV1BoardsBoardIdApprovalsGetQueryOptions } from "@/api/generated/approvals/approvals";
import { useListBoardGroupsApiV1BoardGroupsGet } from "@/api/generated/board-groups/board-groups";
import { useListBoardsApiV1BoardsGet } from "@/api/generated/boards/boards";
import { getListTasksApiV1BoardsBoardIdTasksGetQueryOptions } from "@/api/generated/tasks/tasks";
import type { AgentRead } from "@/api/generated/model/agentRead";
import type { ApprovalRead } from "@/api/generated/model/approvalRead";
import type { BoardGroupRead } from "@/api/generated/model/boardGroupRead";
import type { BoardRead } from "@/api/generated/model/boardRead";
import type { TaskRead } from "@/api/generated/model/taskRead";
import type { WorkspaceDefinition } from "@/lib/workspaces";

const REFETCH_INTERVAL = 30_000;
/** Upper bound on per-board fan-out queries so a large org cannot stampede the API. */
const MAX_BOARDS_QUERIED = 24;

export type WorkspaceTask = TaskRead & {
  board: BoardRead;
};

export type WorkspaceData = {
  isLoading: boolean;
  /** Board group backing this workspace; null for aggregate (company) workspaces. */
  group: BoardGroupRead | null;
  /** True when the workspace needs a board group that does not exist yet. */
  needsProvisioning: boolean;
  boards: BoardRead[];
  tasks: WorkspaceTask[];
  pendingApprovals: ApprovalRead[];
  agents: AgentRead[];
};

function matchesWorkspace(
  group: BoardGroupRead,
  workspace: WorkspaceDefinition,
) {
  const name = workspace.boardGroupName?.toLowerCase();
  return (
    group.slug.toLowerCase() === workspace.slug ||
    group.name.toLowerCase() === name
  );
}

export function useWorkspaceData(
  workspace: WorkspaceDefinition,
): WorkspaceData {
  const { isSignedIn } = useAuth();
  const enabled = Boolean(isSignedIn);
  const isAggregate = workspace.boardGroupName === null;

  const groupsQuery = useListBoardGroupsApiV1BoardGroupsGet(
    { limit: 200 },
    { query: { enabled, refetchInterval: REFETCH_INTERVAL } },
  );

  const groups = useMemo(
    () =>
      groupsQuery.data?.status === 200 ? (groupsQuery.data.data.items ?? []) : [],
    [groupsQuery.data],
  );

  const group = useMemo(
    () =>
      isAggregate
        ? null
        : (groups.find((candidate) => matchesWorkspace(candidate, workspace)) ??
          null),
    [groups, isAggregate, workspace],
  );

  const boardsEnabled = enabled && (isAggregate || group !== null);
  const boardsQuery = useListBoardsApiV1BoardsGet(
    { limit: 200, board_group_id: group?.id ?? undefined },
    { query: { enabled: boardsEnabled, refetchInterval: REFETCH_INTERVAL } },
  );

  const boards = useMemo(
    () =>
      boardsQuery.data?.status === 200 ? (boardsQuery.data.data.items ?? []) : [],
    [boardsQuery.data],
  );

  const queriedBoards = useMemo(
    () => boards.slice(0, MAX_BOARDS_QUERIED),
    [boards],
  );

  const taskQueries = useQueries({
    queries: queriedBoards.map((board) => ({
      ...getListTasksApiV1BoardsBoardIdTasksGetQueryOptions(board.id, {
        limit: 200,
      }),
      enabled,
      refetchInterval: REFETCH_INTERVAL,
    })),
  });

  const approvalQueries = useQueries({
    queries: queriedBoards.map((board) => ({
      ...getListApprovalsApiV1BoardsBoardIdApprovalsGetQueryOptions(board.id, {
        status: "pending",
        limit: 200,
      }),
      enabled,
      refetchInterval: REFETCH_INTERVAL,
    })),
  });

  const agentsQuery = useListAgentsApiV1AgentsGet(
    { limit: 200 },
    { query: { enabled, refetchInterval: REFETCH_INTERVAL } },
  );

  const tasks = useMemo<WorkspaceTask[]>(
    () =>
      taskQueries.flatMap((query, index) => {
        const board = queriedBoards[index];
        if (!board || query.data?.status !== 200) return [];
        return (query.data.data.items ?? []).map((task) => ({
          ...task,
          board,
        }));
      }),
    [taskQueries, queriedBoards],
  );

  const pendingApprovals = useMemo<ApprovalRead[]>(
    () =>
      approvalQueries.flatMap((query) =>
        query.data?.status === 200 ? (query.data.data.items ?? []) : [],
      ),
    [approvalQueries],
  );

  const agents = useMemo<AgentRead[]>(() => {
    const all =
      agentsQuery.data?.status === 200
        ? (agentsQuery.data.data.items ?? [])
        : [];
    if (isAggregate) return all;
    const boardIds = new Set(boards.map((board) => board.id));
    return all.filter(
      (agent) => agent.board_id != null && boardIds.has(agent.board_id),
    );
  }, [agentsQuery.data, boards, isAggregate]);

  return {
    isLoading:
      groupsQuery.isLoading ||
      (boardsEnabled && boardsQuery.isLoading) ||
      taskQueries.some((query) => query.isLoading),
    group,
    needsProvisioning: !isAggregate && !groupsQuery.isLoading && group === null,
    boards,
    tasks,
    pendingApprovals,
    agents,
  };
}
