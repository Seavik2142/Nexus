"use client";

import {
  AnalyticsIcon,
  FilterSlidersIcon,
  PriorityIcon,
  StatusIcon,
} from "@/components/icons/IssueIcons";
import {
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

/* ---------------------------- 1. ANALYTICS VIEW --------------------------- */

interface AnalyticsViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
}

export function AnalyticsView({ issues, users }: AnalyticsViewProps) {
  const total = issues.length;
  const done = issues.filter((i) => i.status === "done").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Workspace Analytics
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Live metrics and team workload across your workspace.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--plane-accent-text)]">
          <AnalyticsIcon className="h-4 w-4" />
          {pct}% Done
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Status Breakdown */}
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Distribution by State
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_STATUSES.map((s) => {
              const count = issues.filter((i) => i.status === s.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={s.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--plane-text)]">
                      <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                      {s.label}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--plane-text-secondary)]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--plane-accent)]"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Distribution by Priority
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_PRIORITIES.map((p) => {
              const count = issues.filter((i) => i.priority === p.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={p.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--plane-text)]">
                      <PriorityIcon
                        priority={p.value}
                        className="h-3.5 w-3.5"
                      />
                      {p.label}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--plane-text-secondary)]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full bg-sky-500"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Team Workload */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
          Team Workload
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {users.map((member) => {
            const assigned = issues.filter((i) => i.assignee_id === member.id);
            const completed = assigned.filter((i) => i.status === "done").length;
            return (
              <div
                key={member.id}
                className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-xs font-semibold text-[var(--plane-accent-text)]">
                    {getInitials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                      {member.name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--plane-text-muted)]">
                      {member.email}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[var(--plane-border)] pt-2.5 font-mono text-xs text-[var(--plane-text-secondary)]">
                  <span>{assigned.length} assigned</span>
                  <span className="text-emerald-500">{completed} done</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- 3. SAVED VIEWS ----------------------------- */

interface SavedViewsProps {
  issues: IssueSummary[];
  onApplyPreset: (filter: {
    status?: IssueStatus | "all";
    search?: string;
  }) => void;
}

export function SavedViewsView({ issues, onApplyPreset }: SavedViewsProps) {
  const presets = [
    {
      title: "Active Sprint Work",
      description:
        "Work items currently in progress across the engineering team.",
      count: issues.filter((i) => i.status === "in_progress").length,
      action: () => onApplyPreset({ status: "in_progress" }),
    },
    {
      title: "Ready for Review",
      description: "Pull requests and deliverables awaiting peer review.",
      count: issues.filter((i) => i.status === "in_review").length,
      action: () => onApplyPreset({ status: "in_review" }),
    },
    {
      title: "Upcoming Todo",
      description: "Prioritized work items accepted and ready to start.",
      count: issues.filter((i) => i.status === "todo").length,
      action: () => onApplyPreset({ status: "todo" }),
    },
    {
      title: "Completed Deliverables",
      description: "All work items marked Done in this workspace.",
      count: issues.filter((i) => i.status === "done").length,
      action: () => onApplyPreset({ status: "done" }),
    },
  ];

  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-5 p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
          Saved Views
        </h2>
        <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
          One-click filtered perspectives over your project work items.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {presets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            onClick={preset.action}
            className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5 text-left transition hover:border-[var(--plane-accent)]/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[var(--plane-text)]">
                <FilterSlidersIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
                {preset.title}
              </span>
              <span className="rounded-md bg-[var(--plane-accent-soft)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--plane-accent-text)]">
                {preset.count}
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-[var(--plane-text-secondary)]">
              {preset.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
