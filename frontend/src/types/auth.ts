import type { TeamMember } from "@/types/issue";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";

export interface UserSessionInfo {
  id: number;
  name: string;
  ip_address: string | null;
  user_agent: string | null;
  is_current: boolean;
  is_active: boolean;
  last_used_at: string | null;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface WorkspaceMemberInfo {
  id: number;
  workspace_id: number;
  user_id: number;
  role: WorkspaceRole;
  user: TeamMember | null;
  created_at: string;
}

export interface WorkspaceSummary {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  owner_id: number;
  owner?: TeamMember | null;
  role: WorkspaceRole | null;
  members_count?: number;
  issues_count?: number;
  members?: WorkspaceMemberInfo[];
  created_at: string;
  updated_at: string;
}

export interface AuthSessionResponse {
  user: TeamMember;
  token: string;
  session: UserSessionInfo;
}

export interface AuthMeResponse {
  user: TeamMember;
  session: UserSessionInfo;
  workspaces: WorkspaceSummary[];
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  session_name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  session_name?: string;
}

export interface CreateWorkspacePayload {
  name: string;
  slug?: string;
  description?: string | null;
}

export interface UpdateWorkspacePayload {
  name?: string;
  slug?: string;
  description?: string | null;
}
