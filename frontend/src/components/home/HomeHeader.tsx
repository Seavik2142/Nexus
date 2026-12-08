"use client";

import {
  BoardViewIcon,
  ExpandScreenIcon,
  FocusTargetIcon,
  LifebuoyIcon,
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
  apiOnline: boolean;
  fullScreen: boolean;
  summary: HomeSummaryMetrics;
  onToggleFullScreen: () => void;
  onOpenSupport: () => void;
  onOpenCreate: () => void;
  onOpenBoard: () => void;
  onOpenMyTasks: () => void;
}

export function HomeHeader({
  userName,
  workspaceName,
  apiOnline,
  fullScreen,
  summary,
  onToggleFullScreen,
  onOpenSupport,
  onOpenCreate,
  onOpenBoard,
  onOpenMyTasks,
}: HomeHeaderProps) {
  const firstName = userName?.trim().split(/\s+/)[0] || null;
  const greeting = getGreetingLabel();
  const todayLabel = getFormattedToday();

  return (
    <header className="flex flex-col gap-4 border-b border-[var(--plane-border)] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--plane-text-muted)]">
          <span className="font-medium">{todayLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[var(--plane-text-secondary)]">
            {workspaceName}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
              apiOnline
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-300"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                apiOnline ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {apiOnline ? "Live" : "Syncing"}
          </span>
        </div>

        <h1 className="text-balance text-2xl font-semibold text-[var(--plane-text)] sm:text-[26px]">
          {firstName ? `${greeting}, ${firstName}` : workspaceName}
        </h1>

        <p className="text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
          <span className="font-mono font-medium tabular-nums text-[var(--plane-text)]">
            {summary.active}
          </span>{" "}
          in flight
          <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
          <span className="font-mono font-medium tabular-nums text-[var(--plane-text)]">
            {summary.myOpen}
          </span>{" "}
          assigned to you
          {summary.overdue > 0 && (
            <>
              <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
              <span className="font-mono font-medium tabular-nums text-rose-500">
                {summary.overdue} overdue
              </span>
            </>
          )}
          <span className="mx-1.5 text-[var(--plane-text-muted)]">·</span>
          <span className="font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.completionRate}% completed
          </span>
        </p>
      </div>

      {/* Responsive Executive Action Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenMyTasks}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
        >
          <FocusTargetIcon className="size-3.5" />
          <span>My issues</span>
        </button>

        <button
          type="button"
          onClick={onOpenBoard}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
        >
          <BoardViewIcon className="size-3.5" />
          <span>Board</span>
        </button>

        {!fullScreen && (
          <>
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <LifebuoyIcon className="size-3.5" />
              <span>Support</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullScreen}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <ExpandScreenIcon className="size-3.5" />
              <span>Full screen</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
        >
          <PlusIcon className="size-3.5" />
          <span>New issue</span>
        </button>
      </div>
    </header>
  );
}
