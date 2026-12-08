import { formatShortDate } from "@/lib/issue-meta";
import type {
  InboxCounts,
  InboxFilter,
  InboxNotification,
  InboxNotificationType,
  InboxSort,
} from "@/types/inbox";
import type { IssueSummary } from "@/types/issue";

export interface InboxDisplayOptions {
  showIds: boolean;
  showStatusIcon: boolean;
  showSnippets: boolean;
}

export const DEFAULT_INBOX_DISPLAY: InboxDisplayOptions = {
  showIds: true,
  showStatusIcon: true,
  showSnippets: true,
};

export const EMPTY_INBOX_COUNTS: InboxCounts = {
  all: 0,
  unread: 0,
  important: 0,
  mention: 0,
  comment: 0,
  assignment: 0,
  activity: 0,
  snoozed: 0,
  archived: 0,
};

export const INBOX_TYPE_META: Record<
  InboxNotificationType,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  mention: {
    label: "Mention",
    badgeClass:
      "border-indigo-500/30 bg-indigo-500/12 text-indigo-500 dark:text-indigo-300",
    dotClass: "bg-indigo-500 text-white",
  },
  comment: {
    label: "Comment",
    badgeClass:
      "border-sky-500/30 bg-sky-500/12 text-sky-600 dark:text-sky-300",
    dotClass: "bg-sky-500 text-white",
  },
  assignment: {
    label: "Assigned",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
    dotClass: "bg-emerald-500 text-white",
  },
  activity: {
    label: "Activity",
    badgeClass:
      "border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-300",
    dotClass: "bg-amber-500 text-white",
  },
};

export type SnoozePreset = "1h" | "later_today" | "tomorrow" | "next_week";

export function buildSnoozePreset(preset: SnoozePreset): {
  iso: string;
  label: string;
} {
  const target = new Date();
  if (preset === "1h") {
    target.setHours(target.getHours() + 1);
    return { iso: target.toISOString(), label: "in 1 hour" };
  }
  if (preset === "later_today") {
    target.setHours(target.getHours() + 4);
    return { iso: target.toISOString(), label: "later today" };
  }
  if (preset === "tomorrow") {
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
    return { iso: target.toISOString(), label: "tomorrow morning" };
  }
  target.setDate(target.getDate() + 7);
  target.setHours(9, 0, 0, 0);
  return { iso: target.toISOString(), label: "next week" };
}

export function formatSnoozeUntil(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatCompactRelative(iso: string): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "now";
  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  return formatShortDate(iso) ?? "";
}

export function getNotificationSubtitle(
  notification: InboxNotification,
): string {
  if (notification.body && notification.body.trim().length > 0) {
    return notification.body.trim();
  }
  if (notification.issue) {
    return notification.issue.title;
  }
  return "Workspace update";
}

export function isInboxItem(item: IssueSummary): boolean {
  if (item.status === "done" || item.status === "canceled") return false;
  return item.status === "backlog" || item.assignee_id === null;
}

export type { InboxFilter, InboxSort };
