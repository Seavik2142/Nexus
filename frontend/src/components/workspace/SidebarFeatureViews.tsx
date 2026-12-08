"use client";

import {
  CheckCircleIcon,
  CubeIcon,
  CustomizeIcon,
  TeamSquareIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { getInitials } from "@/lib/issue-meta";
import type { IssueSummary, TeamMember } from "@/types/issue";

/* ------------------------- SIDEBAR PREFERENCES TYPE ----------------------- */

export interface SidebarPreferences {
  showReviews: boolean;
  showDocuments: boolean;
  showAgent: boolean;
  showViews: boolean;
  showAutomations: boolean;
  showTeams: boolean;
}

export const DEFAULT_SIDEBAR_PREFS: SidebarPreferences = {
  showReviews: true,
  showDocuments: true,
  showAgent: true,
  showViews: true,
  showAutomations: true,
  showTeams: true,
};

/* ----------------------------- 1. TEAMS VIEW ------------------------------ */

interface TeamsViewProps {
  teamName: string;
  users: TeamMember[];
  issues: IssueSummary[];
  onOpenIssues: () => void;
  onOpenProjects: () => void;
  onOpenMembers: () => void;
}

export function TeamsView({
  teamName,
  users,
  issues,
  onOpenIssues,
  onOpenProjects,
  onOpenMembers,
}: TeamsViewProps) {
  const openCount = issues.filter(
    (i) => i.status !== "done" && i.status !== "canceled",
  ).length;
  const doneCount = issues.filter((i) => i.status === "done").length;

  return (
    <div className="animate-fade-up mx-auto max-w-[1060px] space-y-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Teams
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Manage engineering teams, ownership, and team-level workflows.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMembers}
          className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
        >
          Manage members
        </button>
      </div>

      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/30">
              <TeamSquareIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold text-[var(--plane-text)]">
                  {teamName}
                </h3>
                <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                  NEX
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--plane-text-secondary)]">
                {users.length} members · {openCount} open issues · {doneCount}{" "}
                completed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenIssues}
              className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-accent)]"
            >
              Open Issues
            </button>
            <button
              type="button"
              onClick={onOpenProjects}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <CubeIcon className="h-3.5 w-3.5" />
              Projects
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--plane-border)] pt-4">
          {users.map((u) => (
            <div
              key={u.id}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--plane-border)] bg-[var(--plane-canvas)] py-1 pl-1.5 pr-3 text-xs text-[var(--plane-text)]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                {getInitials(u.name)}
              </span>
              <span>{u.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------- 6. CUSTOMIZE SIDEBAR MODAL ----------------------- */

interface CustomizeSidebarModalProps {
  open: boolean;
  prefs: SidebarPreferences;
  onChange: (next: SidebarPreferences) => void;
  onClose: () => void;
}

export function CustomizeSidebarModal({
  open,
  prefs,
  onChange,
  onClose,
}: CustomizeSidebarModalProps) {
  if (!open) return null;

  const items: Array<{
    key: keyof SidebarPreferences;
    label: string;
    description: string;
  }> = [
    {
      key: "showReviews",
      label: "Reviews",
      description: "Show pending code and deliverable reviews in the top stack",
    },
    {
      key: "showDocuments",
      label: "Documents",
      description: "Quick access to workspace specs, PRDs, and checklists",
    },
    {
      key: "showAgent",
      label: "Agent",
      description: "Show Nexus Agent assistant in the primary sidebar",
    },
    {
      key: "showViews",
      label: "Views",
      description: "Show saved filtered views under Workspace",
    },
    {
      key: "showAutomations",
      label: "Automations",
      description: "Show workflow automation rules under Workspace",
    },
    {
      key: "showTeams",
      label: "Your teams",
      description: "Show expandable team navigation tree in the sidebar",
    },
  ];

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Customize sidebar"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CustomizeIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Customize sidebar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--plane-border)] px-5 py-2">
          {items.map((item) => {
            const enabled = prefs[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--plane-text)]">
                    {item.label}
                  </p>
                  <p className="text-[11.5px] text-[var(--plane-text-muted)]">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Show ${item.label}`}
                  onClick={() =>
                    onChange({ ...prefs, [item.key]: !prefs[item.key] })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                    enabled
                      ? "bg-[var(--plane-accent)]"
                      : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition ${
                      enabled ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_SIDEBAR_PREFS)}
            className="text-xs font-medium text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
          >
            Reset to defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
          >
            <CheckCircleIcon className="h-3.5 w-3.5" />
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
