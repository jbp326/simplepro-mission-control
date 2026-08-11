"use client";

import { useQueryClient } from "@tanstack/react-query";

import {
  getListBoardGroupsApiV1BoardGroupsGetQueryKey,
  useCreateBoardGroupApiV1BoardGroupsPost,
} from "@/api/generated/board-groups/board-groups";
import type { WorkspaceDefinition } from "@/lib/workspaces";

export function WorkspaceProvision({
  workspace,
}: {
  workspace: WorkspaceDefinition;
}) {
  const queryClient = useQueryClient();
  const createGroup = useCreateBoardGroupApiV1BoardGroupsPost({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: getListBoardGroupsApiV1BoardGroupsGetQueryKey(),
        }),
    },
  });

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-neutral-200 p-10 text-center">
      <h2 className="text-2xl font-bold tracking-tight">
        Set up {workspace.name}
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-neutral-500">
        This workspace is backed by an OpenClaw board group named{" "}
        <span className="font-semibold text-neutral-900">
          {workspace.boardGroupName}
        </span>
        , which doesn&apos;t exist yet. Create it, then add boards (e.g.
        Fabrication, Growth, Automation, Procurement) and your agents&apos;
        tasks will appear here.
      </p>
      <button
        type="button"
        disabled={createGroup.isPending}
        onClick={() =>
          createGroup.mutate({
            data: {
              name: workspace.boardGroupName ?? workspace.name,
              slug: workspace.slug,
              description: `${workspace.name} workspace`,
            },
          })
        }
        className="mt-6 rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50"
      >
        {createGroup.isPending ? "Creating…" : "Create board group"}
      </button>
      {createGroup.isError ? (
        <p className="mt-3 text-sm text-rose-600">
          Could not create the board group. Check your permissions and try
          again.
        </p>
      ) : null}
    </div>
  );
}
