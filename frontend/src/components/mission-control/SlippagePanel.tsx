"use client";

import { useMemo, useState } from "react";

import { McLabel } from "./primitives";
import type { WorkspaceTask } from "./useWorkspaceData";

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysLate(task: WorkspaceTask, now = Date.now()): number {
  if (!task.due_at || task.status === "done") return 0;
  return Math.max(0, Math.floor((now - new Date(task.due_at).getTime()) / DAY_MS));
}

export function SlippagePanel({ tasks }: { tasks: WorkspaceTask[] }) {
  const [now] = useState(() => Date.now());
  const slipped = useMemo(() => {
    return tasks
      .map((task) => ({ task, late: daysLate(task, now) }))
      .filter((entry) => entry.late > 0)
      .sort((a, b) => b.late - a.late)
      .slice(0, 6);
  }, [tasks, now]);

  const maxLate = slipped[0]?.late ?? 0;

  return (
    <aside className="rounded-xl border border-neutral-200 p-5">
      <h3 className="text-lg font-bold tracking-tight">Due Date Slippage</h3>
      <div className="mt-2 flex items-center justify-between">
        <McLabel className="normal-case tracking-normal">0d</McLabel>
        <McLabel className="normal-case tracking-normal">
          {maxLate > 0 ? `${maxLate}d late` : "on time"}
        </McLabel>
      </div>

      {slipped.length === 0 ? (
        <p className="mt-4 text-sm text-neutral-500">
          Nothing is past its due date. Clean board.
        </p>
      ) : (
        <ul className="mt-3 space-y-4">
          {slipped.map(({ task, late }) => (
            <li key={task.id}>
              <div className="text-sm font-semibold leading-tight">
                {task.title}
              </div>
              {task.description ? (
                <p className="mt-0.5 line-clamp-3 text-xs leading-snug text-neutral-500">
                  {task.description}
                </p>
              ) : null}
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-neutral-100">
                  <div
                    className="h-full rounded-sm bg-red-700/90"
                    style={{ width: `${Math.max(8, (late / maxLate) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-neutral-700">
                  +{late}d
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
