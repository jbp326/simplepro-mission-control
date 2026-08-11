import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Small uppercase letterspaced label used across cards and tables. */
export function McLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function McPageTitle({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-8">
      <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
      {actions}
    </div>
  );
}

export function McSectionTitle({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-2xl font-bold tracking-tight">{children}</h2>
      {actions}
    </div>
  );
}

export function McStatCard({
  title,
  value,
  subtitle,
}: {
  title: string;
  value: string;
  subtitle?: string;
}) {
  return (
    <div className="flex min-h-[108px] flex-col items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-white px-4 py-5 text-center">
      <McLabel>{title}</McLabel>
      <div className="text-3xl font-bold leading-none">{value}</div>
      {subtitle ? (
        <div className="text-xs text-neutral-500">{subtitle}</div>
      ) : null}
    </div>
  );
}

export type McPillTone =
  | "review"
  | "needs-review"
  | "active"
  | "at-risk"
  | "blocked"
  | "done"
  | "neutral";

const PILL_TONES: Record<McPillTone, string> = {
  review: "bg-amber-100 text-amber-900",
  "needs-review": "bg-amber-200 text-amber-900",
  active: "bg-indigo-100 text-indigo-800",
  "at-risk": "bg-amber-200 text-amber-900",
  blocked: "bg-rose-100 text-rose-800",
  done: "bg-emerald-100 text-emerald-800",
  neutral: "bg-neutral-100 text-neutral-600",
};

export function McStatusPill({
  tone,
  children,
}: {
  tone: McPillTone;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium",
        PILL_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export function QueueCard({
  label,
  count,
  description,
  selected,
  onClick,
}: {
  label: string;
  count: number;
  description: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-lg border px-4 py-4 text-left transition-colors",
        selected
          ? "border-neutral-400 bg-neutral-100"
          : "border-transparent bg-neutral-100/60 hover:border-neutral-300",
      )}
    >
      <div className="text-sm font-semibold">{label}</div>
      <div className="mt-1 text-3xl font-bold leading-none">{count}</div>
      <div className="mt-2 text-xs leading-snug text-neutral-500">
        {description}
      </div>
    </button>
  );
}

export function AskEveButton() {
  return (
    <button
      type="button"
      title="Eve assistant is coming in a later milestone"
      className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85"
    >
      Ask Eve
    </button>
  );
}
