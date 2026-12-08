"use client";

import {
  ArchiveBoxIcon,
  AtSignIcon,
  BellActivityIcon,
  CheckCircleIcon,
  ClockSnoozeIcon,
  CommentIcon,
  IntakeIcon,
  PlusIcon,
  StarIcon,
  UserCheckIcon,
} from "@/components/icons/IssueIcons";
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

function getEmptyCopy(filter: InboxFilter, hasSearch: boolean) {
  if (hasSearch) {
    return {
      title: "No matching notifications",
      body: "Try a different keyword, teammate name, or issue key.",
      icon: <IntakeIcon className="h-5 w-5" />,
    };
  }
  switch (filter) {
    case "unread":
      return {
        title: "No unread notifications",
        body: "You've read every mention, comment, assignment, and project update.",
        icon: <CheckCircleIcon className="h-5 w-5 text-emerald-500" />,
      };
    case "important":
      return {
        title: "No starred notifications",
        body: "Star important mentions or critical updates to keep them pinned at the top.",
        icon: <StarIcon className="h-5 w-5 text-amber-400" />,
      };
    case "mention":
      return {
        title: "No @mentions yet",
        body: "When teammates mention you in comments or issue descriptions, they will appear here.",
        icon: <AtSignIcon className="h-5 w-5 text-indigo-400" />,
      };
    case "comment":
      return {
        title: "No comment updates",
        body: "Replies and new comments on issues you follow will show up here.",
        icon: <CommentIcon className="h-5 w-5 text-sky-400" />,
      };
    case "assignment":
      return {
        title: "No assignment notifications",
        body: "Whenever an issue is assigned or handed over to you, you'll see it here immediately.",
        icon: <UserCheckIcon className="h-5 w-5 text-emerald-400" />,
      };
    case "activity":
      return {
        title: "No project activity",
        body: "Status moves, priority escalations, and review requests will collect here.",
        icon: <BellActivityIcon className="h-5 w-5 text-amber-400" />,
      };
    case "snoozed":
      return {
        title: "No snoozed notifications",
        body: "Snooze notifications for later and they will resurface automatically right on time.",
        icon: <ClockSnoozeIcon className="h-5 w-5" />,
      };
    case "archived":
      return {
        title: "Archive is empty",
        body: "Notifications you archive are safely stored here if you ever need to revisit them.",
        icon: <ArchiveBoxIcon className="h-5 w-5" />,
      };
    default:
      return {
        title: "Inbox Zero",
        body: "Stay updated on mentions, comments, assignments, and project activity — you're completely caught up.",
        icon: <IntakeIcon className="h-6 w-6" />,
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
    <div className="animate-fade-up flex h-full items-center justify-center bg-[var(--plane-canvas)] p-6">
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] shadow-xs">
          {copy.icon}
          {!isFiltered && (
            <span className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--plane-canvas)] bg-emerald-500 text-white">
              <CheckCircleIcon className="h-3.5 w-3.5" />
            </span>
          )}
        </div>

        <h2 className="text-balance text-[16px] font-semibold text-[var(--plane-text)]">
          {copy.title}
        </h2>
        <p className="mt-1.5 max-w-[300px] text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
          {copy.body}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {isFiltered ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex h-8 items-center rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              Back to all notifications
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenWorkItems}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
              >
                Browse issues
              </button>
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                New issue
              </button>
              {archivedCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenArchived}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
                >
                  View archive ({archivedCount})
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
