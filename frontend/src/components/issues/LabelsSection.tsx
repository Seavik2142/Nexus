"use client";

import { useMemo, useState } from "react";
import {
  CheckIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TagIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, getFieldErrors, issuesApi, labelsApi } from "@/lib/api";
import { LABEL_COLOR_PRESETS } from "@/lib/issue-meta";
import type { IssueLabel } from "@/types/issue";

interface LabelsSectionProps {
  issueId: number;
  attachedLabels: IssueLabel[];
  workspaceLabels: IssueLabel[];
  workspaceLabelsLoading: boolean;
  workspaceLabelsError: string | null;
  onRetryWorkspaceLabels: () => void;
  onLabelsChange: (updated: IssueLabel[]) => void;
  onWorkspaceLabelCreated: (created: IssueLabel) => void;
}

export function LabelsSection({
  issueId,
  attachedLabels,
  workspaceLabels,
  workspaceLabelsLoading,
  workspaceLabelsError,
  onRetryWorkspaceLabels,
  onLabelsChange,
  onWorkspaceLabelCreated,
}: LabelsSectionProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [busyLabelId, setBusyLabelId] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(
    null,
  );

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(LABEL_COLOR_PRESETS[0]);
  const [newDescription, setNewDescription] = useState("");
  const [submittingCreate, setSubmittingCreate] = useState(false);

  const attachedIds = useMemo(
    () => new Set(attachedLabels.map((label) => label.id)),
    [attachedLabels],
  );

  const filteredLabels = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return workspaceLabels;
    return workspaceLabels.filter(
      (label) =>
        label.name.toLowerCase().includes(query) ||
        (label.description ?? "").toLowerCase().includes(query),
    );
  }, [workspaceLabels, search]);

  async function handleToggleLabel(label: IssueLabel) {
    setError(null);
    setBusyLabelId(label.id);
    try {
      const updated = attachedIds.has(label.id)
        ? await issuesApi.detachLabel(issueId, label.id)
        : await issuesApi.attachLabel(issueId, label.id);
      onLabelsChange(updated);
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusyLabelId(null);
    }
  }

  async function handleCreateLabel(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError({ message: "Label name is required.", details: [] });
      return;
    }

    setError(null);
    setSubmittingCreate(true);
    try {
      const created = await labelsApi.create({
        name: trimmed,
        color: newColor,
        description: newDescription.trim() || null,
      });
      onWorkspaceLabelCreated(created);
      const updated = await issuesApi.attachLabel(issueId, created.id);
      onLabelsChange(updated);
      setNewName("");
      setNewDescription("");
      setCreating(false);
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSubmittingCreate(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--plane-text-secondary)]">
          <TagIcon className="h-3.5 w-3.5" />
          Labels
        </span>
        <button
          type="button"
          onClick={() => {
            setPickerOpen((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          {pickerOpen ? "Done" : "Edit"}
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

      {attachedLabels.length === 0 ? (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex w-full items-center justify-between rounded-md border border-dashed border-[var(--plane-border-strong)] px-2.5 py-1.5 text-xs text-[var(--plane-text-muted)] transition hover:border-[var(--plane-accent)]/50 hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <span>No labels applied</span>
          <span className="text-[var(--plane-accent-text)]">+ Add</span>
        </button>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {attachedLabels.map((label) => {
            const isBusy = busyLabelId === label.id;
            return (
              <span
                key={label.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--plane-text)]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: label.color }}
                  aria-hidden="true"
                />
                <span>{label.name}</span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleLabel(label)}
                  aria-label={`Remove label ${label.name}`}
                  className="ml-0.5 rounded-full p-0.5 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:opacity-50"
                >
                  {isBusy ? (
                    <SpinnerIcon className="h-3 w-3" />
                  ) : (
                    <XIcon className="h-3 w-3" />
                  )}
                </button>
              </span>
            );
          })}
        </div>
      )}

      {pickerOpen && (
        <div className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-2.5">
          {workspaceLabelsError ? (
            <ErrorBanner
              compact
              message={workspaceLabelsError}
              onRetry={onRetryWorkspaceLabels}
            />
          ) : workspaceLabelsLoading ? (
            <div className="flex items-center gap-2 py-3 text-xs text-[var(--plane-text-muted)]">
              <SpinnerIcon className="h-3.5 w-3.5" />
              Loading workspace labels...
            </div>
          ) : (
            <>
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter labels..."
                  className="w-full rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </div>

              <div className="mt-2 max-h-44 space-y-0.5 overflow-y-auto">
                {filteredLabels.length === 0 ? (
                  <p className="px-2 py-2.5 text-center text-xs text-[var(--plane-text-muted)]">
                    {workspaceLabels.length === 0
                      ? "No workspace labels yet."
                      : "No matching labels found."}
                  </p>
                ) : (
                  filteredLabels.map((label) => {
                    const selected = attachedIds.has(label.id);
                    const isBusy = busyLabelId === label.id;
                    return (
                      <button
                        key={label.id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleLabel(label)}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-[var(--plane-hover)] disabled:opacity-60"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: label.color }}
                          />
                          <span className="truncate font-medium text-[var(--plane-text)]">
                            {label.name}
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 text-[var(--plane-accent-text)]">
                          {isBusy ? (
                            <SpinnerIcon className="h-3.5 w-3.5" />
                          ) : selected ? (
                            <CheckIcon className="h-3.5 w-3.5" />
                          ) : null}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="mt-2 border-t border-[var(--plane-border)] pt-2">
                {!creating ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCreating(true);
                      if (search.trim()) setNewName(search.trim());
                    }}
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-accent-soft)]"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    Create new label
                  </button>
                ) : (
                  <form onSubmit={handleCreateLabel} className="space-y-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Label name (e.g. Security)"
                      maxLength={64}
                      autoFocus
                      className="w-full rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Short description (optional)"
                      maxLength={255}
                      className="w-full rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {LABEL_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setNewColor(preset)}
                          aria-label={`Select color ${preset}`}
                          className={`h-5 w-5 rounded-full transition ${
                            newColor === preset
                              ? "ring-2 ring-[var(--plane-accent)] ring-offset-2 ring-offset-[var(--plane-surface)]"
                              : "opacity-80 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: preset }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCreating(false);
                          setError(null);
                        }}
                        className="rounded-md px-2 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submittingCreate}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 py-1 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
                      >
                        {submittingCreate && <SpinnerIcon className="h-3 w-3" />}
                        Create &amp; Attach
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
