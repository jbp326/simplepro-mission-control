"use client";

import { useMemo } from "react";

import type { AgentRead } from "@/api/generated/model/agentRead";

import { McLabel, McStatusPill, type McPillTone } from "./primitives";
import { daysLate } from "./SlippagePanel";
import type { WorkspaceTask } from "./useWorkspaceData";

const DUE_FORMAT = new Intl.DateTimeFormat("en-CA"); // YYYY-MM-DD, matches v4 chips

const LANE_LABELS: Record<string, string> = {
  inbox: "To-do",
  in_progress: "In Progress",
  review: "In Review",
  done: "Done",
};

export function taskStatusPill(task: WorkspaceTask): {
  tone: McPillTone;
  label: string;
} {
  if (task.is_blocked) return { tone: "blocked", label: "Blocked" };
  if (task.status === "review") return { tone: "review", label: "Review" };
  if (daysLate(task) > 0) return { tone: "needs-review", label: "Needs review" };
  if (task.status === "in_progress") return { tone: "active", label: "Active" };
  if (task.status === "done") return { tone: "done", label: "Done" };
  return { tone: "neutral", label: "To-do" };
}

function ownerLabel(task: WorkspaceTask, agentsById: Map<string, AgentRead>) {
  if (task.assigned_agent_id) {
    const agent = agentsById.get(task.assigned_agent_id);
    if (agent) return `${agent.name} / ${task.board.name}`;
  }
  return task.board.name;
}

function nextAction(task: WorkspaceTask) {
  if (task.is_blocked) {
    return "Blocked by another task — resolve the dependency before work continues.";
  }
  const late = daysLate(task);
  const slipNote = late > 0 ? `Slipped +${late}d; ` : "";
  const detail = task.description?.trim().split("\n")[0];
  return `${slipNote}${detail ?? "No next action drafted yet."}`;
}

type Props = {
  tasks: WorkspaceTask[];
  agents: AgentRead[];
  view: "list" | "kanban";
};

export function ActiveTasksTable({ tasks, agents, view }: Props) {
  const agentsById = useMemo(
    () => new Map(agents.map((agent) => [agent.id, agent])),
    [agents],
  );

  const active = useMemo(
    () =>
      [...tasks]
        .filter((task) => task.status !== "done")
        .sort((a, b) => {
          const dueA = a.due_at ? new Date(a.due_at).getTime() : Infinity;
          const dueB = b.due_at ? new Date(b.due_at).getTime() : Infinity;
          return dueA - dueB;
        }),
    [tasks],
  );

  if (active.length === 0) {
    return (
      <div className="flex min-h-[140px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
        No active tasks in this workspace.
      </div>
    );
  }

  if (view === "kanban") {
    const columns = (["inbox", "in_progress", "review"] as const).map(
      (status) => ({
        status,
        tasks: active.filter((task) => task.status === status),
      }),
    );
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {columns.map((column) => (
          <div key={column.status} className="rounded-xl bg-neutral-100/60 p-3">
            <div className="mb-3 flex items-center justify-between px-1">
              <McLabel>{LANE_LABELS[column.status]}</McLabel>
              <span className="text-xs font-semibold text-neutral-500">
                {column.tasks.length}
              </span>
            </div>
            <div className="space-y-2">
              {column.tasks.map((task) => {
                const pill = taskStatusPill(task);
                return (
                  <div
                    key={task.id}
                    className="rounded-lg border border-neutral-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold leading-snug">
                        {task.title}
                      </div>
                      <McStatusPill tone={pill.tone}>{pill.label}</McStatusPill>
                    </div>
                    <div className="mt-2 text-xs text-neutral-500">
                      {ownerLabel(task, agentsById)}
                      {task.due_at
                        ? ` · due ${DUE_FORMAT.format(new Date(task.due_at))}`
                        : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1000px] border-collapse text-left">
        <thead>
          <tr className="border-y border-neutral-200">
            {[
              "Workflow",
              "Project status",
              "Task",
              "Owner / Agent",
              "Due",
              "Task lane",
              "Next action",
            ].map((column) => (
              <th key={column} className="px-3 py-3">
                <McLabel>{column}</McLabel>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {active.map((task, index) => {
            const pill = taskStatusPill(task);
            return (
              <tr
                key={task.id}
                className={
                  index % 2 === 0
                    ? "border-b border-neutral-100 bg-neutral-50/60"
                    : "border-b border-neutral-100"
                }
              >
                <td className="px-3 py-4 align-top text-sm font-medium">
                  {task.board.name}
                </td>
                <td className="px-3 py-4 align-top">
                  <McStatusPill tone={pill.tone}>{pill.label}</McStatusPill>
                </td>
                <td className="max-w-[320px] px-3 py-4 align-top text-sm">
                  {task.title}
                </td>
                <td className="px-3 py-4 align-top text-sm">
                  {ownerLabel(task, agentsById)}
                </td>
                <td className="whitespace-nowrap px-3 py-4 align-top text-sm">
                  {task.due_at
                    ? DUE_FORMAT.format(new Date(task.due_at))
                    : "Set date"}
                </td>
                <td className="whitespace-nowrap px-3 py-4 align-top text-sm">
                  {LANE_LABELS[task.status ?? "inbox"] ?? "To-do"}
                </td>
                <td className="max-w-[420px] px-3 py-4 align-top text-xs leading-snug text-neutral-600">
                  {nextAction(task)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
