import type { ReactNode } from "react";

import { Archivo } from "next/font/google";
import { notFound } from "next/navigation";

import { WorkspaceHeader } from "@/components/mission-control/WorkspaceHeader";
import { getWorkspace } from "@/lib/workspaces";

const mcFont = Archivo({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mc",
  weight: ["400", "500", "600", "700", "800"],
});

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspace: string }>;
}) {
  const { workspace: slug } = await params;
  const workspace = getWorkspace(slug);
  if (!workspace) {
    notFound();
  }

  return (
    <div
      className={`${mcFont.variable} min-h-screen bg-white font-mc text-neutral-900`}
    >
      <WorkspaceHeader workspace={workspace} />
      <main className="mx-auto w-full max-w-[1700px] px-6 pb-16 lg:px-10">
        {children}
      </main>
    </div>
  );
}
