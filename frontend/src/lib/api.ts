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
  public readonly fieldErrors: Record<string, string[]>;
  public readonly isNetworkError: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      fieldErrors?: Record<string, string[]>;
      isNetworkError?: boolean;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.fieldErrors = options.fieldErrors ?? {};
    this.isNetworkError = options.isNetworkError ?? false;
  }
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
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, signal } = options;
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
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
      `Cannot connect to Nexus API (${API_BASE_URL}). Verify the Laravel backend is running.`,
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
    const fieldErrors =
      payload && typeof payload.errors === "object" && payload.errors !== null
        ? (payload.errors as Record<string, string[]>)
        : {};

    throw new ApiError(message, {
      status: response.status,
      fieldErrors,
    });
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
