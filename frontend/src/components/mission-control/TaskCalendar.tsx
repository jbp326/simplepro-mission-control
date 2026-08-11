"use client";

import { useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import type { WorkspaceTask } from "./useWorkspaceData";

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** Monday of the week containing `date`. */
function startOfWeek(date: Date) {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  return new Date(day.getTime() - offset * DAY_MS);
}

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "short" });

type CalendarLane = {
  boardId: string;
  boardName: string;
  tasksByDay: Map<number, WorkspaceTask[]>;
};

export function TaskCalendar({ tasks }: { tasks: WorkspaceTask[] }) {
  const [today] = useState(() => startOfDay(new Date()));

  const days = useMemo(() => {
    const monday = startOfWeek(today);
    // Two work weeks: Mon–Fri of this week and next.
    return [0, 1, 2, 3, 4, 7, 8, 9, 10, 11].map(
      (offset) => new Date(monday.getTime() + offset * DAY_MS),
    );
  }, [today]);

  const lanes = useMemo<CalendarLane[]>(() => {
    const windowStart = days[0].getTime();
    const windowEnd = days[days.length - 1].getTime() + DAY_MS;
    const byBoard = new Map<string, CalendarLane>();

    for (const task of tasks) {
      if (!task.due_at || task.status === "done") continue;
      const due = startOfDay(new Date(task.due_at)).getTime();
      if (due < windowStart || due >= windowEnd) continue;

      let lane = byBoard.get(task.board.id);
      if (!lane) {
        lane = {
          boardId: task.board.id,
          boardName: task.board.name,
          tasksByDay: new Map(),
        };
        byBoard.set(task.board.id, lane);
      }
      const bucket = lane.tasksByDay.get(due) ?? [];
      bucket.push(task);
      lane.tasksByDay.set(due, bucket);
    }

    return [...byBoard.values()].sort((a, b) =>
      a.boardName.localeCompare(b.boardName),
    );
  }, [tasks, days]);

  if (lanes.length === 0) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
        No dated tasks in the next two weeks.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div
        className="grid min-w-[900px]"
        style={{
          gridTemplateColumns: `160px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div className="border-b border-neutral-200" />
        {days.map((day) => (
          <div
            key={day.getTime()}
            className={cn(
              "border-b border-l border-neutral-100 px-2 pb-2",
              day.getTime() === today.getTime() && "border-l-neutral-400",
            )}
          >
            <div className="text-xs font-semibold">
              {WEEKDAY_FORMAT.format(day)}
            </div>
            <div className="text-xs text-neutral-400">{day.getDate()}</div>
          </div>
        ))}

        {lanes.map((lane) => (
          <div key={lane.boardId} className="contents">
            <div className="border-b border-neutral-100 py-4 pr-3">
              <div className="text-sm font-semibold">{lane.boardName}</div>
              <div className="text-xs text-neutral-400">Backend calendar</div>
            </div>
            {days.map((day) => {
              const bucket = lane.tasksByDay.get(day.getTime()) ?? [];
              return (
                <div
                  key={day.getTime()}
                  className={cn(
                    "min-h-[64px] space-y-1 border-b border-l border-neutral-100 p-1",
                    day.getTime() === today.getTime() && "border-l-neutral-400",
                  )}
                >
                  {bucket.map((task) => (
                    <div
                      key={task.id}
                      title={`${task.board.name} · ${task.title}`}
                      className="truncate rounded border border-amber-200 bg-amber-100 px-1.5 py-1 text-[11px] font-medium text-amber-950"
                    >
                      {task.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
