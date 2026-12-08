"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon, XIcon } from "@/components/icons/IssueIcons";
import { InboxPreviewPane } from "@/components/inbox/InboxPreviewPane";
import { InboxQueuePane } from "@/components/inbox/InboxQueuePane";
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

  const onCountsChangeRef = useRef(onCountsChange);
  useEffect(() => {
    onCountsChangeRef.current = onCountsChange;
  }, [onCountsChange]);

  const queryKey = `${filter}|${sortBy}|${search.trim()}|${inboxRevision}`;
  const inboxLoading = loadedQueryKey !== queryKey;

  // Hydrate persisted display options safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(INBOX_DISPLAY_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<InboxDisplayOptions>;
          setDisplayOptions({ ...DEFAULT_INBOX_DISPLAY, ...parsed });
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

  const activeNotification = useMemo(
    () =>
      notifications.find((n) => n.id === selectedId) ??
      notifications[0] ??
      null,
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

  // Keyboard shortcuts: J/K navigate, I star, H snooze, U read, E archive
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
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
    activeNotification,
    busyAction,
    handleSelectNotification,
    handleToggleImportant,
    handleQuickSnooze,
    handleToggleRead,
    handleToggleArchive,
  ]);

  const isTrueInboxZero =
    !inboxLoading &&
    counts.all === 0 &&
    filter === "all" &&
    search.trim().length === 0;

  if (isTrueInboxZero) {
    return (
      <InboxZeroState
        filter={filter}
        hasSearch={false}
        archivedCount={counts.archived}
        onResetFilters={() => {
          setFilter("all");
          setSearch("");
        }}
        onOpenArchived={() => setFilter("archived")}
        onOpenWorkItems={onOpenWorkItems}
        onOpenCreate={onOpenCreate}
      />
    );
  }

  return (
    <div className="animate-fade-up relative flex h-full flex-col overflow-hidden">
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[380px_1fr] xl:grid-cols-[400px_1fr]">
        <InboxQueuePane
          notifications={notifications}
          counts={counts}
          loading={inboxLoading}
          filter={filter}
          sortBy={sortBy}
          search={search}
          displayOptions={displayOptions}
          activeId={activeNotification?.id ?? null}
          busyId={busyId}
          onFilterChange={setFilter}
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
          }}
        />

        {notifications.length === 0 && !inboxLoading ? (
          <InboxZeroState
            filter={filter}
            hasSearch={search.trim().length > 0}
            archivedCount={counts.archived}
            onResetFilters={() => {
              setFilter("all");
              setSearch("");
            }}
            onOpenArchived={() => setFilter("archived")}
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
