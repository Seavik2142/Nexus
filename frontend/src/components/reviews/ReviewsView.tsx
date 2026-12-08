"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AtSignIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  CommentIcon,
  FilterSlidersIcon,
  PlusIcon,
  PriorityIcon,
  PullRequestIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import { formatCompactRelative } from "@/lib/inbox-utils";
import {
  formatRelativeTime,
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  PRIORITY_MAP,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssueDetail,
  IssuePriority,
  IssueSummary,
  SubIssue,
  TeamMember,
} from "@/types/issue";

type ReviewsTab = "waiting" | "mine" | "ready" | "approved";
type ReviewSort = "priority" | "oldest" | "recent";
type ReviewDecision = "approve" | "comment" | "changes";

const PRIORITY_RANK: Record<IssuePriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

interface ReviewsViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
  currentUserId: number | null;
  currentUserName: string | null;
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

function renderHighlightedMentions(text: string) {
  const parts = text.split(/(@[A-Za-z0-9._-]+(?:\s[A-Z][a-z]+)?)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={idx}
          className="rounded bg-[var(--plane-accent-soft)] px-1 py-0.5 font-medium text-[var(--plane-accent-text)]"
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/**
 * Animated Linear-style Review / Pull-Request Empty State Illustration.
 * Strictly GPU-composited (transform, opacity, stroke-dashoffset) with reduced-motion fallback.
 */
function ReviewsEmptyIllustration({ tab }: { tab: ReviewsTab }) {
  const isApproved = tab === "approved";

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
        {/* Outer orbiting dashed focus ring */}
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

        {/* Sweeping precision accent arc */}
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke={isApproved ? "#10b981" : "var(--plane-accent)"}
          strokeOpacity="0.62"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeDasharray="34 207"
          className="nexus-orbit-arc"
        />

        {/* Breathing inner reticle + ticks */}
        <g className="nexus-reticle-breathe">
          <circle
            cx="44"
            cy="44"
            r="27"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <path
            d="M44 10v5M44 73v5M10 44h5M73 44h5"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>

        {/* Weightlessly floating center review branch emblem */}
        <g className="nexus-icon-float">
          <rect
            x="24"
            y="24"
            width="40"
            height="40"
            rx="10"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.34"
            strokeWidth="1.3"
          />

          {/* Main trunk line */}
          <path
            d="M36 37v16"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Merge curve base */}
          <path
            d="M52 50v-6.5a5.5 5.5 0 0 0-5.5-5.5H42"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Flowing review signal along merge curve */}
          <path
            d="M52 50v-6.5a5.5 5.5 0 0 0-5.5-5.5H42"
            stroke={isApproved ? "#10b981" : "var(--plane-accent)"}
            strokeWidth="1.75"
            strokeLinecap="round"
            className="nexus-review-flow"
          />

          {/* Merge arrowhead */}
          <path
            d="m44.5 35.5-2.75 2.5 2.75 2.5"
            stroke={isApproved ? "#10b981" : "var(--plane-accent)"}
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Top-left commit node */}
          <circle
            cx="36"
            cy="34"
            r="3"
            fill="var(--plane-surface)"
            stroke={isApproved ? "#10b981" : "var(--plane-accent)"}
            strokeWidth="1.5"
            className="nexus-row-dot-1"
          />

          {/* Bottom-left commit node */}
          <circle
            cx="36"
            cy="55"
            r="2.8"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.6"
            strokeWidth="1.4"
          />

          {/* Bottom-right feature branch node */}
          <circle
            cx="52"
            cy="53"
            r="3"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.7"
            strokeWidth="1.45"
            className="nexus-row-dot-2"
          />
        </g>
      </svg>

      {isApproved && (
        <span className="absolute right-2.5 bottom-2.5 flex size-6 items-center justify-center rounded-full border-2 border-[var(--plane-canvas)] bg-[var(--plane-surface)] text-emerald-500">
          <CheckCircleIcon className="h-3.5 w-3.5" />
        </span>
      )}
    </div>
  );
}

export function ReviewsView({
  issues,
  users,
  currentUserId,
  currentUserName,
  onSelectIssue,
  onMutated,
}: ReviewsViewProps) {
  const [tab, setTab] = useState<ReviewsTab>("waiting");
  const [sortBy, setSortBy] = useState<ReviewSort>("priority");
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | "all">(
    "all",
  );
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Live issue detail for the right review inspector
  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [detailFailedId, setDetailFailedId] = useState<number | null>(null);
  const [detailRevision, setDetailRevision] = useState(0);

  // Review Decision Form state
  const [decision, setDecision] = useState<ReviewDecision>("approve");
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState<number | null>(null);

  // Request Review Modal state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [requestTargetId, setRequestTargetId] = useState<string>("");
  const [requestNote, setRequestNote] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3400);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Outside click / Escape for filter popover and request modal
  useEffect(() => {
    if (!filterMenuOpen && !requestModalOpen) return;
    function onOutside(e: MouseEvent) {
      if (
        filterMenuOpen &&
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setFilterMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setFilterMenuOpen(false);
        setRequestModalOpen(false);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterMenuOpen, requestModalOpen]);

  const buckets = useMemo(() => {
    const waiting = issues.filter((i) => i.status === "in_review");
    const mine = waiting.filter(
      (i) =>
        currentUserId !== null &&
        (i.reporter_id === currentUserId || i.assignee_id === currentUserId),
    );
    const ready = issues.filter(
      (i) => i.status === "in_progress" || i.status === "todo",
    );
    const approved = issues.filter((i) => i.status === "done");
    return { waiting, mine, ready, approved };
  }, [issues, currentUserId]);

  const activeSource = useMemo(() => {
    switch (tab) {
      case "waiting":
        return buckets.waiting;
      case "mine":
        return buckets.mine;
      case "ready":
        return buckets.ready;
      case "approved":
        return buckets.approved;
    }
  }, [tab, buckets]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = activeSource.filter((item) => {
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      if (q) {
        const matchKey = item.key.toLowerCase().includes(q);
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchAssignee =
          item.assignee?.name.toLowerCase().includes(q) ?? false;
        const matchLabel = item.labels.some((l) =>
          l.name.toLowerCase().includes(q),
        );
        if (!matchKey && !matchTitle && !matchAssignee && !matchLabel) {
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
      if (sortBy === "oldest") {
        return a.updated_at.localeCompare(b.updated_at);
      }
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [activeSource, priorityFilter, search, sortBy]);

  const activeItem = useMemo(
    () =>
      visibleItems.find((i) => i.id === selectedId) ?? visibleItems[0] ?? null,
    [visibleItems, selectedId],
  );

  const activeItemId = activeItem?.id ?? null;
  const activeItemKey = activeItem?.key ?? null;

  // Fetch full IssueDetail for selected review item
  useEffect(() => {
    if (activeItemId === null || !activeItemKey) return;
    const controller = new AbortController();

    issuesApi
      .get(activeItemKey, controller.signal)
      .then((data) => {
        setDetail(data);
        setDetailFailedId(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDetailFailedId(activeItemId);
      });

    return () => controller.abort();
  }, [activeItemId, activeItemKey, detailRevision]);

  const detailLoading =
    activeItemId !== null &&
    detail?.id !== activeItemId &&
    detailFailedId !== activeItemId;

  const matchedDetail =
    activeItem && detail && detail.id === activeItem.id ? detail : null;

  // Live @mention autocomplete in the review feedback form
  const mentionQuery = useMemo(() => {
    const match = reviewNote.match(/(?:^|\s)@([A-Za-z0-9._-]{0,24})$/);
    return match ? match[1] : null;
  }, [reviewNote]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [mentionQuery, users]);

  function insertMention(member: TeamMember) {
    setReviewNote((prev) =>
      prev.replace(/(^|\s)@[A-Za-z0-9._-]{0,24}$/, `$1@${member.name} `),
    );
    window.setTimeout(() => noteTextareaRef.current?.focus(), 0);
  }

  const runQuickStatus = useCallback(
    async (
      item: IssueSummary,
      nextStatus: "done" | "in_progress" | "in_review",
      message: string,
    ) => {
      setError(null);
      setQuickBusyId(item.id);
      try {
        await issuesApi.update(item.id, { status: nextStatus });
        setDetailRevision((r) => r + 1);
        setFeedback(`${item.key} ${message}`);
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setQuickBusyId(null);
      }
    },
    [onMutated],
  );

  async function handleSubmitReview(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activeItem || submitting) return;

    const trimmedNote = reviewNote.trim();
    if (decision === "comment" && !trimmedNote) {
      setError("Write a review comment before submitting.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      // 1. Post review comment when provided (or prefix decision tag cleanly)
      if (trimmedNote) {
        const prefix =
          decision === "approve"
            ? "[Approved] "
            : decision === "changes"
              ? "[Changes requested] "
              : "";
        await issuesApi.createComment(activeItem.id, {
          body: `${prefix}${trimmedNote}`,
          author_id: currentUserId,
          author_name: currentUserName ?? undefined,
        });
      }

      // 2. Apply workflow status transition
      if (decision === "approve") {
        await issuesApi.update(activeItem.id, { status: "done" });
        setFeedback(`${activeItem.key} approved and marked Done.`);
      } else if (decision === "changes") {
        await issuesApi.update(activeItem.id, { status: "in_progress" });
        setFeedback(`${activeItem.key} returned to In Progress for changes.`);
      } else {
        setFeedback(`Review comment posted on ${activeItem.key}.`);
      }

      setReviewNote("");
      setDetailRevision((r) => r + 1);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleSubIssue(sub: SubIssue) {
    const nextStatus = sub.status === "done" ? "todo" : "done";
    setError(null);
    try {
      await issuesApi.update(sub.id, { status: nextStatus });
      setDetailRevision((r) => r + 1);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleRequestReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    const issueId = Number(requestTargetId);
    const target = issues.find((i) => i.id === issueId);
    if (!target) {
      setError("Select an issue to submit for review.");
      return;
    }

    setError(null);
    setRequestSubmitting(true);
    try {
      if (requestNote.trim()) {
        await issuesApi.createComment(target.id, {
          body: `[Review requested] ${requestNote.trim()}`,
          author_id: currentUserId,
          author_name: currentUserName ?? undefined,
        });
      }
      await issuesApi.update(target.id, { status: "in_review" });
      setRequestModalOpen(false);
      setRequestTargetId("");
      setRequestNote("");
      setTab("waiting");
      setSelectedId(target.id);
      setFeedback(`${target.key} submitted for review.`);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRequestSubmitting(false);
    }
  }

  // Keyboard shortcuts: J/K navigate, A approve, R request changes, Enter open full detail
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
      if (requestModalOpen || visibleItems.length === 0) return;

      const key = e.key.toLowerCase();
      const idx = activeItem
        ? visibleItems.findIndex((i) => i.id === activeItem.id)
        : -1;

      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = visibleItems[idx < visibleItems.length - 1 ? idx + 1 : 0];
        if (next) setSelectedId(next.id);
      } else if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prev = visibleItems[idx > 0 ? idx - 1 : visibleItems.length - 1];
        if (prev) setSelectedId(prev.id);
      } else if (e.key === "Enter" && activeItem) {
        e.preventDefault();
        onSelectIssue(activeItem.key);
      } else if (
        key === "a" &&
        activeItem &&
        activeItem.status === "in_review" &&
        quickBusyId === null
      ) {
        e.preventDefault();
        void runQuickStatus(activeItem, "done", "approved and marked Done.");
      } else if (
        key === "r" &&
        activeItem &&
        activeItem.status === "in_review" &&
        quickBusyId === null
      ) {
        e.preventDefault();
        setDecision("changes");
        noteTextareaRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    visibleItems,
    activeItem,
    requestModalOpen,
    quickBusyId,
    onSelectIssue,
    runQuickStatus,
  ]);

  const tabs: Array<{ id: ReviewsTab; label: string; count: number }> = [
    { id: "waiting", label: "In Review", count: buckets.waiting.length },
    { id: "mine", label: "My Reviews", count: buckets.mine.length },
    { id: "ready", label: "Ready to Submit", count: buckets.ready.length },
    { id: "approved", label: "Approved", count: buckets.approved.length },
  ];

  const hasActiveFilters = priorityFilter !== "all" || search.trim().length > 0;
  const showSearchInput = searchOpen || search.length > 0;

  const emptyStateCopy = useMemo(() => {
    if (hasActiveFilters) {
      return {
        title: "No matching reviews",
        description:
          "No items match your current priority or search filter in this queue.",
        ctaLabel: "Reset filters",
        actionType: "reset" as const,
      };
    }
    switch (tab) {
      case "mine":
        return {
          title: "No personal reviews pending",
          description:
            "Issues you own or authored that are awaiting sign-off will appear here.",
          ctaLabel: "Request review",
          actionType: "request" as const,
        };
      case "ready":
        return {
          title: "No active issues ready for review",
          description:
            "Issues in Todo or In Progress can be sent directly into review from here.",
          ctaLabel: "View waiting queue",
          actionType: "waiting" as const,
        };
      case "approved":
        return {
          title: "No approved reviews yet",
          description:
            "Deliverables approved from Reviews will collect here once marked Done.",
          ctaLabel: "Inspect review queue",
          actionType: "waiting" as const,
        };
      default:
        return {
          title: "No reviews waiting for you",
          description:
            "Work items moved to In Review appear here for peer feedback, checklist sign-off, and approval.",
          ctaLabel: "Request review",
          actionType: "request" as const,
        };
    }
  }, [tab, hasActiveFilters]);

  // Readiness checklist derived from real live detail
  const readinessChecks = useMemo(() => {
    if (!activeItem) return [];
    const hasDesc = Boolean(matchedDetail?.description?.trim());
    const hasAssignee = activeItem.assignee_id !== null;
    const subDone =
      matchedDetail?.sub_issues_progress.completed ??
      activeItem.completed_sub_issues_count;
    const subTotal =
      matchedDetail?.sub_issues_progress.total ?? activeItem.sub_issues_count;
    const subOk = subTotal === 0 || subDone === subTotal;

    return [
      {
        label: "Owner assigned",
        passed: hasAssignee,
        detail: activeItem.assignee?.name ?? "Unassigned",
      },
      {
        label: "Context & description",
        passed: hasDesc,
        detail: hasDesc ? "Documented" : "Missing notes",
      },
      {
        label: "Sub-issues completed",
        passed: subOk,
        detail: subTotal === 0 ? "No sub-issues" : `${subDone}/${subTotal}`,
      },
    ];
  }, [activeItem, matchedDetail]);

  return (
    <div className="animate-fade-up relative flex h-full flex-col overflow-hidden bg-[var(--plane-canvas)]">
      {/* Top Linear Tabs & Controls Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
        {/* Left Underline Scope Tabs */}
        <div
          role="tablist"
          aria-label="Review queue views"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setSelectedId(null);
                  setReviewNote("");
                }}
                className={`relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-3 text-[12.5px] font-medium transition ${
                  active
                    ? "text-[var(--plane-text)]"
                    : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text-secondary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? "text-[var(--plane-text-secondary)]"
                        : "text-[var(--plane-text-muted)]"
                    }`}
                  >
                    {item.count}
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

        {/* Right Filter, Sort & Request Review CTA */}
        <div className="flex shrink-0 items-center gap-1.5">
          {showSearchInput ? (
            <div className="relative flex items-center">
              <SearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter reviews..."
                aria-label="Filter review items"
                className="h-7 w-36 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-7 pr-6 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none sm:w-48"
              />
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchOpen(false);
                }}
                aria-label="Clear review search"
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
              title="Search reviews"
              aria-label="Search reviews"
              className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <SearchIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Filter & Sort Popover */}
          <div ref={filterMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setFilterMenuOpen((prev) => !prev)}
              aria-expanded={filterMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                filterMenuOpen || priorityFilter !== "all"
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

            {filterMenuOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-56 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Priority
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
                  Ordering
                </p>
                <div className="space-y-0.5">
                  {[
                    { id: "priority" as const, label: "Highest priority" },
                    { id: "oldest" as const, label: "Waiting longest" },
                    { id: "recent" as const, label: "Recently updated" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={sortBy === opt.id}
                      onClick={() => {
                        setSortBy(opt.id);
                        setFilterMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span>{opt.label}</span>
                      {sortBy === opt.id && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={buckets.ready.length === 0}
            onClick={() => {
              setRequestTargetId(
                buckets.ready[0] ? String(buckets.ready[0].id) : "",
              );
              setRequestNote("");
              setRequestModalOpen(true);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Request review</span>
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

      {/* Main Content: Animated Empty State OR Linear Split-Pane Review Workspace */}
      {visibleItems.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-6 sm:p-8">
          <div className="flex w-full max-w-sm flex-col items-center text-center">
            <ReviewsEmptyIllustration tab={tab} />

            <h2 className="text-balance text-[16px] font-semibold text-[var(--plane-text)]">
              {emptyStateCopy.title}
            </h2>
            <p className="mt-1.5 max-w-[310px] text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
              {emptyStateCopy.description}
            </p>

            <div className="mt-6 flex flex-col items-center gap-3">
              {emptyStateCopy.actionType === "reset" ? (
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
              ) : emptyStateCopy.actionType === "waiting" ? (
                <button
                  type="button"
                  onClick={() => setTab("waiting")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-4 text-[13px] font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  {emptyStateCopy.ctaLabel}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={buckets.ready.length === 0}
                  onClick={() => {
                    setRequestTargetId(
                      buckets.ready[0] ? String(buckets.ready[0].id) : "",
                    );
                    setRequestNote("");
                    setRequestModalOpen(true);
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--plane-accent)] px-4 text-[13px] font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
                >
                  <PullRequestIcon className="h-3.5 w-3.5" />
                  <span>{emptyStateCopy.ctaLabel}</span>
                </button>
              )}

              {tab === "waiting" &&
                !hasActiveFilters &&
                buckets.approved.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab("approved")}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
                  >
                    <span>
                      View {buckets.approved.length} approved{" "}
                      {buckets.approved.length === 1 ? "item" : "items"}
                    </span>
                    <ChevronRightIcon className="h-3 w-3" />
                  </button>
                )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr] xl:grid-cols-[390px_1fr]">
          {/* Left Pane: Review Queue Feed */}
          <aside
            aria-label="Review queue"
            className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] lg:border-r lg:border-b-0"
          >
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const isSelected = activeItem?.id === item.id;
                  const isBusy = quickBusyId === item.id;
                  const isInReview = item.status === "in_review";
                  const isApproved = item.status === "done";

                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelectedId(item.id);
                        setReviewNote("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(item.id);
                          setReviewNote("");
                        }
                      }}
                      className={`group relative flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                        isSelected
                          ? "bg-[var(--plane-elevated)]"
                          : "hover:bg-[var(--plane-hover)]"
                      } ${isBusy ? "opacity-60" : ""}`}
                    >
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-0 w-[2.5px] rounded-r-full bg-[var(--plane-accent)]"
                        />
                      )}

                      {/* Status Emblem */}
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg border ${
                          isInReview
                            ? "border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                            : isApproved
                              ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-500"
                              : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]"
                        }`}
                      >
                        {isApproved ? (
                          <CheckCircleIcon className="h-3.5 w-3.5" />
                        ) : (
                          <PullRequestIcon className="h-3.5 w-3.5" />
                        )}
                      </span>

                      {/* Center 2-line Summary */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                            {item.key}
                          </span>
                          <p className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-[var(--plane-text)]">
                            {item.title}
                          </p>
                        </div>

                        <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[var(--plane-text-muted)]">
                          <PriorityIcon
                            priority={item.priority}
                            className="h-3 w-3 shrink-0"
                          />
                          <span className="truncate">
                            {item.assignee?.name ?? "Unassigned"}
                          </span>
                          {item.sub_issues_count > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10.5px] tabular-nums">
                              <SubIssueIcon className="h-3 w-3" />
                              {item.completed_sub_issues_count}/
                              {item.sub_issues_count}
                            </span>
                          )}
                          {item.comments_count > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10.5px] tabular-nums">
                              <CommentIcon className="h-3 w-3" />
                              {item.comments_count}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right Timestamp -> Hover Quick Actions */}
                      <div className="flex shrink-0 items-center">
                        <span className="w-7 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] group-hover:hidden">
                          {formatCompactRelative(item.updated_at)}
                        </span>

                        <div className="hidden items-center gap-0.5 group-hover:flex">
                          {isInReview && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void runQuickStatus(
                                  item,
                                  "done",
                                  "approved and marked Done.",
                                );
                              }}
                              title="Approve (A)"
                              aria-label={`Approve ${item.key}`}
                              className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-emerald-500"
                            >
                              <CheckIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {!isInReview && !isApproved && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                void runQuickStatus(
                                  item,
                                  "in_review",
                                  "submitted for review.",
                                );
                              }}
                              title="Submit for review"
                              aria-label={`Submit ${item.key} for review`}
                              className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-accent-text)]"
                            >
                              <PullRequestIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectIssue(item.key);
                            }}
                            title="Open full detail"
                            aria-label={`Open ${item.key} full detail`}
                            className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-text)]"
                          >
                            <ChevronRightIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Keyboard Shortcuts Legend */}
            <div className="hidden h-8 shrink-0 items-center justify-between border-t border-[var(--plane-border)] px-3.5 text-[11px] text-[var(--plane-text-muted)] sm:flex">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    J/K
                  </kbd>
                  <span>Nav</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    A
                  </kbd>
                  <span>Approve</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    R
                  </kbd>
                  <span>Changes</span>
                </span>
              </div>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                  ↵
                </kbd>
                <span>Full detail</span>
              </span>
            </div>
          </aside>

          {/* Right Pane: Interactive Review Form & Live Deliverable Inspector */}
          {activeItem && (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
              {/* Sub-header */}
              <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-5">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="font-mono font-medium text-[var(--plane-text)]">
                    {activeItem.key}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_MAP[activeItem.status].badgeClass}`}
                  >
                    <StatusIcon
                      status={activeItem.status}
                      className="h-3 w-3"
                    />
                    {STATUS_MAP[activeItem.status].label}
                  </span>
                  <span className="hidden items-center gap-1 text-[var(--plane-text-muted)] sm:inline-flex">
                    <PriorityIcon
                      priority={activeItem.priority}
                      className="h-3.5 w-3.5"
                    />
                    {PRIORITY_MAP[activeItem.priority].label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {activeItem.status === "done" && (
                    <button
                      type="button"
                      disabled={quickBusyId === activeItem.id}
                      onClick={() =>
                        void runQuickStatus(
                          activeItem,
                          "in_review",
                          "reopened for review.",
                        )
                      }
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] disabled:opacity-50"
                    >
                      <RefreshIcon className="h-3 w-3" />
                      <span>Reopen review</span>
                    </button>
                  )}

                  {activeItem.status !== "in_review" &&
                    activeItem.status !== "done" && (
                      <button
                        type="button"
                        disabled={quickBusyId === activeItem.id}
                        onClick={() =>
                          void runQuickStatus(
                            activeItem,
                            "in_review",
                            "submitted for review.",
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
                      >
                        <PullRequestIcon className="h-3.5 w-3.5" />
                        <span>Move to In Review</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => onSelectIssue(activeItem.key)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  >
                    <span>Full detail</span>
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Inspector & Review Form Canvas */}
              <div className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-2xl space-y-6 px-5 py-6 sm:px-8">
                  {/* Title & Metadata */}
                  <header className="space-y-2">
                    <h1 className="text-balance text-[20px] font-semibold leading-snug text-[var(--plane-text)]">
                      {activeItem.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--plane-text-muted)]">
                      {activeItem.assignee && (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="flex size-4 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9px] font-semibold text-[var(--plane-accent-text)]">
                            {getInitials(activeItem.assignee.name)}
                          </span>
                          <span className="text-[var(--plane-text-secondary)]">
                            {activeItem.assignee.name}
                          </span>
                        </span>
                      )}
                      <span>
                        Updated {formatRelativeTime(activeItem.updated_at)}
                      </span>
                      {activeItem.due_date && (
                        <span className="font-mono text-[11px] tabular-nums">
                          Due {formatShortDate(activeItem.due_date)}
                        </span>
                      )}
                    </div>
                  </header>

                  {/* Readiness Checks Strip */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {readinessChecks.map((check) => (
                      <div
                        key={check.label}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-medium text-[var(--plane-text-muted)]">
                            {check.label}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-medium text-[var(--plane-text)]">
                            {check.detail}
                          </p>
                        </div>
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
                            check.passed
                              ? "bg-emerald-500/15 text-emerald-500"
                              : "bg-amber-500/15 text-amber-500"
                          }`}
                        >
                          {check.passed ? (
                            <CheckIcon className="h-3 w-3" />
                          ) : (
                            <span className="size-1.5 rounded-full bg-current" />
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Description */}
                  <section>
                    {detailLoading && !matchedDetail ? (
                      <div className="space-y-2 py-1">
                        <div className="h-3.5 w-4/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                        <div className="h-3.5 w-3/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                      </div>
                    ) : matchedDetail?.description?.trim() ? (
                      <div className="whitespace-pre-wrap rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                        {renderHighlightedMentions(matchedDetail.description)}
                      </div>
                    ) : (
                      <p className="text-[13px] italic text-[var(--plane-text-muted)]">
                        No description provided for this deliverable yet.
                      </p>
                    )}
                  </section>

                  {/* Interactive Sub-issues Checklist */}
                  {matchedDetail && matchedDetail.sub_issues.length > 0 && (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--plane-text)]">
                          <SubIssueIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                          Checklist
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                          {matchedDetail.sub_issues_progress.completed}/
                          {matchedDetail.sub_issues_progress.total}
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                        {matchedDetail.sub_issues.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs transition hover:bg-[var(--plane-hover)]"
                          >
                            <button
                              type="button"
                              onClick={() => void handleToggleSubIssue(sub)}
                              aria-label={`Toggle ${sub.key} status`}
                              className="shrink-0 rounded p-0.5"
                            >
                              <StatusIcon
                                status={sub.status}
                                className="h-3.5 w-3.5"
                              />
                            </button>
                            <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                              {sub.key}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectIssue(sub.key)}
                              className={`min-w-0 flex-1 truncate text-left hover:text-[var(--plane-accent-text)] ${
                                sub.status === "done"
                                  ? "text-[var(--plane-text-muted)] line-through"
                                  : "text-[var(--plane-text)]"
                              }`}
                            >
                              {sub.title}
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Interactive Review Decision Form */}
                  <section className="space-y-3 border-t border-[var(--plane-border)] pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold text-[var(--plane-text)]">
                        Submit review
                      </h2>
                      <div
                        role="radiogroup"
                        aria-label="Review decision"
                        className="inline-flex rounded-lg border border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-0.5 text-[11.5px]"
                      >
                        {[
                          { id: "approve" as const, label: "Approve" },
                          { id: "comment" as const, label: "Comment" },
                          { id: "changes" as const, label: "Request changes" },
                        ].map((opt) => {
                          const active = decision === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setDecision(opt.id)}
                              className={`rounded-md px-2.5 py-1 font-medium transition ${
                                active
                                  ? opt.id === "approve"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                    : opt.id === "changes"
                                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                      : "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs"
                                  : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="relative">
                      {mentionSuggestions.length > 0 && (
                        <div
                          role="listbox"
                          aria-label="Mention teammate"
                          className="animate-modal-in absolute bottom-full left-0 z-30 mb-1.5 w-60 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                        >
                          {mentionSuggestions.map((member) => (
                            <button
                              key={member.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                insertMention(member);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                            >
                              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                                {getInitials(member.name)}
                              </span>
                              <span className="truncate font-medium">
                                {member.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => void handleSubmitReview(e)}
                        className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] transition focus-within:border-[var(--plane-accent)]"
                      >
                        <textarea
                          ref={noteTextareaRef}
                          rows={3}
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                              e.preventDefault();
                              void handleSubmitReview();
                            }
                          }}
                          placeholder={
                            decision === "approve"
                              ? "Optional approval note (type @ to notify a teammate)..."
                              : decision === "changes"
                                ? "Describe what needs to be updated before approval..."
                                : "Leave review feedback without changing status..."
                          }
                          aria-label="Review feedback"
                          className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                        />
                        <div className="flex items-center justify-between border-t border-[var(--plane-border)]/60 px-3 py-2">
                          <div className="flex items-center gap-2 text-[11px] text-[var(--plane-text-muted)]">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewNote((prev) =>
                                  prev.endsWith(" ") || prev === ""
                                    ? `${prev}@`
                                    : `${prev} @`,
                                );
                                window.setTimeout(
                                  () => noteTextareaRef.current?.focus(),
                                  0,
                                );
                              }}
                              aria-label="Mention teammate"
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                            >
                              <AtSignIcon className="h-3 w-3" />
                              <span>Mention</span>
                            </button>
                            <span className="hidden sm:inline">
                              <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                                ⌘↵
                              </kbd>{" "}
                              to submit
                            </span>
                          </div>

                          <button
                            type="submit"
                            disabled={
                              submitting ||
                              (decision === "comment" && !reviewNote.trim())
                            }
                            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-white transition disabled:opacity-45 ${
                              decision === "approve"
                                ? "bg-emerald-600 hover:bg-emerald-500"
                                : decision === "changes"
                                  ? "bg-amber-600 hover:bg-amber-500"
                                  : "bg-[var(--plane-accent)] hover:bg-[var(--plane-accent-hover)]"
                            }`}
                          >
                            {submitting && <SpinnerIcon className="h-3 w-3" />}
                            {decision === "approve"
                              ? "Approve & Done"
                              : decision === "changes"
                                ? "Request changes"
                                : "Post comment"}
                          </button>
                        </div>
                      </form>
                    </div>
                  </section>

                  {/* Review Discussion History */}
                  {matchedDetail && matchedDetail.comments.length > 0 && (
                    <section className="space-y-3 border-t border-[var(--plane-border)] pt-5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--plane-text)]">
                        <CommentIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                        <span>Review history</span>
                        <span className="font-mono text-[11px] font-normal tabular-nums text-[var(--plane-text-muted)]">
                          {matchedDetail.comments.length}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {matchedDetail.comments.map((comment) => {
                          const author =
                            comment.author?.name ??
                            comment.author_name ??
                            "Team member";
                          return (
                            <div
                              key={comment.id}
                              className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-2 font-medium text-[var(--plane-text)]">
                                  <span className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold">
                                    {getInitials(author)}
                                  </span>
                                  {author}
                                </span>
                                <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                                  {formatRelativeTime(comment.created_at)}
                                </span>
                              </div>
                              <p className="mt-2 whitespace-pre-wrap pl-7 text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                                {renderHighlightedMentions(comment.body)}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Request Review Modal */}
      {requestModalOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
          onClick={() => setRequestModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Request review"
        >
          <form
            onSubmit={(e) => void handleRequestReviewSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <PullRequestIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
                <h2 className="text-sm font-semibold text-[var(--plane-text)]">
                  Request review
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                aria-label="Close request review modal"
                className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Select deliverable
                </span>
                <select
                  value={requestTargetId}
                  onChange={(e) => setRequestTargetId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                >
                  {buckets.ready.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.key} · {item.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Review note{" "}
                  <span className="font-normal text-[var(--plane-text-muted)]">
                    (optional)
                  </span>
                </span>
                <textarea
                  rows={3}
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder="Highlight what reviewers should check or type @name to ping a reviewer..."
                  className="w-full resize-none rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
              <button
                type="button"
                onClick={() => setRequestModalOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!requestTargetId || requestSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
              >
                {requestSubmitting && <SpinnerIcon className="h-3 w-3" />}
                Submit for review
              </button>
            </div>
          </form>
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
