"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArchiveBoxIcon,
  AtSignIcon,
  BellActivityIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockSnoozeIcon,
  CommentIcon,
  DisplaySlidersIcon,
  FilterSlidersIcon,
  IntakeIcon,
  MoreDotsIcon,
  SearchIcon,
  StarIcon,
  StatusIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import {
  formatCompactRelative,
  formatSnoozeUntil,
  getNotificationSubtitle,
  INBOX_TYPE_META,
  type InboxDisplayOptions,
} from "@/lib/inbox-utils";
import { getInitials } from "@/lib/issue-meta";
import type {
  InboxCounts,
  InboxFilter,
  InboxNotification,
  InboxNotificationType,
  InboxSort,
} from "@/types/inbox";

export const WELCOME_NOTIFICATION_ID = -1;

interface InboxQueuePaneProps {
  notifications: InboxNotification[];
  counts: InboxCounts;
  loading: boolean;
  filter: InboxFilter;
  sortBy: InboxSort;
  search: string;
  displayOptions: InboxDisplayOptions;
  activeId: number | null;
  busyId: number | null;
  showWelcomeItem: boolean;
  welcomeUnread: boolean;
  onSelectWelcome: () => void;
  onDismissWelcome: () => void;
  onFilterChange: (filter: InboxFilter) => void;
  onSortChange: (sort: InboxSort) => void;
  onSearchChange: (search: string) => void;
  onDisplayOptionsChange: (next: InboxDisplayOptions) => void;
  onSelectNotification: (notification: InboxNotification) => void;
  onToggleRead: (notification: InboxNotification) => void;
  onToggleImportant: (notification: InboxNotification) => void;
  onQuickSnooze: (notification: InboxNotification) => void;
  onToggleArchive: (notification: InboxNotification) => void;
  onMarkAllRead: () => void;
  onArchiveRead: () => void;
  onResetFilters: () => void;
}

type OpenHeaderMenu = "more" | "cleanup" | "filter" | "display" | null;

const CATEGORY_OPTIONS: Array<{
  id: InboxFilter;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "mention", label: "Mentions" },
  { id: "comment", label: "Comments" },
  { id: "assignment", label: "Assigned" },
  { id: "activity", label: "Activity" },
];

const SORT_OPTIONS: Array<{ id: InboxSort; label: string }> = [
  { id: "recent", label: "Newest first" },
  { id: "important", label: "Important first" },
  { id: "unread", label: "Unread first" },
];

const FILTER_LABELS: Record<InboxFilter, string> = {
  all: "All",
  unread: "Unread",
  important: "Important",
  mention: "Mentions",
  comment: "Comments",
  assignment: "Assigned",
  activity: "Activity",
  snoozed: "Snoozed",
  archived: "Archived",
};

/** Crisp inbox-tray-with-check icon matching Linear's Inbox cleanup control */
function InboxSweepIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.2 3.2h5.2M2.5 9.2h2.7l1 1.6h3.6l1-1.6h2.7"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 7.4V11.6C13.5 12.65 12.65 13.5 11.6 13.5H4.4C3.35 13.5 2.5 12.65 2.5 11.6V5.4C2.5 4.35 3.35 3.5 4.4 3.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 4.4l1.3 1.3 2.5-2.7"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NotificationTypeBadgeIcon({
  type,
}: {
  type: InboxNotificationType;
}) {
  switch (type) {
    case "mention":
      return <AtSignIcon className="size-2.5" />;
    case "comment":
      return <CommentIcon className="size-2.5" />;
    case "assignment":
      return <UserCheckIcon className="size-2.5" />;
    case "activity":
      return <BellActivityIcon className="size-2.5" />;
  }
}

export function InboxQueuePane({
  notifications,
  counts,
  loading,
  filter,
  sortBy,
  search,
  displayOptions,
  activeId,
  busyId,
  showWelcomeItem,
  welcomeUnread,
  onSelectWelcome,
  onDismissWelcome,
  onFilterChange,
  onSortChange,
  onSearchChange,
  onDisplayOptionsChange,
  onSelectNotification,
  onToggleRead,
  onToggleImportant,
  onQuickSnooze,
  onToggleArchive,
  onMarkAllRead,
  onArchiveRead,
  onResetFilters,
}: InboxQueuePaneProps) {
  const [openMenu, setOpenMenu] = useState<OpenHeaderMenu>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    function onOutside(e: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  const hasReadActive = counts.all > counts.unread;
  const hasActiveFilter = filter !== "all" || search.trim().length > 0;
  const isWelcomeSelected = activeId === WELCOME_NOTIFICATION_ID;
  const hasVisibleRows = notifications.length > 0 || showWelcomeItem;

  return (
    <aside
      aria-label="Inbox notifications feed"
      className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] lg:border-r lg:border-b-0"
    >
      {/* Ultra-Clean Linear Single-Tier Queue Header (h-11) */}
      <div
        ref={headerRef}
        className="relative flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-3.5"
      >
        {/* Left: Inbox title + subtle ••• menu */}
        <div className="flex min-w-0 items-center gap-1">
          <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
            Inbox
          </h1>

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === "more" ? null : "more"))
              }
              aria-label="Inbox actions"
              aria-expanded={openMenu === "more"}
              className={`flex size-6 items-center justify-center rounded-md transition ${
                openMenu === "more"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <MoreDotsIcon className="size-3.5" />
            </button>

            {openMenu === "more" && (
              <div
                role="menu"
                className="animate-modal-in absolute top-8 left-0 z-40 w-52 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={counts.unread === 0}
                  onClick={() => {
                    onMarkAllRead();
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="inline-flex items-center gap-2">
                    <CheckCircleIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                    <span>Mark all as read</span>
                  </span>
                  {counts.unread > 0 && (
                    <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                      {counts.unread}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!hasReadActive}
                  onClick={() => {
                    onArchiveRead();
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArchiveBoxIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Archive all read</span>
                </button>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />
                <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Views
                </p>
                {[
                  {
                    id: "all" as const,
                    label: "Active inbox",
                    count: counts.all,
                    icon: <IntakeIcon className="size-3.5" />,
                  },
                  {
                    id: "important" as const,
                    label: "Important",
                    count: counts.important,
                    icon: (
                      <StarIcon
                        className="size-3.5 text-amber-400"
                        filled
                      />
                    ),
                  },
                  {
                    id: "snoozed" as const,
                    label: "Snoozed",
                    count: counts.snoozed,
                    icon: <ClockSnoozeIcon className="size-3.5" />,
                  },
                  {
                    id: "archived" as const,
                    label: "Archived",
                    count: counts.archived,
                    icon: <ArchiveBoxIcon className="size-3.5" />,
                  },
                ].map((bucket) => {
                  const active = filter === bucket.id;
                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onFilterChange(bucket.id);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                        active
                          ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                          : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="text-[var(--plane-text-muted)]">
                          {bucket.icon}
                        </span>
                        <span>{bucket.label}</span>
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                        {bucket.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Exact 3-Icon Linear Action Strip (Cleanup, Filter, Display) */}
        <div className="flex shrink-0 items-center gap-0.5">
          {/* 1. Cleanup / Bulk Triage Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === "cleanup" ? null : "cleanup"))
              }
              title="Clean up notifications"
              aria-label="Clean up notifications"
              aria-expanded={openMenu === "cleanup"}
              className={`flex size-7 items-center justify-center rounded-md transition ${
                openMenu === "cleanup"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <InboxSweepIcon className="size-3.5" />
            </button>

            {openMenu === "cleanup" && (
              <div
                role="menu"
                className="animate-modal-in absolute top-8 right-0 z-40 w-52 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Triage inbox
                </p>
                <button
                  type="button"
                  role="menuitem"
                  disabled={counts.unread === 0}
                  onClick={() => {
                    onMarkAllRead();
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Mark all as read</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {counts.unread}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!hasReadActive}
                  onClick={() => {
                    onArchiveRead();
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Archive all read</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {Math.max(0, counts.all - counts.unread)}
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--plane-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onFilterChange(
                      filter === "archived" ? "all" : "archived",
                    );
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <span>
                    {filter === "archived"
                      ? "Return to active inbox"
                      : "View archived"}
                  </span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {counts.archived}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* 2. Filter Funnel Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                const opening = openMenu !== "filter";
                setOpenMenu(opening ? "filter" : null);
                if (opening) {
                  window.setTimeout(() => searchInputRef.current?.focus(), 0);
                }
              }}
              title="Filter notifications"
              aria-label="Filter notifications"
              aria-expanded={openMenu === "filter"}
              className={`relative flex size-7 items-center justify-center rounded-md transition ${
                openMenu === "filter" || hasActiveFilter
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <FilterSlidersIcon className="size-3.5" />
              {hasActiveFilter && (
                <span className="absolute top-1 right-1 size-1.5 rounded-full bg-[var(--plane-accent)]" />
              )}
            </button>

            {openMenu === "filter" && (
              <div className="animate-modal-in absolute top-8 right-0 z-40 w-64 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
                    Filter inbox
                  </span>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="text-[11px] font-medium text-[var(--plane-accent-text)] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Search Input */}
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search notifications..."
                    aria-label="Search inbox notifications"
                    className="h-7 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pr-7 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => onSearchChange("")}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                    >
                      <XIcon className="size-3" />
                    </button>
                  )}
                </div>

                {/* Categories */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Category
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const active = filter === opt.id;
                      const count = counts[opt.id];
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onFilterChange(opt.id)}
                          className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                            active
                              ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                              : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          <span>{opt.label}</span>
                          {count > 0 && (
                            <span className="font-mono text-[10px] tabular-nums opacity-70">
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Buckets */}
                <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-2.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Buckets
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "important", label: "Starred" },
                        { id: "snoozed", label: "Snoozed" },
                        { id: "archived", label: "Archived" },
                      ] as Array<{ id: InboxFilter; label: string }>
                    ).map((bucket) => {
                      const active = filter === bucket.id;
                      return (
                        <button
                          key={bucket.id}
                          type="button"
                          onClick={() =>
                            onFilterChange(active ? "all" : bucket.id)
                          }
                          className={`inline-flex h-6 items-center justify-center rounded-md border text-[11px] font-medium transition ${
                            active
                              ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                              : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          {bucket.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3. Display Sliders Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === "display" ? null : "display"))
              }
              title="Display options"
              aria-label="Display options"
              aria-expanded={openMenu === "display"}
              className={`flex size-7 items-center justify-center rounded-md transition ${
                openMenu === "display"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <DisplaySlidersIcon className="size-3.5" />
            </button>

            {openMenu === "display" && (
              <div
                role="menu"
                className="animate-modal-in absolute top-8 right-0 z-40 w-56 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-2 shadow-xl"
              >
                <p className="px-2 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Ordering
                </p>
                <div className="space-y-0.5">
                  {SORT_OPTIONS.map((option) => {
                    const active = sortBy === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          onSortChange(option.id);
                          setOpenMenu(null);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span>{option.label}</span>
                        {active && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Display
                </p>
                <div className="space-y-0.5">
                  {[
                    { key: "showIds" as const, label: "Issue IDs" },
                    { key: "showStatusIcon" as const, label: "Status icons" },
                    { key: "showSnippets" as const, label: "Message previews" },
                  ].map((prop) => {
                    const checked = displayOptions[prop.key];
                    return (
                      <button
                        key={prop.key}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={checked}
                        onClick={() =>
                          onDisplayOptionsChange({
                            ...displayOptions,
                            [prop.key]: !checked,
                          })
                        }
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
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
        </div>
      </div>

      {/* Collapsible Active Filter Indicator (hidden on clean default Inbox) */}
      {hasActiveFilter && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)]/70 bg-[var(--plane-sidebar)]/60 px-3.5 py-1.5 text-[11.5px]">
          <div className="flex min-w-0 items-center gap-1.5 truncate text-[var(--plane-text-secondary)]">
            {filter !== "all" && (
              <span className="inline-flex items-center gap-1 rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-medium text-[var(--plane-text)]">
                {FILTER_LABELS[filter]}
              </span>
            )}
            {search.trim() && (
              <span className="truncate text-[var(--plane-text-muted)]">
                &ldquo;{search.trim()}&rdquo;
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="shrink-0 text-[11px] font-medium text-[var(--plane-accent-text)] hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {/* Calm Notification Feed */}
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {loading && !hasVisibleRows ? (
          <div className="space-y-1.5 p-1.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-lg px-2 py-2.5"
              >
                <div className="size-8 shrink-0 animate-pulse rounded-full bg-[var(--plane-elevated)]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--plane-elevated)]" />
                  <div className="h-2.5 w-4/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                </div>
              </div>
            ))}
          </div>
        ) : !hasVisibleRows ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-[13px] font-medium text-[var(--plane-text-secondary)]">
              {hasActiveFilter ? "No matching notifications" : "Inbox is clear"}
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              {hasActiveFilter
                ? "Try adjusting your filter or search terms."
                : "New mentions, replies, and updates will arrive here."}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-3 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
              >
                Clear filter
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-0.5">
            {/* Real API Notifications */}
            {notifications.map((item) => {
              const isSelected = activeId === item.id;
              const isUnread = !item.is_read;
              const isBusy = busyId === item.id;
              const typeMeta = INBOX_TYPE_META[item.type];
              const subtitle = getNotificationSubtitle(item);

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectNotification(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectNotification(item);
                    }
                  }}
                  className={`group relative flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                    isSelected
                      ? "bg-[var(--plane-elevated)]"
                      : "hover:bg-[var(--plane-hover)]"
                  } ${isBusy ? "opacity-60" : ""}`}
                >
                  {/* Unread Dot (subtle flush indicator) */}
                  {isUnread && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1/2 left-1 size-1.5 -translate-y-1/2 rounded-full bg-[var(--plane-accent)]"
                    />
                  )}

                  {/* Actor Avatar + Subtle Type Badge */}
                  <div className="relative shrink-0">
                    <span
                      title={item.actor_name}
                      className="flex size-8 items-center justify-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[11px] font-semibold text-[var(--plane-text)]"
                    >
                      {getInitials(item.actor_name)}
                    </span>
                    <span
                      title={typeMeta.label}
                      className={`absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full ring-2 ring-[var(--plane-canvas)] ${typeMeta.dotClass}`}
                    >
                      <NotificationTypeBadgeIcon type={item.type} />
                    </span>
                  </div>

                  {/* Two-Line Calm Notification Summary */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`min-w-0 flex-1 truncate text-[13px] leading-[18px] ${
                          isUnread || isSelected
                            ? "font-medium text-[var(--plane-text)]"
                            : "font-normal text-[var(--plane-text-secondary)]"
                        }`}
                      >
                        <span>{item.actor_name.split(" ")[0]}</span>{" "}
                        <span
                          className={
                            isUnread
                              ? "text-[var(--plane-text)]"
                              : "text-[var(--plane-text-secondary)]"
                          }
                        >
                          {item.title}
                        </span>
                      </p>
                      {item.is_important && (
                        <StarIcon
                          className="size-3 shrink-0 text-amber-400"
                          filled
                        />
                      )}
                    </div>

                    {displayOptions.showSnippets && (
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[12px] leading-[17px] text-[var(--plane-text-muted)]">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {displayOptions.showIds && item.issue && (
                            <span className="shrink-0 font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                              {item.issue.key}
                            </span>
                          )}
                          {item.is_snoozed && item.snoozed_until ? (
                            <span className="truncate text-[var(--plane-accent-text)]">
                              Snoozed until{" "}
                              {formatSnoozeUntil(item.snoozed_until)}
                            </span>
                          ) : (
                            <span className="truncate">{subtitle}</span>
                          )}
                        </div>

                        {/* Status & Relative Timestamp (swaps to Quick Actions on hover) */}
                        <div className="flex shrink-0 items-center gap-1.5 group-hover:hidden">
                          {displayOptions.showStatusIcon && item.issue && (
                            <StatusIcon
                              status={item.issue.status}
                              className="size-3"
                            />
                          )}
                          <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                            {formatCompactRelative(item.created_at)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Hover Quick Actions Overlay */}
                  <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleImportant(item);
                      }}
                      title={
                        item.is_important
                          ? "Remove star (I)"
                          : "Mark important (I)"
                      }
                      aria-label={
                        item.is_important
                          ? "Remove important star"
                          : "Mark notification as important"
                      }
                      className={`flex size-6 items-center justify-center rounded-md transition hover:bg-[var(--plane-surface)] ${
                        item.is_important
                          ? "text-amber-400"
                          : "text-[var(--plane-text-muted)] hover:text-amber-400"
                      }`}
                    >
                      <StarIcon
                        className="size-3.5"
                        filled={item.is_important}
                      />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickSnooze(item);
                      }}
                      title={
                        item.is_snoozed ? "Unsnooze (H)" : "Snooze 1h (H)"
                      }
                      aria-label={
                        item.is_snoozed
                          ? "Unsnooze notification"
                          : "Snooze notification for 1 hour"
                      }
                      className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-accent-text)]"
                    >
                      <ClockSnoozeIcon className="size-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleRead(item);
                      }}
                      title={
                        isUnread ? "Mark as read (U)" : "Mark as unread (U)"
                      }
                      aria-label={
                        isUnread ? "Mark as read" : "Mark as unread"
                      }
                      className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-accent-text)]"
                    >
                      <span
                        className={`size-2 rounded-full ${
                          isUnread
                            ? "border border-current bg-transparent"
                            : "bg-[var(--plane-accent)]"
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleArchive(item);
                      }}
                      title={
                        item.is_archived
                          ? "Restore to Inbox (E)"
                          : "Archive (E)"
                      }
                      aria-label={
                        item.is_archived
                          ? "Restore notification to Inbox"
                          : "Archive notification"
                      }
                      className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-text)]"
                    >
                      <ArchiveBoxIcon className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Built-in Welcome to Nexus Row (matches Linear's Welcome card) */}
            {showWelcomeItem && (
              <div
                role="button"
                tabIndex={0}
                onClick={onSelectWelcome}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectWelcome();
                  }
                }}
                className={`group relative flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                  isWelcomeSelected
                    ? "bg-[var(--plane-elevated)]"
                    : "hover:bg-[var(--plane-hover)]"
                }`}
              >
                {welcomeUnread && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 left-1 size-1.5 -translate-y-1/2 rounded-full bg-[var(--plane-accent)]"
                  />
                )}

                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--plane-text)] text-[var(--plane-canvas)]">
                  <NexusLogo className="size-4.5" />
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-[13px] leading-[18px] ${
                      welcomeUnread || isWelcomeSelected
                        ? "font-medium text-[var(--plane-text)]"
                        : "font-normal text-[var(--plane-text-secondary)]"
                    }`}
                  >
                    Welcome to Nexus
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[12px] leading-[17px] text-[var(--plane-text-muted)]">
                    <span className="truncate">
                      Explore workspace workflows, shortcuts, and triage tips
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] group-hover:hidden">
                      now
                    </span>
                  </div>
                </div>

                <div className="hidden shrink-0 items-center group-hover:flex">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDismissWelcome();
                    }}
                    title="Archive welcome message"
                    aria-label="Archive welcome message"
                    className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-text)]"
                  >
                    <ArchiveBoxIcon className="size-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
