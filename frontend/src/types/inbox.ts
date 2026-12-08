import type { IssueSummary, TeamMember } from "@/types/issue";

export type InboxNotificationType =
  | "mention"
  | "comment"
  | "assignment"
  | "activity";

export type InboxFilter =
  | "all"
  | "unread"
  | "important"
  | "mention"
  | "comment"
  | "assignment"
  | "activity"
  | "snoozed"
  | "archived";

export type InboxSort = "recent" | "important" | "unread";

export interface InboxCounts {
  all: number;
  unread: number;
  important: number;
  mention: number;
  comment: number;
  assignment: number;
  activity: number;
  snoozed: number;
  archived: number;
}

export interface InboxNotification {
  id: number;
  type: InboxNotificationType;
  title: string;
  body: string | null;
  actor_id: number | null;
  actor_name: string;
  actor: TeamMember | null;
  issue_id: number | null;
  issue: IssueSummary | null;
  is_important: boolean;
  is_read: boolean;
  is_snoozed: boolean;
  is_archived: boolean;
  read_at: string | null;
  snoozed_until: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InboxListResponse {
  data: InboxNotification[];
  meta: {
    counts: InboxCounts;
  };
}

export interface InboxMutationResponse {
  data: InboxNotification;
  meta: {
    counts: InboxCounts;
  };
}

export interface UpdateInboxNotificationPayload {
  is_read?: boolean;
  is_important?: boolean;
  archived?: boolean;
  snoozed_until?: string | null;
}
