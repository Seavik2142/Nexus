"use client";

import {
  BoardViewIcon,
  CheckCircleIcon,
  PlusIcon,
} from "@/components/icons/IssueIcons";
import {
  getFormattedToday,
  getGreetingLabel,
  type HomeSummaryMetrics,
} from "@/lib/home-metrics";

interface HomeHeaderProps {
  userName: string | null;
  workspaceName: string;
  summary: HomeSummaryMetrics;
  onOpenCreate: () => void;
  onOpenBoard: () => void;
  onOpenMyTasks: () => void;
}

export function HomeHeader({
  userName,
  workspaceName,
  summary,
  onOpenCreate,
  onOpenBoard,
  onOpenMyTasks,
}: HomeHeaderProps) {
  const firstName = userName?.trim().split(/\s+/)[0] || null;
  const greeting = getGreetingLabel();
  const todayLabel = getFormattedToday();

  return (
    <header className="flex flex-col justify-between gap-4 border-b border-[var(--plane-border)] pb-5 md:flex-row md:items-end">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--plane-text-muted)]">
          <span>{todayLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[var(--plane-text-secondary)]">
            {workspaceName}
          </span>
        </div>

        <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--plane-text)] sm:text-[26px]">
          {firstName ? `${greeting}, ${firstName}` : workspaceName}
        </h2>

        <p className="text-[13.5px] text-[var(--plane-text-secondary)]">
          <span className="font-medium text-[var(--plane-text)]">
            {summary.active}
          </span>{" "}
          in flight
          <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
          <span className="font-medium text-[var(--plane-text)]">
            {summary.myOpen}
          </span>{" "}
          assigned to you
          {summary.overdue > 0 && (
            <>
              <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
              <span className="font-medium text-rose-500">
                {summary.overdue} overdue
              </span>
            </>
          )}
          <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
          <span className="font-medium text-emerald-600 dark:text-emerald-400">
            {summary.completionRate}% completed
          </span>
        </p>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenMyTasks}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
        >
          <CheckCircleIcon className="h-3.5 w-3.5" />
          My tasks
        </button>

        <button
          type="button"
          onClick={onOpenBoard}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
        >
          <BoardViewIcon className="h-3.5 w-3.5" />
          Kanban Board
        </button>

        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white shadow-[0_2px_12px_rgba(63,118,255,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          New work item
        </button>
      </div>
    </header>
  );
}
