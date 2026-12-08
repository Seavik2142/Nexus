"use client";

import { useState } from "react";
import {
  CalendarIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState } from "@/components/ui/StateViews";
import { type HomeSummaryMetrics, isOverdueDate } from "@/lib/home-metrics";
import {
  formatRelativeTime,
  formatShortDate,
  getInitials,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type { IssueSummary } from "@/types/issue";

type FocusTab = "priority" | "my_tasks" | "deadlines";

interface HomeWorkQueuesProps {
  summary: HomeSummaryMetrics;
  onSelectIssue: (key: string) => void;
  onOpenWorkItems: () => void;
  onOpenCreate: () => void;
}

export function HomeWorkQueues({
  summary,
  onSelectIssue,
  onOpenWorkItems,
  onOpenCreate,
}: HomeWorkQueuesProps) {
  const [focusTab, setFocusTab] = useState<FocusTab>("priority");

  const focusTabs: Array<{
    id: FocusTab;
    label: string;
    count: number;
  }> = [
    { id: "priority", label: "Priority", count: summary.priorityQueue.length },
    { id: "my_tasks", label: "My issues", count: summary.myTasks.length },
    {
      id: "deadlines",
      label: "Due soon",
      count: summary.upcomingDeadlines.length,
    },
  ];

  const activeItems: IssueSummary[] =
    focusTab === "priority"
      ? summary.priorityQueue
      : focusTab === "my_tasks"
        ? summary.myTasks
        : summary.upcomingDeadlines;

  const emptyConfig =
    focusTab === "priority"
      ? {
          icon: <StatusIcon status="done" className="size-4" />,
          title: "No high-priority blockers",
          description: "Urgent and high-priority issues are all clear.",
          actionLabel: "View all issues",
          onAction: onOpenWorkItems,
        }
      : focusTab === "my_tasks"
        ? {
            icon: <CheckCircleIcon className="size-4" />,
            title: "Your queue is clear",
            description: "No open issues are currently assigned to you.",
            actionLabel: "Create issue",
            onAction: onOpenCreate,
          }
        : {
            icon: <CalendarIcon className="size-4" />,
            title: "No upcoming due dates",
            description: "Add target dates to schedule sprint milestones.",
            actionLabel: "View all issues",
            onAction: onOpenWorkItems,
          };

  return (
    <section
      aria-label="Focus queue and recent activity"
      className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.18fr]"
    >
      {/* Left: Tabbed Focus Queue */}
      <div className="flex min-w-0 flex-col rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--plane-text)]">
            Focus Queue
          </h2>

          <div
            role="tablist"
            aria-label="Focus queue filter"
            className="inline-flex max-w-full items-center overflow-x-auto rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11.5px]"
          >
            {focusTabs.map((tab) => {
              const active = focusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFocusTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                    active
                      ? "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs ring-1 ring-[var(--plane-border)]"
                      : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-4">
            <EmptyState
              compact
              icon={emptyConfig.icon}
              title={emptyConfig.title}
              description={emptyConfig.description}
              action={
                <button
                  type="button"
                  onClick={emptyConfig.onAction}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
                >
                  {emptyConfig.actionLabel === "Create issue" && (
                    <PlusIcon className="size-3.5" />
                  )}
                  <span>{emptyConfig.actionLabel}</span>
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
            {activeItems.map((item) => {
              const overdue = isOverdueDate(item.due_date);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIssue(item.key)}
                  className="group flex w-full min-w-0 items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
                >
                  <PriorityIcon
                    priority={item.priority}
                    className="size-4 shrink-0"
                  />
                  <span className="w-13 shrink-0 font-mono text-[11.5px] text-[var(--plane-text-muted)]">
                    {item.key}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                    {item.title}
                  </span>
                  {item.due_date && (
                    <span
                      className={`hidden shrink-0 rounded px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums sm:inline-block ${
                        overdue
                          ? "bg-rose-500/12 font-medium text-rose-500"
                          : "text-[var(--plane-text-muted)]"
                      }`}
                    >
                      {formatShortDate(item.due_date)}
                    </span>
                  )}
                  <StatusIcon
                    status={item.status}
                    className="size-3.5 shrink-0"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Recent Activity Stream */}
      <div className="flex min-w-0 flex-col rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Recent Activity
            </h2>
            <p className="mt-0.5 truncate text-xs text-[var(--plane-text-muted)]">
              Latest updated issues across all projects
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWorkItems}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-accent-soft)]"
          >
            <span>View all issues</span>
            <ChevronRightIcon className="size-3.5" />
          </button>
        </div>

        {summary.recentIssues.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-4">
            <EmptyState
              compact
              icon={<StatusIcon status="todo" className="size-4" />}
              title="No issues yet"
              description="Create your first issue to start tracking sprint progress."
              action={
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Create issue</span>
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
            {summary.recentIssues.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectIssue(item.key)}
                className="group flex w-full min-w-0 items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-[var(--plane-hover)] sm:gap-3 sm:px-3.5"
              >
                <StatusIcon
                  status={item.status}
                  className="size-4 shrink-0"
                />
                <span className="w-13 shrink-0 font-mono text-[11.5px] text-[var(--plane-text-muted)]">
                  {item.key}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                  {item.title}
                </span>

                <span
                  className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex ${STATUS_MAP[item.status].badgeClass}`}
                >
                  {STATUS_MAP[item.status].label}
                </span>

                <div className="hidden items-center gap-2 text-xs text-[var(--plane-text-muted)] xl:flex">
                  {item.sub_issues_count > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                      <SubIssueIcon className="size-3.5" />
                      {item.completed_sub_issues_count}/{item.sub_issues_count}
                    </span>
                  )}
                  {item.comments_count > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                      <CommentIcon className="size-3.5" />
                      {item.comments_count}
                    </span>
                  )}
                </div>

                <span className="hidden shrink-0 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] md:inline">
                  {formatRelativeTime(item.updated_at)}
                </span>

                {item.assignee && (
                  <span
                    title={item.assignee.name}
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]"
                  >
                    {getInitials(item.assignee.name)}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
