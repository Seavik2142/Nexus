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
    <section className="space-y-3 border-t border-[var(--plane-border)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--plane-text)]">
            <LinkIcon className="h-4 w-4 text-[var(--plane-text-secondary)]" />
            Relations
          </h3>
          {relations.length > 0 && (
            <span className="rounded-full bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--plane-text-secondary)]">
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
          className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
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
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3"
        >
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as RelationType)}
            aria-label="Relation type"
            className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
          >
            {RELATION_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>

          {linkableIssues.length === 0 ? (
            <p className="flex-1 text-xs text-[var(--plane-text-muted)]">
              Create another issue first to add a relation.
            </p>
          ) : (
            <select
              value={targetIssueId}
              onChange={(e) => setTargetIssueId(e.target.value)}
              aria-label="Target issue"
              className="min-w-0 flex-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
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
              className="rounded-md px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)]"
            >
              Cancel
            </button>
            {linkableIssues.length > 0 && (
              <button
                type="submit"
                disabled={submitting || !targetIssueId}
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 py-1 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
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
                className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Link an issue
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)]">
          {relations.map((relation) => {
            const meta = RELATION_MAP[relation.type];
            const isRemoving = removingId === relation.id;
            return (
              <div
                key={relation.id}
                className="group flex items-center gap-2.5 px-3 py-2 text-sm transition hover:bg-[var(--plane-hover)]"
              >
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>

                <button
                  type="button"
                  onClick={() => onSelectIssue(relation.issue.key)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <StatusIcon status={relation.issue.status} />
                  <span className="shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                    {relation.issue.key}
                  </span>
                  <span className="truncate text-[13px] text-[var(--plane-text)]">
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
                    className="rounded p-1 text-[var(--plane-text-muted)] opacity-70 transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] group-hover:opacity-100 disabled:opacity-40"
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
