"use client";

import {
  CheckCircleIcon,
  ChevronRightIcon,
  CycleIcon,
  FocusTargetIcon,
  IntakeIcon,
} from "@/components/icons/IssueIcons";
import type { HomeSummaryMetrics } from "@/lib/home-metrics";
import type { IssueStatus } from "@/types/issue";

interface HomeKpiGridProps {
  summary: HomeSummaryMetrics;
  onJumpToStatus: (status: IssueStatus) => void;
  onOpenMyTasks: () => void;
  onOpenInbox: () => void;
}

export function HomeKpiGrid({
  summary,
  onJumpToStatus,
  onOpenMyTasks,
  onOpenInbox,
}: HomeKpiGridProps) {
  const metrics = [
    {
      id: "completion",
      label: "Completion rate",
      value: `${summary.completionRate}%`,
      badge: `${summary.completed}/${summary.total} shipped`,
      badgeTone: "emerald" as const,
      caption: "Click to inspect completed items",
      icon: <CheckCircleIcon className="size-3.5" />,
      onClick: () => onJumpToStatus("done"),
    },
    {
      id: "active",
      label: "Active sprint",
      value: String(summary.active),
      badge:
        summary.totalPoints > 0
          ? `${summary.completedPoints}/${summary.totalPoints} pts`
          : "In flight",
      badgeTone: "accent" as const,
      caption: "In progress and under review",
      icon: <CycleIcon className="size-3.5" />,
      onClick: () => onJumpToStatus("in_progress"),
    },
    {
      id: "my-issues",
      label: "My open issues",
      value: String(summary.myOpen),
      badge:
        summary.overdue > 0 ? `${summary.overdue} overdue` : "On schedule",
      badgeTone:
        summary.overdue > 0 ? ("rose" as const) : ("neutral" as const),
      caption:
        summary.overdue > 0
          ? "Review past-due target dates"
          : "Assigned to you across projects",
      icon: <FocusTargetIcon className="size-3.5" />,
      onClick: onOpenMyTasks,
    },
    {
      id: "triage",
      label: "Needs triage",
      value: String(summary.inbox),
      badge: summary.inbox > 0 ? "Action needed" : "Clear",
      badgeTone: summary.inbox > 0 ? ("neutral" as const) : ("emerald" as const),
      caption:
        summary.inbox > 0
          ? "Backlog or unassigned work items"
          : "All open issues triaged",
      icon: <IntakeIcon className="size-3.5" />,
      onClick: onOpenInbox,
    },
  ];

  const badgeClassMap = {
    emerald:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    accent:
      "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)] border-[var(--plane-accent)]/25",
    rose: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    neutral:
      "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] border-[var(--plane-border)]",
  };

  return (
    <section
      aria-label="Workspace key metrics"
      className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]"
    >
      <div className="grid grid-cols-1 divide-y divide-[var(--plane-border)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {metrics.map((metric, idx) => (
          <button
            key={metric.id}
            type="button"
            onClick={metric.onClick}
            className={`group flex min-w-0 flex-col justify-between p-4 text-left transition duration-150 hover:bg-[var(--plane-hover)] sm:p-5 ${
              idx % 2 === 1 ? "sm:border-l sm:border-[var(--plane-border)] lg:border-l-0" : ""
            } ${
              idx >= 2 ? "sm:border-t sm:border-[var(--plane-border)] lg:border-t-0" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--plane-text-muted)]">
                <span className="text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-accent-text)]">
                  {metric.icon}
                </span>
                <span>{metric.label}</span>
              </span>
              <ChevronRightIcon className="size-3.5 text-[var(--plane-text-muted)] opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
            </div>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[28px] font-semibold leading-none tabular-nums text-[var(--plane-text)]">
                {metric.value}
              </span>
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums ${badgeClassMap[metric.badgeTone]}`}
              >
                {metric.badge}
              </span>
            </div>

            <p className="mt-2.5 truncate text-xs text-[var(--plane-text-muted)]">
              {metric.caption}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
