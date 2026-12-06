"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import { formatShortDate, getInitials, STATUS_MAP } from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary } from "@/types/issue";

interface KanbanBoardViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onCreateInStatus: (status: IssueStatus) => void;
  onMutated: () => Promise<void>;
}

const BOARD_COLUMNS: IssueStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
];

export function KanbanBoardView({
  issues,
  onSelectIssue,
  onCreateInStatus,
  onMutated,
}: KanbanBoardViewProps) {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<IssueStatus | null>(null);
  const [optimisticStatus, setOptimisticStatus] = useState<
    Record<number, IssueStatus>
  >({});
  const [busyIds, setBusyIds] = useState<Record<number, boolean>>({});
  const [boardError, setBoardError] = useState<string | null>(null);
  const [showCanceled, setShowCanceled] = useState(false);

  const visibleColumns = useMemo<IssueStatus[]>(
    () => (showCanceled ? [...BOARD_COLUMNS, "canceled"] : BOARD_COLUMNS),
    [showCanceled],
  );

  const canceledCount = useMemo(
    () =>
      issues.filter(
        (item) => (optimisticStatus[item.id] ?? item.status) === "canceled",
      ).length,
    [issues, optimisticStatus],
  );

  const groupedByColumn = useMemo(() => {
    const map = new Map<IssueStatus, IssueSummary[]>();
    for (const status of visibleColumns) {
      map.set(status, []);
    }
    for (const item of issues) {
      const effectiveStatus = optimisticStatus[item.id] ?? item.status;
      map.get(effectiveStatus)?.push(item);
    }
    return visibleColumns.map((status) => ({
      status,
      items: map.get(status) ?? [],
    }));
  }, [issues, optimisticStatus, visibleColumns]);

  async function moveIssueToStatus(
    issue: IssueSummary,
    targetStatus: IssueStatus,
  ) {
    const currentStatus = optimisticStatus[issue.id] ?? issue.status;
    if (currentStatus === targetStatus || busyIds[issue.id]) return;

    setBoardError(null);
    setOptimisticStatus((prev) => ({ ...prev, [issue.id]: targetStatus }));
    setBusyIds((prev) => ({ ...prev, [issue.id]: true }));

    try {
      await issuesApi.update(issue.id, { status: targetStatus });
      await onMutated();
      setOptimisticStatus((prev) => {
        const next = { ...prev };
        delete next[issue.id];
        return next;
      });
    } catch (err) {
      setOptimisticStatus((prev) => {
        const next = { ...prev };
        delete next[issue.id];
        return next;
      });
      setBoardError(
        `Could not move ${issue.key} to ${STATUS_MAP[targetStatus].label}: ${getErrorMessage(err)}`,
      );
    } finally {
      setBusyIds((prev) => {
        const next = { ...prev };
        delete next[issue.id];
        return next;
      });
    }
  }

  function handleDrop(e: React.DragEvent, targetStatus: IssueStatus) {
    e.preventDefault();
    setDragOverStatus(null);
    const rawId = e.dataTransfer.getData("text/plain");
    const parsedId = Number(rawId || draggingId);
    setDraggingId(null);

    if (!parsedId || Number.isNaN(parsedId)) return;
    const issue = issues.find((item) => item.id === parsedId);
    if (!issue) return;

    void moveIssueToStatus(issue, targetStatus);
  }

  return (
    <div className="animate-fade-up flex h-full flex-col overflow-hidden">
      {/* Compact board toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2 text-xs text-[var(--plane-text-secondary)]">
        <span className="flex items-center gap-2">
          <span>Drag cards across columns to update workflow state</span>
          <span className="hidden text-[var(--plane-text-muted)] sm:inline">
            · Click any card to inspect details
          </span>
        </span>
        <button
          type="button"
          onClick={() => setShowCanceled((prev) => !prev)}
          className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${
            showCanceled
              ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
              : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
          }`}
        >
          {showCanceled ? "Hide Canceled" : `Canceled (${canceledCount})`}
        </button>
      </div>

      {boardError && (
        <div className="shrink-0 px-4 pt-3">
          <ErrorBanner
            compact
            message={boardError}
            onDismiss={() => setBoardError(null)}
          />
        </div>
      )}

      {/* Horizontal Columns Container */}
      <div className="flex min-h-0 flex-1 gap-3.5 overflow-x-auto p-4">
        {groupedByColumn.map((group, colIndex) => {
          const meta = STATUS_MAP[group.status];
          const isDropTarget = dragOverStatus === group.status;
          const totalEstimate = group.items.reduce(
            (sum, i) => sum + (i.estimate ?? 0),
            0,
          );
          const prevColumn = colIndex > 0 ? visibleColumns[colIndex - 1] : null;
          const nextColumn =
            colIndex < visibleColumns.length - 1
              ? visibleColumns[colIndex + 1]
              : null;

          return (
            <div
              key={group.status}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverStatus !== group.status) {
                  setDragOverStatus(group.status);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverStatus((curr) =>
                    curr === group.status ? null : curr,
                  );
                }
              }}
              onDrop={(e) => handleDrop(e, group.status)}
              className={`flex w-[308px] shrink-0 flex-col rounded-xl border transition duration-150 ${
                isDropTarget
                  ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] ring-2 ring-[var(--plane-accent)]/35"
                  : "border-[var(--plane-border)] bg-[var(--plane-sidebar)]"
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-[13px] font-semibold text-[var(--plane-text)]">
                  <StatusIcon status={group.status} className="h-4 w-4" />
                  <span className="truncate">{meta.label}</span>
                  <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                    {group.items.length}
                  </span>
                  {totalEstimate > 0 && (
                    <span
                      title="Total story points"
                      className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]"
                    >
                      {totalEstimate}pt
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onCreateInStatus(group.status)}
                  aria-label={`Add work item to ${meta.label}`}
                  className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
              </div>

              {/* Cards Stack */}
              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
                {group.items.length === 0 ? (
                  <div
                    className={`flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center text-xs transition ${
                      isDropTarget
                        ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] text-[var(--plane-text-muted)]"
                    }`}
                  >
                    {isDropTarget
                      ? `Drop to move to ${meta.label}`
                      : "No work items"}
                  </div>
                ) : (
                  group.items.map((item) => {
                    const isDragging = draggingId === item.id;
                    const isBusy = Boolean(busyIds[item.id]);

                    return (
                      <div
                        key={item.id}
                        draggable={!isBusy}
                        onDragStart={(e) => {
                          setDraggingId(item.id);
                          e.dataTransfer.setData("text/plain", String(item.id));
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverStatus(null);
                        }}
                        className={`group relative rounded-lg border bg-[var(--plane-surface)] p-3.5 transition duration-150 ${
                          isDragging
                            ? "scale-[0.98] border-[var(--plane-accent)] opacity-50"
                            : "border-[var(--plane-border)] hover:border-[var(--plane-accent)]/50 hover:shadow-sm"
                        } ${isBusy ? "pointer-events-none opacity-75" : "cursor-grab active:cursor-grabbing"}`}
                      >
                        {/* Top row: key + quick move arrows + priority */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] font-medium text-[var(--plane-text-muted)]">
                            {item.key}
                            {isBusy && (
                              <SpinnerIcon className="h-3 w-3 text-[var(--plane-accent)]" />
                            )}
                          </span>

                          <div className="flex items-center gap-1">
                            {/* Accessible quick-move controls for keyboard & touch */}
                            <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                              {prevColumn && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void moveIssueToStatus(item, prevColumn);
                                  }}
                                  title={`Move to ${STATUS_MAP[prevColumn].label}`}
                                  aria-label={`Move ${item.key} to ${STATUS_MAP[prevColumn].label}`}
                                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                                >
                                  <ChevronLeftIcon className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {nextColumn && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void moveIssueToStatus(item, nextColumn);
                                  }}
                                  title={`Move to ${STATUS_MAP[nextColumn].label}`}
                                  aria-label={`Move ${item.key} to ${STATUS_MAP[nextColumn].label}`}
                                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                                >
                                  <ChevronRightIcon className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <PriorityIcon
                              priority={item.priority}
                              className="h-4 w-4"
                            />
                          </div>
                        </div>

                        {/* Clickable title */}
                        <button
                          type="button"
                          onClick={() => onSelectIssue(item.key)}
                          className="mt-1.5 block w-full text-left"
                        >
                          <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-[var(--plane-text)] transition group-hover:text-[var(--plane-accent-text)]">
                            {item.title}
                          </p>
                        </button>

                        {/* Labels */}
                        {item.labels.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {item.labels.slice(0, 3).map((label) => (
                              <span
                                key={label.id}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: label.color }}
                                />
                                {label.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Footer metadata: sub-issues, comments, due date, points, assignee */}
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-2.5">
                          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                            {item.sub_issues_count > 0 && (
                              <span
                                title="Sub-issues completed"
                                className="inline-flex items-center gap-1"
                              >
                                <SubIssueIcon className="h-3.5 w-3.5" />
                                {item.completed_sub_issues_count}/
                                {item.sub_issues_count}
                              </span>
                            )}
                            {item.comments_count > 0 && (
                              <span
                                title="Comments"
                                className="inline-flex items-center gap-1"
                              >
                                <CommentIcon className="h-3.5 w-3.5" />
                                {item.comments_count}
                              </span>
                            )}
                            {item.estimate !== null && (
                              <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]">
                                {item.estimate}pt
                              </span>
                            )}
                            {item.due_date && (
                              <span>{formatShortDate(item.due_date)}</span>
                            )}
                          </div>

                          {item.assignee ? (
                            <span
                              title={item.assignee.name}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]"
                            >
                              {getInitials(item.assignee.name)}
                            </span>
                          ) : (
                            <span
                              title="Unassigned"
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-[var(--plane-border-strong)] text-[10px] text-[var(--plane-text-muted)]"
                            >
                              —
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Column Footer quick add */}
              <div className="shrink-0 border-t border-[var(--plane-border)] p-2">
                <button
                  type="button"
                  onClick={() => onCreateInStatus(group.status)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Add work item
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
