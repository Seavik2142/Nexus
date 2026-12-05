"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronRightIcon,
  EditIcon,
  PriorityIcon,
  RefreshIcon,
  SpinnerIcon,
  StatusIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { CommentsSection } from "@/components/issues/CommentsSection";
import { LabelsSection } from "@/components/issues/LabelsSection";
import { RelationsSection } from "@/components/issues/RelationsSection";
import { SubIssuesSection } from "@/components/issues/SubIssuesSection";
import {
  EmptyState,
  ErrorBanner,
  IssueDetailSkeleton,
} from "@/components/ui/StateViews";
import { getErrorMessage, getFieldErrors, issuesApi } from "@/lib/api";
import {
  ESTIMATE_OPTIONS,
  formatRelativeTime,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssueComment,
  IssueDetail,
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

interface IssueDetailPanelProps {
  issueKey: string | null;
  allIssues: IssueSummary[];
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  workspaceLabelsLoading: boolean;
  workspaceLabelsError: string | null;
  onRetryWorkspaceLabels: () => void;
  onWorkspaceLabelCreated: (created: IssueLabel) => void;
  onSelectIssue: (idOrKey: number | string) => void;
  onCloseMobile?: () => void;
  onIssueMutated: (updated?: IssueDetail) => void;
  onIssueDeleted: (deletedId: number) => void;
}

export function IssueDetailPanel(props: IssueDetailPanelProps) {
  if (!props.issueKey) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <EmptyState
          icon={<StatusIcon status="todo" className="h-5 w-5" />}
          title="Select an issue"
          description="Choose an issue from the sidebar to inspect its details, sub-issues, relations, labels, and comments."
        />
      </div>
    );
  }

  return <IssueDetailLoaded key={props.issueKey} {...props} issueKey={props.issueKey} />;
}

function IssueDetailLoaded({
  issueKey,
  allIssues,
  users,
  workspaceLabels,
  workspaceLabelsLoading,
  workspaceLabelsError,
  onRetryWorkspaceLabels,
  onWorkspaceLabelCreated,
  onSelectIssue,
  onCloseMobile,
  onIssueMutated,
  onIssueDeleted,
}: IssueDetailPanelProps & { issueKey: string }) {
  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Field update state
  const [savingField, setSavingField] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  // Inline title & description edit drafts (null = viewing mode)
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null);

  // Header controls
  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const refreshDetail = useCallback(async () => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const data = await issuesApi.get(issueKey);
      setIssue(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setLoadError(getErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [issueKey]);

  useEffect(() => {
    const controller = new AbortController();
    issuesApi
      .get(issueKey, controller.signal)
      .then((data) => {
        setIssue(data);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [issueKey, reloadNonce]);

  async function handleUpdateField(
    fieldKey: string,
    payload: UpdateIssuePayload,
  ): Promise<boolean> {
    if (!issue) return false;
    setMutationError(null);
    setSavingField(fieldKey);
    try {
      const updated = await issuesApi.update(issue.id, payload);
      setIssue(updated);
      onIssueMutated(updated);
      return true;
    } catch (err) {
      setMutationError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
      return false;
    } finally {
      setSavingField(null);
    }
  }

  async function handleSaveTitle() {
    if (!issue || titleDraft === null) return;
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setMutationError({ message: "Issue title cannot be empty.", details: [] });
      return;
    }
    if (trimmed === issue.title) {
      setTitleDraft(null);
      return;
    }
    const ok = await handleUpdateField("title", { title: trimmed });
    if (ok) {
      setTitleDraft(null);
    }
  }

  async function handleSaveDescription() {
    if (!issue || descriptionDraft === null) return;
    const nextValue = descriptionDraft.trim() ? descriptionDraft : null;
    if (nextValue === issue.description) {
      setDescriptionDraft(null);
      return;
    }
    const ok = await handleUpdateField("description", { description: nextValue });
    if (ok) {
      setDescriptionDraft(null);
    }
  }

  async function handleDeleteIssue() {
    if (!issue) return;
    setMutationError(null);
    setDeleting(true);
    try {
      await issuesApi.remove(issue.id);
      onIssueDeleted(issue.id);
    } catch (err) {
      setMutationError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handleCopyKey() {
    if (!issue) return;
    try {
      await navigator.clipboard.writeText(issue.key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1500);
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  }

  function handleLabelsChange(updatedLabels: IssueLabel[]) {
    setIssue((prev) => (prev ? { ...prev, labels: updatedLabels } : prev));
    onIssueMutated();
  }

  function handleCommentsChange(updatedComments: IssueComment[]) {
    setIssue((prev) =>
      prev
        ? {
            ...prev,
            comments: updatedComments,
            comments_count: updatedComments.length,
          }
        : prev,
    );
    onIssueMutated();
  }

  async function handleRelatedListRefresh() {
    await refreshDetail();
    onIssueMutated();
  }

  function handleRetryLoad() {
    setLoading(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  }

  if (loading) {
    return <IssueDetailSkeleton />;
  }

  if (loadError || !issue) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <span className="font-mono text-xs text-zinc-500">{issueKey}</span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close issue panel"
              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
            >
              <XIcon />
            </button>
          )}
        </div>
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md">
            <ErrorBanner
              title={`Could not load ${issueKey}`}
              message={loadError ?? "Issue was not found."}
              onRetry={handleRetryLoad}
            />
          </div>
        </div>
      </div>
    );
  }

  const statusMeta = STATUS_MAP[issue.status];

  return (
    <div className="flex h-full flex-col bg-white dark:bg-zinc-950">
      {/* Detail Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          {issue.parent && (
            <>
              <button
                type="button"
                onClick={() => onSelectIssue(issue.parent!.key)}
                className="inline-flex max-w-[200px] items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                title={`Go to parent issue: ${issue.parent.key} ${issue.parent.title}`}
              >
                <StatusIcon status={issue.parent.status} className="h-3.5 w-3.5" />
                <span className="font-mono">{issue.parent.key}</span>
              </button>
              <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            </>
          )}

          <button
            type="button"
            onClick={handleCopyKey}
            title="Copy issue key"
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span>{issue.key}</span>
            {copiedKey && (
              <span className="font-sans text-[10px] text-emerald-600 dark:text-emerald-400">
                Copied
              </span>
            )}
          </button>

          <span
            className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>

          {savingField && (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <SpinnerIcon className="h-3 w-3 text-indigo-500" />
              Saving...
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void refreshDetail()}
            title="Refresh issue"
            aria-label="Refresh issue"
            className="rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <RefreshIcon className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 dark:border-rose-500/30 dark:bg-rose-950/50">
              <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                Delete?
              </span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteIssue}
                className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {deleting && <SpinnerIcon className="h-3 w-3" />}
                Yes
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="rounded px-1.5 py-0.5 text-[11px] text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              title="Delete issue"
              aria-label="Delete issue"
              className="rounded-md p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close issue panel"
              className="rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content + Right Inspector Rail */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-y-auto dark:divide-zinc-800 xl:grid-cols-[1fr_300px] xl:divide-x xl:divide-y-0 xl:overflow-hidden">
        {/* Main Column */}
        <div className="space-y-6 p-5 sm:p-6 xl:overflow-y-auto">
          {mutationError && (
            <ErrorBanner
              title="Update failed"
              message={mutationError.message}
              details={mutationError.details}
              onDismiss={() => setMutationError(null)}
            />
          )}

          {/* Editable Title & Description */}
          <div className="space-y-3">
            {titleDraft !== null ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSaveTitle();
                    } else if (e.key === "Escape") {
                      setTitleDraft(null);
                    }
                  }}
                  autoFocus
                  className="w-full rounded-lg border border-indigo-500 bg-white px-3 py-2 text-lg font-semibold tracking-tight text-zinc-950 focus:outline-none dark:bg-zinc-900 dark:text-zinc-50"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingField === "title"}
                    onClick={() => void handleSaveTitle()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {savingField === "title" && <SpinnerIcon className="h-3 w-3" />}
                    Save title
                  </button>
                  <button
                    type="button"
                    onClick={() => setTitleDraft(null)}
                    className="rounded-md px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="group flex items-start justify-between gap-2">
                <h1
                  onClick={() => setTitleDraft(issue.title)}
                  className="cursor-text text-xl font-semibold leading-snug tracking-tight text-zinc-950 transition hover:text-indigo-700 dark:text-zinc-50 dark:hover:text-indigo-300"
                >
                  {issue.title}
                </h1>
                <button
                  type="button"
                  onClick={() => setTitleDraft(issue.title)}
                  aria-label="Edit issue title"
                  className="mt-1 shrink-0 rounded p-1 text-zinc-400 opacity-0 transition hover:bg-zinc-100 hover:text-zinc-700 group-hover:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <EditIcon />
                </button>
              </div>
            )}

            {descriptionDraft !== null ? (
              <div className="space-y-2">
                <textarea
                  value={descriptionDraft}
                  onChange={(e) => setDescriptionDraft(e.target.value)}
                  rows={6}
                  autoFocus
                  placeholder="Describe context, goals, acceptance criteria, or reproduction steps..."
                  className="w-full rounded-lg border border-indigo-500 bg-white px-3.5 py-2.5 text-sm leading-6 text-zinc-800 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDescriptionDraft(null)}
                    className="rounded-md px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingField === "description"}
                    onClick={() => void handleSaveDescription()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {savingField === "description" && (
                      <SpinnerIcon className="h-3 w-3" />
                    )}
                    Save description
                  </button>
                </div>
              </div>
            ) : issue.description ? (
              <div
                onClick={() => setDescriptionDraft(issue.description ?? "")}
                className="group relative cursor-text rounded-lg border border-transparent bg-zinc-50/70 p-3.5 transition hover:border-zinc-200 dark:bg-zinc-900/40 dark:hover:border-zinc-800"
              >
                <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                  {issue.description}
                </p>
                <span className="absolute right-2.5 top-2.5 rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-zinc-500 opacity-0 shadow-xs transition group-hover:opacity-100 dark:bg-zinc-800 dark:text-zinc-300">
                  Click to edit
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setDescriptionDraft("")}
                className="w-full rounded-lg border border-dashed border-zinc-200 px-3.5 py-3 text-left text-sm text-zinc-400 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-600 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900/60 dark:hover:text-zinc-300"
              >
                Add a description, context, or acceptance criteria...
              </button>
            )}
          </div>

          {/* Sub-Issues */}
          <SubIssuesSection
            issueId={issue.id}
            parentId={issue.parent_id}
            subIssues={issue.sub_issues}
            progress={issue.sub_issues_progress}
            allIssues={allIssues}
            users={users}
            loading={refreshing && issue.sub_issues.length === 0}
            onSelectIssue={onSelectIssue}
            onSubIssuesChanged={handleRelatedListRefresh}
          />

          {/* Relations */}
          <RelationsSection
            issueId={issue.id}
            relations={issue.relations}
            allIssues={allIssues}
            loading={refreshing && issue.relations.length === 0}
            onSelectIssue={onSelectIssue}
            onRelationsChanged={handleRelatedListRefresh}
          />

          {/* Comments */}
          <CommentsSection
            issueId={issue.id}
            comments={issue.comments}
            users={users}
            loading={refreshing && issue.comments.length === 0}
            onCommentsChange={handleCommentsChange}
          />
        </div>

        {/* Right Inspector Sidebar */}
        <aside className="space-y-5 bg-zinc-50/50 p-5 dark:bg-zinc-900/25 xl:overflow-y-auto">
          <div className="space-y-3.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Properties
            </h2>

            {/* Status */}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Status
              </span>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-2.5">
                  <StatusIcon status={issue.status} />
                </span>
                <select
                  value={issue.status}
                  disabled={savingField === "status"}
                  onChange={(e) =>
                    void handleUpdateField("status", {
                      status: e.target.value as IssueStatus,
                    })
                  }
                  className="w-full appearance-none rounded-md border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            {/* Priority */}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Priority
              </span>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-2.5">
                  <PriorityIcon priority={issue.priority} />
                </span>
                <select
                  value={issue.priority}
                  disabled={savingField === "priority"}
                  onChange={(e) =>
                    void handleUpdateField("priority", {
                      priority: e.target.value as IssuePriority,
                    })
                  }
                  className="w-full appearance-none rounded-md border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            {/* Assignee */}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Assignee
              </span>
              <select
                value={issue.assignee_id ? String(issue.assignee_id) : ""}
                disabled={savingField === "assignee_id"}
                onChange={(e) =>
                  void handleUpdateField("assignee_id", {
                    assignee_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Estimate & Due Date */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Estimate
                </span>
                <select
                  value={issue.estimate !== null ? String(issue.estimate) : ""}
                  disabled={savingField === "estimate"}
                  onChange={(e) =>
                    void handleUpdateField("estimate", {
                      estimate: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="">None</option>
                  {ESTIMATE_OPTIONS.map((pts) => (
                    <option key={pts} value={pts}>
                      {pts} {pts === 1 ? "pt" : "pts"}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Due Date
                </span>
                <input
                  type="date"
                  value={issue.due_date ?? ""}
                  disabled={savingField === "due_date"}
                  onChange={(e) =>
                    void handleUpdateField("due_date", {
                      due_date: e.target.value || null,
                    })
                  }
                  className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs text-zinc-800 transition hover:border-zinc-300 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </label>
            </div>
          </div>

          {/* Labels */}
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <LabelsSection
              issueId={issue.id}
              attachedLabels={issue.labels}
              workspaceLabels={workspaceLabels}
              workspaceLabelsLoading={workspaceLabelsLoading}
              workspaceLabelsError={workspaceLabelsError}
              onRetryWorkspaceLabels={onRetryWorkspaceLabels}
              onLabelsChange={handleLabelsChange}
              onWorkspaceLabelCreated={onWorkspaceLabelCreated}
            />
          </div>

          {/* Metadata Footer */}
          <div className="space-y-1.5 border-t border-zinc-200 pt-4 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            {issue.reporter && (
              <div className="flex items-center justify-between">
                <span>Reporter</span>
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  {issue.reporter.name}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span>Created</span>
              <span>{formatRelativeTime(issue.created_at)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Updated</span>
              <span>{formatRelativeTime(issue.updated_at)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
