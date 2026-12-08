"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  FilterSlidersIcon,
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
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_MAP,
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

type OpenPropertyPopover =
  | "status"
  | "priority"
  | "assignee"
  | "estimate"
  | null;

interface IssueDetailPanelProps {
  issueKey: string | null;
  backLabel?: string;
  allIssues: IssueSummary[];
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  workspaceLabelsLoading: boolean;
  workspaceLabelsError: string | null;
  onRetryWorkspaceLabels: () => void;
  onWorkspaceLabelCreated: (created: IssueLabel) => void;
  onSelectIssue: (idOrKey: number | string) => void;
  onCloseDetail?: () => void;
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
          description="Choose an issue to inspect its details, sub-issues, relations, labels, and comments."
        />
      </div>
    );
  }

  return (
    <IssueDetailLoaded
      key={props.issueKey}
      {...props}
      issueKey={props.issueKey}
    />
  );
}

function IssueDetailLoaded({
  issueKey,
  backLabel = "Back",
  allIssues,
  users,
  workspaceLabels,
  workspaceLabelsLoading,
  workspaceLabelsError,
  onRetryWorkspaceLabels,
  onWorkspaceLabelCreated,
  onSelectIssue,
  onCloseDetail,
  onIssueMutated,
  onIssueDeleted,
}: IssueDetailPanelProps & { issueKey: string }) {
  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [savingField, setSavingField] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);
  const [openPopover, setOpenPopover] = useState<OpenPropertyPopover>(null);
  const mobileRailRef = useRef<HTMLDivElement | null>(null);
  const desktopRailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inMobile = mobileRailRef.current?.contains(target) ?? false;
      const inDesktop = desktopRailRef.current?.contains(target) ?? false;
      if (!inMobile && !inDesktop) {
        setOpenPopover(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenPopover(null);
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [openPopover]);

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
    if (ok) setTitleDraft(null);
  }

  async function handleSaveDescription() {
    if (!issue || descriptionDraft === null) return;
    const nextValue = descriptionDraft.trim() ? descriptionDraft : null;
    if (nextValue === issue.description) {
      setDescriptionDraft(null);
      return;
    }
    const ok = await handleUpdateField("description", {
      description: nextValue,
    });
    if (ok) setDescriptionDraft(null);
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
      // Clipboard blocked in non-HTTPS context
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
      <div className="flex h-full flex-col bg-[var(--plane-canvas)]">
        <div className="flex h-12 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
          <div className="flex items-center gap-2">
            {onCloseDetail && (
              <button
                type="button"
                onClick={onCloseDetail}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" />
                <span>{backLabel}</span>
              </button>
            )}
            <span className="font-mono text-xs text-[var(--plane-text-muted)]">
              {issueKey}
            </span>
          </div>
          {onCloseDetail && (
            <button
              type="button"
              onClick={onCloseDetail}
              aria-label="Close issue panel"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="h-4 w-4" />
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
  const priorityMeta = PRIORITY_MAP[issue.priority];

  const propertiesContent = (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="mb-2.5 text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
          Properties
        </h2>

        {/* Status */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
            Status
          </span>
          <button
            type="button"
            disabled={savingField === "status"}
            onClick={() =>
              setOpenPopover((prev) => (prev === "status" ? null : "status"))
            }
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
          >
            <StatusIcon status={issue.status} className="h-3.5 w-3.5" />
            <span className="truncate">{statusMeta.label}</span>
          </button>

          {openPopover === "status" && (
            <div
              role="menu"
              className="animate-modal-in absolute top-9 right-0 z-40 w-48 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
            >
              {ISSUE_STATUSES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenPopover(null);
                    if (s.value !== issue.status) {
                      void handleUpdateField("status", {
                        status: s.value as IssueStatus,
                      });
                    }
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                    <span>{s.label}</span>
                  </span>
                  {issue.status === s.value && (
                    <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Priority */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
            Priority
          </span>
          <button
            type="button"
            disabled={savingField === "priority"}
            onClick={() =>
              setOpenPopover((prev) =>
                prev === "priority" ? null : "priority",
              )
            }
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
          >
            <PriorityIcon priority={issue.priority} className="h-3.5 w-3.5" />
            <span className="truncate">{priorityMeta.label}</span>
          </button>

          {openPopover === "priority" && (
            <div
              role="menu"
              className="animate-modal-in absolute top-9 right-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
            >
              {ISSUE_PRIORITIES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenPopover(null);
                    if (p.value !== issue.priority) {
                      void handleUpdateField("priority", {
                        priority: p.value as IssuePriority,
                      });
                    }
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <PriorityIcon priority={p.value} className="h-3.5 w-3.5" />
                    <span>{p.label}</span>
                  </span>
                  {issue.priority === p.value && (
                    <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Assignee */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
            Assignee
          </span>
          <button
            type="button"
            disabled={savingField === "assignee_id"}
            onClick={() =>
              setOpenPopover((prev) =>
                prev === "assignee" ? null : "assignee",
              )
            }
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
          >
            {issue.assignee ? (
              <>
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                  {getInitials(issue.assignee.name)}
                </span>
                <span className="truncate">{issue.assignee.name}</span>
              </>
            ) : (
              <>
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-dashed border-[var(--plane-border-strong)] text-[9.5px] text-[var(--plane-text-muted)]">
                  —
                </span>
                <span className="truncate text-[var(--plane-text-muted)]">
                  Unassigned
                </span>
              </>
            )}
          </button>

          {openPopover === "assignee" && (
            <div
              role="menu"
              className="animate-modal-in absolute top-9 right-0 z-40 max-h-60 w-52 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenPopover(null);
                  if (issue.assignee_id !== null) {
                    void handleUpdateField("assignee_id", {
                      assignee_id: null,
                    });
                  }
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <span>Unassigned</span>
                {issue.assignee_id === null && (
                  <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                )}
              </button>
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenPopover(null);
                    if (issue.assignee_id !== u.id) {
                      void handleUpdateField("assignee_id", {
                        assignee_id: u.id,
                      });
                    }
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold">
                      {getInitials(u.name)}
                    </span>
                    <span className="truncate">{u.name}</span>
                  </span>
                  {issue.assignee_id === u.id && (
                    <CheckIcon className="h-3.5 w-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Estimate */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
            Estimate
          </span>
          <button
            type="button"
            disabled={savingField === "estimate"}
            onClick={() =>
              setOpenPopover((prev) =>
                prev === "estimate" ? null : "estimate",
              )
            }
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
          >
            <span
              className={
                issue.estimate !== null
                  ? "font-mono tabular-nums text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)]"
              }
            >
              {issue.estimate !== null
                ? `${issue.estimate} ${issue.estimate === 1 ? "pt" : "pts"}`
                : "No estimate"}
            </span>
          </button>

          {openPopover === "estimate" && (
            <div
              role="menu"
              className="animate-modal-in absolute top-9 right-0 z-40 w-40 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenPopover(null);
                  if (issue.estimate !== null) {
                    void handleUpdateField("estimate", { estimate: null });
                  }
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <span>No estimate</span>
                {issue.estimate === null && (
                  <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                )}
              </button>
              {ESTIMATE_OPTIONS.map((pts) => (
                <button
                  key={pts}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenPopover(null);
                    if (issue.estimate !== pts) {
                      void handleUpdateField("estimate", { estimate: pts });
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span>
                    {pts} {pts === 1 ? "pt" : "pts"}
                  </span>
                  {issue.estimate === pts && (
                    <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Due Date (Full row width — never clips!) */}
        <div className="flex items-center justify-between gap-2">
          <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
            Due date
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-1 rounded-lg px-1.5 transition hover:bg-[var(--plane-hover)]">
            <input
              type="date"
              value={issue.due_date ?? ""}
              disabled={savingField === "due_date"}
              aria-label="Target due date"
              onChange={(e) =>
                void handleUpdateField("due_date", {
                  due_date: e.target.value || null,
                })
              }
              className="h-8 min-w-0 flex-1 bg-transparent px-0.5 font-mono text-xs tabular-nums text-[var(--plane-text)] focus:outline-none disabled:opacity-50"
            />
            {issue.due_date && (
              <button
                type="button"
                disabled={savingField === "due_date"}
                onClick={() =>
                  void handleUpdateField("due_date", { due_date: null })
                }
                aria-label="Clear due date"
                className="rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--plane-border)] pt-4">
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

      <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-4 text-[11px] text-[var(--plane-text-muted)]">
        {issue.reporter && (
          <div className="flex items-center justify-between gap-2">
            <span>Reporter</span>
            <span className="truncate font-medium text-[var(--plane-text-secondary)]">
              {issue.reporter.name}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span>Created</span>
          <span className="tabular-nums">
            {formatRelativeTime(issue.created_at)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Updated</span>
          <span className="tabular-nums">
            {formatRelativeTime(issue.updated_at)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="animate-panel-in flex h-full min-h-0 min-w-0 flex-col bg-[var(--plane-canvas)]">
      {/* Clean Responsive Full-Detail Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          {onCloseDetail && (
            <>
              <button
                type="button"
                onClick={onCloseDetail}
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" />
                <span>{backLabel}</span>
              </button>
              <span
                aria-hidden="true"
                className="h-4 w-px shrink-0 bg-[var(--plane-border)]"
              />
            </>
          )}

          {issue.parent && (
            <>
              <button
                type="button"
                onClick={() => onSelectIssue(issue.parent!.key)}
                className="hidden max-w-[160px] items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] sm:inline-flex"
                title={`Parent issue: ${issue.parent.key} ${issue.parent.title}`}
              >
                <StatusIcon
                  status={issue.parent.status}
                  className="h-3.5 w-3.5"
                />
                <span className="font-mono">{issue.parent.key}</span>
              </button>
              <ChevronRightIcon className="hidden h-3.5 w-3.5 shrink-0 text-[var(--plane-text-muted)] sm:inline" />
            </>
          )}

          <button
            type="button"
            onClick={handleCopyKey}
            title="Copy issue key"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
          >
            <span>{issue.key}</span>
            {copiedKey && (
              <span className="font-sans text-[10px] text-emerald-500">
                Copied
              </span>
            )}
          </button>

          <span
            className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium md:inline-flex ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>

          {savingField && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[var(--plane-text-secondary)]">
              <SpinnerIcon className="h-3 w-3 text-[var(--plane-accent)]" />
              <span className="hidden sm:inline">Saving...</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Mobile & Tablet Properties Toggle (< lg) */}
          <button
            type="button"
            onClick={() => setMobilePropsOpen((prev) => !prev)}
            aria-expanded={mobilePropsOpen}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition lg:hidden ${
              mobilePropsOpen
                ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
            }`}
          >
            <FilterSlidersIcon className="h-3.5 w-3.5" />
            <span>Properties</span>
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void refreshDetail()}
            title="Refresh issue"
            aria-label="Refresh issue"
            className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:opacity-50"
          >
            <RefreshIcon
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5">
              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-300">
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
                className="rounded px-1.5 py-0.5 text-[11px] text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)]"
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
              className="rounded-md p-1.5 text-[var(--plane-text-muted)] transition hover:bg-rose-500/15 hover:text-rose-500"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {onCloseDetail && (
            <button
              type="button"
              onClick={onCloseDetail}
              title="Close (Esc)"
              aria-label="Close detail panel"
              className="rounded-md p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Mobile/Tablet Properties Drawer (< lg) */}
      {mobilePropsOpen && (
        <div
          ref={mobileRailRef}
          className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-4 sm:px-6 lg:hidden"
        >
          {propertiesContent}
        </div>
      )}

      {/* Full-Canvas Responsive Two-Column Layout (1-col < lg, 2-col on lg+ laptops & desktops) */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_272px] lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Left Centered Reading & Collaboration Canvas */}
        <div className="min-w-0 lg:overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-5 sm:px-8 sm:py-7">
            {mutationError && (
              <ErrorBanner
                title="Update failed"
                message={mutationError.message}
                details={mutationError.details}
                onDismiss={() => setMutationError(null)}
              />
            )}

            {/* Compact Quick Meta Bar on Mobile/Tablet (< lg) */}
            <div className="flex flex-wrap items-center gap-2 text-xs lg:hidden">
              <button
                type="button"
                onClick={() => setMobilePropsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--plane-text)]"
              >
                <StatusIcon status={issue.status} className="h-3 w-3" />
                <span>{statusMeta.label}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePropsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--plane-text)]"
              >
                <PriorityIcon priority={issue.priority} className="h-3 w-3" />
                <span>{priorityMeta.label}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePropsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-[11.5px] text-[var(--plane-text-secondary)]"
              >
                <span>{issue.assignee ? issue.assignee.name : "Unassigned"}</span>
              </button>
            </div>

            {/* Title & Description */}
            <div className="space-y-4">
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
                    className="w-full rounded-lg border border-[var(--plane-accent)] bg-[var(--plane-surface)] px-3 py-2 text-lg font-medium text-[var(--plane-text)] focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={savingField === "title"}
                      onClick={() => void handleSaveTitle()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 py-1 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
                    >
                      {savingField === "title" && (
                        <SpinnerIcon className="h-3 w-3" />
                      )}
                      Save title
                    </button>
                    <button
                      type="button"
                      onClick={() => setTitleDraft(null)}
                      className="rounded-md px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="group flex items-start justify-between gap-2">
                  <h1
                    onClick={() => setTitleDraft(issue.title)}
                    className="cursor-text text-balance text-xl font-semibold leading-snug text-[var(--plane-text)] transition hover:text-[var(--plane-accent-text)] sm:text-[22px]"
                  >
                    {issue.title}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setTitleDraft(issue.title)}
                    aria-label="Edit issue title"
                    className="mt-1 shrink-0 rounded p-1 text-[var(--plane-text-muted)] opacity-0 transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] group-hover:opacity-100"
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
                    className="w-full rounded-lg border border-[var(--plane-accent)] bg-[var(--plane-surface)] px-3.5 py-2.5 text-sm leading-6 text-[var(--plane-text)] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDescriptionDraft(null)}
                      className="rounded-md px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingField === "description"}
                      onClick={() => void handleSaveDescription()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 py-1 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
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
                  className="group relative cursor-text rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition hover:border-[var(--plane-border-strong)]"
                >
                  <p className="whitespace-pre-wrap text-pretty text-sm leading-6 text-[var(--plane-text-secondary)]">
                    {issue.description}
                  </p>
                  <span className="absolute top-2.5 right-2.5 rounded border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--plane-text-secondary)] opacity-0 transition group-hover:opacity-100">
                    Click to edit
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setDescriptionDraft("")}
                  className="w-full rounded-xl border border-dashed border-[var(--plane-border-strong)] px-4 py-3.5 text-left text-sm text-[var(--plane-text-muted)] transition hover:border-[var(--plane-accent)]/50 hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text-secondary)]"
                >
                  Add description...
                </button>
              )}
            </div>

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

            <RelationsSection
              issueId={issue.id}
              relations={issue.relations}
              allIssues={allIssues}
              loading={refreshing && issue.relations.length === 0}
              onSelectIssue={onSelectIssue}
              onRelationsChanged={handleRelatedListRefresh}
            />

            <CommentsSection
              issueId={issue.id}
              comments={issue.comments}
              users={users}
              loading={refreshing && issue.comments.length === 0}
              onCommentsChange={handleCommentsChange}
            />
          </div>
        </div>

        {/* Right Properties Inspector Rail (Desktop lg+ — always visible without scrolling!) */}
        <aside
          ref={desktopRailRef}
          className="hidden border-l border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-5 lg:block lg:overflow-y-auto"
        >
          {propertiesContent}
        </aside>
      </div>
    </div>
  );
}
