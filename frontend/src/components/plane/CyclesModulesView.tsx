"use client";

import {
  CycleIcon,
  ModuleIcon,
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { getInitials } from "@/lib/issue-meta";
import type { IssueLabel, IssueSummary } from "@/types/issue";

interface CyclesViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
}

export function CyclesView({ issues, onSelectIssue }: CyclesViewProps) {
  const activeCycleIssues = issues.filter((i) => i.status !== "canceled");
  const total = activeCycleIssues.length;
  const done = activeCycleIssues.filter((i) => i.status === "done").length;
  const started = activeCycleIssues.filter(
    (i) => i.status === "in_progress" || i.status === "in_review",
  ).length;
  const unstarted = Math.max(0, total - done - started);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--plane-accent-text)]">
            <CycleIcon className="h-3.5 w-3.5" />
            Active Sprint
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Cycle 14 — Core Collaboration &amp; Auth
          </h2>
          <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
            2-week iteration · Automatically tracks completed vs. remaining
            scope
          </p>
        </div>

        <div className="flex items-center gap-5 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] px-5 py-3">
          <div>
            <p className="text-[11px] text-[var(--plane-text-muted)]">
              Progress
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--plane-accent-text)]">
              {pct}%
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--plane-border)]" />
          <div>
            <p className="text-[11px] text-[var(--plane-text-muted)]">Done</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {done}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--plane-border)]" />
          <div>
            <p className="text-[11px] text-[var(--plane-text-muted)]">
              Started
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-300">
              {started}
            </p>
          </div>
          <div className="h-8 w-px bg-[var(--plane-border)]" />
          <div>
            <p className="text-[11px] text-[var(--plane-text-muted)]">
              Unstarted
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[var(--plane-text-secondary)]">
              {unstarted}
            </p>
          </div>
        </div>
      </div>

      {/* Burn-up Progress Card */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--plane-text)]">
            Cycle Progress &amp; Velocity
          </span>
          <span className="font-mono text-[var(--plane-text-secondary)]">
            {done} / {total} work items completed
          </span>
        </div>

        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
          <div
            className="bg-emerald-500 transition-all duration-300"
            style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
          />
          <div
            className="bg-[var(--plane-accent)] transition-all duration-300"
            style={{ width: `${total > 0 ? (started / total) * 100 : 0}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center gap-5 text-[11.5px] text-[var(--plane-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Completed ({done})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--plane-accent)]" />
            In Progress / Review ({started})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--plane-border-strong)]" />
            Remaining ({unstarted})
          </span>
        </div>
      </div>

      {/* Cycle Work Items */}
      <div className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
        <div className="border-b border-[var(--plane-border)] px-4 py-3 text-xs font-semibold text-[var(--plane-text)]">
          Cycle Work Items ({activeCycleIssues.length})
        </div>
        <div className="divide-y divide-[var(--plane-border)]">
          {activeCycleIssues.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIssue(item.key)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
            >
              <PriorityIcon priority={item.priority} className="h-4 w-4" />
              <span className="w-14 font-mono text-xs text-[var(--plane-text-muted)]">
                {item.key}
              </span>
              <StatusIcon status={item.status} className="h-4 w-4" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[var(--plane-text)]">
                {item.title}
              </span>
              {item.assignee && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]">
                  {getInitials(item.assignee.name)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ModulesViewProps {
  issues: IssueSummary[];
  labels: IssueLabel[];
  onSelectIssue: (key: string) => void;
  onSelectLabel: (labelId: string) => void;
}

export function ModulesView({
  issues,
  labels,
  onSelectIssue,
  onSelectLabel,
}: ModulesViewProps) {
  const epicParents = issues.filter((i) => i.sub_issues_count > 0);

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
          Modules &amp; Feature Tracks
        </h2>
        <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
          Goal-based groupings across parent epics and project capability
          labels.
        </p>
      </div>

      {/* Epic Modules (Parent Work Items with Sub-issues) */}
      {epicParents.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
            Active Epics ({epicParents.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {epicParents.map((epic) => {
              const pct =
                epic.sub_issues_count > 0
                  ? Math.round(
                      (epic.completed_sub_issues_count /
                        epic.sub_issues_count) *
                        100,
                    )
                  : 0;
              return (
                <button
                  key={epic.id}
                  type="button"
                  onClick={() => onSelectIssue(epic.key)}
                  className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5 text-left transition hover:border-[var(--plane-accent)]/50 hover:shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--plane-accent-text)]">
                      <ModuleIcon className="h-4 w-4" />
                      {epic.key}
                    </span>
                    <StatusIcon status={epic.status} className="h-4 w-4" />
                  </div>
                  <h4 className="mt-2.5 text-[15px] font-semibold text-[var(--plane-text)]">
                    {epic.title}
                  </h4>
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--plane-text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <SubIssueIcon className="h-3.5 w-3.5" />
                        {epic.completed_sub_issues_count}/
                        {epic.sub_issues_count} sub-items completed
                      </span>
                      <span className="font-mono font-medium text-[var(--plane-accent-text)]">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--plane-accent)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Capability Modules from Workspace Labels */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
          Functional Streams ({labels.length})
        </h3>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {labels.map((label) => {
            const matching = issues.filter((i) =>
              i.labels.some((l) => l.id === label.id),
            );
            const doneCount = matching.filter(
              (i) => i.status === "done",
            ).length;
            const pct =
              matching.length > 0
                ? Math.round((doneCount / matching.length) * 100)
                : 0;

            return (
              <button
                key={label.id}
                type="button"
                onClick={() => onSelectLabel(String(label.id))}
                className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 text-left transition hover:border-[var(--plane-accent)]/50 hover:shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--plane-text)]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--plane-text-muted)]">
                    {matching.length} items
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-[var(--plane-text-secondary)]">
                  {label.description || "Grouped work items under this stream."}
                </p>
                <div className="mt-3.5 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: label.color,
                      }}
                    />
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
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
