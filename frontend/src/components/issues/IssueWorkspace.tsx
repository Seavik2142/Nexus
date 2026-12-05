"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { IssueDetailPanel } from "@/components/issues/IssueDetailPanel";
import {
  EmptyState,
  ErrorBanner,
  IssueListSkeleton,
} from "@/components/ui/StateViews";
import {
  API_BASE_URL,
  getErrorMessage,
  getFieldErrors,
  issuesApi,
  labelsApi,
  usersApi,
} from "@/lib/api";
import {
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "@/lib/issue-meta";
import type {
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
} from "@/types/issue";

export function IssueWorkspace() {
  const [issues, setIssues] = useState<IssueSummary[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  const [users, setUsers] = useState<TeamMember[]>([]);
  const [workspaceLabels, setWorkspaceLabels] = useState<IssueLabel[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Selection
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // New issue composer
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newStatus, setNewStatus] = useState<IssueStatus>("todo");
  const [newPriority, setNewPriority] = useState<IssuePriority>("medium");
  const [newAssigneeId, setNewAssigneeId] = useState<string>("");
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [createError, setCreateError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  const loadWorkspaceLabels = useCallback(async (signal?: AbortSignal) => {
    setLabelsLoading(true);
    setLabelsError(null);
    try {
      const data = await labelsApi.list(signal);
      setWorkspaceLabels(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setLabelsError(getErrorMessage(err));
    } finally {
      setLabelsLoading(false);
    }
  }, []);

  const loadIssues = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!silent) {
        setIssuesLoading(true);
      }
      setIssuesError(null);
      try {
        const data = await issuesApi.list(
          {
            status: statusFilter,
            search: searchQuery,
          },
          signal,
        );
        setIssues(data);
        setSelectedKey((current) => {
          if (current) return current;
          const urlParam =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("issue")
              : null;
          if (urlParam) return urlParam;
          return data[0]?.key ?? null;
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIssuesError(getErrorMessage(err));
      } finally {
        setIssuesLoading(false);
      }
    },
    [statusFilter, searchQuery],
  );

  // Load workspace users & labels on mount
  useEffect(() => {
    const controller = new AbortController();
    labelsApi
      .list(controller.signal)
      .then((data) => {
        setWorkspaceLabels(data);
        setLabelsError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLabelsError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLabelsLoading(false);
        }
      });

    usersApi
      .list(controller.signal)
      .then((data) => setUsers(data))
      .catch(() => {
        // Non-blocking: issue workspace still works with fallback member name
      });
    return () => controller.abort();
  }, []);

  // Load issues when filters change (debounced slightly for typing)
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void loadIssues(controller.signal, false);
    }, searchQuery ? 180 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadIssues, searchQuery]);

  function handleSelectIssue(idOrKey: number | string) {
    const matched = issues.find(
      (item) =>
        String(item.id) === String(idOrKey) ||
        item.key.toLowerCase() === String(idOrKey).toLowerCase(),
    );
    const nextKey = matched ? matched.key : String(idOrKey);
    setSelectedKey(nextKey);
    setMobileDetailOpen(true);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("issue", nextKey);
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setCreateError({ message: "Issue title is required.", details: [] });
      return;
    }

    setCreateError(null);
    setCreatingIssue(true);
    try {
      const created = await issuesApi.create({
        title: trimmed,
        description: newDescription.trim() || null,
        status: newStatus,
        priority: newPriority,
        assignee_id: newAssigneeId ? Number(newAssigneeId) : null,
      });
      setNewTitle("");
      setNewDescription("");
      setNewStatus("todo");
      setNewPriority("medium");
      setNewAssigneeId("");
      setCreateOpen(false);
      await loadIssues(undefined, true);
      handleSelectIssue(created.key);
    } catch (err) {
      setCreateError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setCreatingIssue(false);
    }
  }

  function handleIssueDeleted(deletedId: number) {
    const remaining = issues.filter((item) => item.id !== deletedId);
    setIssues(remaining);
    const nextKey = remaining[0]?.key ?? null;
    setSelectedKey(nextKey);
    setMobileDetailOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextKey) {
        url.searchParams.set("issue", nextKey);
      } else {
        url.searchParams.delete("issue");
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  const hasActiveFilters =
    statusFilter !== "all" || searchQuery.trim().length > 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Global Workspace Header */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 py-2.5 sm:px-5 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-xs">
            N
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Nexus
              </span>
              <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                Issues
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            title={`API: ${API_BASE_URL}`}
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex ${
              issuesError
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                issuesError ? "bg-rose-500" : "bg-emerald-500"
              }`}
            />
            {issuesError ? "API unreachable" : `${issues.length} issues`}
          </span>

          <button
            type="button"
            onClick={() => {
              setCreateOpen((prev) => !prev);
              setCreateError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-indigo-500"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            New Issue
          </button>
        </div>
      </header>

      {/* Split Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Issue List */}
        <aside
          className={`flex w-full shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950 lg:w-[360px] xl:w-[380px] ${
            mobileDetailOpen ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Search + Filters */}
          <div className="space-y-2.5 border-b border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by key, title, or text..."
                  className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-950"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1.5 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void loadIssues(undefined, false)}
                title="Reload issues"
                aria-label="Reload issues"
                className="rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <RefreshIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  statusFilter === "all"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                }`}
              >
                All
              </button>
              {ISSUE_STATUSES.map((status) => (
                <button
                  key={status.value}
                  type="button"
                  onClick={() => setStatusFilter(status.value)}
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                    statusFilter === status.value
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {status.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Create Issue Panel */}
          {createOpen && (
            <form
              onSubmit={handleCreateIssue}
              className="space-y-2.5 border-b border-zinc-200 bg-indigo-50/40 p-3 dark:border-zinc-800 dark:bg-indigo-950/20"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Create Issue
                </span>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  aria-label="Close new issue form"
                  className="rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              {createError && (
                <ErrorBanner
                  compact
                  message={createError.message}
                  details={createError.details}
                  onDismiss={() => setCreateError(null)}
                />
              )}

              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Issue title"
                autoFocus
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={2}
                placeholder="Description (optional)"
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as IssueStatus)}
                  aria-label="New issue status"
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as IssuePriority)}
                  aria-label="New issue priority"
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newAssigneeId}
                  onChange={(e) => setNewAssigneeId(e.target.value)}
                  aria-label="New issue assignee"
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingIssue}
                  className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {creatingIssue && <SpinnerIcon className="h-3 w-3" />}
                  Create
                </button>
              </div>
            </form>
          )}

          {/* Issue List Body */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {issuesLoading ? (
              <IssueListSkeleton rows={7} />
            ) : issuesError ? (
              <div className="p-3">
                <ErrorBanner
                  title="Unable to load issues"
                  message={issuesError}
                  onRetry={() => void loadIssues(undefined, false)}
                />
              </div>
            ) : issues.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<SearchIcon className="h-4 w-4" />}
                  title={
                    hasActiveFilters ? "No matching issues" : "No issues yet"
                  }
                  description={
                    hasActiveFilters
                      ? "Try adjusting your status filter or search terms."
                      : "Create your first issue to start collaborating on Nexus."
                  }
                  action={
                    hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("all");
                          setSearchQuery("");
                        }}
                        className="rounded-md border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        Reset filters
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Create issue
                      </button>
                    )
                  }
                />
              </div>
            ) : (
              <ul className="space-y-1 p-2">
                {issues.map((item) => {
                  const isSelected = selectedKey === item.key;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectIssue(item.key)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? "border-indigo-200 bg-indigo-50/70 shadow-2xs dark:border-indigo-500/40 dark:bg-indigo-500/10"
                            : "border-transparent bg-transparent hover:border-zinc-200 hover:bg-white dark:hover:border-zinc-800 dark:hover:bg-zinc-900/70"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 shrink-0">
                            <StatusIcon status={item.status} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                {item.key}
                                {item.parent ? ` · sub of ${item.parent.key}` : ""}
                              </span>
                              <PriorityIcon
                                priority={item.priority}
                                className="h-3.5 w-3.5"
                              />
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pl-6">
                          <div className="flex flex-wrap items-center gap-1">
                            {item.labels.slice(0, 3).map((label) => (
                              <span
                                key={label.id}
                                className="inline-flex items-center gap-1 rounded-full border border-zinc-200/80 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: label.color }}
                                />
                                {label.name}
                              </span>
                            ))}
                            {item.labels.length > 3 && (
                              <span className="text-[10px] text-zinc-400">
                                +{item.labels.length - 3}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                            {item.sub_issues_count > 0 && (
                              <span
                                title="Sub-issues completed"
                                className="inline-flex items-center gap-0.5"
                              >
                                <SubIssueIcon className="h-3 w-3" />
                                {item.completed_sub_issues_count}/
                                {item.sub_issues_count}
                              </span>
                            )}
                            {item.comments_count > 0 && (
                              <span
                                title="Comments"
                                className="inline-flex items-center gap-0.5"
                              >
                                <CommentIcon className="h-3 w-3" />
                                {item.comments_count}
                              </span>
                            )}
                            {item.assignee && (
                              <span
                                title={item.assignee.name}
                                className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-200 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                              >
                                {getInitials(item.assignee.name)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Detail Panel */}
        <main
          className={`min-w-0 flex-1 overflow-hidden ${
            mobileDetailOpen ? "flex flex-col" : "hidden lg:flex lg:flex-col"
          }`}
        >
          <IssueDetailPanel
            issueKey={selectedKey}
            allIssues={issues}
            users={users}
            workspaceLabels={workspaceLabels}
            workspaceLabelsLoading={labelsLoading}
            workspaceLabelsError={labelsError}
            onRetryWorkspaceLabels={() => void loadWorkspaceLabels()}
            onWorkspaceLabelCreated={(created) =>
              setWorkspaceLabels((prev) =>
                [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
              )
            }
            onSelectIssue={handleSelectIssue}
            onCloseMobile={() => setMobileDetailOpen(false)}
            onIssueMutated={() => void loadIssues(undefined, true)}
            onIssueDeleted={handleIssueDeleted}
          />
        </main>
      </div>
    </div>
  );
}
