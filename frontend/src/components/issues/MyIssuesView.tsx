"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CommentIcon,
  FilterSlidersIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import {
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_MAP,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssuePriority,
  IssueStatus,
  IssueSummary,
  UpdateIssuePayload,
} from "@/types/issue";

type MyIssuesTab = "assigned" | "created" | "in_review" | "completed";
type MyIssuesGroupBy = "status" | "priority" | "none";
type MyIssuesSortBy = "priority" | "updated" | "due_date";

interface MyIssuesDisplayPrefs {
  groupBy: MyIssuesGroupBy;
  sortBy: MyIssuesSortBy;
  showLabels: boolean;
  showDueDate: boolean;
  showEstimate: boolean;
}

const DEFAULT_DISPLAY: MyIssuesDisplayPrefs = {
  groupBy: "status",
  sortBy: "priority",
  showLabels: true,
  showDueDate: true,
  showEstimate: false,
};

const STORAGE_KEY = "nexus-my-issues-display-v1";

const STATUS_GROUP_ORDER: IssueStatus[] = [
  "in_progress",
  "in_review",
  "todo",
  "backlog",
  "done",
  "canceled",
];

const PRIORITY_GROUP_ORDER: IssuePriority[] = [
  "urgent",
  "high",
  "medium",
  "low",
  "none",
];

const PRIORITY_RANK: Record<IssuePriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

interface MyIssuesViewProps {
  issues: IssueSummary[];
  currentUserId: number | null;
  onSelectIssue: (key: string) => void;
  onCreateIssue: (defaults?: {
    status?: IssueStatus;
    assignToMe?: boolean;
  }) => void;
  onOpenAllIssues: () => void;
  onMutated: () => Promise<void>;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

/**
 * Refined monochrome Empty State / Zero State illustration with subtle
 * GPU-composited motion (orbital reticle, precision arc sweep, and weightless card float).
 */
function MyIssuesEmptyIllustration({ tab }: { tab: MyIssuesTab }) {
  return (
    <div
      aria-hidden="true"
      className="group relative mb-5 flex size-24 items-center justify-center"
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        className="size-24 text-[var(--plane-text-muted)] transition-transform duration-200 ease-out group-hover:scale-[1.04]"
      >
        {/* Slowly orbiting outer dashed focus ring */}
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="3.5 4.5"
          className="nexus-orbit-slow"
        />

        {/* Precision sweeping accent highlight arc along outer perimeter */}
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke="var(--plane-accent)"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="36 205"
          className="nexus-orbit-arc"
        />

        {/* Breathing inner reticle ring + cardinal ticks */}
        <g className="nexus-reticle-breathe">
          <circle
            cx="44"
            cy="44"
            r="27"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1"
          />
          <path
            d="M44 10v5M44 73v5M10 44h5M73 44h5"
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>

        {/* Weightlessly floating center issue card */}
        <g className="nexus-icon-float">
          <rect
            x="25"
            y="29"
            width="38"
            height="28"
            rx="6"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.34"
            strokeWidth="1.3"
          />
          {/* Row 1 */}
          <circle
            cx="32"
            cy="37.5"
            r="2.2"
            stroke="var(--plane-accent)"
            strokeWidth="1.4"
            className="nexus-row-dot-1"
          />
          <path
            d="M38 37.5h17"
            stroke="currentColor"
            strokeOpacity="0.52"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Row 2 */}
          <circle
            cx="32"
            cy="46.5"
            r="2.2"
            stroke="currentColor"
            strokeWidth="1.35"
            className="nexus-row-dot-2"
          />
          <path
            d="M38 46.5h11"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {tab === "completed" && (
        <span className="absolute right-2.5 bottom-2.5 flex size-6 items-center justify-center rounded-full border-2 border-[var(--plane-canvas)] bg-[var(--plane-surface)] text-emerald-500">
          <CheckCircleIcon className="h-3.5 w-3.5" />
        </span>
      )}
    </div>
  );
}

export function MyIssuesView({
  issues,
  currentUserId,
  onSelectIssue,
  onCreateIssue,
  onOpenAllIssues,
  onMutated,
}: MyIssuesViewProps) {
  const [activeTab, setActiveTab] = useState<MyIssuesTab>("assigned");
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | "all">(
    "all",
  );
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [display, setDisplay] = useState<MyIssuesDisplayPrefs>(DEFAULT_DISPLAY);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(),
  );
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const [openRowMenu, setOpenRowMenu] = useState<{
    issueId: number;
    kind: "status" | "priority";
  } | null>(null);
  const [busyIssueId, setBusyIssueId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  // Hydrate display preferences safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<MyIssuesDisplayPrefs>;
          setDisplay({ ...DEFAULT_DISPLAY, ...parsed });
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Outside click / Escape dismissal for display menu & inline row popovers
  useEffect(() => {
    if (!displayOpen && !openRowMenu) return;
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        displayOpen &&
        displayMenuRef.current &&
        !displayMenuRef.current.contains(target)
      ) {
        setDisplayOpen(false);
      }
      if (openRowMenu) {
        const el = target instanceof HTMLElement ? target : null;
        if (!el?.closest("[data-row-popover='true']")) {
          setOpenRowMenu(null);
        }
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDisplayOpen(false);
        setOpenRowMenu(null);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [displayOpen, openRowMenu]);

  const updateDisplay = useCallback((next: MyIssuesDisplayPrefs) => {
    setDisplay(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Scoped tab buckets
  const tabBuckets = useMemo(() => {
    const assigned = issues.filter(
      (i) =>
        currentUserId !== null &&
        i.assignee_id === currentUserId &&
        i.status !== "done" &&
        i.status !== "canceled",
    );
    const created = issues.filter(
      (i) => currentUserId !== null && i.reporter_id === currentUserId,
    );
    const inReview = issues.filter(
      (i) =>
        i.status === "in_review" &&
        currentUserId !== null &&
        (i.assignee_id === currentUserId || i.reporter_id === currentUserId),
    );
    const completed = issues.filter(
      (i) =>
        currentUserId !== null &&
        i.assignee_id === currentUserId &&
        i.status === "done",
    );
    const unassignedCount = issues.filter(
      (i) =>
        i.assignee_id === null &&
        i.status !== "done" &&
        i.status !== "canceled",
    ).length;

    return { assigned, created, inReview, completed, unassignedCount };
  }, [issues, currentUserId]);

  const activeSource = useMemo(() => {
    switch (activeTab) {
      case "assigned":
        return tabBuckets.assigned;
      case "created":
        return tabBuckets.created;
      case "in_review":
        return tabBuckets.inReview;
      case "completed":
        return tabBuckets.completed;
    }
  }, [activeTab, tabBuckets]);

  const visibleIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = activeSource.filter((item) => {
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      if (q) {
        const matchKey = item.key.toLowerCase().includes(q);
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchLabel = item.labels.some((lbl) =>
          lbl.name.toLowerCase().includes(q),
        );
        if (!matchKey && !matchTitle && !matchLabel) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (display.sortBy === "priority") {
        const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        return diff !== 0 ? diff : b.updated_at.localeCompare(a.updated_at);
      }
      if (display.sortBy === "due_date") {
        if (!a.due_date && !b.due_date) {
          return b.updated_at.localeCompare(a.updated_at);
        }
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [activeSource, priorityFilter, search, display.sortBy]);

  const groups = useMemo(() => {
    if (display.groupBy === "none") {
      return visibleIssues.length > 0
        ? [
            {
              key: "all",
              label: "Issues",
              items: visibleIssues,
              statusValue: undefined as IssueStatus | undefined,
              priorityValue: undefined as IssuePriority | undefined,
            },
          ]
        : [];
    }

    if (display.groupBy === "priority") {
      return PRIORITY_GROUP_ORDER.map((priority) => ({
        key: `priority-${priority}`,
        label: PRIORITY_MAP[priority].label,
        items: visibleIssues.filter((i) => i.priority === priority),
        statusValue: undefined as IssueStatus | undefined,
        priorityValue: priority,
      })).filter((g) => g.items.length > 0);
    }

    return STATUS_GROUP_ORDER.map((status) => ({
      key: `status-${status}`,
      label: STATUS_MAP[status].label,
      items: visibleIssues.filter((i) => i.status === status),
      statusValue: status,
      priorityValue: undefined as IssuePriority | undefined,
    })).filter((g) => g.items.length > 0);
  }, [visibleIssues, display.groupBy]);

  const patchIssue = useCallback(
    async (
      item: IssueSummary,
      payload: UpdateIssuePayload,
      message: string,
    ) => {
      setError(null);
      setBusyIssueId(item.id);
      setOpenRowMenu(null);
      try {
        await issuesApi.update(item.id, payload);
        setFeedback(`${item.key} ${message}`);
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyIssueId(null);
      }
    },
    [onMutated],
  );

  // Keyboard navigation (J/K, Enter to open detail, D to mark done)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
      if (visibleIssues.length === 0) return;

      const key = e.key.toLowerCase();
      const idx = visibleIssues.findIndex((i) => i.id === focusedId);

      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = visibleIssues[idx < visibleIssues.length - 1 ? idx + 1 : 0];
        if (next) setFocusedId(next.id);
      } else if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prev = visibleIssues[idx > 0 ? idx - 1 : visibleIssues.length - 1];
        if (prev) setFocusedId(prev.id);
      } else if (e.key === "Enter" && idx >= 0) {
        e.preventDefault();
        onSelectIssue(visibleIssues[idx].key);
      } else if (key === "d" && idx >= 0 && busyIssueId === null) {
        e.preventDefault();
        const target = visibleIssues[idx];
        const nextStatus: IssueStatus =
          target.status === "done" ? "todo" : "done";
        void patchIssue(
          target,
          { status: nextStatus },
          nextStatus === "done" ? "marked as Done." : "reopened to Todo.",
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visibleIssues, focusedId, busyIssueId, onSelectIssue, patchIssue]);

  function toggleGroup(groupKey: string) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  }

  const tabs: Array<{ id: MyIssuesTab; label: string; count: number }> = [
    { id: "assigned", label: "Assigned", count: tabBuckets.assigned.length },
    { id: "created", label: "Created", count: tabBuckets.created.length },
    { id: "in_review", label: "In Review", count: tabBuckets.inReview.length },
    { id: "completed", label: "Completed", count: tabBuckets.completed.length },
  ];

  const hasActiveFilters = priorityFilter !== "all" || search.trim().length > 0;
  const showSearchInput = searchOpen || search.length > 0;

  const emptyStateCopy = useMemo(() => {
    if (hasActiveFilters) {
      return {
        title: "No matching issues",
        description:
          "No issues match your current priority or search filter in this tab.",
        ctaLabel: "Reset filters",
        isFilterReset: true,
      };
    }
    switch (activeTab) {
      case "created":
        return {
          title: "No issues created by you",
          description:
            "Issues you open or report across the workspace will be tracked here.",
          ctaLabel: "Create new issue",
          isFilterReset: false,
        };
      case "in_review":
        return {
          title: "No issues waiting for review",
          description:
            "Issues you own or reported that are currently in review will appear here.",
          ctaLabel: "Create new issue",
          isFilterReset: false,
        };
      case "completed":
        return {
          title: "No completed issues yet",
          description:
            "Finished issues assigned to you will collect here once marked Done.",
          ctaLabel: "Create new issue",
          isFilterReset: false,
        };
      default:
        return {
          title: "No issues assigned to you",
          description:
            "Issues assigned to you across your workspace will appear here.",
          ctaLabel: "Create new issue",
          isFilterReset: false,
        };
    }
  }, [activeTab, hasActiveFilters]);

  return (
    <div className="animate-fade-up relative flex h-full flex-col overflow-hidden bg-[var(--plane-canvas)]">
      {/* Top Scope Tabs & Display Controls */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
        {/* Left Underline Scope Tabs */}
        <div
          role="tablist"
          aria-label="My issues views"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setFocusedId(null);
                }}
                className={`relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-3 text-[12.5px] font-medium transition ${
                  active
                    ? "text-[var(--plane-text)]"
                    : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text-secondary)]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? "text-[var(--plane-text-secondary)]"
                        : "text-[var(--plane-text-muted)]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[var(--plane-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {showSearchInput ? (
            <div className="relative flex items-center">
              <SearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter my issues..."
                aria-label="Filter my issues"
                className="h-7 w-40 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-7 pr-6 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none sm:w-52"
              />
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchOpen(false);
                }}
                aria-label="Close filter search"
                className="absolute right-1.5 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                window.setTimeout(() => searchInputRef.current?.focus(), 0);
              }}
              title="Filter issues"
              aria-label="Filter issues"
              className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <SearchIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Display & Filtering Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayOpen((prev) => !prev)}
              aria-expanded={displayOpen}
              aria-haspopup="menu"
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                displayOpen || priorityFilter !== "all"
                  ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <FilterSlidersIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Display</span>
              {priorityFilter !== "all" && (
                <span className="size-1.5 rounded-full bg-[var(--plane-accent)]" />
              )}
            </button>

            {displayOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-60 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Priority filter
                </p>
                <div className="mb-1 flex flex-wrap gap-1 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setPriorityFilter("all")}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                      priorityFilter === "all"
                        ? "bg-[var(--plane-accent)] text-white"
                        : "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    All
                  </button>
                  {ISSUE_PRIORITIES.filter((p) => p.value !== "none").map(
                    (p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setPriorityFilter(p.value)}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                          priorityFilter === p.value
                            ? "bg-[var(--plane-accent)] text-white"
                            : "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ),
                  )}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Grouping
                </p>
                <div className="space-y-0.5">
                  {[
                    { id: "status" as const, label: "Status" },
                    { id: "priority" as const, label: "Priority" },
                    { id: "none" as const, label: "No grouping" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={display.groupBy === opt.id}
                      onClick={() =>
                        updateDisplay({ ...display, groupBy: opt.id })
                      }
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span>{opt.label}</span>
                      {display.groupBy === opt.id && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Ordering
                </p>
                <div className="space-y-0.5">
                  {[
                    { id: "priority" as const, label: "Highest priority" },
                    { id: "updated" as const, label: "Recently updated" },
                    { id: "due_date" as const, label: "Closest due date" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={display.sortBy === opt.id}
                      onClick={() =>
                        updateDisplay({ ...display, sortBy: opt.id })
                      }
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span>{opt.label}</span>
                      {display.sortBy === opt.id && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Properties
                </p>
                <div className="space-y-0.5">
                  {[
                    { key: "showLabels" as const, label: "Labels" },
                    { key: "showDueDate" as const, label: "Due dates" },
                    { key: "showEstimate" as const, label: "Estimates" },
                  ].map((prop) => {
                    const checked = display[prop.key];
                    return (
                      <button
                        key={prop.key}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={checked}
                        onClick={() =>
                          updateDisplay({ ...display, [prop.key]: !checked })
                        }
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span>{prop.label}</span>
                        <span
                          className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                            checked
                              ? "bg-[var(--plane-accent)]"
                              : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                          }`}
                        >
                          <span
                            className={`size-3 rounded-full bg-white transition ${
                              checked ? "translate-x-3" : "translate-x-0"
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onCreateIssue({ assignToMe: true })}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New issue</span>
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2 sm:px-6">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Main Content: Empty State (Zero State) OR Clean Grouped Issue List */}
      {visibleIssues.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-6 sm:p-8">
          <div className="flex w-full max-w-sm flex-col items-center text-center">
            {/* 1. Empty State Illustration (Center Icon) */}
            <MyIssuesEmptyIllustration tab={activeTab} />

            {/* 2. Empty State Message */}
            <h2 className="text-balance text-[16px] font-semibold text-[var(--plane-text)]">
              {emptyStateCopy.title}
            </h2>
            <p className="mt-1.5 max-w-[300px] text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
              {emptyStateCopy.description}
            </p>

            {/* 3. Primary Call to Action (CTA Button) */}
            <div className="mt-6 flex flex-col items-center gap-3">
              {emptyStateCopy.isFilterReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setPriorityFilter("all");
                    setSearch("");
                    setSearchOpen(false);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-4 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  {emptyStateCopy.ctaLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onCreateIssue({ assignToMe: true })}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--plane-accent)] px-4 text-[13px] font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  <span>{emptyStateCopy.ctaLabel}</span>
                  <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/90 sm:inline">
                    C
                  </kbd>
                </button>
              )}

              {!emptyStateCopy.isFilterReset &&
                activeTab === "assigned" &&
                tabBuckets.unassignedCount > 0 && (
                  <button
                    type="button"
                    onClick={onOpenAllIssues}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
                  >
                    <span>
                      Browse {tabBuckets.unassignedCount} unassigned{" "}
                      {tabBuckets.unassignedCount === 1 ? "issue" : "issues"}
                    </span>
                    <ChevronRightIcon className="h-3 w-3" />
                  </button>
                )}
            </div>
          </div>
        </div>
      ) : (
        <div
          ref={listContainerRef}
          className="min-h-0 flex-1 overflow-y-auto pb-8"
        >
          {groups.map((group) => {
            const isCollapsed = collapsedGroups.has(group.key);
            return (
              <div key={group.key}>
                {/* Group Header */}
                {display.groupBy !== "none" && (
                  <div className="sticky top-0 z-10 flex h-9 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.key)}
                      className="flex items-center gap-2 text-xs font-semibold text-[var(--plane-text)]"
                    >
                      <ChevronDownIcon
                        className={`h-3 w-3 text-[var(--plane-text-muted)] transition-transform duration-150 ${
                          isCollapsed ? "-rotate-90" : "rotate-0"
                        }`}
                      />
                      {group.statusValue && (
                        <StatusIcon
                          status={group.statusValue}
                          className="h-3.5 w-3.5"
                        />
                      )}
                      {group.priorityValue && (
                        <PriorityIcon
                          priority={group.priorityValue}
                          className="h-3.5 w-3.5"
                        />
                      )}
                      <span>{group.label}</span>
                      <span className="font-mono text-[11px] font-normal tabular-nums text-[var(--plane-text-muted)]">
                        {group.items.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onCreateIssue({
                          status: group.statusValue ?? "todo",
                          assignToMe: true,
                        })
                      }
                      title={`Create issue in ${group.label}`}
                      aria-label={`Create new issue in ${group.label}`}
                      className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Group Issue Rows */}
                {!isCollapsed && (
                  <div className="divide-y divide-[var(--plane-border)]/70">
                    {group.items.map((item) => {
                      const isFocused = focusedId === item.id;
                      const isBusy = busyIssueId === item.id;
                      const statusMenuOpen =
                        openRowMenu?.issueId === item.id &&
                        openRowMenu.kind === "status";
                      const priorityMenuOpen =
                        openRowMenu?.issueId === item.id &&
                        openRowMenu.kind === "priority";

                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() => setFocusedId(item.id)}
                          className={`group relative flex items-center gap-2.5 px-4 py-2.5 transition duration-150 sm:px-6 ${
                            isFocused
                              ? "bg-[var(--plane-hover)]"
                              : "hover:bg-[var(--plane-hover)]"
                          } ${isBusy ? "opacity-60" : ""}`}
                        >
                          {/* Inline Priority Picker */}
                          <div
                            data-row-popover="true"
                            className="relative shrink-0"
                          >
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setOpenRowMenu((prev) =>
                                  prev?.issueId === item.id &&
                                  prev.kind === "priority"
                                    ? null
                                    : { issueId: item.id, kind: "priority" },
                                )
                              }
                              title={`Priority: ${PRIORITY_MAP[item.priority].label}`}
                              aria-label={`Change priority for ${item.key}`}
                              className="flex size-6 items-center justify-center rounded-md transition hover:bg-[var(--plane-elevated)]"
                            >
                              <PriorityIcon
                                priority={item.priority}
                                className="h-3.5 w-3.5"
                              />
                            </button>

                            {priorityMenuOpen && (
                              <div
                                role="menu"
                                className="animate-modal-in absolute top-7 left-0 z-40 w-40 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                              >
                                {ISSUE_PRIORITIES.map((p) => (
                                  <button
                                    key={p.value}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      if (p.value !== item.priority) {
                                        void patchIssue(
                                          item,
                                          { priority: p.value },
                                          `priority set to ${p.label}.`,
                                        );
                                      } else {
                                        setOpenRowMenu(null);
                                      }
                                    }}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                                  >
                                    <span className="inline-flex items-center gap-2">
                                      <PriorityIcon
                                        priority={p.value}
                                        className="h-3.5 w-3.5"
                                      />
                                      <span>{p.label}</span>
                                    </span>
                                    {item.priority === p.value && (
                                      <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Issue Key */}
                          <span className="w-14 shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                            {item.key}
                          </span>

                          {/* Inline Status Picker */}
                          <div
                            data-row-popover="true"
                            className="relative shrink-0"
                          >
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                setOpenRowMenu((prev) =>
                                  prev?.issueId === item.id &&
                                  prev.kind === "status"
                                    ? null
                                    : { issueId: item.id, kind: "status" },
                                )
                              }
                              title={`Status: ${STATUS_MAP[item.status].label}`}
                              aria-label={`Change status for ${item.key}`}
                              className="flex size-6 items-center justify-center rounded-md transition hover:bg-[var(--plane-elevated)]"
                            >
                              {isBusy ? (
                                <SpinnerIcon className="h-3.5 w-3.5 text-[var(--plane-accent)]" />
                              ) : (
                                <StatusIcon
                                  status={item.status}
                                  className="h-3.5 w-3.5"
                                />
                              )}
                            </button>

                            {statusMenuOpen && (
                              <div
                                role="menu"
                                className="animate-modal-in absolute top-7 left-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                              >
                                {ISSUE_STATUSES.map((s) => (
                                  <button
                                    key={s.value}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      if (s.value !== item.status) {
                                        void patchIssue(
                                          item,
                                          { status: s.value },
                                          `moved to ${s.label}.`,
                                        );
                                      } else {
                                        setOpenRowMenu(null);
                                      }
                                    }}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                                  >
                                    <span className="inline-flex items-center gap-2">
                                      <StatusIcon
                                        status={s.value}
                                        className="h-3.5 w-3.5"
                                      />
                                      <span>{s.label}</span>
                                    </span>
                                    {item.status === s.value && (
                                      <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Clickable Issue Title */}
                          <button
                            type="button"
                            onClick={() => onSelectIssue(item.key)}
                            className="min-w-0 flex-1 truncate text-left text-[13.5px] font-medium text-[var(--plane-text)] transition hover:text-[var(--plane-accent-text)]"
                          >
                            {item.title}
                          </button>

                          {/* Right Metadata Cluster (swaps subtly with quick actions on hover) */}
                          <div className="flex shrink-0 items-center gap-2">
                            {display.showLabels &&
                              item.labels.slice(0, 2).map((label) => (
                                <span
                                  key={label.id}
                                  className="hidden items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[11px] text-[var(--plane-text-secondary)] md:inline-flex"
                                >
                                  <span
                                    className="size-1.5 rounded-full"
                                    style={{ backgroundColor: label.color }}
                                  />
                                  {label.name}
                                </span>
                              ))}

                            {item.sub_issues_count > 0 && (
                              <span
                                title="Sub-issues"
                                className="hidden items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline-flex"
                              >
                                <SubIssueIcon className="h-3.5 w-3.5" />
                                {item.completed_sub_issues_count}/
                                {item.sub_issues_count}
                              </span>
                            )}

                            {item.comments_count > 0 && (
                              <span
                                title="Comments"
                                className="hidden items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline-flex"
                              >
                                <CommentIcon className="h-3.5 w-3.5" />
                                {item.comments_count}
                              </span>
                            )}

                            {display.showEstimate && item.estimate !== null && (
                              <span className="hidden rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-[var(--plane-text-secondary)] sm:inline">
                                {item.estimate}p
                              </span>
                            )}

                            {display.showDueDate && item.due_date && (
                              <span className="hidden font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline">
                                {formatShortDate(item.due_date)}
                              </span>
                            )}

                            {/* Hover Quick Actions */}
                            <div className="hidden items-center gap-0.5 group-hover:flex">
                              {item.status !== "done" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void patchIssue(
                                      item,
                                      { status: "done" },
                                      "marked as Done.",
                                    )
                                  }
                                  title="Mark done (D)"
                                  aria-label={`Mark ${item.key} as done`}
                                  className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-emerald-500"
                                >
                                  <CheckIcon className="h-3.5 w-3.5" />
                                </button>
                              )}

                              {currentUserId !== null &&
                                item.assignee_id === currentUserId && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void patchIssue(
                                        item,
                                        { assignee_id: null },
                                        "unassigned from you.",
                                      )
                                    }
                                    title="Unassign from me"
                                    aria-label={`Unassign ${item.key} from you`}
                                    className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-rose-500"
                                  >
                                    <XIcon className="h-3.5 w-3.5" />
                                  </button>
                                )}
                            </div>

                            {item.assignee && (
                              <span
                                title={item.assignee.name}
                                className="flex size-6 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)] group-hover:hidden"
                              >
                                {getInitials(item.assignee.name)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Bottom Keyboard Legend (when list has items) */}
      {visibleIssues.length > 0 && (
        <div className="hidden h-8 shrink-0 items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-6 text-[11px] text-[var(--plane-text-muted)] sm:flex">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                J/K
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                ↵
              </kbd>
              <span>Open</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                D
              </kbd>
              <span>Done</span>
            </span>
          </div>
          <span className="font-mono tabular-nums">
            {visibleIssues.length}{" "}
            {visibleIssues.length === 1 ? "issue" : "issues"}
          </span>
        </div>
      )}

      {/* Floating Feedback Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up pointer-events-auto fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 py-2 text-xs font-medium text-[var(--plane-text)] shadow-xl"
        >
          <span className="flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <CheckIcon className="h-3 w-3" />
          </span>
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
