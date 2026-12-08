"use client";

import { useState } from "react";
import {
  AutomationsIcon,
  CheckCircleIcon,
  CheckIcon,
  CubeIcon,
  CustomizeIcon,
  PlusIcon,
  ProjectProgressPie,
  SpinnerIcon,
  TeamSquareIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  ProjectIcon,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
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

/* ------------------------ 1. PROJECTS DIRECTORY VIEW ---------------------- */

interface ProjectsDirectoryViewProps {
  projects: WorkspaceProject[];
  projectProgressMap: Record<string, number>;
  projectCountsMap: Record<string, { total: number; open: number }>;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
}

export function ProjectsDirectoryView({
  projects,
  projectProgressMap,
  projectCountsMap,
  onSelectProject,
  onOpenCreateProject,
}: ProjectsDirectoryViewProps) {
  return (
    <div className="animate-fade-up mx-auto max-w-[1160px] space-y-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Projects
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Track milestones, delivery velocity, and scope across all workspace
            projects.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateProject}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white shadow-[0_2px_10px_rgba(63,118,255,0.35)] transition hover:bg-[var(--plane-accent-hover)]"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          New project
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
        <div className="grid grid-cols-[1fr_96px_120px_140px] border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
          <span>Project</span>
          <span>Key</span>
          <span>Scope</span>
          <span className="text-right">Progress</span>
        </div>

        <div className="divide-y divide-[var(--plane-border)]">
          {projects.map((project) => {
            const pct = projectProgressMap[project.id] ?? 0;
            const counts = projectCountsMap[project.id] ?? {
              total: 0,
              open: 0,
            };
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onSelectProject(project.id)}
                className="group grid w-full grid-cols-[1fr_96px_120px_140px] items-center px-5 py-3.5 text-left transition hover:bg-[var(--plane-hover)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] group-hover:text-[var(--plane-accent-text)]">
                    <ProjectIcon icon={project.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                      {project.name}
                    </p>
                    <p className="text-[11.5px] text-[var(--plane-text-muted)]">
                      {project.labelName
                        ? `Scoped to #${project.labelName}`
                        : "All workspace items"}
                    </p>
                  </div>
                </div>

                <span className="font-mono text-xs text-[var(--plane-text-secondary)]">
                  {project.key}
                </span>

                <span className="font-mono text-xs tabular-nums text-[var(--plane-text-secondary)]">
                  {counts.open} open / {counts.total}
                </span>

                <div className="flex items-center justify-end gap-2">
                  <ProjectProgressPie
                    percent={pct}
                    className="h-4 w-4 text-[var(--plane-text-secondary)]"
                  />
                  <span className="w-9 text-right font-mono text-xs font-medium tabular-nums text-[var(--plane-text)]">
                    {pct}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------- 4. AUTOMATIONS VIEW --------------------------- */

interface AutomationRule {
  id: string;
  title: string;
  trigger: string;
  action: string;
  enabled: boolean;
  builtinKey: "claim_urgent" | "promote_scheduled" | "close_completed_epics";
}

const INITIAL_AUTOMATIONS: AutomationRule[] = [
  {
    id: "auto-1",
    title: "Auto-claim urgent unassigned issues",
    trigger: "When an Urgent or High issue has no assignee",
    action: "Assign it directly to you",
    enabled: true,
    builtinKey: "claim_urgent",
  },
  {
    id: "auto-2",
    title: "Promote scheduled backlog items to Todo",
    trigger: "When a Backlog item receives a target due date",
    action: "Move state automatically to Todo",
    enabled: true,
    builtinKey: "promote_scheduled",
  },
  {
    id: "auto-3",
    title: "Complete parent items when all sub-issues finish",
    trigger: "When every sub-issue under a parent is marked Done",
    action: "Mark the parent work item as Done",
    enabled: false,
    builtinKey: "close_completed_epics",
  },
];

interface AutomationsViewProps {
  issues: IssueSummary[];
  currentUserId: number | null;
  onMutated: () => Promise<void>;
}

export function AutomationsView({
  issues,
  currentUserId,
  onMutated,
}: AutomationsViewProps) {
  const [rules, setRules] = useState<AutomationRule[]>(INITIAL_AUTOMATIONS);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleRule(id: string) {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    );
  }

  async function runRule(rule: AutomationRule) {
    setError(null);
    setFeedback(null);
    setRunningId(rule.id);

    try {
      let targets: IssueSummary[] = [];
      if (rule.builtinKey === "claim_urgent") {
        if (currentUserId === null) {
          setFeedback("Sign in to assign items to yourself.");
          return;
        }
        targets = issues.filter(
          (i) =>
            i.assignee_id === null &&
            i.status !== "done" &&
            i.status !== "canceled" &&
            (i.priority === "urgent" || i.priority === "high"),
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { assignee_id: currentUserId });
        }
      } else if (rule.builtinKey === "promote_scheduled") {
        targets = issues.filter(
          (i) => i.status === "backlog" && Boolean(i.due_date),
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { status: "todo" });
        }
      } else if (rule.builtinKey === "close_completed_epics") {
        targets = issues.filter(
          (i) =>
            i.status !== "done" &&
            i.sub_issues_count > 0 &&
            i.completed_sub_issues_count === i.sub_issues_count,
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { status: "done" });
        }
      }

      if (targets.length === 0) {
        setFeedback(`"${rule.title}" checked — 0 items needed updates.`);
      } else {
        await onMutated();
        setFeedback(
          `"${rule.title}" updated ${targets.length} work item${targets.length === 1 ? "" : "s"}.`,
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRunningId(null);
    }
  }

  return (
    <div className="animate-fade-up mx-auto max-w-[1060px] space-y-5 p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Automations
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Streamline repetitive triage and status updates across your
            workspace.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1 font-mono text-xs text-[var(--plane-text-secondary)]">
          <AutomationsIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
          {rules.filter((r) => r.enabled).length} active
        </span>
      </div>

      {error && (
        <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckIcon className="h-3.5 w-3.5" />
          {feedback}
        </div>
      )}

      <div className="space-y-3">
        {rules.map((rule) => {
          const isRunning = runningId === rule.id;
          return (
            <div
              key={rule.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <AutomationsIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
                  <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
                    {rule.title}
                  </h3>
                </div>
                <p className="text-xs text-[var(--plane-text-secondary)]">
                  <span className="font-medium text-[var(--plane-text)]">
                    If:
                  </span>{" "}
                  {rule.trigger}{" "}
                  <span className="mx-1 text-[var(--plane-text-muted)]">→</span>
                  <span className="font-medium text-[var(--plane-text)]">
                    Then:
                  </span>{" "}
                  {rule.action}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runRule(rule)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-accent)] hover:text-[var(--plane-accent-text)] disabled:opacity-50"
                >
                  {isRunning && <SpinnerIcon className="h-3 w-3" />}
                  Run now
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle ${rule.title}`}
                  onClick={() => toggleRule(rule.id)}
                  className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition ${
                    rule.enabled
                      ? "bg-[var(--plane-accent)]"
                      : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                      rule.enabled ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------- 5. TEAMS VIEW ------------------------------ */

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
