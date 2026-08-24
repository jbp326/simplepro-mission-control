import Link from "next/link";
import { notFound } from "next/navigation";

import {
  AskEveButton,
  McPageTitle,
} from "@/components/mission-control/primitives";
import { getWorkspace } from "@/lib/workspaces";

const ADMIN_LINKS = [
  { href: "/boards", label: "Boards", note: "OpenClaw board management" },
  { href: "/agents", label: "Agents", note: "Agent lifecycle and identity" },
  { href: "/approvals", label: "Approvals", note: "Pending approval queue" },
  { href: "/activity", label: "Activity", note: "Full audit timeline" },
  { href: "/gateways", label: "Gateways", note: "Runtime connections" },
  { href: "/settings", label: "Settings", note: "Organization settings" },
];

export default async function WorkspaceSectionPage({
  params,
}: {
  params: Promise<{ workspace: string; section: string }>;
}) {
  const { workspace: slug, section } = await params;
  const workspace = getWorkspace(slug);
  const navItem = workspace?.nav.find((item) => item.segment === section);
  if (!workspace || !navItem) {
    notFound();
  }

  if (section === "admin") {
    return (
      <>
        <McPageTitle title="Admin" actions={<AskEveButton />} />
        <p className="max-w-2xl text-sm leading-relaxed text-neutral-500">
          Direct access to the underlying OpenClaw control surfaces while the
          v4 admin experience is being built.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href={`/${workspace.slug}/ledger`}
            className="rounded-xl border border-neutral-400 p-5 transition-colors hover:border-neutral-900"
          >
            <div className="text-base font-bold">Autopilot Ledger</div>
            <div className="mt-1 text-xs text-neutral-500">
              Agent autonomy levels, ceilings, and track records
            </div>
          </Link>
          {ADMIN_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl border border-neutral-200 p-5 transition-colors hover:border-neutral-400"
            >
              <div className="text-base font-bold">{link.label}</div>
              <div className="mt-1 text-xs text-neutral-500">{link.note}</div>
            </Link>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <McPageTitle title={navItem.label} actions={<AskEveButton />} />
      <div className="mx-auto mt-12 max-w-xl rounded-xl border border-neutral-200 p-10 text-center">
        <h2 className="text-xl font-bold tracking-tight">
          {navItem.label} is on the build plan
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-500">
          This section of the {workspace.name} workspace hasn&apos;t been built
          yet. The dashboard is live now; this surface lands in an upcoming
          milestone.
        </p>
        <Link
          href={`/${workspace.slug}/dashboard`}
          className="mt-6 inline-block rounded-lg bg-neutral-900 px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85"
        >
          Back to dashboard
        </Link>
      </div>
    </>
  );
}
