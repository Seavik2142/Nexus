import { formatShortDate } from "@/lib/issue-meta";
import type { IssuePriority, IssueSummary } from "@/types/issue";

export type InboxFilter = "all" | "unread" | "unassigned" | "priority";
export type InboxSort = "recent" | "priority" | "due_date";

export interface InboxDisplayOptions {
  showIds: boolean;
  showStatusIcon: boolean;
  showNeedsOwnerPill: boolean;
}

export const DEFAULT_INBOX_DISPLAY: InboxDisplayOptions = {
  showIds: true,
  showStatusIcon: true,
  showNeedsOwnerPill: true,
};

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

export function getInboxCounts(
  queue: IssueSummary[],
  readIds: ReadonlySet<number>,
) {
  return {
    all: queue.length,
    unread: queue.filter((i) => !readIds.has(i.id)).length,
    unassigned: queue.filter((i) => i.assignee_id === null).length,
    priority: queue.filter(
      (i) => i.priority === "urgent" || i.priority === "high",
    ).length,
  };
}

export function filterAndSortInbox(
  queue: IssueSummary[],
  options: {
    filter: InboxFilter;
    sortBy: InboxSort;
    search: string;
    readIds: ReadonlySet<number>;
  },
): IssueSummary[] {
  const { filter, sortBy, search, readIds } = options;
  const query = search.trim().toLowerCase();

  const filtered = queue.filter((item) => {
    if (filter === "unread" && readIds.has(item.id)) return false;
    if (filter === "unassigned" && item.assignee_id !== null) return false;
    if (
      filter === "priority" &&
      item.priority !== "urgent" &&
      item.priority !== "high"
    ) {
      return false;
    }
    if (query) {
      const matchKey = item.key.toLowerCase().includes(query);
      const matchTitle = item.title.toLowerCase().includes(query);
      const matchLabel = item.labels.some((lbl) =>
        lbl.name.toLowerCase().includes(query),
      );
      const matchAssignee =
        item.assignee?.name.toLowerCase().includes(query) ?? false;
      if (!matchKey && !matchTitle && !matchLabel && !matchAssignee) {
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
}

export function getInboxReason(item: IssueSummary): {
  text: string;
  tone: "rose" | "amber" | "neutral";
} {
  if (item.priority === "urgent" && item.assignee_id === null) {
    return { text: "Urgent · Unassigned", tone: "rose" };
  }
  if (item.priority === "urgent") {
    return {
      text: item.due_date
        ? `Urgent · Due ${formatShortDate(item.due_date)}`
        : "Urgent priority triage",
      tone: "rose",
    };
  }
  if (item.assignee_id === null) {
    const extra =
      item.comments_count > 0
        ? ` · ${item.comments_count} ${item.comments_count === 1 ? "comment" : "comments"}`
        : item.due_date
          ? ` · Due ${formatShortDate(item.due_date)}`
          : "";
    return { text: `Unassigned${extra}`, tone: "amber" };
  }
  if (item.comments_count > 0) {
    return {
      text: `Backlog · ${item.comments_count} ${item.comments_count === 1 ? "comment" : "comments"}`,
      tone: "neutral",
    };
  }
  if (item.due_date) {
    return {
      text: `Backlog · Due ${formatShortDate(item.due_date)}`,
      tone: "neutral",
    };
  }
  return { text: "Awaiting sprint triage", tone: "neutral" };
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
