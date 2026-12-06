"use client";

import {
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState } from "@/components/ui/StateViews";
import { getInitials, ISSUE_STATUSES, STATUS_MAP } from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary } from "@/types/issue";

interface HomeDashboardViewProps {
  userName: string | null;
  workspaceName: string;
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onOpenCreate: () => void;
  onJumpToStatus: (status: IssueStatus) => void;
  onOpenWorkItems: () => void;
}

export function HomeDashboardView({
  userName,
  workspaceName,
  issues,
  onSelectIssue,
  onOpenCreate,
  onJumpToStatus,
  onOpenWorkItems,
}: HomeDashboardViewProps) {
  const total = issues.length;
  const inProgress = issues.filter(
    (i) => i.status === "in_progress" || i.status === "in_review",
  ).length;
  const completed = issues.filter((i) => i.status === "done").length;
  const backlog = issues.filter((i) => i.status === "backlog").length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const statusBreakdown = ISSUE_STATUSES.map((meta) => ({
    meta,
    count: issues.filter((i) => i.status === meta.value).length,
  }));
  const maxStatusCount = Math.max(1, ...statusBreakdown.map((s) => s.count));

  const priorityQueue = issues
    .filter(
      (i) =>
        (i.priority === "urgent" || i.priority === "high") &&
        i.status !== "done" &&
        i.status !== "canceled",
    )
    .slice(0, 5);

  return (
    <div className="animate-fade-up mx-auto max-w-[1280px] space-y-6 p-5 sm:p-7">
      {/* Plane Home Greeting Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)] sm:text-2xl">
            {userName
              ? `Welcome back, ${userName}`
              : `Welcome to ${workspaceName}`}
          </h2>
          <p className="mt-1 text-[13.5px] text-[var(--plane-text-secondary)]">
            Live overview of work items, velocity, and priority items across{" "}
            <span className="font-medium text-[var(--plane-text)]">
              Nexus Core
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenWorkItems}
            className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
          >
            View all work items
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-[13px] font-medium text-white shadow-[0_2px_12px_rgba(63,118,255,0.35)] transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
          >
            <PlusIcon className="h-4 w-4" />
            Add Work Item
          </button>
        </div>
      </div>

      {/* Plane 4 KPI Metric Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          {
            label: "Total Work Items",
            value: total,
            sub: `${completionRate}% completion rate`,
            accent: "text-[var(--plane-accent-text)]",
          },
          {
            label: "Active & In Review",
            value: inProgress,
            sub: "Currently moving in sprint",
            accent: "text-amber-600 dark:text-amber-300",
          },
          {
            label: "Completed",
            value: completed,
            sub: "Shipped and closed",
            accent: "text-emerald-600 dark:text-emerald-400",
          },
          {
            label: "Intake / Backlog",
            value: backlog,
            sub: "Ready for triage",
            accent: "text-[var(--plane-text-secondary)]",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition hover:border-[var(--plane-border-strong)]"
          >
            <p className="text-[12.5px] font-medium text-[var(--plane-text-secondary)]">
              {kpi.label}
            </p>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${kpi.accent}`}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-[11.5px] text-[var(--plane-text-muted)]">
              {kpi.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Main Widgets Grid: Work Items by State + High Priority Focus */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        {/* State Distribution Bar Chart */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
                Work Items by State
              </h3>
              <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                Click any bar to filter Work Items by that state
              </p>
            </div>
            <span className="rounded-md bg-[var(--plane-accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--plane-accent-text)]">
              NEX
            </span>
          </div>

          <div className="mt-6 grid h-48 grid-cols-6 items-end gap-3 border-b border-[var(--plane-border)] pb-3">
            {statusBreakdown.map(({ meta, count }) => {
              const heightPct = Math.max(
                count > 0 ? 18 : 6,
                Math.round((count / maxStatusCount) * 100),
              );
              const isHighlight =
                meta.value === "in_progress" || meta.value === "in_review";
              return (
                <button
                  key={meta.value}
                  type="button"
                  onClick={() => onJumpToStatus(meta.value)}
                  className="group flex h-full flex-col items-center justify-end gap-2"
                >
                  <span className="font-mono text-[11.5px] tabular-nums text-[var(--plane-text-secondary)] group-hover:text-[var(--plane-text)]">
                    {count}
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[44px] rounded-t-md transition-all duration-300 ${
                      isHighlight
                        ? "bg-[var(--plane-accent)] group-hover:brightness-110"
                        : meta.value === "done"
                          ? "bg-emerald-500/80 group-hover:bg-emerald-500"
                          : "bg-[#3F76FF]/30 group-hover:bg-[#3F76FF]/55"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-6 gap-2 text-center">
            {statusBreakdown.map(({ meta }) => (
              <span
                key={meta.value}
                className="truncate text-[11px] text-[var(--plane-text-muted)]"
              >
                {meta.label}
              </span>
            ))}
          </div>
        </div>

        {/* High Priority Focus Card */}
        <div className="flex flex-col rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
                Priority Focus
              </h3>
              <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                Urgent and high priority open work items
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[var(--plane-text-muted)]">
              {priorityQueue.length}
            </span>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                compact
                icon={<StatusIcon status="done" className="h-4 w-4" />}
                title="All high-priority work clear"
                description="No urgent or high priority open items right now."
              />
            </div>
          ) : (
            <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
              {priorityQueue.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIssue(item.key)}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
                >
                  <PriorityIcon priority={item.priority} className="h-4 w-4" />
                  <span className="shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                    {item.key}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--plane-text)]">
                    {item.title}
                  </span>
                  <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Work Items */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
            Recent Work Items
          </h3>
          <button
            type="button"
            onClick={onOpenWorkItems}
            className="text-xs font-medium text-[var(--plane-accent-text)] transition hover:underline"
          >
            Open Work Items →
          </button>
        </div>

        <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
          {issues.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIssue(item.key)}
              className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
            >
              <StatusIcon status={item.status} className="h-4 w-4 shrink-0" />
              <span className="w-14 shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                {item.key}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[var(--plane-text)]">
                {item.title}
              </span>
              <span
                className={`hidden rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${STATUS_MAP[item.status].badgeClass}`}
              >
                {STATUS_MAP[item.status].label}
              </span>
              <div className="hidden items-center gap-2.5 text-xs text-[var(--plane-text-muted)] md:flex">
                {item.sub_issues_count > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <SubIssueIcon className="h-3.5 w-3.5" />
                    {item.completed_sub_issues_count}/{item.sub_issues_count}
                  </span>
                )}
                {item.comments_count > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                    <CommentIcon className="h-3.5 w-3.5" />
                    {item.comments_count}
                  </span>
                )}
              </div>
              {item.assignee && (
                <span
                  title={item.assignee.name}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]"
                >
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
