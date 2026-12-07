import { ISSUE_STATUSES, type StatusMeta } from "@/lib/issue-meta";
import type { IssueSummary } from "@/types/issue";

export interface StatusBreakdownItem {
  meta: StatusMeta;
  count: number;
  percent: number;
}

export interface HomeSummaryMetrics {
  total: number;
  active: number;
  completed: number;
  inbox: number;
  myOpen: number;
  overdue: number;
  completionRate: number;
  totalPoints: number;
  completedPoints: number;
  statusBreakdown: StatusBreakdownItem[];
  maxStatusCount: number;
  priorityQueue: IssueSummary[];
  myTasks: IssueSummary[];
  upcomingDeadlines: IssueSummary[];
  recentIssues: IssueSummary[];
}

export function getGreetingLabel(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function getFormattedToday(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export function isOverdueDate(dueDate: string | null | undefined): boolean {
  if (!dueDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parsed = new Date(`${dueDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < today.getTime();
}

export function computeHomeSummary(
  issues: IssueSummary[],
  currentUserId: number | null,
): HomeSummaryMetrics {
  const total = issues.length;
  const active = issues.filter(
    (i) => i.status === "in_progress" || i.status === "in_review",
  ).length;
  const completed = issues.filter((i) => i.status === "done").length;
  const openIssues = issues.filter(
    (i) => i.status !== "done" && i.status !== "canceled",
  );
  const inbox = openIssues.filter(
    (i) => i.status === "backlog" || i.assignee_id === null,
  ).length;

  const myTasks = currentUserId
    ? openIssues.filter((i) => i.assignee_id === currentUserId)
    : [];

  const overdue = openIssues.filter((i) => isOverdueDate(i.due_date)).length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const totalPoints = issues.reduce((sum, i) => sum + (i.estimate ?? 0), 0);
  const completedPoints = issues
    .filter((i) => i.status === "done")
    .reduce((sum, i) => sum + (i.estimate ?? 0), 0);

  const statusBreakdown: StatusBreakdownItem[] = ISSUE_STATUSES.map((meta) => {
    const count = issues.filter((i) => i.status === meta.value).length;
    return {
      meta,
      count,
      percent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  const maxStatusCount = Math.max(1, ...statusBreakdown.map((s) => s.count));

  const priorityRank: Record<IssueSummary["priority"], number> = {
    urgent: 0,
    high: 1,
    medium: 2,
    low: 3,
    none: 4,
  };

  const priorityQueue = openIssues
    .filter((i) => i.priority === "urgent" || i.priority === "high")
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .slice(0, 6);

  const upcomingDeadlines = openIssues
    .filter((i) => Boolean(i.due_date))
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .slice(0, 6);

  const recentIssues = [...issues]
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 7);

  return {
    total,
    active,
    completed,
    inbox,
    myOpen: myTasks.length,
    overdue,
    completionRate,
    totalPoints,
    completedPoints,
    statusBreakdown,
    maxStatusCount,
    priorityQueue,
    myTasks: myTasks.slice(0, 6),
    upcomingDeadlines,
    recentIssues,
  };
}
