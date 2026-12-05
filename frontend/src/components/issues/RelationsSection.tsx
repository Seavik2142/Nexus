"use client";

import { useMemo, useState } from "react";
import {
  LinkIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState, ErrorBanner, SectionSkeleton } from "@/components/ui/StateViews";
import { getErrorMessage, getFieldErrors, issuesApi } from "@/lib/api";
import { RELATION_MAP, RELATION_TYPES } from "@/lib/issue-meta";
import type { IssueRelation, IssueSummary, RelationType } from "@/types/issue";

interface RelationsSectionProps {
  issueId: number;
  relations: IssueRelation[];
  allIssues: IssueSummary[];
  loading?: boolean;
  onSelectIssue: (idOrKey: number | string) => void;
  onRelationsChanged: () => Promise<void>;
}

export function RelationsSection({
  issueId,
  relations,
  allIssues,
  loading = false,
  onSelectIssue,
  onRelationsChanged,
}: RelationsSectionProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [relationType, setRelationType] = useState<RelationType>("blocks");
  const [targetIssueId, setTargetIssueId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(
    null,
  );

  const linkableIssues = useMemo(
    () => allIssues.filter((candidate) => candidate.id !== issueId),
    [allIssues, issueId],
  );

  async function handleCreateRelation(e: React.FormEvent) {
    e.preventDefault();
    if (!targetIssueId) {
      setError({ message: "Choose a target issue to link.", details: [] });
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await issuesApi.createRelation(issueId, {
        target_issue_id: Number(targetIssueId),
        type: relationType,
      });
      setTargetIssueId("");
      setComposerOpen(false);
      await onRelationsChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveRelation(relationId: number) {
    setError(null);
    setRemovingId(relationId);
    try {
      await issuesApi.deleteRelation(issueId, relationId);
      await onRelationsChanged();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <LinkIcon className="h-4 w-4 text-zinc-500" />
            Relations
          </h3>
          {relations.length > 0 && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {relations.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setComposerOpen((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Add relation
        </button>
      </div>

      {error && (
        <ErrorBanner
          compact
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      )}

      {composerOpen && (
        <form
          onSubmit={handleCreateRelation}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
        >
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as RelationType)}
            aria-label="Relation type"
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            {RELATION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          {linkableIssues.length === 0 ? (
            <p className="flex-1 text-xs text-zinc-500 dark:text-zinc-400">
              Create another issue first to add a relation.
            </p>
          ) : (
            <select
              value={targetIssueId}
              onChange={(e) => setTargetIssueId(e.target.value)}
              aria-label="Target issue"
              className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="">Select issue...</option>
              {linkableIssues.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.key} — {candidate.title}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-md px-2.5 py-1 text-xs text-zinc-600 transition hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            {linkableIssues.length > 0 && (
              <button
                type="submit"
                disabled={submitting || !targetIssueId}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
              >
                {submitting && <SpinnerIcon className="h-3.5 w-3.5" />}
                Add
              </button>
            )}
          </div>
        </form>
      )}

      {loading ? (
        <SectionSkeleton rows={2} />
      ) : relations.length === 0 ? (
        <EmptyState
          compact
          icon={<LinkIcon className="h-4 w-4" />}
          title="No linked issues"
          description="Track dependencies by linking blockers, duplicates, or related issues."
          action={
            !composerOpen ? (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Link an issue
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
          {relations.map((relation) => {
            const meta = RELATION_MAP[relation.type];
            const isRemoving = removingId === relation.id;
            return (
              <div
                key={relation.id}
                className="group flex items-center gap-2.5 px-3 py-2 text-sm transition hover:bg-zinc-50 dark:hover:bg-zinc-900/70"
              >
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>

                <button
                  type="button"
                  onClick={() => onSelectIssue(relation.issue.key)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <StatusIcon status={relation.issue.status} />
                  <span className="shrink-0 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {relation.issue.key}
                  </span>
                  <span className="truncate text-sm text-zinc-800 dark:text-zinc-100">
                    {relation.issue.title}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <PriorityIcon
                    priority={relation.issue.priority}
                    className="h-3.5 w-3.5"
                  />
                  <button
                    type="button"
                    disabled={isRemoving}
                    onClick={() => handleRemoveRelation(relation.id)}
                    title="Remove relation"
                    aria-label={`Remove ${meta.label} ${relation.issue.key}`}
                    className="rounded p-1 text-zinc-400 opacity-70 transition hover:bg-zinc-200/70 hover:text-zinc-700 group-hover:opacity-100 disabled:opacity-40 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    {isRemoving ? (
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    ) : (
                      <XIcon className="h-3.5 w-3.5" />
                    )}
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
