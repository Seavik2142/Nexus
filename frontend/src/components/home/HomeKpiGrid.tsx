"use client";

import {
  CheckCircleIcon,
  ChevronRightIcon,
  CycleIcon,
  IntakeIcon,
  LayersIcon,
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
  const activePct =
    summary.total > 0 ? Math.round((summary.active / summary.total) * 100) : 0;
  const myPct =
    summary.total > 0 ? Math.round((summary.myOpen / summary.total) * 100) : 0;
  const inboxPct =
    summary.total > 0 ? Math.round((summary.inbox / summary.total) * 100) : 0;

  const cards = [
    {
      id: "completion",
      label: "Completion Rate",
      value: `${summary.completionRate}%`,
      caption: `${summary.completed} of ${summary.total} items shipped`,
      barPct: summary.completionRate,
      barColor: "bg-emerald-500",
      icon: <CheckCircleIcon className="h-4 w-4 text-emerald-500" />,
      iconBg: "bg-emerald-500/12",
      onClick: () => onJumpToStatus("done"),
    },
    {
      id: "active",
      label: "Active Sprint Work",
      value: String(summary.active),
      caption:
        summary.totalPoints > 0
          ? `${summary.completedPoints}/${summary.totalPoints} pts delivered`
          : "In progress & under review",
      barPct: activePct,
      barColor: "bg-[var(--plane-accent)]",
      icon: <CycleIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />,
      iconBg: "bg-[var(--plane-accent-soft)]",
      onClick: () => onJumpToStatus("in_progress"),
    },
    {
      id: "my-tasks",
      label: "My Open Tasks",
      value: String(summary.myOpen),
      caption:
        summary.overdue > 0
          ? `${summary.overdue} past due date`
          : "All due dates on track",
      barPct: myPct,
      barColor: "bg-sky-500",
      icon: <LayersIcon className="h-4 w-4 text-sky-500" />,
      iconBg: "bg-sky-500/12",
      onClick: onOpenMyTasks,
    },
    {
      id: "inbox",
      label: "Inbox & Triage",
      value: String(summary.inbox),
      caption:
        summary.inbox > 0
          ? "Needs owner or sprint triage"
          : "Queue completely clear",
      barPct: inboxPct,
      barColor: "bg-amber-500",
      icon: <IntakeIcon className="h-4 w-4 text-amber-500" />,
      iconBg: "bg-amber-500/12",
      onClick: onOpenInbox,
    },
  ];

  return (
    <section
      aria-label="Workspace key metrics"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => (
        <button
          key={card.id}
          type="button"
          onClick={card.onClick}
          className="group flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 text-left transition duration-150 hover:border-[var(--plane-border-strong)] hover:shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[var(--plane-text-secondary)]">
              {card.label}
            </span>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.iconBg}`}
            >
              {card.icon}
            </span>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="font-mono text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[var(--plane-text)]">
              {card.value}
            </span>
            <ChevronRightIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
          </div>

          <div className="mt-3 space-y-2">
            <p className="truncate text-[11.5px] text-[var(--plane-text-muted)]">
              {card.caption}
            </p>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${card.barColor}`}
                style={{ width: `${Math.max(card.barPct > 0 ? 8 : 0, card.barPct)}%` }}
              />
            </div>
          </div>
        </button>
      ))}
    </section>
  );
}
