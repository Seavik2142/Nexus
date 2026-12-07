"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CommentIcon,
  IntakeIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  formatRelativeTime,
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_MAP,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssueDetail,
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  SubIssue,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

type OpenPropertyMenu =
  | "status"
  | "priority"
  | "assignee"
  | "estimate"
  | "labels"
  | null;

const ESTIMATE_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: "No estimate" },
  { value: 1, label: "1 pt" },
  { value: 2, label: "2 pts" },
  { value: 3, label: "3 pts" },
  { value: 5, label: "5 pts" },
  { value: 8, label: "8 pts" },
  { value: 13, label: "13 pts" },
];

interface InboxPreviewPaneProps {
  item: IssueSummary | null;
  detail: IssueDetail | null;
  detailLoading: boolean;
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  currentUserName: string | null;
  isUnread: boolean;
  busyAction: string | null;
  commentSubmitting: boolean;
  onPatch: (
    item: IssueSummary,
    payload: UpdateIssuePayload,
    actionKey: string,
    message: string,
  ) => Promise<void>;
  onToggleLabel: (
    item: IssueSummary,
    label: IssueLabel,
    attached: boolean,
  ) => Promise<void>;
  onToggleSubIssue: (sub: SubIssue) => Promise<void>;
  onSubmitComment: (item: IssueSummary, body: string) => Promise<boolean>;
  onToggleRead: (itemId: number) => void;
  onSelectIssue: (key: string) => void;
}

export function InboxPreviewPane({
  item,
  detail,
  detailLoading,
  users,
  workspaceLabels,
  currentUserId,
  currentUserName,
  isUnread,
  busyAction,
  commentSubmitting,
  onPatch,
  onToggleLabel,
  onToggleSubIssue,
  onSubmitComment,
  onToggleRead,
  onSelectIssue,
}: InboxPreviewPaneProps) {
  const [openMenu, setOpenMenu] = useState<OpenPropertyMenu>(null);
  const [commentBody, setCommentBody] = useState("");
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    function handleOutside(e: MouseEvent) {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null);
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [openMenu]);

  if (!item) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--plane-canvas)] p-8 text-center">
        <div className="space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]">
            <IntakeIcon className="h-5 w-5" />
          </div>
          <p className="text-[13.5px] font-medium text-[var(--plane-text)]">
            Select an item from Inbox
          </p>
          <p className="text-xs text-[var(--plane-text-muted)]">
            Review details, reply inline, or press{" "}
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
              A
            </kbd>{" "}
            to accept into sprint.
          </p>
        </div>
      </div>
    );
  }

  const matchedDetail = detail && detail.id === item.id ? detail : null;
  const activeLabels = matchedDetail?.labels ?? item.labels;
  const subIssues = matchedDetail?.sub_issues ?? [];
  const comments = matchedDetail?.comments ?? [];
  const subTotal =
    matchedDetail?.sub_issues_progress.total ?? item.sub_issues_count;
  const subDone =
    matchedDetail?.sub_issues_progress.completed ??
    item.completed_sub_issues_count;
  const subPercent = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;

  async function handleSendComment(e?: React.FormEvent) {
    e?.preventDefault();
    if (!item || !commentBody.trim() || commentSubmitting) return;
    const ok = await onSubmitComment(item, commentBody.trim());
    if (ok) {
      setCommentBody("");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
      {/* Top Triage Action Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] px-4 sm:px-5">
        {/* Left Breadcrumb */}
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span className="font-mono font-medium text-[var(--plane-text-secondary)]">
            {item.key}
          </span>
          <span className="text-[var(--plane-text-muted)] opacity-45">/</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--plane-text-secondary)]">
            <StatusIcon status={item.status} className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {STATUS_MAP[item.status].label}
            </span>
          </span>
          {isUnread && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--plane-accent-text)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--plane-accent)]" />
              Unread
            </span>
          )}
        </div>

        {/* Right Quick Triage Cluster */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              void onPatch(
                item,
                {
                  status: "todo",
                  ...(item.assignee_id === null && currentUserId !== null
                    ? { assignee_id: currentUserId }
                    : {}),
                },
                "accept",
                "accepted to Sprint.",
              )
            }
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white shadow-[0_1px_8px_rgba(63,118,255,0.3)] transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
          >
            {busyAction === "accept" ? (
              <SpinnerIcon className="h-3 w-3" />
            ) : (
              <CheckIcon className="h-3.5 w-3.5" />
            )}
            <span>Accept</span>
            <kbd className="hidden rounded bg-white/15 px-1 font-mono text-[10px] text-white/90 sm:inline">
              A
            </kbd>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              void onPatch(
                item,
                {
                  status: "in_progress",
                  ...(item.assignee_id === null && currentUserId !== null
                    ? { assignee_id: currentUserId }
                    : {}),
                },
                "start",
                "started (In Progress).",
              )
            }
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)] disabled:opacity-50"
          >
            {busyAction === "start" && <SpinnerIcon className="h-3 w-3" />}
            <span>Start</span>
          </button>

          {item.assignee_id === null && currentUserId !== null && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void onPatch(
                  item,
                  { assignee_id: currentUserId },
                  "claim",
                  "assigned to you.",
                )
              }
              className="hidden h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] disabled:opacity-50 md:inline-flex"
            >
              {busyAction === "claim" ? (
                <SpinnerIcon className="h-3 w-3" />
              ) : (
                <UserCheckIcon className="h-3.5 w-3.5" />
              )}
              <span>Claim</span>
            </button>
          )}

          <span
            aria-hidden="true"
            className="mx-0.5 hidden h-4 w-px bg-[var(--plane-border)] sm:inline-block"
          />

          <button
            type="button"
            onClick={() => onToggleRead(item.id)}
            title={isUnread ? "Mark as read (U)" : "Mark as unread (U)"}
            aria-label={isUnread ? "Mark as read" : "Mark as unread"}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isUnread
                  ? "border border-[var(--plane-text-muted)]"
                  : "bg-[var(--plane-accent)]"
              }`}
            />
            <span className="hidden sm:inline">
              {isUnread ? "Read" : "Unread"}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() =>
              void onPatch(
                item,
                { status: "canceled" },
                "decline",
                "declined and archived.",
              )
            }
            title="Decline & archive (E)"
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
          >
            {busyAction === "decline" ? (
              <SpinnerIcon className="h-3 w-3" />
            ) : (
              <XIcon className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Decline</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectIssue(item.key)}
            title="Open full detail panel"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
          >
            <span className="hidden md:inline">Open</span>
            <ChevronRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Two-Column Body: Issue Reading Canvas (Left) + Properties Rail (Right) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
        {/* Main Reading & Activity Canvas */}
        <div className="min-w-0 flex-1 xl:overflow-y-auto">
          <div className="mx-auto w-full max-w-2xl space-y-7 px-6 py-6 sm:px-8 sm:py-7">
            {/* Title & Reporter Line */}
            <header className="space-y-2.5">
              <h1 className="text-[21px] font-semibold leading-snug tracking-[-0.024em] text-[var(--plane-text)]">
                {item.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--plane-text-muted)]">
                {matchedDetail?.reporter && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text-secondary)]">
                      {getInitials(matchedDetail.reporter.name)}
                    </span>
                    <span>
                      Opened by{" "}
                      <strong className="font-medium text-[var(--plane-text-secondary)]">
                        {matchedDetail.reporter.name}
                      </strong>
                    </span>
                  </span>
                )}
                <span>Updated {formatRelativeTime(item.updated_at)}</span>
                {item.due_date && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--plane-text-secondary)]">
                    <CalendarIcon className="h-3 w-3 text-[var(--plane-text-muted)]" />
                    Due {formatShortDate(item.due_date)}
                  </span>
                )}
              </div>
            </header>

            {/* Live Description */}
            <section className="space-y-2">
              {detailLoading && !matchedDetail ? (
                <div className="space-y-2 py-1">
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                  <div className="h-3.5 w-3/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--plane-elevated)]" />
                </div>
              ) : matchedDetail?.description?.trim() ? (
                <div className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                  {matchedDetail.description}
                </div>
              ) : (
                <p className="text-[13px] italic text-[var(--plane-text-muted)]">
                  No description added yet.{" "}
                  <button
                    type="button"
                    onClick={() => onSelectIssue(item.key)}
                    className="not-italic font-medium text-[var(--plane-accent-text)] hover:underline"
                  >
                    Add context
                  </button>
                </p>
              )}
            </section>

            {/* Sub-issues Checklist (only when present) */}
            {subTotal > 0 && (
              <section className="space-y-3 border-t border-[var(--plane-border)] pt-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <SubIssueIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                    <h2 className="text-xs font-semibold tracking-[-0.01em] text-[var(--plane-text)]">
                      Sub-issues
                    </h2>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                      {subDone}/{subTotal}
                    </span>
                  </div>
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${subPercent}%` }}
                    />
                  </div>
                </div>

                {subIssues.length > 0 && (
                  <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                    {subIssues.map((sub) => {
                      const isDone = sub.status === "done";
                      return (
                        <div
                          key={sub.id}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs transition hover:bg-[var(--plane-hover)]"
                        >
                          <button
                            type="button"
                            onClick={() => void onToggleSubIssue(sub)}
                            title={isDone ? "Reopen sub-issue" : "Mark done"}
                            aria-label={`Toggle ${sub.key} completion`}
                            className="shrink-0 rounded p-0.5 transition hover:scale-105"
                          >
                            <StatusIcon
                              status={sub.status}
                              className="h-3.5 w-3.5"
                            />
                          </button>
                          <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                            {sub.key}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectIssue(sub.key)}
                            className={`min-w-0 flex-1 truncate text-left transition hover:text-[var(--plane-accent-text)] ${
                              isDone
                                ? "text-[var(--plane-text-muted)] line-through"
                                : "text-[var(--plane-text)]"
                            }`}
                          >
                            {sub.title}
                          </button>
                          {sub.assignee && (
                            <span
                              title={sub.assignee.name}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text-secondary)]"
                            >
                              {getInitials(sub.assignee.name)}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Activity & Inline Comment Thread */}
            <section className="space-y-4 border-t border-[var(--plane-border)] pt-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CommentIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                  <h2 className="text-xs font-semibold tracking-[-0.01em] text-[var(--plane-text)]">
                    Activity
                  </h2>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                    {matchedDetail ? comments.length : item.comments_count}
                  </span>
                </div>
              </div>

              {detailLoading && !matchedDetail ? (
                <div className="h-14 animate-pulse rounded-xl bg-[var(--plane-elevated)]" />
              ) : comments.length === 0 ? (
                <p className="text-xs text-[var(--plane-text-muted)]">
                  No comments yet. Leave a triage note or mention next steps
                  below.
                </p>
              ) : (
                <div className="space-y-3">
                  {comments.map((comment) => {
                    const author =
                      comment.author?.name ??
                      comment.author_name ??
                      "Team member";
                    return (
                      <div
                        key={comment.id}
                        className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                              {getInitials(author)}
                            </span>
                            <span className="text-xs font-medium text-[var(--plane-text)]">
                              {author}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                            {formatRelativeTime(comment.created_at)}
                          </span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap pl-7 text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                          {comment.body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Inline Comment Composer */}
              <form
                onSubmit={(e) => void handleSendComment(e)}
                className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] transition focus-within:border-[var(--plane-accent)]"
              >
                <textarea
                  rows={2}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void handleSendComment();
                    }
                  }}
                  placeholder={`Leave a comment as ${currentUserName ?? "you"}...`}
                  aria-label="Leave a comment"
                  className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                />
                <div className="flex items-center justify-between border-t border-[var(--plane-border)]/60 px-3 py-2">
                  <span className="text-[11px] text-[var(--plane-text-muted)]">
                    Press{" "}
                    <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                      ⌘↵
                    </kbd>{" "}
                    to send
                  </span>
                  <button
                    type="submit"
                    disabled={!commentBody.trim() || commentSubmitting}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
                  >
                    {commentSubmitting && <SpinnerIcon className="h-3 w-3" />}
                    Comment
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>

        {/* Sleek Properties Inspector Rail */}
        <aside
          ref={railRef}
          aria-label="Issue properties"
          className="shrink-0 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-5 xl:w-[252px] xl:overflow-y-auto xl:border-t-0 xl:border-l"
        >
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
            Properties
          </p>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-1">
            {/* Status Popover Control */}
            <div className="relative flex items-center justify-between gap-2">
              <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                Status
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "status" ? null : "status"))
                }
                className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
              >
                <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                <span className="truncate">
                  {STATUS_MAP[item.status].label}
                </span>
              </button>

              {openMenu === "status" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 right-0 z-40 w-48 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        if (s.value !== item.status) {
                          void onPatch(
                            item,
                            { status: s.value as IssueStatus },
                            "status",
                            `moved to ${s.label}.`,
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                        <span>{s.label}</span>
                      </span>
                      {item.status === s.value && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Priority Popover Control */}
            <div className="relative flex items-center justify-between gap-2">
              <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                Priority
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "priority" ? null : "priority",
                  )
                }
                className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
              >
                <PriorityIcon priority={item.priority} className="h-3.5 w-3.5" />
                <span className="truncate">
                  {PRIORITY_MAP[item.priority].label}
                </span>
              </button>

              {openMenu === "priority" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 right-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        if (p.value !== item.priority) {
                          void onPatch(
                            item,
                            { priority: p.value as IssuePriority },
                            "priority",
                            `priority set to ${p.label}.`,
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <PriorityIcon
                          priority={p.value}
                          className="h-3.5 w-3.5"
                        />
                        <span>{p.label}</span>
                      </span>
                      {item.priority === p.value && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Assignee Popover Control */}
            <div className="relative flex items-center justify-between gap-2">
              <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                Assignee
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "assignee" ? null : "assignee",
                  )
                }
                className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
              >
                {item.assignee ? (
                  <>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                      {getInitials(item.assignee.name)}
                    </span>
                    <span className="truncate">{item.assignee.name}</span>
                  </>
                ) : (
                  <>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-[var(--plane-border-strong)] text-[9.5px] text-[var(--plane-text-muted)]">
                      —
                    </span>
                    <span className="truncate text-[var(--plane-text-muted)]">
                      Unassigned
                    </span>
                  </>
                )}
              </button>

              {openMenu === "assignee" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 right-0 z-40 max-h-60 w-52 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      if (item.assignee_id !== null) {
                        void onPatch(
                          item,
                          { assignee_id: null },
                          "assignee",
                          "unassigned.",
                        );
                      }
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  >
                    <span>Unassigned</span>
                    {item.assignee_id === null && (
                      <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                  {users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        if (item.assignee_id !== u.id) {
                          void onPatch(
                            item,
                            { assignee_id: u.id },
                            "assignee",
                            `assigned to ${u.name}.`,
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold">
                          {getInitials(u.name)}
                        </span>
                        <span className="truncate">{u.name}</span>
                      </span>
                      {item.assignee_id === u.id && (
                        <CheckIcon className="h-3.5 w-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Due Date Control */}
            <div className="flex items-center justify-between gap-2">
              <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                Due date
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-1 rounded-lg px-1.5 transition hover:bg-[var(--plane-hover)]">
                <input
                  type="date"
                  value={item.due_date ?? ""}
                  disabled={busyAction !== null}
                  aria-label="Target due date"
                  onChange={(e) =>
                    void onPatch(
                      item,
                      { due_date: e.target.value || null },
                      "due_date",
                      e.target.value
                        ? `scheduled for ${formatShortDate(e.target.value)}.`
                        : "due date cleared.",
                    )
                  }
                  className="h-8 min-w-0 flex-1 bg-transparent px-0.5 font-mono text-xs text-[var(--plane-text)] focus:outline-none disabled:opacity-50"
                />
                {item.due_date && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void onPatch(
                        item,
                        { due_date: null },
                        "due_date",
                        "due date cleared.",
                      )
                    }
                    aria-label="Clear due date"
                    className="rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Estimate Popover Control */}
            <div className="relative flex items-center justify-between gap-2">
              <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                Estimate
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "estimate" ? null : "estimate",
                  )
                }
                className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
              >
                <span
                  className={
                    item.estimate !== null
                      ? "font-mono text-[var(--plane-text)]"
                      : "text-[var(--plane-text-muted)]"
                  }
                >
                  {item.estimate !== null
                    ? `${item.estimate} pts`
                    : "No estimate"}
                </span>
              </button>

              {openMenu === "estimate" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 right-0 z-40 w-40 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
                >
                  {ESTIMATE_OPTIONS.map((opt) => (
                    <button
                      key={String(opt.value)}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        if (opt.value !== item.estimate) {
                          void onPatch(
                            item,
                            { estimate: opt.value },
                            "estimate",
                            opt.value !== null
                              ? `estimate set to ${opt.label}.`
                              : "estimate cleared.",
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span>{opt.label}</span>
                      {item.estimate === opt.value && (
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Labels Section */}
          <div className="relative mt-5 border-t border-[var(--plane-border)] pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
                <TagIcon className="h-3 w-3" />
                Labels
              </span>
              {workspaceLabels.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenMenu((prev) => (prev === "labels" ? null : "labels"))
                  }
                  className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <PlusIcon className="h-3 w-3" />
                  Add
                </button>
              )}
            </div>

            {activeLabels.length === 0 ? (
              <p className="text-xs text-[var(--plane-text-muted)]">
                No labels
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {activeLabels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] py-0.5 pl-2 pr-1.5 text-[11.5px] text-[var(--plane-text)]"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: lbl.color }}
                    />
                    <span>{lbl.name}</span>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void onToggleLabel(item, lbl, true)}
                      aria-label={`Remove ${lbl.name} label`}
                      className="rounded-full p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                    >
                      <XIcon className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {openMenu === "labels" && workspaceLabels.length > 0 && (
              <div
                role="menu"
                className="animate-modal-in absolute top-11 right-0 z-40 max-h-56 w-52 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-[0_18px_48px_rgba(0,0,0,0.4)]"
              >
                {workspaceLabels.map((lbl) => {
                  const attached = activeLabels.some((a) => a.id === lbl.id);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={attached}
                      onClick={() => void onToggleLabel(item, lbl, attached)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: lbl.color }}
                        />
                        <span className="truncate">{lbl.name}</span>
                      </span>
                      {attached && (
                        <CheckIcon className="h-3.5 w-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
