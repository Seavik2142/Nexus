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
  FilterSlidersIcon,
  IntakeIcon,
  SearchIcon,
  StarIcon,
  StatusIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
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

const SORT_OPTIONS: Array<{ id: InboxSort; label: string }> = [
  { id: "recent", label: "Newest first" },
  { id: "important", label: "Important first" },
  { id: "unread", label: "Unread first" },
];

function NotificationTypeBadgeIcon({
  type,
}: {
  type: InboxNotificationType;
}) {
  switch (type) {
    case "mention":
      return <AtSignIcon className="h-2.5 w-2.5" />;
    case "comment":
      return <CommentIcon className="h-2.5 w-2.5" />;
    case "assignment":
      return <UserCheckIcon className="h-2.5 w-2.5" />;
    case "activity":
      return <BellActivityIcon className="h-2.5 w-2.5" />;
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!displayOpen) return;
    function onOutside(e: MouseEvent) {
      if (
        displayMenuRef.current &&
        !displayMenuRef.current.contains(e.target as Node)
      ) {
        setDisplayOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDisplayOpen(false);
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [displayOpen]);

  const categoryTabs: Array<{
    id: InboxFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "unread", label: "Unread", count: counts.unread },
    { id: "mention", label: "Mentions", count: counts.mention },
    { id: "comment", label: "Comments", count: counts.comment },
    { id: "assignment", label: "Assigned", count: counts.assignment },
    { id: "activity", label: "Activity", count: counts.activity },
  ];

  const showSearchInput = searchOpen || search.length > 0;
  const hasReadActive = counts.all > counts.unread;
  const isSpecialBucket =
    filter === "important" || filter === "snoozed" || filter === "archived";

  return (
    <aside
      aria-label="Inbox notifications feed"
      className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] lg:border-r lg:border-b-0"
    >
      {/* Top Queue Header */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[13.5px] font-semibold text-[var(--plane-text)]">
            Inbox
          </h2>
          {counts.unread > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] px-1.5 font-mono text-[11px] font-medium tabular-nums text-[var(--plane-accent-text)]">
              {counts.unread}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--plane-text-muted)]">
              Caught up
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              if (showSearchInput && !search) {
                setSearchOpen(false);
              } else {
                setSearchOpen(true);
                window.setTimeout(() => searchInputRef.current?.focus(), 0);
              }
            }}
            title="Search notifications"
            aria-label="Search notifications"
            className={`flex size-7 items-center justify-center rounded-md transition ${
              showSearchInput
                ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <SearchIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              onFilterChange(filter === "important" ? "all" : "important")
            }
            title={`Important notifications (${counts.important})`}
            aria-label="Filter important notifications"
            aria-pressed={filter === "important"}
            className={`flex size-7 items-center justify-center rounded-md transition ${
              filter === "important"
                ? "bg-amber-500/15 text-amber-500"
                : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-amber-500"
            }`}
          >
            <StarIcon
              className="h-3.5 w-3.5"
              filled={filter === "important"}
            />
          </button>

          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={counts.unread === 0}
            title="Mark all as read"
            aria-label="Mark all notifications as read"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <CheckCircleIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onArchiveRead}
            disabled={!hasReadActive}
            title="Archive all read notifications"
            aria-label="Archive all read notifications"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArchiveBoxIcon className="h-3.5 w-3.5" />
          </button>

          {/* Ordering, Buckets & Display Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayOpen((prev) => !prev)}
              aria-expanded={displayOpen}
              aria-haspopup="menu"
              title="View, ordering & display"
              aria-label="View, ordering and display options"
              className={`flex size-7 items-center justify-center rounded-md transition ${
                displayOpen
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <FilterSlidersIcon className="h-3.5 w-3.5" />
            </button>

            {displayOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-60 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Views
                </p>
                <div className="space-y-0.5">
                  {[
                    {
                      id: "all" as const,
                      label: "Active inbox",
                      count: counts.all,
                      icon: <IntakeIcon className="h-3.5 w-3.5" />,
                    },
                    {
                      id: "important" as const,
                      label: "Important",
                      count: counts.important,
                      icon: (
                        <StarIcon
                          className="h-3.5 w-3.5 text-amber-400"
                          filled
                        />
                      ),
                    },
                    {
                      id: "snoozed" as const,
                      label: "Snoozed",
                      count: counts.snoozed,
                      icon: <ClockSnoozeIcon className="h-3.5 w-3.5" />,
                    },
                    {
                      id: "archived" as const,
                      label: "Archived",
                      count: counts.archived,
                      icon: <ArchiveBoxIcon className="h-3.5 w-3.5" />,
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
                          setDisplayOpen(false);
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
                        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                          {bucket.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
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
                          setDisplayOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span>{option.label}</span>
                        {active && (
                          <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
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
        </div>
      </div>

      {/* Expandable Inline Search */}
      {showSearchInput && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
          <div className="relative flex items-center">
            <SearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search mentions, teammates, or keys..."
              aria-label="Search inbox notifications"
              className="h-7 w-full rounded-md bg-transparent pl-8 pr-7 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                setSearchOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-1.5 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Category Filter Strip (All, Unread, Mentions, Comments, Assigned, Activity) */}
      <div
        role="tablist"
        aria-label="Notification categories"
        className="flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-[var(--plane-border)] px-2.5"
      >
        {categoryTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilterChange(tab.id)}
              className={`relative inline-flex shrink-0 items-center gap-1 px-2 py-2.5 text-[12px] font-medium transition ${
                active
                  ? "text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text-secondary)]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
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
                  className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-[var(--plane-accent)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Special Bucket Indicator (Important / Snoozed / Archived) */}
      {isSpecialBucket && (
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--plane-text)]">
            {filter === "important" && (
              <>
                <StarIcon className="h-3.5 w-3.5 text-amber-400" filled />
                <span>Important notifications</span>
              </>
            )}
            {filter === "snoozed" && (
              <>
                <ClockSnoozeIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                <span>Snoozed for later</span>
              </>
            )}
            {filter === "archived" && (
              <>
                <ArchiveBoxIcon className="h-3.5 w-3.5 text-[var(--plane-text-secondary)]" />
                <span>Archived notifications</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={onResetFilters}
            className="text-[11.5px] font-medium text-[var(--plane-accent-text)] hover:underline"
          >
            Back to Inbox
          </button>
        </div>
      )}

      {/* Scrollable Notification Rows */}
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {loading && notifications.length === 0 ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 rounded-lg p-2.5"
              >
                <div className="size-7 shrink-0 animate-pulse rounded-full bg-[var(--plane-elevated)]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--plane-elevated)]" />
                  <div className="h-2.5 w-1/2 animate-pulse rounded bg-[var(--plane-elevated)]" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-2.5 flex size-9 items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]">
              <IntakeIcon className="h-4 w-4" />
            </div>
            <p className="text-[13px] font-medium text-[var(--plane-text)]">
              Nothing in this view
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              {search
                ? "Try clearing your search filter."
                : "New team updates will appear here automatically."}
            </p>
            {(filter !== "all" || search) && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-3 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
              >
                Show all notifications
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-0.5">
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
                  className={`group relative flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                    isSelected
                      ? "bg-[var(--plane-elevated)]"
                      : "hover:bg-[var(--plane-hover)]"
                  } ${isBusy ? "opacity-60" : ""}`}
                >
                  {/* Active subtle cobalt rail */}
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-[2.5px] rounded-r-full bg-[var(--plane-accent)]"
                    />
                  )}

                  {/* Unread Dot */}
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full transition ${
                      isUnread ? "bg-[var(--plane-accent)]" : "bg-transparent"
                    }`}
                  />

                  {/* Actor Avatar + Type Badge */}
                  <div className="relative shrink-0">
                    <span
                      title={item.actor_name}
                      className="flex size-7 items-center justify-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[10.5px] font-semibold text-[var(--plane-text)]"
                    >
                      {getInitials(item.actor_name)}
                    </span>
                    <span
                      title={typeMeta.label}
                      className={`absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full ring-2 ring-[var(--plane-sidebar)] ${typeMeta.dotClass}`}
                    >
                      <NotificationTypeBadgeIcon type={item.type} />
                    </span>
                  </div>

                  {/* Center 2-line Notification Summary */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`min-w-0 flex-1 truncate text-[13px] leading-5 ${
                          isUnread || isSelected
                            ? "font-medium text-[var(--plane-text)]"
                            : "font-normal text-[var(--plane-text-secondary)]"
                        }`}
                      >
                        <span className="font-medium text-[var(--plane-text)]">
                          {item.actor_name.split(" ")[0]}
                        </span>{" "}
                        <span className="text-[var(--plane-text-secondary)]">
                          {item.title}
                        </span>
                      </p>
                      {item.is_important && (
                        <StarIcon
                          className="h-3 w-3 shrink-0 text-amber-400"
                          filled
                        />
                      )}
                    </div>

                    {displayOptions.showSnippets && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] leading-4 text-[var(--plane-text-muted)]">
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
                    )}
                  </div>

                  {/* Right Status & Timestamp -> Hover Quick Actions */}
                  <div className="flex shrink-0 items-center">
                    <div className="flex items-center gap-1.5 group-hover:hidden">
                      {displayOptions.showStatusIcon && item.issue && (
                        <StatusIcon
                          status={item.issue.status}
                          className="h-3.5 w-3.5"
                        />
                      )}
                      <span className="w-6 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                        {formatCompactRelative(item.created_at)}
                      </span>
                    </div>

                    <div className="hidden items-center gap-0.5 group-hover:flex">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleImportant(item);
                        }}
                        title={
                          item.is_important
                            ? "Remove important star (I)"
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
                          className="h-3.5 w-3.5"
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
                        <ClockSnoozeIcon className="h-3.5 w-3.5" />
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
                        <ArchiveBoxIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Keyboard Shortcuts Legend */}
      <div className="hidden h-8 shrink-0 items-center justify-between border-t border-[var(--plane-border)] px-3.5 text-[11px] text-[var(--plane-text-muted)] sm:flex">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              J/K
            </kbd>
            <span>Nav</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              I
            </kbd>
            <span>Star</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              H
            </kbd>
            <span>Snooze</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              U
            </kbd>
            <span>Read</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
            E
          </kbd>
          <span>Archive</span>
        </span>
      </div>
    </aside>
  );
}
