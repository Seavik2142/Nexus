"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveBoxIcon,
  CheckIcon,
  PlusIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { InboxPreviewPane } from "@/components/inbox/InboxPreviewPane";
import {
  InboxQueuePane,
  WELCOME_NOTIFICATION_ID,
} from "@/components/inbox/InboxQueuePane";
import { InboxZeroState } from "@/components/inbox/InboxZeroState";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, inboxApi, issuesApi } from "@/lib/api";
import {
  buildSnoozePreset,
  DEFAULT_INBOX_DISPLAY,
  EMPTY_INBOX_COUNTS,
  type InboxDisplayOptions,
  isInboxItem,
} from "@/lib/inbox-utils";
import type {
  InboxCounts,
  InboxFilter,
  InboxNotification,
  InboxSort,
  UpdateInboxNotificationPayload,
} from "@/types/inbox";
import type {
  IssueDetail,
  IssueLabel,
  IssueSummary,
  SubIssue,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

export { isInboxItem };

const INBOX_DISPLAY_STORAGE_KEY = "nexus-inbox-display-v1";
const INBOX_WELCOME_STORAGE_KEY = "nexus-inbox-welcome-v1";

interface WelcomeState {
  dismissed: boolean;
  read: boolean;
}

interface InboxViewProps {
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  currentUserName: string | null;
  onSelectIssue: (key: string) => void;
  onOpenCreate: () => void;
  onOpenWorkItems: () => void;
  onMutated: () => Promise<void>;
  onCountsChange?: (counts: InboxCounts) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function InboxView({
  users,
  workspaceLabels,
  currentUserId,
  currentUserName,
  onSelectIssue,
  onOpenCreate,
  onOpenWorkItems,
  onMutated,
  onCountsChange,
}: InboxViewProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [sortBy, setSortBy] = useState<InboxSort>("recent");
  const [search, setSearch] = useState("");
  const [displayOptions, setDisplayOptions] = useState<InboxDisplayOptions>(
    DEFAULT_INBOX_DISPLAY,
  );

  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [counts, setCounts] = useState<InboxCounts>(EMPTY_INBOX_COUNTS);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [inboxRevision, setInboxRevision] = useState(0);

  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [detailFailedId, setDetailFailedId] = useState<number | null>(null);
  const [detailRevision, setDetailRevision] = useState(0);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [welcomeState, setWelcomeState] = useState<WelcomeState>({
    dismissed: false,
    read: true,
  });

  const onCountsChangeRef = useRef(onCountsChange);
  useEffect(() => {
    onCountsChangeRef.current = onCountsChange;
  }, [onCountsChange]);

  const queryKey = `${filter}|${sortBy}|${search.trim()}|${inboxRevision}`;
  const inboxLoading = loadedQueryKey !== queryKey;

  // Hydrate persisted display options & welcome card state safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(INBOX_DISPLAY_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<InboxDisplayOptions>;
          setDisplayOptions({ ...DEFAULT_INBOX_DISPLAY, ...parsed });
        }
        const savedWelcome = window.localStorage.getItem(
          INBOX_WELCOME_STORAGE_KEY,
        );
        if (savedWelcome) {
          const parsedWelcome = JSON.parse(savedWelcome) as Partial<WelcomeState>;
          setWelcomeState({
            dismissed: Boolean(parsedWelcome.dismissed),
            read: parsedWelcome.read !== false,
          });
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Fetch live notifications from Laravel /api/v1/inbox
  useEffect(() => {
    const controller = new AbortController();
    const currentKey = `${filter}|${sortBy}|${search.trim()}|${inboxRevision}`;

    inboxApi
      .list({ filter, sort: sortBy, search }, controller.signal)
      .then((res) => {
        setNotifications(res.data);
        setCounts(res.meta.counts);
        setLoadedQueryKey(currentKey);
        setError(null);
        onCountsChangeRef.current?.(res.meta.counts);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(getErrorMessage(err));
        setLoadedQueryKey(currentKey);
      });

    return () => controller.abort();
  }, [filter, sortBy, search, inboxRevision]);

  const handleDisplayOptionsChange = useCallback(
    (next: InboxDisplayOptions) => {
      setDisplayOptions(next);
      try {
        window.localStorage.setItem(
          INBOX_DISPLAY_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
    },
    [],
  );

  const updateWelcomeState = useCallback((next: WelcomeState) => {
    setWelcomeState(next);
    try {
      window.localStorage.setItem(
        INBOX_WELCOME_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSelectWelcome = useCallback(() => {
    setSelectedId(WELCOME_NOTIFICATION_ID);
    if (!welcomeState.read) {
      updateWelcomeState({ ...welcomeState, read: true });
    }
  }, [welcomeState, updateWelcomeState]);

  const handleDismissWelcome = useCallback(() => {
    updateWelcomeState({ dismissed: true, read: true });
    setSelectedId((prev) => (prev === WELCOME_NOTIFICATION_ID ? null : prev));
    setFeedback("Welcome notification archived.");
  }, [updateWelcomeState]);

  const activeNotification = useMemo(
    () =>
      selectedId !== null && selectedId !== WELCOME_NOTIFICATION_ID
        ? (notifications.find((n) => n.id === selectedId) ?? null)
        : null,
    [notifications, selectedId],
  );

  const activeIssueId = activeNotification?.issue?.id ?? null;
  const activeIssueKey = activeNotification?.issue?.key ?? null;

  // Fetch full IssueDetail for linked issue
  useEffect(() => {
    if (activeIssueId === null || !activeIssueKey) return;
    const controller = new AbortController();

    issuesApi
      .get(activeIssueKey, controller.signal)
      .then((data) => {
        setDetail(data);
        setDetailFailedId(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDetailFailedId(activeIssueId);
      });

    return () => controller.abort();
  }, [activeIssueId, activeIssueKey, detailRevision]);

  const detailLoading =
    activeIssueId !== null &&
    detail?.id !== activeIssueId &&
    detailFailedId !== activeIssueId;

  const updateNotification = useCallback(
    async (
      target: InboxNotification,
      payload: UpdateInboxNotificationPayload,
      actionKey: string,
      message: string | null,
    ) => {
      setError(null);
      setBusyAction(actionKey);
      setBusyId(target.id);
      try {
        const res = await inboxApi.update(target.id, payload);
        setCounts(res.meta.counts);
        onCountsChange?.(res.meta.counts);

        const removedFromCurrentView =
          (filter !== "archived" && res.data.is_archived) ||
          (filter === "archived" && !res.data.is_archived) ||
          (filter !== "snoozed" && res.data.is_snoozed) ||
          (filter === "snoozed" && !res.data.is_snoozed) ||
          (filter === "unread" && res.data.is_read) ||
          (filter === "important" && !res.data.is_important);

        setNotifications((prev) =>
          removedFromCurrentView
            ? prev.filter((item) => item.id !== target.id)
            : prev.map((item) => (item.id === target.id ? res.data : item)),
        );

        if (message) {
          setFeedback(message);
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyAction(null);
        setBusyId(null);
      }
    },
    [filter, onCountsChange],
  );

  const handleSelectNotification = useCallback(
    (item: InboxNotification) => {
      setSelectedId(item.id);
      if (!item.is_read) {
        void updateNotification(item, { is_read: true }, "read", null);
      }
    },
    [updateNotification],
  );

  const handleToggleRead = useCallback(
    (item: InboxNotification) => {
      const nextRead = !item.is_read;
      void updateNotification(
        item,
        { is_read: nextRead },
        "read",
        nextRead ? "Marked as read." : "Marked as unread.",
      );
    },
    [updateNotification],
  );

  const handleToggleImportant = useCallback(
    (item: InboxNotification) => {
      const nextStar = !item.is_important;
      void updateNotification(
        item,
        { is_important: nextStar },
        "important",
        nextStar ? "Marked as important." : "Removed important star.",
      );
    },
    [updateNotification],
  );

  const handleSnooze = useCallback(
    (item: InboxNotification, untilIso: string | null, label: string) => {
      void updateNotification(
        item,
        { snoozed_until: untilIso },
        "snooze",
        untilIso ? `Snoozed until ${label}.` : "Returned to Inbox.",
      );
    },
    [updateNotification],
  );

  const handleQuickSnooze = useCallback(
    (item: InboxNotification) => {
      if (item.is_snoozed) {
        handleSnooze(item, null, "now");
      } else {
        const preset = buildSnoozePreset("1h");
        handleSnooze(item, preset.iso, preset.label);
      }
    },
    [handleSnooze],
  );

  const handleToggleArchive = useCallback(
    (item: InboxNotification) => {
      const nextArchived = !item.is_archived;
      void updateNotification(
        item,
        { archived: nextArchived },
        "archive",
        nextArchived ? "Notification archived." : "Restored to Inbox.",
      );
    },
    [updateNotification],
  );

  const handleDeleteNotification = useCallback(
    async (item: InboxNotification) => {
      setError(null);
      setBusyAction("delete");
      setBusyId(item.id);
      try {
        await inboxApi.remove(item.id);
        setNotifications((prev) => prev.filter((n) => n.id !== item.id));
        setInboxRevision((r) => r + 1);
        setFeedback("Notification deleted.");
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyAction(null);
        setBusyId(null);
      }
    },
    [],
  );

  const handleMarkAllRead = useCallback(async () => {
    setError(null);
    setBusyAction("mark_all");
    try {
      const res = await inboxApi.markAllRead();
      setCounts(res.meta.counts);
      onCountsChange?.(res.meta.counts);
      setInboxRevision((r) => r + 1);
      setFeedback("All notifications marked as read.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }, [onCountsChange]);

  const handleArchiveRead = useCallback(async () => {
    setError(null);
    setBusyAction("archive_read");
    try {
      const res = await inboxApi.archiveRead();
      setCounts(res.meta.counts);
      onCountsChange?.(res.meta.counts);
      setInboxRevision((r) => r + 1);
      setFeedback("Archived all read notifications.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }, [onCountsChange]);

  const handlePatchIssue = useCallback(
    async (
      item: IssueSummary,
      payload: UpdateIssuePayload,
      actionKey: string,
      message: string,
    ) => {
      setError(null);
      setBusyAction(actionKey);
      try {
        const updated = await issuesApi.update(item.id, payload);
        setDetail((current) => (current?.id === item.id ? updated : current));
        setInboxRevision((r) => r + 1);
        setFeedback(`${item.key} ${message}`);
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyAction(null);
      }
    },
    [onMutated],
  );

  const handleToggleLabel = useCallback(
    async (item: IssueSummary, label: IssueLabel, attached: boolean) => {
      setError(null);
      setBusyAction("labels");
      try {
        const nextLabels = attached
          ? await issuesApi.detachLabel(item.id, label.id)
          : await issuesApi.attachLabel(item.id, label.id);
        setDetail((current) =>
          current?.id === item.id
            ? { ...current, labels: nextLabels }
            : current,
        );
        setInboxRevision((r) => r + 1);
        setFeedback(
          attached
            ? `Removed "${label.name}" from ${item.key}.`
            : `Added "${label.name}" to ${item.key}.`,
        );
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyAction(null);
      }
    },
    [onMutated],
  );

  const handleToggleSubIssue = useCallback(
    async (sub: SubIssue) => {
      const nextStatus = sub.status === "done" ? "todo" : "done";
      setError(null);
      try {
        await issuesApi.update(sub.id, { status: nextStatus });
        setDetailRevision((r) => r + 1);
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      }
    },
    [onMutated],
  );

  const handleSubmitComment = useCallback(
    async (item: IssueSummary, body: string): Promise<boolean> => {
      setError(null);
      setCommentSubmitting(true);
      try {
        const created = await issuesApi.createComment(item.id, {
          body,
          author_id: currentUserId,
          author_name: currentUserName ?? undefined,
        });
        setDetail((current) =>
          current?.id === item.id
            ? {
                ...current,
                comments: [...current.comments, created],
                comments_count: current.comments_count + 1,
              }
            : current,
        );
        setInboxRevision((r) => r + 1);
        setFeedback(`Reply posted on ${item.key}.`);
        await onMutated();
        return true;
      } catch (err) {
        setError(getErrorMessage(err));
        return false;
      } finally {
        setCommentSubmitting(false);
      }
    },
    [currentUserId, currentUserName, onMutated],
  );

  // Keyboard shortcuts: J/K navigate, I star, H snooze, U read, E archive, Esc clear selection
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      if (e.key === "Escape" && selectedId !== null) {
        e.preventDefault();
        setSelectedId(null);
        return;
      }

      if (notifications.length === 0) return;

      const key = e.key.toLowerCase();
      const currentIndex = activeNotification
        ? notifications.findIndex((n) => n.id === activeNotification.id)
        : -1;

      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const nextIndex =
          currentIndex < notifications.length - 1 ? currentIndex + 1 : 0;
        const nextItem = notifications[nextIndex];
        if (nextItem) handleSelectNotification(nextItem);
        return;
      }

      if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prevIndex =
          currentIndex > 0 ? currentIndex - 1 : notifications.length - 1;
        const prevItem = notifications[prevIndex];
        if (prevItem) handleSelectNotification(prevItem);
        return;
      }

      if (!activeNotification || busyAction !== null) return;

      if (key === "i") {
        e.preventDefault();
        handleToggleImportant(activeNotification);
      } else if (key === "h") {
        e.preventDefault();
        handleQuickSnooze(activeNotification);
      } else if (key === "u") {
        e.preventDefault();
        handleToggleRead(activeNotification);
      } else if (key === "e") {
        e.preventDefault();
        handleToggleArchive(activeNotification);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    notifications,
    selectedId,
    activeNotification,
    busyAction,
    handleSelectNotification,
    handleToggleImportant,
    handleQuickSnooze,
    handleToggleRead,
    handleToggleArchive,
  ]);

  const showWelcomeItem =
    !welcomeState.dismissed &&
    filter === "all" &&
    search.trim().length === 0;

  const isWelcomeOpen = selectedId === WELCOME_NOTIFICATION_ID && showWelcomeItem;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[var(--plane-canvas)]">
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[336px_1fr] xl:grid-cols-[364px_1fr]">
        <InboxQueuePane
          notifications={notifications}
          counts={counts}
          loading={inboxLoading}
          filter={filter}
          sortBy={sortBy}
          search={search}
          displayOptions={displayOptions}
          activeId={selectedId}
          busyId={busyId}
          showWelcomeItem={showWelcomeItem}
          welcomeUnread={!welcomeState.read}
          onSelectWelcome={handleSelectWelcome}
          onDismissWelcome={handleDismissWelcome}
          onFilterChange={(nextFilter) => {
            setFilter(nextFilter);
            setSelectedId(null);
          }}
          onSortChange={setSortBy}
          onSearchChange={setSearch}
          onDisplayOptionsChange={handleDisplayOptionsChange}
          onSelectNotification={handleSelectNotification}
          onToggleRead={handleToggleRead}
          onToggleImportant={handleToggleImportant}
          onQuickSnooze={handleQuickSnooze}
          onToggleArchive={handleToggleArchive}
          onMarkAllRead={() => void handleMarkAllRead()}
          onArchiveRead={() => void handleArchiveRead()}
          onResetFilters={() => {
            setFilter("all");
            setSearch("");
            setSelectedId(null);
          }}
        />

        {isWelcomeOpen ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
            <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-4 sm:px-5">
              <div className="flex items-center gap-2 text-xs text-[var(--plane-text-secondary)]">
                <span className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-text)] text-[var(--plane-canvas)]">
                  <NexusLogo className="size-3" />
                </span>
                <span className="font-medium text-[var(--plane-text)]">
                  Welcome to Nexus
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissWelcome}
                className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <ArchiveBoxIcon className="size-3.5" />
                <span>Archive</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-10 sm:px-10">
              <div className="mx-auto max-w-xl space-y-6">
                <div className="flex items-center gap-3.5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--plane-text)] text-[var(--plane-canvas)]">
                    <NexusLogo className="size-6" />
                  </span>
                  <div>
                    <h2 className="text-balance text-lg font-semibold text-[var(--plane-text)]">
                      Welcome to Nexus
                    </h2>
                    <p className="text-xs text-[var(--plane-text-muted)]">
                      Your central stream for mentions, comments, assignments,
                      and issue updates
                    </p>
                  </div>
                </div>

                <p className="text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                  Every time a teammate mentions you, assigns an issue, or
                  replies on a thread you follow, it lands cleanly in your
                  Inbox. Triage directly from the preview pane without losing
                  context.
                </p>

                <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4">
                  <p className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
                    Fast keyboard triage
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                    {[
                      { keys: "J / K", label: "Next / previous" },
                      { keys: "I", label: "Star important" },
                      { keys: "H", label: "Snooze 1 hour" },
                      { keys: "U", label: "Mark read / unread" },
                      { keys: "E", label: "Archive item" },
                      { keys: "Esc", label: "Clear selection" },
                    ].map((sc) => (
                      <div
                        key={sc.keys}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-2"
                      >
                        <span className="text-[var(--plane-text-secondary)]">
                          {sc.label}
                        </span>
                        <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--plane-text)]">
                          {sc.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenCreate}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-[var(--plane-accent)] px-4 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                  >
                    <PlusIcon className="size-3.5" />
                    <span>Create issue</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenWorkItems}
                    className="inline-flex h-8.5 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-4 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
                  >
                    Browse issues
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : notifications.length === 0 &&
          !inboxLoading &&
          (filter !== "all" || search.trim().length > 0) ? (
          <InboxZeroState
            filter={filter}
            hasSearch={search.trim().length > 0}
            archivedCount={counts.archived}
            onResetFilters={() => {
              setFilter("all");
              setSearch("");
              setSelectedId(null);
            }}
            onOpenArchived={() => {
              setFilter("archived");
              setSelectedId(null);
            }}
            onOpenWorkItems={onOpenWorkItems}
            onOpenCreate={onOpenCreate}
          />
        ) : (
          <InboxPreviewPane
            key={activeNotification?.id ?? "empty"}
            notification={activeNotification}
            detail={detail}
            detailLoading={detailLoading}
            users={users}
            workspaceLabels={workspaceLabels}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            busyAction={busyAction}
            commentSubmitting={commentSubmitting}
            onToggleRead={handleToggleRead}
            onToggleImportant={handleToggleImportant}
            onSnooze={handleSnooze}
            onToggleArchive={handleToggleArchive}
            onDeleteNotification={(item) => void handleDeleteNotification(item)}
            onPatchIssue={handlePatchIssue}
            onToggleLabel={handleToggleLabel}
            onToggleSubIssue={handleToggleSubIssue}
            onSubmitComment={handleSubmitComment}
            onSelectIssue={onSelectIssue}
            onOpenWorkItems={onOpenWorkItems}
          />
        )}
      </div>

      {/* Floating Feedback Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up pointer-events-auto fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 py-2 text-xs font-medium text-[var(--plane-text)] shadow-xl"
        >
          <span className="flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <CheckIcon className="h-3 w-3" />
          </span>
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
