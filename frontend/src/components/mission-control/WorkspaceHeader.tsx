"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { WORKSPACES, type WorkspaceDefinition } from "@/lib/workspaces";

function activeSegment(pathname: string, workspace: WorkspaceDefinition) {
  const prefix = `/${workspace.slug}/`;
  if (!pathname.startsWith(prefix)) return null;
  return pathname.slice(prefix.length).split("/")[0] ?? null;
}

export function WorkspaceHeader({
  workspace,
}: {
  workspace: WorkspaceDefinition;
}) {
  const pathname = usePathname() ?? "";
  const segment = activeSegment(pathname, workspace);

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1700px] items-center justify-between gap-6 px-6 py-4 lg:px-10">
        <Link href={`/${workspace.slug}/dashboard`} className="min-w-0">
          <div className="truncate text-base font-extrabold uppercase leading-tight tracking-tight">
            {workspace.name}
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.32em] text-neutral-400">
            Mission Control
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {workspace.nav.map((item) => {
            const isActive = segment === item.segment;
            return (
              <Link
                key={item.segment}
                href={`/${workspace.slug}/${item.segment}`}
                className={cn(
                  "text-sm transition-colors",
                  isActive
                    ? "font-bold text-neutral-900"
                    : "font-medium text-neutral-500 hover:text-neutral-900",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1">
          {WORKSPACES.map((candidate) => {
            const isActive = candidate.slug === workspace.slug;
            // Land on the same section when it exists in the target workspace.
            const target = candidate.nav.some((item) => item.segment === segment)
              ? segment
              : "dashboard";
            return (
              <Link
                key={candidate.slug}
                href={`/${candidate.slug}/${target}`}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                  isActive
                    ? "bg-neutral-900 text-white"
                    : "text-neutral-600 hover:text-neutral-900",
                )}
              >
                {candidate.switcherLabel}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
