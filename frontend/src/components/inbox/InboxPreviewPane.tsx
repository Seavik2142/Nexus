"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveBoxIcon,
  AtSignIcon,
  BellActivityIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockSnoozeIcon,
  CommentIcon,
  IntakeIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StarIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
  TrashIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  buildSnoozePreset,
  formatSnoozeUntil,
  INBOX_TYPE_META,
  type SnoozePreset,
} from "@/lib/inbox-utils";
import {
  formatRelativeTime,
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_MAP,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type { InboxNotification, InboxNotificationType } from "@/types/inbox";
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
  | "snooze"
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

const SNOOZE_PRESETS: Array<{ id: SnoozePreset; label: string; hint: string }> =
  [
    { id: "1h", label: "In 1 hour", hint: "+1h" },
    { id: "later_today", label: "Later today", hint: "+4h" },
    { id: "tomorrow", label: "Tomorrow morning", hint: "9:00 AM" },
    { id: "next_week", label: "Next week", hint: "+7d" },
  ];

interface InboxPreviewPaneProps {
  notification: InboxNotification | null;
  detail: IssueDetail | null;
  detailLoading: boolean;
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  currentUserName: string | null;
  busyAction: string | null;
  commentSubmitting: boolean;
  onToggleRead: (notification: InboxNotification) => void;
  onToggleImportant: (notification: InboxNotification) => void;
  onSnooze: (
    notification: InboxNotification,
    untilIso: string | null,
    label: string,
  ) => void;
  onToggleArchive: (notification: InboxNotification) => void;
  onDeleteNotification: (notification: InboxNotification) => void;
  onPatchIssue: (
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
  onSelectIssue: (key: string) => void;
  onOpenWorkItems: () => void;
}

function TypeHeaderIcon({ type }: { type: InboxNotificationType }) {
  switch (type) {
    case "mention":
      return <AtSignIcon className="h-3 w-3" />;
    case "comment":
      return <CommentIcon className="h-3 w-3" />;
    case "assignment":
      return <UserCheckIcon className="h-3 w-3" />;
    case "activity":
      return <BellActivityIcon className="h-3 w-3" />;
  }
}

/** Highlight @mentions cleanly inside comments & excerpts */
function renderHighlightedText(text: string) {
  const parts = text.split(/(@[A-Za-z0-9._-]+(?:\s[A-Z][a-z]+)?)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={idx}
          className="rounded bg-[var(--plane-accent-soft)] px-1 py-0.5 font-medium text-[var(--plane-accent-text)]"
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function InboxPreviewPane({
  notification,
  detail,
  detailLoading,
  users,
  workspaceLabels,
  currentUserId,
  currentUserName,
  busyAction,
  commentSubmitting,
  onToggleRead,
  onToggleImportant,
  onSnooze,
  onToggleArchive,
  onDeleteNotification,
  onPatchIssue,
  onToggleLabel,
  onToggleSubIssue,
  onSubmitComment,
  onSelectIssue,
  onOpenWorkItems,
}: InboxPreviewPaneProps) {
  const [openMenu, setOpenMenu] = useState<OpenPropertyMenu>(null);
  const [commentBody, setCommentBody] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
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

  // Detect active trailing @mention query in composer for live teammate autocomplete
  const mentionMatch = useMemo(() => {
    const match = commentBody.match(/(?:^|\s)@([A-Za-z0-9._-]{0,24})$/);
    return match ? match[1] : null;
  }, [commentBody]);

  const mentionSuggestions = useMemo(() => {
    if (mentionMatch === null) return [];
    const q = mentionMatch.toLowerCase();
    return users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [mentionMatch, users]);

  if (!notification) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--plane-canvas)] p-8 text-center">
        <div className="space-y-2">
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]">
            <IntakeIcon className="h-5 w-5" />
          </div>
          <p className="text-[13.5px] font-medium text-[var(--plane-text)]">
            Select a notification
          </p>
          <p className="max-w-xs text-pretty text-xs text-[var(--plane-text-muted)]">
            Review mentions, reply to comments, update assignments, or press{" "}
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
              E
            </kbd>{" "}
            to archive.
          </p>
        </div>
      </div>
    );
  }

  const issue = notification.issue;
  const matchedDetail =
    issue && detail && detail.id === issue.id ? detail : null;
  const activeLabels = matchedDetail?.labels ?? issue?.labels ?? [];
  const subIssues = matchedDetail?.sub_issues ?? [];
  const comments = matchedDetail?.comments ?? [];
  const subTotal =
    matchedDetail?.sub_issues_progress.total ?? issue?.sub_issues_count ?? 0;
  const subDone =
    matchedDetail?.sub_issues_progress.completed ??
    issue?.completed_sub_issues_count ??
    0;
  const subPercent = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;
  const typeMeta = INBOX_TYPE_META[notification.type];

  function insertMention(member: TeamMember) {
    setCommentBody((prev) =>
      prev.replace(/(^|\s)@[A-Za-z0-9._-]{0,24}$/, `$1@${member.name} `),
    );
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  }

  async function handleSendComment(e?: React.FormEvent) {
    e?.preventDefault();
    if (!issue || !commentBody.trim() || commentSubmitting) return;
    const ok = await onSubmitComment(issue, commentBody.trim());
    if (ok) {
      setCommentBody("");
    }
  }

  return (
    <div
      ref={containerRef}
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]"
    >
      {/* Top Notification & Issue Action Toolbar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-canvas)] px-4 sm:px-5">
        {/* Left Identity Breadcrumb */}
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${typeMeta.badgeClass}`}
          >
            <TypeHeaderIcon type={notification.type} />
            <span>{typeMeta.label}</span>
          </span>

          {issue && (
            <>
              <span className="font-mono font-medium text-[var(--plane-text-secondary)]">
                {issue.key}
              </span>
              <span className="hidden text-[var(--plane-text-muted)] opacity-45 sm:inline">
                /
              </span>
              <span className="hidden items-center gap-1.5 text-[var(--plane-text-secondary)] sm:inline-flex">
                <StatusIcon status={issue.status} className="h-3.5 w-3.5" />
                <span>{STATUS_MAP[issue.status].label}</span>
              </span>
            </>
          )}

          {!notification.is_read && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--plane-accent-text)]">
              <span className="size-1.5 rounded-full bg-[var(--plane-accent)]" />
              Unread
            </span>
          )}
        </div>

        {/* Right Notification Actions */}
        <div className="flex shrink-0 items-center gap-1">
          {/* Star / Important */}
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onToggleImportant(notification)}
            title={
              notification.is_important
                ? "Remove important star (I)"
                : "Mark important (I)"
            }
            aria-label={
              notification.is_important
                ? "Remove important star"
                : "Mark notification important"
            }
            className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition disabled:opacity-50 ${
              notification.is_important
                ? "bg-amber-500/15 text-amber-500"
                : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-amber-500"
            }`}
          >
            <StarIcon
              className="h-3.5 w-3.5"
              filled={notification.is_important}
            />
            <span className="hidden sm:inline">
              {notification.is_important ? "Starred" : "Star"}
            </span>
          </button>

          {/* Snooze Popover */}
          <div className="relative">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                setOpenMenu((prev) => (prev === "snooze" ? null : "snooze"))
              }
              aria-expanded={openMenu === "snooze"}
              aria-haspopup="menu"
              title="Snooze notification (H)"
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition disabled:opacity-50 ${
                notification.is_snoozed
                  ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                  : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <ClockSnoozeIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {notification.is_snoozed ? "Snoozed" : "Snooze"}
              </span>
            </button>

            {openMenu === "snooze" && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-52 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Remind me
                </p>
                {SNOOZE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      const target = buildSnoozePreset(preset.id);
                      onSnooze(notification, target.iso, target.label);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                  >
                    <span>{preset.label}</span>
                    <span className="font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                      {preset.hint}
                    </span>
                  </button>
                ))}
                {notification.is_snoozed && (
                  <>
                    <div className="my-1 border-t border-[var(--plane-border)]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onSnooze(notification, null, "unsnoozed");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      Unsnooze now
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Read / Unread */}
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onToggleRead(notification)}
            title={
              notification.is_read ? "Mark as unread (U)" : "Mark as read (U)"
            }
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:opacity-50"
          >
            <span
              className={`size-2 rounded-full ${
                notification.is_read
                  ? "bg-[var(--plane-accent)]"
                  : "border border-[var(--plane-text-muted)]"
              }`}
            />
            <span className="hidden md:inline">
              {notification.is_read ? "Unread" : "Read"}
            </span>
          </button>

          {/* Archive / Restore */}
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onToggleArchive(notification)}
            title={
              notification.is_archived
                ? "Restore to Inbox (E)"
                : "Archive notification (E)"
            }
            className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] disabled:opacity-50"
          >
            <ArchiveBoxIcon className="h-3.5 w-3.5" />
            <span className="hidden md:inline">
              {notification.is_archived ? "Restore" : "Archive"}
            </span>
          </button>

          {notification.is_archived && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onDeleteNotification(notification)}
              title="Delete permanently"
              aria-label="Delete notification permanently"
              className="inline-flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {issue && (
            <>
              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-4 w-px bg-[var(--plane-border)] sm:inline-block"
              />
              <button
                type="button"
                onClick={() => onSelectIssue(issue.key)}
                title="Open full issue detail"
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              >
                <span className="hidden md:inline">Full detail</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Content Body */}
      {!issue ? (
        <div className="flex flex-1 items-center justify-center p-8">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-xs font-semibold text-[var(--plane-text)]">
                {getInitials(notification.actor_name)}
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--plane-text)]">
                  {notification.title}
                </p>
                <p className="text-xs text-[var(--plane-text-muted)]">
                  {notification.actor_name} ·{" "}
                  {formatRelativeTime(notification.created_at)}
                </p>
              </div>
            </div>
            {notification.body && (
              <p className="mt-4 text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                {renderHighlightedText(notification.body)}
              </p>
            )}
            <div className="mt-5">
              <button
                type="button"
                onClick={onOpenWorkItems}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                Explore workspace issues
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
          {/* Left Column: Notification Context + Issue Reading Canvas + Comments */}
          <div className="min-w-0 flex-1 xl:overflow-y-auto">
            <div className="mx-auto w-full max-w-2xl space-y-6 px-6 py-5 sm:px-8 sm:py-6">
              {/* Notification Event Context Strip */}
              <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[10.5px] font-semibold text-[var(--plane-text)]">
                      {getInitials(notification.actor_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] text-[var(--plane-text)]">
                        <strong className="font-semibold">
                          {notification.actor_name}
                        </strong>{" "}
                        <span className="text-[var(--plane-text-secondary)]">
                          {notification.title}
                        </span>
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--plane-text-muted)]">
                        <span>
                          {formatRelativeTime(notification.created_at)}
                        </span>
                        {notification.is_snoozed &&
                          notification.snoozed_until && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--plane-accent-soft)] px-2 py-0.5 font-medium text-[var(--plane-accent-text)]">
                              <ClockSnoozeIcon className="h-3 w-3" />
                              Snoozed until{" "}
                              {formatSnoozeUntil(notification.snoozed_until)}
                            </span>
                          )}
                      </div>
                    </div>
                  </div>

                  {/* Smart Contextual One-Click Issue Action */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {issue.status === "in_review" ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void onPatchIssue(
                            issue,
                            { status: "done" },
                            "approve",
                            "approved and marked Done.",
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {busyAction === "approve" ? (
                          <SpinnerIcon className="h-3 w-3" />
                        ) : (
                          <CheckIcon className="h-3.5 w-3.5" />
                        )}
                        Approve review
                      </button>
                    ) : issue.status === "backlog" ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void onPatchIssue(
                            issue,
                            {
                              status: "todo",
                              ...(issue.assignee_id === null &&
                              currentUserId !== null
                                ? { assignee_id: currentUserId }
                                : {}),
                            },
                            "accept",
                            "accepted to Sprint.",
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
                      >
                        {busyAction === "accept" ? (
                          <SpinnerIcon className="h-3 w-3" />
                        ) : (
                          <CheckIcon className="h-3.5 w-3.5" />
                        )}
                        Accept to Sprint
                      </button>
                    ) : issue.assignee_id === null &&
                      currentUserId !== null ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void onPatchIssue(
                            issue,
                            { assignee_id: currentUserId },
                            "claim",
                            "assigned to you.",
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
                      >
                        <UserCheckIcon className="h-3.5 w-3.5" />
                        Assign to me
                      </button>
                    ) : null}
                  </div>
                </div>

                {notification.body && (
                  <p className="mt-2.5 whitespace-pre-wrap border-l-2 border-[var(--plane-accent)]/50 pl-3 text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                    {renderHighlightedText(notification.body)}
                  </p>
                )}
              </div>

              {/* Issue Title & Reporter */}
              <header className="space-y-2">
                <h1 className="text-balance text-[20px] font-semibold leading-snug text-[var(--plane-text)]">
                  {issue.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--plane-text-muted)]">
                  {matchedDetail?.reporter && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="flex size-4 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text-secondary)]">
                        {getInitials(matchedDetail.reporter.name)}
                      </span>
                      <span>
                        Reported by{" "}
                        <strong className="font-medium text-[var(--plane-text-secondary)]">
                          {matchedDetail.reporter.name}
                        </strong>
                      </span>
                    </span>
                  )}
                  <span>Updated {formatRelativeTime(issue.updated_at)}</span>
                  {issue.due_date && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                      <CalendarIcon className="h-3 w-3 text-[var(--plane-text-muted)]" />
                      Due {formatShortDate(issue.due_date)}
                    </span>
                  )}
                </div>
              </header>

              {/* Live Issue Description */}
              <section>
                {detailLoading && !matchedDetail ? (
                  <div className="space-y-2 py-1">
                    <div className="h-3.5 w-4/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                    <div className="h-3.5 w-3/5 animate-pulse rounded bg-[var(--plane-elevated)]" />
                  </div>
                ) : matchedDetail?.description?.trim() ? (
                  <div className="whitespace-pre-wrap text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                    {renderHighlightedText(matchedDetail.description)}
                  </div>
                ) : (
                  <p className="text-[13px] italic text-[var(--plane-text-muted)]">
                    No description added yet.{" "}
                    <button
                      type="button"
                      onClick={() => onSelectIssue(issue.key)}
                      className="not-italic font-medium text-[var(--plane-accent-text)] hover:underline"
                    >
                      Add description
                    </button>
                  </p>
                )}
              </section>

              {/* Interactive Sub-issues */}
              {subTotal > 0 && (
                <section className="space-y-3 border-t border-[var(--plane-border)] pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <SubIssueIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                      <h2 className="text-xs font-semibold text-[var(--plane-text)]">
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
                              aria-label={`Toggle ${sub.key} status`}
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
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text-secondary)]"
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

              {/* Comments & @Mention Reply Composer */}
              <section className="space-y-4 border-t border-[var(--plane-border)] pt-5">
                <div className="flex items-center gap-2">
                  <CommentIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                  <h2 className="text-xs font-semibold text-[var(--plane-text)]">
                    Comments &amp; Discussion
                  </h2>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                    {matchedDetail ? comments.length : issue.comments_count}
                  </span>
                </div>

                {detailLoading && !matchedDetail ? (
                  <div className="h-14 animate-pulse rounded-xl bg-[var(--plane-elevated)]" />
                ) : comments.length === 0 ? (
                  <p className="text-xs text-[var(--plane-text-muted)]">
                    No comments yet. Reply below and type{" "}
                    <span className="font-mono text-[var(--plane-accent-text)]">
                      @
                    </span>{" "}
                    to mention a teammate.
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
                              <span className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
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
                          <p className="mt-2 whitespace-pre-wrap pl-7 text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                            {renderHighlightedText(comment.body)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Reply Composer with Live @Mention Autocomplete */}
                <div className="relative">
                  {mentionSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Mention teammate"
                      className="animate-modal-in absolute bottom-full left-0 z-30 mb-1.5 w-64 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                    >
                      <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                        Mention teammate
                      </p>
                      {mentionSuggestions.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertMention(member);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                        >
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                            {getInitials(member.name)}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {member.name}
                          </span>
                          <span className="truncate text-[10.5px] text-[var(--plane-text-muted)]">
                            @{member.name.split(" ")[0].toLowerCase()}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handleSendComment(e)}
                    className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] transition focus-within:border-[var(--plane-accent)]"
                  >
                    <textarea
                      ref={textareaRef}
                      rows={2}
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          void handleSendComment();
                        }
                      }}
                      placeholder={`Reply as ${currentUserName ?? "you"}... Type @ to mention a teammate`}
                      aria-label="Reply to issue"
                      className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                    />
                    <div className="flex items-center justify-between border-t border-[var(--plane-border)]/60 px-3 py-2">
                      <div className="flex items-center gap-2 text-[11px] text-[var(--plane-text-muted)]">
                        <button
                          type="button"
                          onClick={() => {
                            setCommentBody((prev) =>
                              prev.endsWith(" ") || prev === ""
                                ? `${prev}@`
                                : `${prev} @`,
                            );
                            window.setTimeout(
                              () => textareaRef.current?.focus(),
                              0,
                            );
                          }}
                          title="Insert @mention"
                          aria-label="Insert teammate mention"
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                        >
                          <AtSignIcon className="h-3 w-3" />
                          <span>Mention</span>
                        </button>
                        <span className="hidden sm:inline">
                          Press{" "}
                          <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                            ⌘↵
                          </kbd>{" "}
                          to send
                        </span>
                      </div>
                      <button
                        type="submit"
                        disabled={!commentBody.trim() || commentSubmitting}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
                      >
                        {commentSubmitting && (
                          <SpinnerIcon className="h-3 w-3" />
                        )}
                        Reply
                      </button>
                    </div>
                  </form>
                </div>
              </section>
            </div>
          </div>

          {/* Right Column: Linear-Style Properties Inspector Rail */}
          <aside
            aria-label="Issue properties"
            className="shrink-0 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-5 xl:w-[252px] xl:overflow-y-auto xl:border-t-0 xl:border-l"
          >
            <p className="mb-3 text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
              Properties
            </p>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-1">
              {/* Status */}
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
                  <StatusIcon status={issue.status} className="h-3.5 w-3.5" />
                  <span className="truncate">
                    {STATUS_MAP[issue.status].label}
                  </span>
                </button>

                {openMenu === "status" && (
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
                          setOpenMenu(null);
                          if (s.value !== issue.status) {
                            void onPatchIssue(
                              issue,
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
                  disabled={busyAction !== null}
                  onClick={() =>
                    setOpenMenu((prev) =>
                      prev === "priority" ? null : "priority",
                    )
                  }
                  className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)] disabled:opacity-50"
                >
                  <PriorityIcon
                    priority={issue.priority}
                    className="h-3.5 w-3.5"
                  />
                  <span className="truncate">
                    {PRIORITY_MAP[issue.priority].label}
                  </span>
                </button>

                {openMenu === "priority" && (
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
                          setOpenMenu(null);
                          if (p.value !== issue.priority) {
                            void onPatchIssue(
                              issue,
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
                  disabled={busyAction !== null}
                  onClick={() =>
                    setOpenMenu((prev) =>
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

                {openMenu === "assignee" && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-9 right-0 z-40 max-h-60 w-52 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        if (issue.assignee_id !== null) {
                          void onPatchIssue(
                            issue,
                            { assignee_id: null },
                            "assignee",
                            "unassigned.",
                          );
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
                          setOpenMenu(null);
                          if (issue.assignee_id !== u.id) {
                            void onPatchIssue(
                              issue,
                              { assignee_id: u.id },
                              "assignee",
                              `assigned to ${u.name}.`,
                            );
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

              {/* Due Date */}
              <div className="flex items-center justify-between gap-2">
                <span className="w-20 shrink-0 text-xs text-[var(--plane-text-muted)]">
                  Due date
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-1 rounded-lg px-1.5 transition hover:bg-[var(--plane-hover)]">
                  <input
                    type="date"
                    value={issue.due_date ?? ""}
                    disabled={busyAction !== null}
                    aria-label="Target due date"
                    onChange={(e) =>
                      void onPatchIssue(
                        issue,
                        { due_date: e.target.value || null },
                        "due_date",
                        e.target.value
                          ? `scheduled for ${formatShortDate(e.target.value)}.`
                          : "due date cleared.",
                      )
                    }
                    className="h-8 min-w-0 flex-1 bg-transparent px-0.5 font-mono text-xs tabular-nums text-[var(--plane-text)] focus:outline-none disabled:opacity-50"
                  />
                  {issue.due_date && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void onPatchIssue(
                          issue,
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

              {/* Estimate */}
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
                      issue.estimate !== null
                        ? "font-mono tabular-nums text-[var(--plane-text)]"
                        : "text-[var(--plane-text-muted)]"
                    }
                  >
                    {issue.estimate !== null
                      ? `${issue.estimate} pts`
                      : "No estimate"}
                  </span>
                </button>

                {openMenu === "estimate" && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-9 right-0 z-40 w-40 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                  >
                    {ESTIMATE_OPTIONS.map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenu(null);
                          if (opt.value !== issue.estimate) {
                            void onPatchIssue(
                              issue,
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
                        {issue.estimate === opt.value && (
                          <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Labels */}
            <div className="relative mt-5 border-t border-[var(--plane-border)] pt-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  <TagIcon className="h-3 w-3" />
                  Labels
                </span>
                {workspaceLabels.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu((prev) =>
                        prev === "labels" ? null : "labels",
                      )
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
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: lbl.color }}
                      />
                      <span>{lbl.name}</span>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void onToggleLabel(issue, lbl, true)}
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
                  className="animate-modal-in absolute top-11 right-0 z-40 max-h-56 w-52 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  {workspaceLabels.map((lbl) => {
                    const attached = activeLabels.some((a) => a.id === lbl.id);
                    return (
                      <button
                        key={lbl.id}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={attached}
                        onClick={() => void onToggleLabel(issue, lbl, attached)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <span
                            className="size-2 shrink-0 rounded-full"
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
      )}
    </div>
  );
}
