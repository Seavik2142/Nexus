"use client";

import { useMemo, useState } from "react";
import {
  LinkIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState, ErrorBanner, SectionSkeleton } from "@/components/ui/StateViews";
import { getErrorMessage, getFieldErrors, issuesApi } from "@/lib/api";
import { getInitials, ISSUE_PRIORITIES } from "@/lib/issue-meta";
import type {
  IssuePriority,
  IssueSummary,
  SubIssue,
  TeamMember,
} from "@/types/issue";

interface SubIssuesSectionProps {
  issueId: number;
  parentId: number | null;
  subIssues: SubIssue[];
  progress: { total: number; completed: number };
  allIssues: IssueSummary[];
  users: TeamMember[];
  loading?: boolean;
  onSelectIssue: (idOrKey: number | string) => void;
  onSubIssuesChanged: () => Promise<void>;
}

export function SubIssuesSection({
  issueId,
  parentId,
  subIssues,
  progress,
  allIssues,
  users,
  loading = false,
  onSelectIssue,
  onSubIssuesChanged,
}: SubIssuesSectionProps) {
  const [mode, setMode] = useState<"closed" | "create" | "attach">("closed");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [selectedExistingId, setSelectedExistingId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [busySubId, setBusySubId] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(
    null,
  );

  const existingSubIds = useMemo(
    () => new Set(subIssues.map((sub) => sub.id)),
    [subIssues],
  );

  const attachableIssues = useMemo(
    () =>
      allIssues.filter(
        (candidate) =>
          candidate.id !== issueId &&
          candidate.id !== parentId &&
          !existingSubIds.has(candidate.id),
      ),
    [allIssues, issueId, parentId, existingSubIds],
  );

  const completionPct =
    progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  async function handleCreateSubIssue(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError({ message: "Sub-issue title cannot be empty.", details: [] });
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await issuesApi.createSubIssue(issueId, {
        title: trimmed,
        priority,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      setTitle("");
      setPriority("medium");
      setAssigneeId("");
      setMode("closed");
      await onSubIssuesChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAttachExisting(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedExistingId) {
      setError({ message: "Select an issue to link as a sub-issue.", details: [] });
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await issuesApi.attachSubIssue(issueId, Number(selectedExistingId));
      setSelectedExistingId("");
      setMode("closed");
      await onSubIssuesChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleSubStatus(sub: SubIssue) {
    setError(null);
    setBusySubId(sub.id);
    try {
      const nextStatus = sub.status === "done" ? "todo" : "done";
      await issuesApi.update(sub.id, { status: nextStatus });
      await onSubIssuesChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusySubId(null);
    }
  }

  async function handleUnlinkSubIssue(subId: number) {
    setError(null);
    setBusySubId(subId);
    try {
      await issuesApi.detachSubIssue(issueId, subId);
      await onSubIssuesChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusySubId(null);
    }
  }

  return (
    <section className="space-y-3 border-t border-[var(--plane-border)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--plane-text)]">
            <SubIssueIcon className="h-4 w-4 text-[var(--plane-text-secondary)]" />
            Sub-issues
          </h3>
          {progress.total > 0 && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--plane-text-secondary)]">
                {progress.completed}/{progress.total}
              </span>
              <div
                className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--plane-elevated)]"
                aria-label={`${completionPct}% sub-issues completed`}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode(mode === "attach" ? "closed" : "attach");
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
          >
            <LinkIcon className="h-3.5 w-3.5" />
            Link existing
          </button>
          <button
            type="button"
            onClick={() => {
              setMode(mode === "create" ? "closed" : "create");
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add sub-issue
          </button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          compact
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      )}

      {mode === "create" && (
        <form
          onSubmit={handleCreateSubIssue}
          className="space-y-2.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Sub-issue title..."
            autoFocus
            className="w-full rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-sm text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                aria-label="Sub-issue priority"
                className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
              >
                {ISSUE_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    Priority: {p.label}
                  </option>
                ))}
              </select>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                aria-label="Sub-issue assignee"
                className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode("closed")}
                className="rounded-md px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 py-1 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
              >
                {submitting && <SpinnerIcon className="h-3.5 w-3.5" />}
                Create sub-issue
              </button>
            </div>
          </div>
        </form>
      )}

      {mode === "attach" && (
        <form
          onSubmit={handleAttachExisting}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3"
        >
          {attachableIssues.length === 0 ? (
            <p className="flex-1 text-xs text-[var(--plane-text-muted)]">
              All other workspace issues are already linked or ineligible.
            </p>
          ) : (
            <select
              value={selectedExistingId}
              onChange={(e) => setSelectedExistingId(e.target.value)}
              aria-label="Select existing issue"
              className="min-w-0 flex-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
            >
              <option value="">Choose an existing issue...</option>
              {attachableIssues.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.key} — {candidate.title}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode("closed")}
              className="rounded-md px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)]"
            >
              Cancel
            </button>
            {attachableIssues.length > 0 && (
              <button
                type="submit"
                disabled={submitting || !selectedExistingId}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 py-1 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
              >
                {submitting && <SpinnerIcon className="h-3.5 w-3.5" />}
                Link
              </button>
            )}
          </div>
        </form>
      )}

      {loading ? (
        <SectionSkeleton rows={2} />
      ) : subIssues.length === 0 ? (
        <EmptyState
          compact
          icon={<SubIssueIcon className="h-4 w-4" />}
          title="No sub-issues yet"
          description="Break complex work into smaller, trackable tasks with automatic progress."
          action={
            mode === "closed" ? (
              <button
                type="button"
                onClick={() => setMode("create")}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Create first sub-issue
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)]">
          {subIssues.map((sub) => {
            const isBusy = busySubId === sub.id;
            const isDone = sub.status === "done";
            return (
              <div
                key={sub.id}
                className="group flex items-center gap-2.5 px-3 py-2 text-sm transition hover:bg-[var(--plane-hover)]"
              >
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleSubStatus(sub)}
                  title={isDone ? "Mark as Todo" : "Mark as Done"}
                  aria-label={`Toggle completion for ${sub.key}`}
                  className="rounded p-0.5 transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
                >
                  {isBusy ? (
                    <SpinnerIcon className="h-4 w-4 text-[var(--plane-accent)]" />
                  ) : (
                    <StatusIcon status={sub.status} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectIssue(sub.key)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                    {sub.key}
                  </span>
                  <span
                    className={`truncate text-[13px] ${
                      isDone
                        ? "text-[var(--plane-text-muted)] line-through"
                        : "text-[var(--plane-text)]"
                    }`}
                  >
                    {sub.title}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <PriorityIcon priority={sub.priority} className="h-3.5 w-3.5" />
                  {sub.assignee && (
                    <span
                      title={sub.assignee.name}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9px] font-semibold text-[var(--plane-accent-text)]"
                    >
                      {getInitials(sub.assignee.name)}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnlinkSubIssue(sub.id)}
                    title="Unlink sub-issue"
                    aria-label={`Unlink ${sub.key}`}
                    className="rounded p-1 text-[var(--plane-text-muted)] opacity-70 transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] group-hover:opacity-100 disabled:opacity-40"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
