export type WorkspaceSlug = "company" | "cdg" | "pf" | "sp";

export type WorkspaceNavItem = {
  label: string;
  segment: string;
};

export type WorkspaceDefinition = {
  slug: WorkspaceSlug;
  /** Short label used in the workspace switcher. */
  switcherLabel: string;
  /** Full name rendered in the masthead above "Mission Control". */
  name: string;
  /** Name of the OpenClaw board group backing this workspace (null = all groups). */
  boardGroupName: string | null;
  nav: WorkspaceNavItem[];
};

const CDG_NAV: WorkspaceNavItem[] = [
  { label: "Dashboard", segment: "dashboard" },
  { label: "Projects", segment: "projects" },
  { label: "Automation", segment: "automation" },
  { label: "Fabrication", segment: "fabrication" },
  { label: "Growth", segment: "growth" },
  { label: "Admin", segment: "admin" },
];

const SP_NAV: WorkspaceNavItem[] = [
  { label: "Dashboard", segment: "dashboard" },
  { label: "Roadmap", segment: "projects" },
  { label: "Agents", segment: "agents" },
  { label: "Operations", segment: "operations" },
  { label: "Admin", segment: "admin" },
];

const PF_NAV: WorkspaceNavItem[] = [
  { label: "Dashboard", segment: "dashboard" },
  { label: "Accounts", segment: "accounts" },
  { label: "Mortgage", segment: "mortgage" },
  { label: "Retirement", segment: "retirement" },
  { label: "Admin", segment: "admin" },
];

const COMPANY_NAV: WorkspaceNavItem[] = [
  { label: "Dashboard", segment: "dashboard" },
  { label: "Admin", segment: "admin" },
];

export const WORKSPACES: WorkspaceDefinition[] = [
  {
    slug: "company",
    switcherLabel: "Company",
    name: "Company Overview",
    boardGroupName: null,
    nav: COMPANY_NAV,
  },
  {
    slug: "cdg",
    switcherLabel: "CDG",
    name: "Current Design Group",
    boardGroupName: "CDG",
    nav: CDG_NAV,
  },
  {
    slug: "pf",
    switcherLabel: "PF",
    name: "Personal Finance",
    boardGroupName: "PF",
    nav: PF_NAV,
  },
  {
    slug: "sp",
    switcherLabel: "SP",
    name: "Simple Pro",
    boardGroupName: "SP",
    nav: SP_NAV,
  },
];

export function getWorkspace(slug: string): WorkspaceDefinition | undefined {
  return WORKSPACES.find((workspace) => workspace.slug === slug);
}

export function isWorkspaceSlug(slug: string): slug is WorkspaceSlug {
  return WORKSPACES.some((workspace) => workspace.slug === slug);
}
