"use client";

export const dynamic = "force-dynamic";

import { useMemo, useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import { SignedIn, SignedOut, useAuth } from "@/auth/clerk";
import { SignedOutPanel } from "@/components/auth/SignedOutPanel";
import {
  AskEveButton,
  McLabel,
  McPageTitle,
  McStatusPill,
} from "@/components/mission-control/primitives";
import { useListAgentsApiV1AgentsGet } from "@/api/generated/agents/agents";
import {
  getListAgentPoliciesApiV1AgentsAgentIdPoliciesGetQueryKey,
  useListAgentPoliciesApiV1AgentsAgentIdPoliciesGet,
  useUpdateAgentPolicyApiV1AgentsAgentIdPoliciesActionClassPatch,
} from "@/api/generated/agents/agents";
import type { AgentActionPolicyRead } from "@/api/generated/model/agentActionPolicyRead";
import type { AgentRead } from "@/api/generated/model/agentRead";
import { cn } from "@/lib/utils";

const LEVELS = ["manual", "propose", "auto", "silent"] as const;
type Level = (typeof LEVELS)[number];

const LEVEL_LABELS: Record<Level, string> = {
  manual: "Manual",
  propose: "Propose",
  auto: "Auto",
  silent: "Silent",
};

function levelRank(level: string): number {
  return LEVELS.indexOf(level as Level);
}

function trackRecord(policy: AgentActionPolicyRead): string {
  const parts: string[] = [];
  if (policy.approved_count > 0 || policy.rejected_count > 0) {
    parts.push(
      `${policy.approved_count}/${policy.approved_count + policy.rejected_count} approved`,
    );
  }
  if (policy.auto_count > 0) {
    parts.push(`${policy.auto_count} auto runs`);
  }
  return parts.length > 0 ? parts.join(" · ") : "no history yet";
}

function AgentLedgerCard({ agent }: { agent: AgentRead }) {
  const { isSignedIn } = useAuth();
  const queryClient = useQueryClient();
  const agentId = String(agent.id);

  const policiesQuery = useListAgentPoliciesApiV1AgentsAgentIdPoliciesGet(
    agentId,
    { query: { enabled: Boolean(isSignedIn), refetchInterval: 30_000 } },
  );

  const updatePolicy =
    useUpdateAgentPolicyApiV1AgentsAgentIdPoliciesActionClassPatch({
      mutation: {
        onSuccess: () =>
          queryClient.invalidateQueries({
            queryKey:
              getListAgentPoliciesApiV1AgentsAgentIdPoliciesGetQueryKey(
                agentId,
              ),
          }),
      },
    });

  const policies: AgentActionPolicyRead[] =
    policiesQuery.data?.status === 200 ? policiesQuery.data.data : [];

  const runtime = [agent.provider, agent.model_name]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rounded-xl border border-neutral-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
        <div>
          <div className="text-base font-bold">{agent.name}</div>
          <div className="mt-0.5 text-xs text-neutral-500">
            {runtime || "runtime not set"}
            {agent.is_board_lead ? " · board lead" : ""}
          </div>
        </div>
        <McStatusPill tone={agent.status === "online" ? "done" : "neutral"}>
          {agent.status ?? "unknown"}
        </McStatusPill>
      </header>

      {policiesQuery.isLoading ? (
        <div className="px-5 py-6 text-sm text-neutral-500">
          Loading policies…
        </div>
      ) : (
        <div className="px-5 pb-2">
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_240px] items-center gap-3 border-b border-neutral-200 py-2">
            <McLabel>Action class</McLabel>
            <McLabel>Track record</McLabel>
            <McLabel>Autonomy</McLabel>
          </div>
          {policies.map((policy) => (
            <div
              key={policy.action_class}
              className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_240px] items-center gap-3 border-b border-neutral-100 py-2.5 last:border-b-0"
            >
              <div>
                <div className="text-sm font-semibold">{policy.label}</div>
                <div className="text-xs text-neutral-500">
                  {policy.description}
                </div>
              </div>
              <div className="text-xs text-neutral-600">
                {trackRecord(policy)}
              </div>
              <div className="flex gap-1 rounded-lg bg-neutral-100 p-1">
                {LEVELS.map((level) => {
                  const overCeiling =
                    levelRank(level) > levelRank(policy.ceiling);
                  const active = policy.autonomy_level === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      disabled={overCeiling || updatePolicy.isPending}
                      title={
                        overCeiling
                          ? `Blocked: ${policy.ceiling} is the ceiling for this class`
                          : undefined
                      }
                      onClick={() =>
                        updatePolicy.mutate({
                          agentId,
                          actionClass: policy.action_class,
                          data: { autonomy_level: level },
                        })
                      }
                      className={cn(
                        "flex-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors",
                        active
                          ? "bg-neutral-900 text-white"
                          : overCeiling
                            ? "cursor-not-allowed text-neutral-300"
                            : "text-neutral-600 hover:text-neutral-900",
                      )}
                    >
                      {LEVEL_LABELS[level]}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function LedgerPage() {
  const { isSignedIn } = useAuth();
  const [filter, setFilter] = useState("");

  const agentsQuery = useListAgentsApiV1AgentsGet(
    { limit: 200 },
    { query: { enabled: Boolean(isSignedIn), refetchInterval: 30_000 } },
  );

  const agents = useMemo(() => {
    const all =
      agentsQuery.data?.status === 200
        ? (agentsQuery.data.data.items ?? [])
        : [];
    const needle = filter.trim().toLowerCase();
    return needle
      ? all.filter((agent) => agent.name.toLowerCase().includes(needle))
      : all;
  }, [agentsQuery.data, filter]);

  return (
    <>
      <SignedOut>
        <SignedOutPanel
          message="Sign in to manage agent autonomy."
          forceRedirectUrl="/cdg/ledger"
        />
      </SignedOut>
      <SignedIn>
        <McPageTitle title="Autopilot Ledger" actions={<AskEveButton />} />
        <p className="-mt-2 max-w-3xl text-sm leading-relaxed text-neutral-500">
          Autonomy is earned per agent, per action class: Manual → Propose →
          Auto → Silent. Ceilings are law — money movement and external sends
          can never go Silent, and fabrication releases always require a human
          decision. Track records come from real approval outcomes.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <input
            type="text"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter agents…"
            className="w-64 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none"
          />
          <span className="text-xs text-neutral-400">
            {agents.length} agent{agents.length === 1 ? "" : "s"}
          </span>
        </div>

        {agentsQuery.isLoading ? (
          <div className="mt-6 flex min-h-[140px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
            Loading agents…
          </div>
        ) : agents.length === 0 ? (
          <div className="mt-6 flex min-h-[140px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
            No agents registered yet. Agents appear here once they connect.
          </div>
        ) : (
          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            {agents.map((agent) => (
              <AgentLedgerCard key={String(agent.id)} agent={agent} />
            ))}
          </div>
        )}
      </SignedIn>
    </>
  );
}
