export type IssueStatus =
  | "backlog"
  | "todo"
  | "in_progress"
  | "in_review"
  | "done"
  | "canceled";

export type IssuePriority = "urgent" | "high" | "medium" | "low" | "none";

export type RelationType =
  | "blocks"
  | "blocked_by"
  | "relates_to"
  | "duplicates"
  | "duplicated_by";

export interface TeamMember {
  id: number;
  name: string;
  email: string;
}

export interface IssueLabel {
  id: number;
  name: string;
  color: string;
  description: string | null;
  issues_count?: number;
}

export interface ParentIssueRef {
  id: number;
  key: string;
  title: string;
  status: IssueStatus;
}

export interface LinkedIssueRef {
  id: number;
  key: string;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
}

export interface IssueComment {
  id: number;
  issue_id: number;
  author_id: number | null;
  author_name: string;
  author: TeamMember | null;
  body: string;
  edited_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IssueRelation {
  id: number;
  type: RelationType;
  direction: "outgoing" | "incoming";
  created_at: string | null;
  issue: LinkedIssueRef;
}

export interface SubIssue {
  id: number;
  key: string;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee_id: number | null;
  assignee: TeamMember | null;
  labels: IssueLabel[];
  due_date: string | null;
  estimate: number | null;
}

export interface IssueSummary {
  id: number;
  key: string;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  parent_id: number | null;
  parent: ParentIssueRef | null;
  assignee_id: number | null;
  assignee: TeamMember | null;
  reporter_id?: number | null;
  due_date: string | null;
  estimate: number | null;
  labels: IssueLabel[];
  comments_count: number;
  sub_issues_count: number;
  completed_sub_issues_count: number;
  relations_count: number;
  created_at: string;
  updated_at: string;
}

export interface IssueDetail extends IssueSummary {
  description: string | null;
  reporter_id: number | null;
  reporter: TeamMember | null;
  comments: IssueComment[];
  relations: IssueRelation[];
  sub_issues: SubIssue[];
  sub_issues_progress: {
    total: number;
    completed: number;
  };
}

export interface CreateIssuePayload {
  title: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  parent_id?: number | null;
  assignee_id?: number | null;
  reporter_id?: number | null;
  due_date?: string | null;
  estimate?: number | null;
  label_ids?: number[];
}

export interface UpdateIssuePayload {
  title?: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  parent_id?: number | null;
  assignee_id?: number | null;
  reporter_id?: number | null;
  due_date?: string | null;
  estimate?: number | null;
}

export interface CreateSubIssuePayload {
  title: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: number | null;
}

export interface CreateLabelPayload {
  name: string;
  color: string;
  description?: string | null;
}
