"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  CheckIcon,
  FilterSlidersIcon,
  IntakeIcon,
  PriorityIcon,
  SearchIcon,
  StatusIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  formatCompactRelative,
  getInboxReason,
  type InboxDisplayOptions,
  type InboxFilter,
  type InboxSort,
} from "@/lib/inbox-utils";
import { getInitials } from "@/lib/issue-meta";
import type { IssueSummary } from "@/types/issue";

interface InboxQueuePaneProps {
  items: IssueSummary[];
  counts: {
    all: number;
    unread: number;
    unassigned: number;
    priority: number;
  };
  filter: InboxFilter;
  sortBy: InboxSort;
  search: string;
  displayOptions: InboxDisplayOptions;
  readIds: ReadonlySet<number>;
  activeItemId: number | null;
  busyItemId: number | null;
  onFilterChange: (filter: InboxFilter) => void;
  onSortChange: (sort: InboxSort) => void;
  onSearchChange: (search: string) => void;
  onDisplayOptionsChange: (next: InboxDisplayOptions) => void;
  onSelectItem: (item: IssueSummary) => void;
  onToggleRead: (itemId: number) => void;
  onMarkAllRead: () => void;
  onQuickAccept: (item: IssueSummary) => void;
  onQuickDecline: (item: IssueSummary) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS: Array<{ id: InboxSort; label: string }> = [
  { id: "recent", label: "Newest activity" },
  { id: "priority", label: "Highest priority" },
  { id: "due_date", label: "Closest due date" },
];

export function InboxQueuePane({
  items,
  counts,
  filter,
  sortBy,
  search,
  displayOptions,
  readIds,
  activeItemId,
  busyItemId,
  onFilterChange,
  onSortChange,
  onSearchChange,
  onDisplayOptionsChange,
  onSelectItem,
  onToggleRead,
  onMarkAllRead,
  onQuickAccept,
  onQuickDecline,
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

  const filterTabs: Array<{
    id: InboxFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "unread", label: "Unread", count: counts.unread },
    { id: "unassigned", label: "Unassigned", count: counts.unassigned },
    { id: "priority", label: "Priority", count: counts.priority },
  ];

  const showSearchInput = searchOpen || search.length > 0;

  return (
    <aside
      aria-label="Inbox triage queue"
      className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] lg:border-r lg:border-b-0"
    >
      {/* Top Queue Header */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
            Inbox
          </h2>
          {counts.unread > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] px-1.5 font-mono text-[11px] font-medium tabular-nums text-[var(--plane-accent-text)]">
              {counts.unread}
            </span>
          ) : (
            <span className="text-[11px] text-[var(--plane-text-muted)]">
              All read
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
                setTimeout(() => searchInputRef.current?.focus(), 0);
              }
            }}
            title="Filter inbox"
            aria-label="Filter inbox"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
              showSearchInput
                ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <SearchIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={counts.unread === 0}
            title="Mark all as read"
            aria-label="Mark all as read"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <CheckCircleIcon className="h-3.5 w-3.5" />
          </button>

          {/* Display & Ordering Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayOpen((prev) => !prev)}
              aria-expanded={displayOpen}
              aria-haspopup="menu"
              title="Ordering & display"
              aria-label="Ordering and display options"
              className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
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
                className="animate-modal-in absolute top-9 right-0 z-40 w-56 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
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

                <p className="px-2.5 pt-0.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
                  Display properties
                </p>
                <div className="space-y-0.5">
                  {[
                    {
                      key: "showIds" as const,
                      label: "Issue IDs",
                    },
                    {
                      key: "showStatusIcon" as const,
                      label: "Status icons",
                    },
                    {
                      key: "showNeedsOwnerPill" as const,
                      label: "Priority cue",
                    },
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
                            className={`h-3 w-3 rounded-full bg-white transition ${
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

      {/* Expandable Inline Search Strip */}
      {showSearchInput && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
          <div className="relative flex items-center">
            <SearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search key, title, assignee, label..."
              aria-label="Search inbox"
              className="h-7 w-full rounded-md bg-transparent pl-8 pr-7 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                setSearchOpen(false);
              }}
              aria-label="Close search"
              className="absolute right-1.5 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal Underline Filter Tabs */}
      <div
        role="tablist"
        aria-label="Inbox filters"
        className="flex shrink-0 items-center gap-1 border-b border-[var(--plane-border)] px-3"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilterChange(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-2 py-2.5 text-[12px] font-medium transition ${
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

      {/* Scrollable 2-Line Inbox Feed */}
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]">
              <IntakeIcon className="h-4 w-4" />
            </div>
            <p className="text-[13px] font-medium text-[var(--plane-text)]">
              {filter === "unread"
                ? "No unread notifications"
                : "No matching items"}
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              {filter === "unread"
                ? "Everything in your queue has been read."
                : "Try switching tabs or clearing your search."}
            </p>
            {(filter !== "all" || search) && (
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-3 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
              >
                Show all items
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-0.5">
            {items.map((item) => {
              const isSelected = activeItemId === item.id;
              const isUnread = !readIds.has(item.id);
              const isBusy = busyItemId === item.id;
              const reason = getInboxReason(item);
              const firstLabel = item.labels[0];

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectItem(item);
                    }
                  }}
                  className={`group relative flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                    isSelected
                      ? "bg-[var(--plane-elevated)]"
                      : "hover:bg-[var(--plane-hover)]"
                  } ${isBusy ? "opacity-60" : ""}`}
                >
                  {/* Active subtle rail */}
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-[2.5px] rounded-r-full bg-[var(--plane-accent)]"
                    />
                  )}

                  {/* Unread Dot */}
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
                      isUnread ? "bg-[var(--plane-accent)]" : "bg-transparent"
                    }`}
                  />

                  {/* Avatar with micro priority indicator */}
                  <div className="relative shrink-0">
                    {item.assignee ? (
                      <span
                        title={item.assignee.name}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[10.5px] font-semibold text-[var(--plane-text)]"
                      >
                        {getInitials(item.assignee.name)}
                      </span>
                    ) : (
                      <span
                        title="Unassigned"
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-[var(--plane-border-strong)] bg-[var(--plane-canvas)]"
                      >
                        <PriorityIcon
                          priority={item.priority}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                    )}

                    {item.assignee &&
                      displayOptions.showNeedsOwnerPill &&
                      (item.priority === "urgent" ||
                        item.priority === "high") && (
                        <span className="absolute -right-1 -bottom-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--plane-sidebar)] ring-1 ring-[var(--plane-border)]">
                          <PriorityIcon
                            priority={item.priority}
                            className="h-2.5 w-2.5"
                          />
                        </span>
                      )}
                  </div>

                  {/* Center Two-Line Summary */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {displayOptions.showIds && (
                        <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                          {item.key}
                        </span>
                      )}
                      <p
                        className={`min-w-0 truncate text-[13px] leading-5 tracking-[-0.008em] ${
                          isUnread || isSelected
                            ? "font-medium text-[var(--plane-text)]"
                            : "font-normal text-[var(--plane-text-secondary)]"
                        }`}
                      >
                        {item.title}
                      </p>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] leading-4">
                      <span
                        className={`truncate ${
                          reason.tone === "rose"
                            ? "text-rose-500 dark:text-rose-400"
                            : reason.tone === "amber"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-[var(--plane-text-muted)]"
                        }`}
                      >
                        {reason.text}
                      </span>

                      {firstLabel && (
                        <>
                          <span className="text-[var(--plane-text-muted)] opacity-50">
                            ·
                          </span>
                          <span className="inline-flex min-w-0 items-center gap-1 truncate text-[var(--plane-text-muted)]">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: firstLabel.color }}
                            />
                            <span className="truncate">{firstLabel.name}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Status & Timestamp (swaps to Quick Actions on hover) */}
                  <div className="flex shrink-0 items-center">
                    <div className="flex items-center gap-1.5 group-hover:hidden">
                      {displayOptions.showStatusIcon && (
                        <StatusIcon
                          status={item.status}
                          className="h-3.5 w-3.5"
                        />
                      )}
                      <span className="w-6 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                        {formatCompactRelative(item.updated_at)}
                      </span>
                    </div>

                    <div className="hidden items-center gap-0.5 group-hover:flex">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAccept(item);
                        }}
                        title="Accept to Sprint (A)"
                        aria-label={`Accept ${item.key} to Sprint`}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-emerald-500"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRead(item.id);
                        }}
                        title={
                          isUnread
                            ? "Mark as read (U)"
                            : "Mark as unread (U)"
                        }
                        aria-label={
                          isUnread
                            ? `Mark ${item.key} as read`
                            : `Mark ${item.key} as unread`
                        }
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-accent-text)]"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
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
                          onQuickDecline(item);
                        }}
                        title="Decline & archive (E)"
                        aria-label={`Decline ${item.key}`}
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-rose-500"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Keyboard Shortcuts Legend */}
      <div className="hidden h-8 shrink-0 items-center justify-between border-t border-[var(--plane-border)] px-3.5 text-[11px] text-[var(--plane-text-muted)] sm:flex">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              J/K
            </kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
              A
            </kbd>
            <span>Accept</span>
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
          <span>Decline</span>
        </span>
      </div>
    </aside>
  );
}
