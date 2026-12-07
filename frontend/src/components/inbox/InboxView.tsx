"use client";

import { useMemo, useState } from "react";
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  CommentIcon,
  IntakeIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import {
  formatRelativeTime,
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

type InboxFilter = "all" | "unassigned" | "backlog" | "high_priority";
type InboxSort = "recent" | "priority" | "due_date";

interface InboxViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
  currentUserId: number | null;
  onSelectIssue: (key: string) => void;
  onOpenCreate: () => void;
  onOpenWorkItems: () => void;
  onMutated: () => Promise<void>;
}

const PRIORITY_RANK: Record<IssuePriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

export function isInboxItem(item: IssueSummary): boolean {
  if (item.status === "done" || item.status === "canceled") return false;
  return item.status === "backlog" || item.assignee_id === null;
}

export function InboxView({
  issues,
  users,
  currentUserId,
  onSelectIssue,
  onOpenCreate,
  onOpenWorkItems,
  onMutated,
}: InboxViewProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [sortBy, setSortBy] = useState<InboxSort>("recent");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const baseQueue = useMemo(() => issues.filter(isInboxItem), [issues]);

  const counts = useMemo(
    () => ({
      all: baseQueue.length,
      unassigned: baseQueue.filter((i) => i.assignee_id === null).length,
      backlog: baseQueue.filter((i) => i.status === "backlog").length,
      high_priority: baseQueue.filter(
        (i) => i.priority === "urgent" || i.priority === "high",
      ).length,
    }),
    [baseQueue],
  );

  const visibleQueue = useMemo(() => {
    const filtered = baseQueue.filter((item) => {
      if (filter === "unassigned" && item.assignee_id !== null) return false;
      if (filter === "backlog" && item.status !== "backlog") return false;
      if (
        filter === "high_priority" &&
        item.priority !== "urgent" &&
        item.priority !== "high"
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !item.key.toLowerCase().includes(q) &&
          !item.title.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "priority") {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return diff !== 0 ? diff : b.updated_at.localeCompare(a.updated_at);
      }
      if (sortBy === "due_date") {
        if (!a.due_date && !b.due_date) {
          return b.updated_at.localeCompare(a.updated_at);
        }
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [baseQueue, filter, search, sortBy]);

  const activeItem = useMemo(
    () =>
      visibleQueue.find((i) => i.id === selectedId) ?? visibleQueue[0] ?? null,
    [visibleQueue, selectedId],
  );

  async function patchItem(
    item: IssueSummary,
    payload: UpdateIssuePayload,
    actionKey: string,
    message: string,
  ) {
    setError(null);
    setFeedback(null);
    setBusyAction(actionKey);
    try {
      await issuesApi.update(item.id, payload);
      setFeedback(`${item.key} ${message}`);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  const filterTabs: Array<{
    id: InboxFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "unassigned", label: "Unassigned", count: counts.unassigned },
    { id: "backlog", label: "Backlog", count: counts.backlog },
    { id: "high_priority", label: "Priority", count: counts.high_priority },
  ];

  // Clean Inbox Zero empty state when nothing needs triage
  if (baseQueue.length === 0) {
    return (
      <div className="animate-fade-up flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-500">
            <CheckCircleIcon className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Inbox Zero
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
            Every active work item has been triaged, prioritized, and assigned
            to an owner.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onOpenWorkItems}
              className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
            >
              View Work Items
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              New work item
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up flex h-full flex-col overflow-hidden">
      {/* Feedback & Error Strips */}
      {(error || feedback) && (
        <div className="shrink-0 space-y-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2.5">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}
          {feedback && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-700 dark:text-emerald-300">
              <span className="inline-flex items-center gap-2">
                <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{feedback}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 opacity-70 hover:opacity-100"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Split-Pane Inbox Layout: Triage Feed (Left) + Actionable Preview (Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[380px_1fr] xl:grid-cols-[410px_1fr]">
        {/* Left Pane: Triage Queue Feed */}
        <aside className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] lg:border-r lg:border-b-0">
          {/* Filter Tabs + Search & Sort Toolbar */}
          <div className="shrink-0 space-y-2.5 border-b border-[var(--plane-border)] p-3.5">
            <div
              role="tablist"
              aria-label="Inbox queue filters"
              className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]"
            >
              {filterTabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium transition ${
                      active
                        ? "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs ring-1 ring-[var(--plane-border)]"
                        : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <span className="truncate">{tab.label}</span>
                    <span className="font-mono text-[10px] tabular-nums text-[var(--plane-text-muted)]">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter inbox..."
                  aria-label="Filter inbox items"
                  className="h-8 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-8 pr-6 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear inbox search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                )}
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as InboxSort)}
                aria-label="Sort inbox items"
                className="h-8 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 text-xs text-[var(--plane-text-secondary)] focus:border-[var(--plane-accent)] focus:outline-none"
              >
                <option value="recent">Newest</option>
                <option value="priority">Priority</option>
                <option value="due_date">Due date</option>
              </select>
            </div>
          </div>

          {/* Scrollable Queue Rows */}
          <div className="min-h-0 flex-1 divide-y divide-[var(--plane-border)] overflow-y-auto">
            {visibleQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <IntakeIcon className="h-5 w-5 text-[var(--plane-text-muted)]" />
                <p className="mt-2 text-xs font-medium text-[var(--plane-text)]">
                  No matching inbox items
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setSearch("");
                  }}
                  className="mt-2.5 text-xs font-medium text-[var(--plane-accent-text)] hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              visibleQueue.map((item) => {
                const isSelected = activeItem?.id === item.id;
                const needsOwner = item.assignee_id === null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`group relative flex w-full flex-col gap-1.5 px-4 py-3 text-left transition ${
                      isSelected
                        ? "bg-[var(--plane-accent-soft)]"
                        : "hover:bg-[var(--plane-hover)]"
                    }`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[var(--plane-accent)]"
                      />
                    )}

                    {/* Top Meta Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            needsOwner
                              ? "bg-amber-400"
                              : "bg-[var(--plane-accent)]"
                          }`}
                        />
                        <PriorityIcon
                          priority={item.priority}
                          className="h-3.5 w-3.5"
                        />
                        <span className="font-mono text-[11.5px] font-medium text-[var(--plane-text-muted)]">
                          {item.key}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                        {formatRelativeTime(item.updated_at)}
                      </span>
                    </div>

                    {/* Title */}
                    <p
                      className={`line-clamp-2 text-[13.5px] font-medium leading-snug ${
                        isSelected
                          ? "text-[var(--plane-text)]"
                          : "text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]"
                      }`}
                    >
                      {item.title}
                    </p>

                    {/* Chips Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]">
                          <StatusIcon
                            status={item.status}
                            className="h-3 w-3"
                          />
                          {STATUS_MAP[item.status].label}
                        </span>
                        {needsOwner && (
                          <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-600 dark:text-amber-300">
                            Unassigned
                          </span>
                        )}
                        {item.labels.slice(0, 1).map((lbl) => (
                          <span
                            key={lbl.id}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: lbl.color }}
                            />
                            {lbl.name}
                          </span>
                        ))}
                      </div>

                      {item.assignee && (
                        <span
                          title={item.assignee.name}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]"
                        >
                          {getInitials(item.assignee.name)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Focused Triage Workspace */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--plane-canvas)]">
          {!activeItem ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div className="space-y-2">
                <IntakeIcon className="mx-auto h-6 w-6 text-[var(--plane-text-muted)]" />
                <p className="text-sm font-medium text-[var(--plane-text)]">
                  Select an inbox item to triage
                </p>
                <p className="text-xs text-[var(--plane-text-muted)]">
                  Accept into sprint, assign an owner, adjust priority, or
                  decline.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Sticky Triage Action Bar */}
              <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void patchItem(
                        activeItem,
                        {
                          status: "todo",
                          ...(activeItem.assignee_id === null &&
                          currentUserId !== null
                            ? { assignee_id: currentUserId }
                            : {}),
                        },
                        "accept",
                        "accepted to Todo.",
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white shadow-[0_1px_10px_rgba(63,118,255,0.35)] transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
                  >
                    {busyAction === "accept" ? (
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    ) : (
                      <CheckIcon className="h-3.5 w-3.5" />
                    )}
                    Accept to Sprint
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void patchItem(
                        activeItem,
                        {
                          status: "in_progress",
                          ...(activeItem.assignee_id === null &&
                          currentUserId !== null
                            ? { assignee_id: currentUserId }
                            : {}),
                        },
                        "start",
                        "started (In Progress).",
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)] disabled:opacity-50"
                  >
                    {busyAction === "start" && (
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    )}
                    Start now
                  </button>

                  {activeItem.assignee_id === null && currentUserId !== null && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void patchItem(
                          activeItem,
                          { assignee_id: currentUserId },
                          "claim",
                          "assigned to you.",
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] disabled:opacity-50"
                    >
                      {busyAction === "claim" ? (
                        <SpinnerIcon className="h-3.5 w-3.5" />
                      ) : (
                        <UserCheckIcon className="h-3.5 w-3.5" />
                      )}
                      Assign to me
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void patchItem(
                        activeItem,
                        { status: "canceled" },
                        "decline",
                        "declined and removed from Inbox.",
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--plane-border)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
                  >
                    {busyAction === "decline" && (
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    )}
                    Decline
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectIssue(activeItem.key)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-accent-text)] transition hover:border-[var(--plane-accent)]/50"
                >
                  Open full detail
                  <ChevronRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Triage Inspector Body */}
              <div className="mx-auto w-full max-w-3xl space-y-6 p-6 sm:p-7">
                {/* Identity & Title */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 font-mono font-medium text-[var(--plane-text)]">
                      {activeItem.key}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_MAP[activeItem.status].badgeClass}`}
                    >
                      <StatusIcon
                        status={activeItem.status}
                        className="h-3 w-3"
                      />
                      {STATUS_MAP[activeItem.status].label}
                    </span>
                    {activeItem.assignee_id === null && (
                      <span className="rounded-full border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                        Needs owner
                      </span>
                    )}
                    <span className="ml-auto font-mono text-[11px] text-[var(--plane-text-muted)]">
                      Updated {formatRelativeTime(activeItem.updated_at)}
                    </span>
                  </div>

                  <h2 className="text-xl font-semibold leading-snug tracking-[-0.02em] text-[var(--plane-text)]">
                    {activeItem.title}
                  </h2>
                </div>

                {/* Inline Quick Properties Card */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Workflow State
                    </span>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-2.5">
                        <StatusIcon
                          status={activeItem.status}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <select
                        value={activeItem.status}
                        disabled={busyAction !== null}
                        onChange={(e) =>
                          void patchItem(
                            activeItem,
                            { status: e.target.value as IssueStatus },
                            "status",
                            `moved to ${STATUS_MAP[e.target.value as IssueStatus].label}.`,
                          )
                        }
                        className="h-9 w-full appearance-none rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-8 pr-3 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                      >
                        {ISSUE_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Priority
                    </span>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-2.5">
                        <PriorityIcon
                          priority={activeItem.priority}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <select
                        value={activeItem.priority}
                        disabled={busyAction !== null}
                        onChange={(e) =>
                          void patchItem(
                            activeItem,
                            { priority: e.target.value as IssuePriority },
                            "priority",
                            "priority updated.",
                          )
                        }
                        className="h-9 w-full appearance-none rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-8 pr-3 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                      >
                        {ISSUE_PRIORITIES.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Assignee
                    </span>
                    <select
                      value={
                        activeItem.assignee_id
                          ? String(activeItem.assignee_id)
                          : ""
                      }
                      disabled={busyAction !== null}
                      onChange={(e) => {
                        const nextId = e.target.value
                          ? Number(e.target.value)
                          : null;
                        const ownerName =
                          users.find((u) => u.id === nextId)?.name ??
                          "Unassigned";
                        void patchItem(
                          activeItem,
                          { assignee_id: nextId },
                          "assignee",
                          nextId ? `assigned to ${ownerName}.` : "unassigned.",
                        );
                      }}
                      className="h-9 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Target Due Date
                    </span>
                    <input
                      type="date"
                      value={activeItem.due_date ?? ""}
                      disabled={busyAction !== null}
                      onChange={(e) =>
                        void patchItem(
                          activeItem,
                          { due_date: e.target.value || null },
                          "due_date",
                          e.target.value
                            ? `scheduled for ${formatShortDate(e.target.value)}.`
                            : "due date cleared.",
                        )
                      }
                      className="h-9 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 font-mono text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                    />
                  </label>
                </div>

                {/* Metadata & Activity Summary */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5">
                    <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Sub-issues
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                      <SubIssueIcon className="h-4 w-4 text-[var(--plane-text-muted)]" />
                      {activeItem.completed_sub_issues_count}/
                      {activeItem.sub_issues_count}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5">
                    <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Comments
                    </p>
                    <p className="mt-1.5 flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                      <CommentIcon className="h-4 w-4 text-[var(--plane-text-muted)]" />
                      {activeItem.comments_count}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5">
                    <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                      Estimate
                    </p>
                    <p className="mt-1.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                      {activeItem.estimate !== null
                        ? `${activeItem.estimate} pts`
                        : "—"}
                    </p>
                  </div>
                </div>

                {/* Labels + Full Context CTA */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
                      Labels
                    </p>
                    {activeItem.labels.length === 0 ? (
                      <p className="text-xs text-[var(--plane-text-muted)]">
                        No labels attached yet
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {activeItem.labels.map((lbl) => (
                          <span
                            key={lbl.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-0.5 text-xs text-[var(--plane-text)]"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: lbl.color }}
                            />
                            {lbl.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectIssue(activeItem.key)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-3 py-2 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-accent)] hover:text-[var(--plane-accent-text)]"
                  >
                    Inspect description &amp; comments
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
