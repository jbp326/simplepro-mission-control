"use client";

import { useMemo, useState } from "react";

import { notFound, useParams } from "next/navigation";

import {
  AskEveButton,
  McLabel,
  McPageTitle,
  McStatusPill,
  type McPillTone,
} from "@/components/mission-control/primitives";
import type { SiteHazards } from "@/lib/site-hazards";
import {
  DEFAULT_INPUTS,
  evaluateStructure,
  type BaySpacing,
  type EstimatorInputs,
  type Exposure,
} from "@/lib/structure-estimator";
import { cn } from "@/lib/utils";
import { getWorkspace } from "@/lib/workspaces";

const MODULES = [
  { id: "estimator", label: "Structure Estimator", ready: true },
  { id: "bom", label: "BOM Generator", ready: false },
  { id: "parts", label: "Parts Check", ready: false },
  { id: "proposal", label: "Proposal Generation", ready: false },
  { id: "fab-tracker", label: "Fabrication Release Tracker", ready: false },
  { id: "proc-tracker", label: "Procurement Release Tracker", ready: false },
  { id: "run-log", label: "Run Log", ready: false },
];

const FLAG_TONES: Record<string, McPillTone> = {
  info: "active",
  warning: "review",
  critical: "blocked",
};

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-neutral-500">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none";

export default function AutomationPage() {
  const params = useParams<{ workspace: string }>();
  const workspace = getWorkspace(params?.workspace ?? "");
  if (!workspace || !workspace.nav.some((item) => item.segment === "automation")) {
    notFound();
  }

  const [inputs, setInputs] = useState<EstimatorInputs>(DEFAULT_INPUTS);
  const [address, setAddress] = useState("");
  const [lookupState, setLookupState] = useState<
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "done"; hazards: SiteHazards }
  >({ status: "idle" });
  const result = useMemo(() => evaluateStructure(inputs), [inputs]);

  const runLookup = async () => {
    if (!address.trim()) return;
    setLookupState({ status: "loading" });
    try {
      const response = await fetch(
        `/api/site-hazards?address=${encodeURIComponent(address.trim())}`,
      );
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error ?? `Lookup failed (${response.status})`);
      }
      const hazards = payload as SiteHazards;
      setLookupState({ status: "done", hazards });
      if (hazards.seismic.sds !== null) {
        setInputs((current) => ({ ...current, sds: hazards.seismic.sds! }));
      }
    } catch (error) {
      setLookupState({
        status: "error",
        message:
          error instanceof Error ? error.message : "Hazard lookup failed.",
      });
    }
  };

  const set = <K extends keyof EstimatorInputs>(
    key: K,
    value: EstimatorInputs[K],
  ) => setInputs((current) => ({ ...current, [key]: value }));

  const setNumber =
    (key: keyof EstimatorInputs) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = Number(event.target.value);
      if (!Number.isNaN(value)) {
        set(key, value as EstimatorInputs[typeof key]);
      }
    };

  return (
    <>
      <McPageTitle title="Structure Estimator" actions={<AskEveButton />} />

      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside>
          <McLabel className="normal-case tracking-normal text-sm font-semibold text-neutral-900">
            Workflow controls
          </McLabel>
          <nav className="mt-4 space-y-1">
            {MODULES.map((module) => (
              <div
                key={module.id}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm",
                  module.ready
                    ? "bg-neutral-100 font-semibold text-neutral-900"
                    : "text-neutral-400",
                )}
                title={module.ready ? undefined : "Coming in a later milestone"}
              >
                {module.label}
                {!module.ready && (
                  <span className="ml-2 text-[10px] uppercase tracking-wider">
                    soon
                  </span>
                )}
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <section>
            <h2 className="text-2xl font-bold tracking-tight">Site Lookup</h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-500">
              Enter the project address to pull seismic design values (ASCE
              7-22, Risk Category II, Site Class Default — the same settings you
              use on ascehazardtool.org). Wind speed stays manual: there is no
              official public API for ASCE wind, and county special-wind
              overrides (e.g. Riverside 130 mph) wouldn&apos;t appear in it
              anyway.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <input
                type="text"
                className={cn(inputClass, "max-w-xl flex-1")}
                placeholder="e.g. 4637 Chabot Dr, Pleasanton, CA"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void runLookup();
                }}
              />
              <button
                type="button"
                onClick={() => void runLookup()}
                disabled={lookupState.status === "loading" || !address.trim()}
                className="rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50"
              >
                {lookupState.status === "loading"
                  ? "Fetching…"
                  : "Fetch criteria"}
              </button>
            </div>
            {lookupState.status === "error" && (
              <p className="mt-3 text-sm text-rose-600">{lookupState.message}</p>
            )}
            {lookupState.status === "done" && (
              <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">
                <span className="font-semibold">
                  {lookupState.hazards.matchedAddress || lookupState.hazards.query}
                </span>
                <span className="ml-2 text-neutral-600">
                  SDS {lookupState.hazards.seismic.sds?.toFixed(3) ?? "—"} g
                  {lookupState.hazards.seismic.sdc
                    ? ` · SDC ${lookupState.hazards.seismic.sdc}`
                    : ""}
                  {lookupState.hazards.seismic.ss !== null
                    ? ` · Ss ${lookupState.hazards.seismic.ss.toFixed(3)}`
                    : ""}
                  {lookupState.hazards.seismic.s1 !== null
                    ? ` · S1 ${lookupState.hazards.seismic.s1.toFixed(3)}`
                    : ""}
                  {" · applied to SDS below"}
                </span>
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-2xl font-bold tracking-tight">Site Criteria</h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-500">
              Enter the project&apos;s design criteria and the estimator resolves
              the calibrated tier and expected member sizes, based on five TKJ
              calc packages across California. Estimating aid only — final
              sizing stays with the engineer of record.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Basic Wind Speed (mph)">
                <input
                  type="number"
                  className={inputClass}
                  value={inputs.windSpeedMph}
                  min={85}
                  max={150}
                  onChange={setNumber("windSpeedMph")}
                />
              </Field>
              <Field label="Wind Exposure">
                <select
                  className={inputClass}
                  value={inputs.exposure}
                  onChange={(event) =>
                    set("exposure", event.target.value as Exposure)
                  }
                >
                  <option value="B">B — sheltered/suburban</option>
                  <option value="C">C — open terrain (typical)</option>
                  <option value="D">D — flat/coastal</option>
                </select>
              </Field>
              <Field label="Seismic SDS (g)">
                <input
                  type="number"
                  step={0.01}
                  min={0}
                  max={2.5}
                  className={inputClass}
                  value={inputs.sds}
                  onChange={setNumber("sds")}
                />
              </Field>
              <Field label="Column Height (ft)">
                <input
                  type="number"
                  min={8}
                  max={25}
                  className={inputClass}
                  value={inputs.columnHeightFt}
                  onChange={setNumber("columnHeightFt")}
                />
              </Field>
              <Field label="Tilt (deg)">
                <input
                  type="number"
                  min={0}
                  max={15}
                  className={inputClass}
                  value={inputs.tiltDeg}
                  onChange={setNumber("tiltDeg")}
                />
              </Field>
              <Field label="Ground Snow pg (psf)">
                <input
                  type="number"
                  min={0}
                  max={300}
                  className={inputClass}
                  value={inputs.groundSnowPsf}
                  onChange={setNumber("groundSnowPsf")}
                />
              </Field>
              <Field label="Soil Skin Friction (psf)">
                <input
                  type="number"
                  min={50}
                  max={1000}
                  className={inputClass}
                  value={inputs.skinFrictionPsf}
                  onChange={setNumber("skinFrictionPsf")}
                />
              </Field>
              <Field label="Canopy Width (ft)">
                <input
                  type="number"
                  min={10}
                  max={60}
                  className={inputClass}
                  value={inputs.canopyWidthFt}
                  onChange={setNumber("canopyWidthFt")}
                />
              </Field>
              <Field label="Bay Spacing (ft o.c.)">
                <select
                  className={inputClass}
                  value={inputs.baySpacingFt}
                  onChange={(event) =>
                    set(
                      "baySpacingFt",
                      Number(event.target.value) as BaySpacing,
                    )
                  }
                >
                  <option value={18}>18&apos; — 2 stalls</option>
                  <option value={27}>27&apos; — 3 stalls</option>
                  <option value={36}>36&apos; — 4 stalls (default)</option>
                  <option value={45}>45&apos; — 5 stalls</option>
                </select>
              </Field>
              <Field label="Special Wind Region">
                <select
                  className={inputClass}
                  value={inputs.specialWindRegion ? "yes" : "no"}
                  onChange={(event) =>
                    set("specialWindRegion", event.target.value === "yes")
                  }
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — county-mandated (e.g. 130 mph)</option>
                </select>
              </Field>
            </div>
          </section>

          <section className="mt-10">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight">
                Auto-Selected Structure
              </h2>
              <McStatusPill tone={result.tier === "T3" ? "needs-review" : "active"}>
                {result.tierLabel}
              </McStatusPill>
            </div>

            {result.flags.length > 0 && (
              <div className="mt-4 space-y-2">
                {result.flags.map((flag) => (
                  <div
                    key={flag.id}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
                      flag.severity === "critical"
                        ? "border-rose-200 bg-rose-50 text-rose-900"
                        : flag.severity === "warning"
                          ? "border-amber-200 bg-amber-50 text-amber-900"
                          : "border-neutral-200 bg-neutral-50 text-neutral-700",
                    )}
                  >
                    <McStatusPill tone={FLAG_TONES[flag.severity]}>
                      {flag.severity}
                    </McStatusPill>
                    <span className="leading-snug">{flag.message}</span>
                  </div>
                ))}
              </div>
            )}

            {result.selections === null ? (
              <div className="mt-6 flex min-h-[140px] items-center justify-center rounded-xl border border-neutral-200 text-sm text-neutral-500">
                No calibrated selection available for these criteria.
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {result.selections.map((member) => (
                  <div
                    key={member.member}
                    className="rounded-xl border border-neutral-200 bg-white p-5"
                  >
                    <McLabel>{member.member}</McLabel>
                    <div className="mt-2 text-lg font-bold leading-snug">
                      {member.selection}
                    </div>
                    <div className="mt-2 text-xs text-neutral-500">
                      Calibrated range: {member.range}
                    </div>
                    <div className="mt-1 text-xs text-neutral-500">
                      Basis: {member.basis}
                    </div>
                    {member.note && (
                      <p className="mt-3 border-t border-neutral-100 pt-2 text-xs leading-snug text-neutral-600">
                        {member.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="mt-6 max-w-3xl rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs leading-relaxed text-neutral-600">
              Calibration: Salinas Bay, Santa Luna, Waterstone, Arch Village,
              and Chabot calc packages (TKJ Structural Engineering, 2025–26).
              Selections are estimating expectations at the chosen bay spacing —
              not stamped engineering. Snow country and non-C exposures are
              outside the calibration set.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
