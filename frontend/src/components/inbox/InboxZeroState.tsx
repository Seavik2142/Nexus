"use client";

import { PlusIcon } from "@/components/icons/IssueIcons";
import type { InboxFilter } from "@/types/inbox";

interface InboxZeroStateProps {
  filter: InboxFilter;
  hasSearch: boolean;
  archivedCount: number;
  onResetFilters: () => void;
  onOpenArchived: () => void;
  onOpenWorkItems: () => void;
  onOpenCreate: () => void;
}

/**
 * Iconic Linear-style 3D rounded-trapezoid open inbox tray wireframe mark
 * with gentle compositor-only elevation breath.
 */
export function LinearInboxTrayIllustration({
  className = "size-[76px]",
}: {
  className?: string;
}) {
  return (
    <div aria-hidden="true" className="group inline-flex items-center">
      <svg
        viewBox="0 0 80 80"
        fill="none"
        className={`${className} text-[var(--plane-text-muted)] transition-transform duration-300 ease-out group-hover:-translate-y-0.5`}
      >
        <g className="nexus-inbox-tray">
          {/* Outer sloped tray rim */}
          <path
            d="M24.5 14.5H55.5C59.2 14.5 62.1 17.2 62.9 20.8L68.4 47.4C69.1 50.8 68.7 54.4 67.1 57.5L65.4 60.8C63.8 63.9 60.6 65.8 57.1 65.8H22.9C19.4 65.8 16.2 63.9 14.6 60.8L12.9 57.5C11.3 54.4 10.9 50.8 11.6 47.4L17.1 20.8C17.9 17.2 20.8 14.5 24.5 14.5Z"
            stroke="currentColor"
            strokeOpacity="0.62"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />

          {/* Inner tray cavity outline */}
          <path
            d="M25.6 19.2H54.4C56.8 19.2 58.8 21 59.3 23.3L63.8 45.8C64.2 47.7 62.8 49.5 60.8 49.5H51.4C49.9 49.5 48.6 50.4 48 51.8C47.1 54 45 55.4 42.6 55.4H37.4C35 55.4 32.9 54 32 51.8C31.4 50.4 30.1 49.5 28.6 49.5H19.2C17.2 49.5 15.8 47.7 16.2 45.8L20.7 23.3C21.2 21 23.2 19.2 25.6 19.2Z"
            stroke="currentColor"
            strokeOpacity="0.92"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Front lip depth seam */}
          <path
            d="M12.3 51.2C13.1 54.2 15.8 56.2 18.9 56.2H27.8C29.4 56.2 30.9 57 31.8 58.3C33 60.1 35 61.2 37.2 61.2H42.8C45 61.2 47 60.1 48.2 58.3C49.1 57 50.6 56.2 52.2 56.2H61.1C64.2 56.2 66.9 54.2 67.7 51.2"
            stroke="currentColor"
            strokeOpacity="0.46"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

function getEmptyCopy(filter: InboxFilter, hasSearch: boolean) {
  if (hasSearch) {
    return {
      title: "No matching notifications",
      body: "Try a different keyword, teammate name, or issue key.",
    };
  }
  switch (filter) {
    case "unread":
      return {
        title: "No unread notifications",
        body: "You've caught up on every mention, comment, and assignment.",
      };
    case "important":
      return {
        title: "No starred notifications",
        body: "Star critical mentions or updates to keep them pinned here.",
      };
    case "mention":
      return {
        title: "No @mentions",
        body: "Mentions in comments or issue descriptions will appear here.",
      };
    case "comment":
      return {
        title: "No comment updates",
        body: "Replies on issues you follow will show up here.",
      };
    case "assignment":
      return {
        title: "No assignment updates",
        body: "Issues assigned or handed over to you will appear here.",
      };
    case "activity":
      return {
        title: "No activity updates",
        body: "Status moves and review requests will collect here.",
      };
    case "snoozed":
      return {
        title: "No snoozed notifications",
        body: "Snoozed updates resurface automatically right on schedule.",
      };
    case "archived":
      return {
        title: "Archive is empty",
        body: "Archived notifications stay stored here if you ever need them.",
      };
    default:
      return {
        title: "No notification selected",
        body: null,
      };
  }
}

export function InboxZeroState({
  filter,
  hasSearch,
  archivedCount,
  onResetFilters,
  onOpenArchived,
  onOpenWorkItems,
  onOpenCreate,
}: InboxZeroStateProps) {
  const copy = getEmptyCopy(filter, hasSearch);
  const isFiltered = filter !== "all" || hasSearch;

  return (
    <div className="flex h-full items-center justify-center bg-[var(--plane-canvas)] p-6">
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <LinearInboxTrayIllustration />

        <p className="mt-3 text-[13px] font-medium text-[var(--plane-text-muted)]">
          {copy.title}
        </p>

        {copy.body && (
          <p className="mt-1.5 max-w-[280px] text-pretty text-xs leading-relaxed text-[var(--plane-text-muted)]/85">
            {copy.body}
          </p>
        )}

        {isFiltered ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 inline-flex h-7.5 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
          >
            Back to Inbox
          </button>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex h-7.5 items-center gap-1.5 rounded-full bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <PlusIcon className="size-3.5" />
              <span>New issue</span>
            </button>
            <button
              type="button"
              onClick={onOpenWorkItems}
              className="inline-flex h-7.5 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
            >
              Browse issues
            </button>
            {archivedCount > 0 && (
              <button
                type="button"
                onClick={onOpenArchived}
                className="inline-flex h-7.5 items-center px-2 text-xs font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
              >
                Archive ({archivedCount})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
