import { notFound, redirect } from "next/navigation";

import { getWorkspace } from "@/lib/workspaces";

export default async function WorkspaceIndexPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace: slug } = await params;
  if (!getWorkspace(slug)) {
    notFound();
  }
  redirect(`/${slug}/dashboard`);
}
