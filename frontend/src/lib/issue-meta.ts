import type { IssuePriority, IssueStatus, RelationType } from "@/types/issue";

export interface StatusMeta {
  value: IssueStatus;
  label: string;
  colorClass: string;
  badgeClass: string;
}

export const ISSUE_STATUSES: StatusMeta[] = [
  {
    value: "backlog",
    label: "Backlog",
    colorClass: "text-slate-500 dark:text-[#62666D]",
    badgeClass:
      "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] border-[var(--plane-border)]",
  },
  {
    value: "todo",
    label: "Todo",
    colorClass: "text-slate-600 dark:text-[#8A8F98]",
    badgeClass:
      "bg-[var(--plane-elevated)] text-[var(--plane-text)] border-[var(--plane-border-strong)]",
  },
  {
    value: "in_progress",
    label: "In Progress",
    colorClass: "text-amber-500 dark:text-amber-400",
    badgeClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  {
    value: "in_review",
    label: "In Review",
    colorClass: "text-[#3F76FF] dark:text-[#5C8DFF]",
    badgeClass:
      "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)] border-[#3F76FF]/30",
  },
  {
    value: "done",
    label: "Done",
    colorClass: "text-emerald-600 dark:text-emerald-400",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  {
    value: "canceled",
    label: "Canceled",
    colorClass: "text-rose-500 dark:text-rose-400",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
];

export const STATUS_MAP: Record<IssueStatus, StatusMeta> = Object.fromEntries(
  ISSUE_STATUSES.map((item) => [item.value, item]),
) as Record<IssueStatus, StatusMeta>;

export interface PriorityMeta {
  value: IssuePriority;
  label: string;
  colorClass: string;
}

export const ISSUE_PRIORITIES: PriorityMeta[] = [
  { value: "urgent", label: "Urgent", colorClass: "text-rose-500" },
  { value: "high", label: "High", colorClass: "text-orange-500" },
  { value: "medium", label: "Medium", colorClass: "text-amber-500" },
  { value: "low", label: "Low", colorClass: "text-sky-500" },
  { value: "none", label: "No priority", colorClass: "text-zinc-400" },
];

export const PRIORITY_MAP: Record<IssuePriority, PriorityMeta> =
  Object.fromEntries(
    ISSUE_PRIORITIES.map((item) => [item.value, item]),
  ) as Record<IssuePriority, PriorityMeta>;

export interface RelationMeta {
  value: RelationType;
  label: string;
  badgeClass: string;
}

export const RELATION_TYPES: RelationMeta[] = [
  {
    value: "blocks",
    label: "Blocks",
    badgeClass:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  {
    value: "blocked_by",
    label: "Blocked by",
    badgeClass:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  {
    value: "relates_to",
    label: "Relates to",
    badgeClass:
      "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  {
    value: "duplicates",
    label: "Duplicates",
    badgeClass:
      "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/30",
  },
  {
    value: "duplicated_by",
    label: "Duplicated by",
    badgeClass:
      "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] border-[var(--plane-border)]",
  },
];

export const RELATION_MAP: Record<RelationType, RelationMeta> =
  Object.fromEntries(
    RELATION_TYPES.map((item) => [item.value, item]),
  ) as Record<RelationType, RelationMeta>;

export const ESTIMATE_OPTIONS = [1, 2, 3, 5, 8, 13];

export const LABEL_COLOR_PRESETS = [
  "#6366f1",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#ec4899",
  "#8b5cf6",
];

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return "just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "No due date";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? new Date(`${dateStr}T00:00:00`)
    : new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
