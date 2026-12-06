"use client";

import { useMemo, useState } from "react";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  TimelineIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import { formatShortDate, getInitials, STATUS_MAP } from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary } from "@/types/issue";

/* ------------------------------ Date Helpers ------------------------------ */

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function diffDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86_400_000);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const BAR_COLOR_BY_STATUS: Record<IssueStatus, string> = {
  backlog: "bg-slate-500/80 text-white",
  todo: "bg-zinc-500/85 text-white",
  in_progress: "bg-amber-500 text-zinc-950",
  in_review: "bg-[#3F76FF] text-white",
  done: "bg-emerald-500 text-white",
  canceled: "bg-rose-500/80 text-white",
};

/* ---------------------------- 1. CALENDAR VIEW ---------------------------- */

interface CalendarViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

export function CalendarView({
  issues,
  onSelectIssue,
  onMutated,
}: CalendarViewProps) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toIsoDate(today), [today]);

  const [viewMonth, setViewMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{
      date: Date;
      iso: string;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = 0; i < totalCells; i++) {
      const date = new Date(year, month, 1 - startOffset + i);
      cells.push({
        date,
        iso: toIsoDate(date),
        inCurrentMonth: date.getMonth() === month,
      });
    }
    return cells;
  }, [viewMonth]);

  const { byDate, unscheduled } = useMemo(() => {
    const map = new Map<string, IssueSummary[]>();
    const noDate: IssueSummary[] = [];
    for (const item of issues) {
      if (!item.due_date) {
        noDate.push(item);
        continue;
      }
      const key = item.due_date.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return { byDate: map, unscheduled: noDate };
  }, [issues]);

  async function assignDueDate(issueId: number, dueDate: string | null) {
    setError(null);
    setBusyId(issueId);
    try {
      await issuesApi.update(issueId, { due_date: dueDate });
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function handleDropOnDate(e: React.DragEvent, isoDate: string) {
    e.preventDefault();
    setDragOverDate(null);
    const issueId = Number(e.dataTransfer.getData("text/plain"));
    if (!issueId || Number.isNaN(issueId)) return;
    const item = issues.find((i) => i.id === issueId);
    if (!item || item.due_date?.slice(0, 10) === isoDate) return;
    void assignDueDate(issueId, isoDate);
  }

  const monthTitle = viewMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const scheduledCount = issues.length - unscheduled.length;

  return (
    <div className="animate-fade-up flex h-full flex-col overflow-hidden">
      {/* Calendar Header Controls */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-0.5">
            <button
              type="button"
              onClick={() =>
                setViewMonth(
                  (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                )
              }
              aria-label="Previous month"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1))
              }
              className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() =>
                setViewMonth(
                  (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                )
              }
              aria-label="Next month"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
            {monthTitle}
          </h2>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--plane-text-secondary)]">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <CalendarIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
            {scheduledCount} scheduled
          </span>
          <span className="text-[var(--plane-text-muted)]">·</span>
          <span className="font-mono text-[var(--plane-text-muted)]">
            {unscheduled.length} unscheduled
          </span>
          <span className="hidden text-[var(--plane-text-muted)] md:inline">
            · Drag work items onto any day to reschedule
          </span>
        </div>
      </div>

      {error && (
        <div className="shrink-0 px-4 pt-3">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Main Calendar Grid + Unscheduled Sidebar */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[1fr_280px]">
        {/* Month Grid */}
        <div className="flex min-h-0 flex-col overflow-auto">
          <div className="grid shrink-0 grid-cols-7 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid min-h-[540px] flex-1 auto-rows-fr grid-cols-7 divide-x divide-y divide-[var(--plane-border)]">
            {calendarDays.map((cell) => {
              const items = byDate.get(cell.iso) ?? [];
              const isToday = cell.iso === todayIso;
              const isDropTarget = dragOverDate === cell.iso;

              return (
                <div
                  key={cell.iso}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverDate !== cell.iso) {
                      setDragOverDate(cell.iso);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (
                      !e.currentTarget.contains(e.relatedTarget as Node | null)
                    ) {
                      setDragOverDate((curr) =>
                        curr === cell.iso ? null : curr,
                      );
                    }
                  }}
                  onDrop={(e) => handleDropOnDate(e, cell.iso)}
                  className={`flex min-h-[104px] flex-col p-2 transition ${
                    isDropTarget
                      ? "bg-[var(--plane-accent-soft)] ring-2 ring-inset ring-[var(--plane-accent)]"
                      : cell.inCurrentMonth
                        ? "bg-[var(--plane-canvas)]"
                        : "bg-[var(--plane-sidebar)] opacity-55"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 font-mono text-[11.5px] font-medium tabular-nums ${
                        isToday
                          ? "bg-[var(--plane-accent)] text-white"
                          : "text-[var(--plane-text-secondary)]"
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
                    {items.length > 0 && (
                      <span className="font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                        {items.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 overflow-y-auto">
                    {items.map((item) => {
                      const isBusy = busyId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          draggable={!isBusy}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "text/plain",
                              String(item.id),
                            );
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => onSelectIssue(item.key)}
                          className="group flex w-full items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-1 text-left text-[11.5px] transition hover:border-[var(--plane-accent)]/55"
                        >
                          {isBusy ? (
                            <SpinnerIcon className="h-3 w-3 shrink-0 text-[var(--plane-accent)]" />
                          ) : (
                            <StatusIcon
                              status={item.status}
                              className="h-3 w-3 shrink-0"
                            />
                          )}
                          <span className="shrink-0 font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                            {item.key}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                            {item.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unscheduled Strip */}
        <aside className="flex min-h-0 flex-col border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] xl:border-t-0 xl:border-l">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--plane-border)] px-3.5 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
              Unscheduled
            </h3>
            <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
              {unscheduled.length}
            </span>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {unscheduled.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--plane-text-muted)]">
                Every visible work item has a due date.
              </p>
            ) : (
              unscheduled.map((item) => {
                const isBusy = busyId === item.id;
                return (
                  <div
                    key={item.id}
                    draggable={!isBusy}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", String(item.id));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-2.5 transition hover:border-[var(--plane-accent)]/45"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectIssue(item.key)}
                      className="block w-full text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--plane-text-muted)]">
                          <StatusIcon
                            status={item.status}
                            className="h-3.5 w-3.5"
                          />
                          {item.key}
                        </span>
                        <PriorityIcon
                          priority={item.priority}
                          className="h-3.5 w-3.5"
                        />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs font-medium text-[var(--plane-text)] hover:text-[var(--plane-accent-text)]">
                        {item.title}
                      </p>
                    </button>

                    <div className="mt-2 flex items-center gap-1.5">
                      <input
                        type="date"
                        disabled={isBusy}
                        aria-label={`Set due date for ${item.key}`}
                        onChange={(e) => {
                          if (e.target.value) {
                            void assignDueDate(item.id, e.target.value);
                          }
                        }}
                        className="w-full rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-1 font-mono text-[11px] text-[var(--plane-text-secondary)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                      />
                      {isBusy && (
                        <SpinnerIcon className="h-3.5 w-3.5 shrink-0 text-[var(--plane-accent)]" />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------- 2. TIMELINE (GANTT) VIEW ----------------------- */

interface TimelineViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

const WINDOW_DAYS = 21;

export function TimelineView({
  issues,
  onSelectIssue,
  onMutated,
}: TimelineViewProps) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toIsoDate(today), [today]);

  const [windowStart, setWindowStart] = useState(() => addDays(today, -5));
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(
    () =>
      Array.from({ length: WINDOW_DAYS }, (_, idx) => {
        const date = addDays(windowStart, idx);
        const dayOfWeek = date.getDay();
        return {
          date,
          iso: toIsoDate(date),
          weekday: WEEKDAYS[dayOfWeek].slice(0, 2),
          dayNum: date.getDate(),
          isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
          isToday: toIsoDate(date) === todayIso,
        };
      }),
    [windowStart, todayIso],
  );

  const windowEnd = days[days.length - 1].date;
  const todayIndex = days.findIndex((d) => d.isToday);

  const rangeLabel = `${windowStart.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })} – ${windowEnd.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;

  async function quickSchedule(issueId: number, dueDate: string) {
    setError(null);
    setBusyId(issueId);
    try {
      await issuesApi.update(issueId, { due_date: dueDate });
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="animate-fade-up flex h-full flex-col overflow-hidden">
      {/* Timeline Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-0.5">
            <button
              type="button"
              onClick={() => setWindowStart((d) => addDays(d, -7))}
              aria-label="Previous week"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWindowStart(addDays(today, -5))}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setWindowStart((d) => addDays(d, 7))}
              aria-label="Next week"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
          <h2 className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--plane-text)]">
            <TimelineIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <span>{rangeLabel}</span>
          </h2>
        </div>

        {/* Status Color Legend */}
        <div className="hidden items-center gap-3 text-[11.5px] text-[var(--plane-text-secondary)] md:flex">
          {(["in_progress", "in_review", "done", "todo"] as const).map(
            (st) => (
              <span key={st} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    BAR_COLOR_BY_STATUS[st].split(" ")[0]
                  }`}
                />
                {STATUS_MAP[st].label}
              </span>
            ),
          )}
        </div>
      </div>

      {error && (
        <div className="shrink-0 px-4 pt-3">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Horizontal Gantt Scroll Area */}
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="min-w-[980px]">
          {/* Sticky Header Row */}
          <div className="sticky top-0 z-20 grid grid-cols-[270px_1fr] border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)]">
            <div className="border-r border-[var(--plane-border)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
              Work Item
            </div>
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${WINDOW_DAYS}, minmax(0, 1fr))`,
              }}
            >
              {days.map((d) => (
                <div
                  key={d.iso}
                  className={`flex flex-col items-center justify-center border-r border-[var(--plane-border)] py-1.5 text-center last:border-r-0 ${
                    d.isToday
                      ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : d.isWeekend
                        ? "bg-[var(--plane-elevated)]/50 text-[var(--plane-text-muted)]"
                        : "text-[var(--plane-text-secondary)]"
                  }`}
                >
                  <span className="text-[10px] uppercase">{d.weekday}</span>
                  <span className="font-mono text-[11.5px] font-semibold tabular-nums">
                    {d.dayNum}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Gantt Issue Rows */}
          <div className="divide-y divide-[var(--plane-border)]">
            {issues.map((item) => {
              const isBusy = busyId === item.id;
              const createdDate = parseIsoDate(item.created_at);
              const dueDate = item.due_date
                ? parseIsoDate(item.due_date)
                : null;

              let barStart = createdDate;
              let barEnd = dueDate ?? addDays(createdDate, 2);

              if (dueDate && diffDays(dueDate, createdDate) < 0) {
                barStart = addDays(dueDate, -3);
                barEnd = dueDate;
              } else if (dueDate && diffDays(dueDate, createdDate) > 14) {
                barStart = addDays(dueDate, -5);
                barEnd = dueDate;
              }

              const startOffset = diffDays(barStart, windowStart);
              const endOffset = diffDays(barEnd, windowStart);
              const visibleStart = Math.max(0, startOffset);
              const visibleEnd = Math.min(WINDOW_DAYS - 1, endOffset);
              const isInWindow =
                visibleStart <= visibleEnd &&
                endOffset >= 0 &&
                startOffset < WINDOW_DAYS;

              const leftPct = (visibleStart / WINDOW_DAYS) * 100;
              const widthPct =
                ((visibleEnd - visibleStart + 1) / WINDOW_DAYS) * 100;

              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[270px_1fr] transition hover:bg-[var(--plane-hover)]"
                >
                  {/* Sticky Left Info Cell */}
                  <div className="flex items-center justify-between gap-2 border-r border-[var(--plane-border)] px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectIssue(item.key)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <StatusIcon
                        status={item.status}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                        {item.key}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-[var(--plane-text)] hover:text-[var(--plane-accent-text)]">
                        {item.title}
                      </span>
                    </button>

                    {item.assignee && (
                      <span
                        title={item.assignee.name}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]"
                      >
                        {getInitials(item.assignee.name)}
                      </span>
                    )}
                  </div>

                  {/* Right Timeline Bar Track */}
                  <div className="relative flex items-center py-2">
                    {/* Background Day Columns */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 grid"
                      style={{
                        gridTemplateColumns: `repeat(${WINDOW_DAYS}, minmax(0, 1fr))`,
                      }}
                    >
                      {days.map((d) => (
                        <div
                          key={d.iso}
                          className={`border-r border-[var(--plane-border)] last:border-r-0 ${
                            d.isWeekend ? "bg-[var(--plane-elevated)]/35" : ""
                          }`}
                        />
                      ))}
                    </div>

                    {/* Vertical Today Marker Line */}
                    {todayIndex >= 0 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 z-10 w-[2px] bg-[var(--plane-accent)]/75"
                        style={{
                          left: `calc(${((todayIndex + 0.5) / WINDOW_DAYS) * 100}%)`,
                        }}
                      />
                    )}

                    {/* Work Item Bar or Inline Quick-Schedule */}
                    {dueDate && isInWindow ? (
                      <button
                        type="button"
                        onClick={() => onSelectIssue(item.key)}
                        title={`${item.key}: ${item.title} · Due ${formatShortDate(item.due_date)} (${STATUS_MAP[item.status].label})`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.max(widthPct, 100 / WINDOW_DAYS)}%`,
                        }}
                        className={`relative z-10 flex h-7 items-center gap-1.5 overflow-hidden rounded-md px-2 text-left text-[11.5px] font-medium shadow-xs transition hover:brightness-110 ${BAR_COLOR_BY_STATUS[item.status]}`}
                      >
                        <span className="shrink-0 font-mono text-[10.5px] opacity-85">
                          {item.key}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </button>
                    ) : dueDate ? (
                      <div className="relative z-10 flex w-full items-center justify-between px-3 text-[11px] text-[var(--plane-text-muted)]">
                        <span>
                          Scheduled outside current window (Due{" "}
                          {formatShortDate(item.due_date)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setWindowStart(addDays(dueDate, -10))}
                          className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--plane-accent-text)] hover:border-[var(--plane-accent)]"
                        >
                          Jump to {formatShortDate(item.due_date)}
                        </button>
                      </div>
                    ) : (
                      <div className="relative z-10 flex items-center gap-2 px-3">
                        <span className="text-[11px] text-[var(--plane-text-muted)]">
                          No due date
                        </span>
                        <input
                          type="date"
                          disabled={isBusy}
                          aria-label={`Schedule due date for ${item.key}`}
                          onChange={(e) => {
                            if (e.target.value) {
                              void quickSchedule(item.id, e.target.value);
                            }
                          }}
                          className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--plane-text-secondary)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                        />
                        {isBusy && (
                          <SpinnerIcon className="h-3.5 w-3.5 text-[var(--plane-accent)]" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
