import type {
  AuthMeResponse,
  AuthSessionResponse,
  CreateWorkspacePayload,
  LoginPayload,
  RegisterPayload,
  UpdateWorkspacePayload,
  UserSessionInfo,
  WorkspaceMemberInfo,
  WorkspaceRole,
  WorkspaceSummary,
} from "@/types/auth";
import type {
  InboxCounts,
  InboxFilter,
  InboxListResponse,
  InboxMutationResponse,
  InboxSort,
  UpdateInboxNotificationPayload,
} from "@/types/inbox";
import type {
  CreateIssuePayload,
  CreateLabelPayload,
  CreateSubIssuePayload,
  IssueComment,
  IssueDetail,
  IssueLabel,
  IssuePriority,
  IssueRelation,
  IssueStatus,
  IssueSummary,
  RelationType,
  SubIssue,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string | null;
  public readonly fieldErrors: Record<string, string[]>;
  public readonly isNetworkError: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string | null;
      fieldErrors?: Record<string, string[]>;
      isNetworkError?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? null;
    this.fieldErrors = options.fieldErrors ?? {};
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

const AUTH_TOKEN_STORAGE_KEY = "nexus-auth-token";

let runtimeApiBaseUrl = API_BASE_URL;
let runtimeAuthToken: string | null = null;
let hasHydratedToken = false;
let unauthorizedHandler: ((error: ApiError) => void) | null = null;

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return saved && saved.trim().length > 0 ? saved.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

function hydrateTokenIfNeeded(): void {
  if (hasHydratedToken) return;
  hasHydratedToken = true;
  if (runtimeAuthToken === null) {
    runtimeAuthToken = readStoredToken();
  }
}

export function setApiBaseUrl(url: string): void {
  runtimeApiBaseUrl = url.replace(/\/+$/, "");
}

export function resetApiBaseUrl(): void {
  runtimeApiBaseUrl = API_BASE_URL;
}

export function setAuthToken(token: string | null): void {
  hasHydratedToken = true;
  runtimeAuthToken = token && token.trim().length > 0 ? token.trim() : null;
  writeStoredToken(runtimeAuthToken);
}

export function getAuthToken(): string | null {
  hydrateTokenIfNeeded();
  return runtimeAuthToken;
}

export function setUnauthorizedHandler(
  handler: ((error: ApiError) => void) | null,
): void {
  unauthorizedHandler = handler;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const firstFieldMessage = Object.values(error.fieldErrors)[0]?.[0];
    return firstFieldMessage ?? error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred. Please try again.";
}

export function getFieldErrors(error: unknown): string[] {
  if (error instanceof ApiError) {
    return Object.values(error.fieldErrors).flat();
  }
  return [];
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  token?: string | null;
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, signal } = options;
  hydrateTokenIfNeeded();
  const effectiveToken =
    options.token !== undefined ? options.token : runtimeAuthToken;
  const url = `${runtimeApiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      `Cannot connect to Nexus API (${runtimeApiBaseUrl}). Verify the Laravel backend is running.`,
      { status: 0, isNetworkError: true },
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload.message === "string" && payload.message) ||
      `Request failed with status ${response.status}.`;
    const code =
      payload && typeof payload.code === "string" ? payload.code : null;
    const fieldErrors =
      payload && typeof payload.errors === "object" && payload.errors !== null
        ? (payload.errors as Record<string, string[]>)
        : {};

    const apiError = new ApiError(message, {
      status: response.status,
      code,
      fieldErrors,
    });

    if (response.status === 401) {
      if (effectiveToken && effectiveToken === runtimeAuthToken) {
        setAuthToken(null);
      }
      unauthorizedHandler?.(apiError);
    }

    throw apiError;
  }

  return payload as T;
}

interface DataEnvelope<T> {
  data: T;
}

export interface IssueListFilters {
  status?: IssueStatus | "all";
  priority?: IssuePriority | "all";
  label?: string;
  search?: string;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthSessionResponse> {
    const res = await request<DataEnvelope<AuthSessionResponse>>(
      "/auth/register",
      {
        method: "POST",
        body: payload,
        token: null,
      },
    );
    setAuthToken(res.data.token);
    return res.data;
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const res = await request<DataEnvelope<AuthSessionResponse>>(
      "/auth/login",
      {
        method: "POST",
        body: payload,
        token: null,
      },
    );
    setAuthToken(res.data.token);
    return res.data;
  },

  async me(signal?: AbortSignal): Promise<AuthMeResponse> {
    const res = await request<DataEnvelope<AuthMeResponse>>("/auth/me", {
      signal,
    });
    return res.data;
  },

  async refresh(): Promise<AuthSessionResponse> {
    const res = await request<DataEnvelope<AuthSessionResponse>>(
      "/auth/refresh",
      {
        method: "POST",
      },
    );
    setAuthToken(res.data.token);
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await request<void>("/auth/logout", { method: "POST" });
    } finally {
      setAuthToken(null);
    }
  },

  async logoutAll(): Promise<{ revoked_count: number }> {
    try {
      const res = await request<DataEnvelope<{ revoked_count: number }>>(
        "/auth/logout-all",
        { method: "POST" },
      );
      return res.data;
    } finally {
      setAuthToken(null);
    }
  },

  async listSessions(
    includeRevoked = false,
    signal?: AbortSignal,
  ): Promise<UserSessionInfo[]> {
    const qs = includeRevoked ? "?include_revoked=1" : "";
    const res = await request<DataEnvelope<UserSessionInfo[]>>(
      `/auth/sessions${qs}`,
      { signal },
    );
    return res.data;
  },

  async revokeSession(sessionId: number): Promise<void> {
    await request<void>(`/auth/sessions/${sessionId}`, { method: "DELETE" });
  },
};

export const workspacesApi = {
  async list(signal?: AbortSignal): Promise<WorkspaceSummary[]> {
    const res = await request<DataEnvelope<WorkspaceSummary[]>>("/workspaces", {
      signal,
    });
    return res.data;
  },

  async create(payload: CreateWorkspacePayload): Promise<WorkspaceSummary> {
    const res = await request<DataEnvelope<WorkspaceSummary>>("/workspaces", {
      method: "POST",
      body: payload,
    });
    return res.data;
  },

  async get(
    idOrSlug: number | string,
    signal?: AbortSignal,
  ): Promise<WorkspaceSummary> {
    const res = await request<DataEnvelope<WorkspaceSummary>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}`,
      { signal },
    );
    return res.data;
  },

  async update(
    idOrSlug: number | string,
    payload: UpdateWorkspacePayload,
  ): Promise<WorkspaceSummary> {
    const res = await request<DataEnvelope<WorkspaceSummary>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}`,
      {
        method: "PATCH",
        body: payload,
      },
    );
    return res.data;
  },

  async remove(idOrSlug: number | string): Promise<void> {
    await request<void>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}`,
      { method: "DELETE" },
    );
  },

  async listMembers(
    idOrSlug: number | string,
    signal?: AbortSignal,
  ): Promise<WorkspaceMemberInfo[]> {
    const res = await request<DataEnvelope<WorkspaceMemberInfo[]>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/members`,
      { signal },
    );
    return res.data;
  },

  async addMember(
    idOrSlug: number | string,
    payload: { email: string; role?: WorkspaceRole },
  ): Promise<WorkspaceMemberInfo> {
    const res = await request<DataEnvelope<WorkspaceMemberInfo>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/members`,
      {
        method: "POST",
        body: payload,
      },
    );
    return res.data;
  },

  async updateMemberRole(
    idOrSlug: number | string,
    memberId: number,
    role: WorkspaceRole,
  ): Promise<WorkspaceMemberInfo> {
    const res = await request<DataEnvelope<WorkspaceMemberInfo>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/members/${memberId}`,
      {
        method: "PATCH",
        body: { role },
      },
    );
    return res.data;
  },

  async removeMember(
    idOrSlug: number | string,
    memberId: number,
  ): Promise<void> {
    await request<void>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/members/${memberId}`,
      { method: "DELETE" },
    );
  },

  async listIssues(
    idOrSlug: number | string,
    filters: IssueListFilters = {},
    signal?: AbortSignal,
  ): Promise<IssueSummary[]> {
    const params = new URLSearchParams();
    if (filters.status && filters.status !== "all") {
      params.set("status", filters.status);
    }
    if (filters.priority && filters.priority !== "all") {
      params.set("priority", filters.priority);
    }
    if (filters.search && filters.search.trim().length > 0) {
      params.set("search", filters.search.trim());
    }
    const qs = params.toString();
    const res = await request<DataEnvelope<IssueSummary[]>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/issues${qs ? `?${qs}` : ""}`,
      { signal },
    );
    return res.data;
  },

  async createIssue(
    idOrSlug: number | string,
    payload: CreateIssuePayload,
  ): Promise<IssueDetail> {
    const res = await request<DataEnvelope<IssueDetail>>(
      `/workspaces/${encodeURIComponent(String(idOrSlug))}/issues`,
      {
        method: "POST",
        body: payload,
      },
    );
    return res.data;
  },
};

export const usersApi = {
  async list(signal?: AbortSignal): Promise<TeamMember[]> {
    const res = await request<DataEnvelope<TeamMember[]>>("/users", { signal });
    return res.data;
  },
};

export const labelsApi = {
  async list(signal?: AbortSignal): Promise<IssueLabel[]> {
    const res = await request<DataEnvelope<IssueLabel[]>>("/labels", {
      signal,
    });
    return res.data;
  },

  async create(payload: CreateLabelPayload): Promise<IssueLabel> {
    const res = await request<DataEnvelope<IssueLabel>>("/labels", {
      method: "POST",
      body: payload,
    });
    return res.data;
  },

  async remove(labelId: number): Promise<void> {
    await request<void>(`/labels/${labelId}`, { method: "DELETE" });
  },
};

export const issuesApi = {
  async list(
    filters: IssueListFilters = {},
    signal?: AbortSignal,
  ): Promise<IssueSummary[]> {
    const params = new URLSearchParams();
    if (filters.status && filters.status !== "all") {
      params.set("status", filters.status);
    }
    if (filters.priority && filters.priority !== "all") {
      params.set("priority", filters.priority);
    }
    if (filters.label) {
      params.set("label", filters.label);
    }
    if (filters.search && filters.search.trim().length > 0) {
      params.set("search", filters.search.trim());
    }
    const qs = params.toString();
    const res = await request<DataEnvelope<IssueSummary[]>>(
      `/issues${qs ? `?${qs}` : ""}`,
      { signal },
    );
    return res.data;
  },

  async get(
    idOrKey: number | string,
    signal?: AbortSignal,
  ): Promise<IssueDetail> {
    const res = await request<DataEnvelope<IssueDetail>>(
      `/issues/${encodeURIComponent(String(idOrKey))}`,
      { signal },
    );
    return res.data;
  },

  async create(payload: CreateIssuePayload): Promise<IssueDetail> {
    const res = await request<DataEnvelope<IssueDetail>>("/issues", {
      method: "POST",
      body: payload,
    });
    return res.data;
  },

  async update(
    issueId: number,
    payload: UpdateIssuePayload,
  ): Promise<IssueDetail> {
    const res = await request<DataEnvelope<IssueDetail>>(
      `/issues/${issueId}`,
      {
        method: "PATCH",
        body: payload,
      },
    );
    return res.data;
  },

  async remove(issueId: number): Promise<void> {
    await request<void>(`/issues/${issueId}`, { method: "DELETE" });
  },

  async createComment(
    issueId: number,
    payload: { body: string; author_id?: number | null; author_name?: string },
  ): Promise<IssueComment> {
    const res = await request<DataEnvelope<IssueComment>>(
      `/issues/${issueId}/comments`,
      {
        method: "POST",
        body: payload,
      },
    );
    return res.data;
  },

  async updateComment(
    issueId: number,
    commentId: number,
    body: string,
  ): Promise<IssueComment> {
    const res = await request<DataEnvelope<IssueComment>>(
      `/issues/${issueId}/comments/${commentId}`,
      {
        method: "PATCH",
        body: { body },
      },
    );
    return res.data;
  },

  async deleteComment(issueId: number, commentId: number): Promise<void> {
    await request<void>(`/issues/${issueId}/comments/${commentId}`, {
      method: "DELETE",
    });
  },

  async attachLabel(issueId: number, labelId: number): Promise<IssueLabel[]> {
    const res = await request<DataEnvelope<IssueLabel[]>>(
      `/issues/${issueId}/labels/${labelId}`,
      { method: "POST" },
    );
    return res.data;
  },

  async detachLabel(issueId: number, labelId: number): Promise<IssueLabel[]> {
    const res = await request<DataEnvelope<IssueLabel[]>>(
      `/issues/${issueId}/labels/${labelId}`,
      { method: "DELETE" },
    );
    return res.data;
  },

  async createRelation(
    issueId: number,
    payload: { target_issue_id: number; type: RelationType },
  ): Promise<IssueRelation> {
    const res = await request<DataEnvelope<IssueRelation>>(
      `/issues/${issueId}/relations`,
      {
        method: "POST",
        body: payload,
      },
    );
    return res.data;
  },

  async deleteRelation(issueId: number, relationId: number): Promise<void> {
    await request<void>(`/issues/${issueId}/relations/${relationId}`, {
      method: "DELETE",
    });
  },

  async createSubIssue(
    issueId: number,
    payload: CreateSubIssuePayload,
  ): Promise<SubIssue> {
    const res = await request<DataEnvelope<SubIssue>>(
      `/issues/${issueId}/sub-issues`,
      {
        method: "POST",
        body: payload,
      },
    );
    return res.data;
  },

  async attachSubIssue(
    issueId: number,
    childIssueId: number,
  ): Promise<SubIssue> {
    const res = await request<DataEnvelope<SubIssue>>(
      `/issues/${issueId}/sub-issues/attach`,
      {
        method: "POST",
        body: { child_issue_id: childIssueId },
      },
    );
    return res.data;
  },

  async detachSubIssue(issueId: number, subIssueId: number): Promise<void> {
    await request<void>(`/issues/${issueId}/sub-issues/${subIssueId}`, {
      method: "DELETE",
    });
  },
};

export const inboxApi = {
  async list(
    params: {
      filter?: InboxFilter;
      sort?: InboxSort;
      search?: string;
    } = {},
    signal?: AbortSignal,
  ): Promise<InboxListResponse> {
    const query = new URLSearchParams();
    if (params.filter && params.filter !== "all") {
      query.set("filter", params.filter);
    }
    if (params.sort && params.sort !== "recent") {
      query.set("sort", params.sort);
    }
    if (params.search && params.search.trim().length > 0) {
      query.set("search", params.search.trim());
    }
    const qs = query.toString();
    return request<InboxListResponse>(`/inbox${qs ? `?${qs}` : ""}`, {
      signal,
    });
  },

  async update(
    notificationId: number,
    payload: UpdateInboxNotificationPayload,
  ): Promise<InboxMutationResponse> {
    return request<InboxMutationResponse>(`/inbox/${notificationId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  async markAllRead(): Promise<{ meta: { counts: InboxCounts } }> {
    return request<{ meta: { counts: InboxCounts } }>("/inbox/mark-all-read", {
      method: "POST",
    });
  },

  async archiveRead(): Promise<{ meta: { counts: InboxCounts } }> {
    return request<{ meta: { counts: InboxCounts } }>("/inbox/archive-read", {
      method: "POST",
    });
  },

  async remove(notificationId: number): Promise<void> {
    await request<void>(`/inbox/${notificationId}`, {
      method: "DELETE",
    });
  },
};
