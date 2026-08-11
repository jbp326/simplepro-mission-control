"use client";

export const dynamic = "force-dynamic";

import { useMemo, useState } from "react";

import { notFound, useParams } from "next/navigation";

import { SignedIn, SignedOut } from "@/auth/clerk";
import { SignedOutPanel } from "@/components/auth/SignedOutPanel";
import { ActiveTasksTable } from "@/components/mission-control/ActiveTasksTable";
import {
  AskEveButton,
  McLabel,
  McPageTitle,
  McSectionTitle,
  McStatCard,
  QueueCard,
} from "@/components/mission-control/primitives";
import { SlippagePanel, daysLate } from "@/components/mission-control/SlippagePanel";
import { TaskCalendar } from "@/components/mission-control/TaskCalendar";
import {
  useWorkspaceData,
  type WorkspaceTask,
} from "@/components/mission-control/useWorkspaceData";
import { WorkspaceProvision } from "@/components/mission-control/WorkspaceProvision";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/lib/workspaces";

type QueueKey =
  | "needs-ben"
  | "blocked"
  | "missing-evidence"
  | "overdue"
  | "ai-drafted";

const QUEUE_META: Array<{
  key: QueueKey;
  label: string;
  description: string;
}> = [
  {
    key: "needs-ben",
    label: "Needs Ben",
    description: "Items requiring Ben before send/release",
  },
  {
    key: "blocked",
    label: "Blocked",
    description: "Blocked by evidence, owner, or approval",
  },
  {
    key: "missing-evidence",
    label: "Missing evidence",
    description: "Docs or signed proof not complete",
  },
  {
    key: "overdue",
    label: "Overdue",
    description: "Past due or needs date reset",
  },
  {
    key: "ai-drafted",
    label: "AI drafted",
    description: "AI has prepared next step, not sent",
  },
];

export default function WorkspaceDashboardPage() {
  const params = useParams<{ workspace: string }>();
  const workspace = getWorkspace(params?.workspace ?? "");
  if (!workspace) notFound();

  const data = useWorkspaceData(workspace);
  const [view, setView] = useState<"list" | "kanban">("list");
  const [activeQueue, setActiveQueue] = useState<QueueKey | null>(null);

  const approvalTaskIds = useMemo(() => {
    const ids = new Set<string>();
    for (const approval of data.pendingApprovals) {
      if (approval.task_id) ids.add(approval.task_id);
      for (const id of approval.task_ids ?? []) ids.add(id);
    }
    return ids;
  }, [data.pendingApprovals]);

  const queueMatchers = useMemo<Record<QueueKey, (task: WorkspaceTask) => boolean>>(
    () => ({
      "needs-ben": (task) => approvalTaskIds.has(task.id),
      blocked: (task) => Boolean(task.is_blocked) && task.status !== "done",
      "missing-evidence": (task) =>
        task.status !== "done" &&
        (task.tags ?? []).some((tag) =>
          tag.slug.toLowerCase().includes("evidence"),
        ),
      overdue: (task) => daysLate(task) > 0,
      "ai-drafted": (task) => task.status === "review",
    }),
    [approvalTaskIds],
  );

  const queueCounts = useMemo(() => {
    const counts = {} as Record<QueueKey, number>;
    for (const { key } of QUEUE_META) {
      counts[key] =
        key === "needs-ben"
          ? Math.max(
              data.pendingApprovals.length,
              data.tasks.filter(queueMatchers[key]).length,
            )
          : data.tasks.filter(queueMatchers[key]).length;
    }
    return counts;
  }, [data.tasks, data.pendingApprovals, queueMatchers]);

  const visibleTasks = useMemo(
    () =>
      activeQueue
        ? data.tasks.filter(queueMatchers[activeQueue])
        : data.tasks,
    [data.tasks, activeQueue, queueMatchers],
  );

  const statCards = useMemo(() => {
    const openByBoard = data.boards.slice(0, 5).map((board) => ({
      title: board.name,
      value: String(
        data.tasks.filter(
          (task) => task.board.id === board.id && task.status !== "done",
        ).length,
      ),
      subtitle: "open work items",
    }));
    return [
      ...openByBoard,
      {
        title: "Workspace agents",
        value: String(data.agents.length),
        subtitle: "registered AI actors",
      },
    ];
  }, [data.boards, data.tasks, data.agents]);

  return (
    <>
      <SignedOut>
        <SignedOutPanel
          message="Sign in to view this workspace."
          forceRedirectUrl={`/${workspace.slug}/dashboard`}
        />
      </SignedOut>
      <SignedIn>
        <McPageTitle title="Dashboard" actions={<AskEveButton />} />

        {data.needsProvisioning ? (
          <WorkspaceProvision workspace={workspace} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside>
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
                {(["list", "kanban"] as const).map((candidate) => (
                  <button
                    key={candidate}
                    type="button"
                    onClick={() => setView(candidate)}
                    className={cn(
                      "rounded-md px-2 py-1.5 text-xs font-semibold capitalize transition-colors",
                      view === candidate
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-600 hover:text-neutral-900",
                    )}
                  >
                    {candidate === "list" ? "List View" : "Kanban"}
                  </button>
                ))}
              </div>

              <div className="border-t border-neutral-200 pt-4">
                <McLabel className="normal-case tracking-normal text-sm font-semibold text-neutral-900">
                  Workflow controls
                </McLabel>
              </div>
              <div className="mt-4 space-y-3">
                {QUEUE_META.map((queue) => (
                  <QueueCard
                    key={queue.key}
                    label={queue.label}
                    count={queueCounts[queue.key]}
                    description={queue.description}
                    selected={activeQueue === queue.key}
                    onClick={() =>
                      setActiveQueue((current) =>
                        current === queue.key ? null : queue.key,
                      )
                    }
                  />
                ))}
              </div>
            </aside>

            <div className="min-w-0">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {statCards.map((card) => (
                  <McStatCard key={card.title} {...card} />
                ))}
              </div>

              <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
                <section className="min-w-0">
                  <McSectionTitle>2 Week Task Calendar</McSectionTitle>
                  <TaskCalendar tasks={data.tasks} />
                </section>
                <SlippagePanel tasks={data.tasks} />
              </div>

              <section className="mt-10">
                <McSectionTitle>
                  {activeQueue
                    ? QUEUE_META.find((queue) => queue.key === activeQueue)
                        ?.label
                    : "Active Tasks"}
                </McSectionTitle>
                {data.isLoading ? (
                  <div className="flex min-h-[140px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
                    Loading workspace tasks…
                  </div>
                ) : (
                  <ActiveTasksTable
                    tasks={visibleTasks}
                    agents={data.agents}
                    view={view}
                  />
                )}
              </section>
            </div>
          </div>
        )}
      </SignedIn>
    </>
  );
}
