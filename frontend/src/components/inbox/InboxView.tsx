"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckIcon, XIcon } from "@/components/icons/IssueIcons";
import { InboxPreviewPane } from "@/components/inbox/InboxPreviewPane";
import { InboxQueuePane } from "@/components/inbox/InboxQueuePane";
import { InboxZeroState } from "@/components/inbox/InboxZeroState";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import {
  DEFAULT_INBOX_DISPLAY,
  filterAndSortInbox,
  getInboxCounts,
  type InboxDisplayOptions,
  type InboxFilter,
  type InboxSort,
  isInboxItem,
} from "@/lib/inbox-utils";
import type {
  IssueDetail,
  IssueLabel,
  IssueSummary,
  SubIssue,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

export { isInboxItem };

const INBOX_READ_STORAGE_KEY = "nexus-inbox-read-v1";
const INBOX_DISPLAY_STORAGE_KEY = "nexus-inbox-display-v1";

interface InboxViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  currentUserName: string | null;
  onSelectIssue: (key: string) => void;
  onOpenCreate: () => void;
  onOpenWorkItems: () => void;
  onMutated: () => Promise<void>;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function InboxView({
  issues,
  users,
  workspaceLabels,
  currentUserId,
  currentUserName,
  onSelectIssue,
  onOpenCreate,
  onOpenWorkItems,
  onMutated,
}: InboxViewProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [sortBy, setSortBy] = useState<InboxSort>("recent");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [readIds, setReadIds] = useState<Set<number>>(() => new Set());
  const [displayOptions, setDisplayOptions] = useState<InboxDisplayOptions>(
    DEFAULT_INBOX_DISPLAY,
  );

  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [detailFailedId, setDetailFailedId] = useState<number | null>(null);
  const [detailRevision, setDetailRevision] = useState(0);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Hydrate persisted read status & display preferences safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedRead = window.localStorage.getItem(INBOX_READ_STORAGE_KEY);
        if (savedRead) {
          const parsed = JSON.parse(savedRead) as unknown;
          if (Array.isArray(parsed)) {
            const validIds = parsed.filter(
              (n): n is number => typeof n === "number" && Number.isFinite(n),
            );
            setReadIds(new Set(validIds));
          }
        }
        const savedDisplay = window.localStorage.getItem(
          INBOX_DISPLAY_STORAGE_KEY,
        );
        if (savedDisplay) {
          const parsed = JSON.parse(
            savedDisplay,
          ) as Partial<InboxDisplayOptions>;
          setDisplayOptions({
            ...DEFAULT_INBOX_DISPLAY,
            ...parsed,
          });
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-dismiss transient success feedback
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const persistReadIds = useCallback((next: Set<number>) => {
    try {
      window.localStorage.setItem(
        INBOX_READ_STORAGE_KEY,
        JSON.stringify(Array.from(next)),
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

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

  const baseQueue = useMemo(() => issues.filter(isInboxItem), [issues]);

  const counts = useMemo(
    () => getInboxCounts(baseQueue, readIds),
    [baseQueue, readIds],
  );

  const visibleQueue = useMemo(
    () => filterAndSortInbox(baseQueue, { filter, sortBy, search, readIds }),
    [baseQueue, filter, sortBy, search, readIds],
  );

  const activeItem = useMemo(
    () =>
      visibleQueue.find((i) => i.id === selectedId) ?? visibleQueue[0] ?? null,
    [visibleQueue, selectedId],
  );

  const activeItemId = activeItem?.id ?? null;
  const activeItemKey = activeItem?.key ?? null;

  // Fetch full IssueDetail for active Inbox selection
  useEffect(() => {
    if (activeItemId === null || !activeItemKey) return;
    const controller = new AbortController();

    issuesApi
      .get(activeItemKey, controller.signal)
      .then((data) => {
        setDetail(data);
        setDetailFailedId(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDetailFailedId(activeItemId);
      });

    return () => controller.abort();
  }, [activeItemId, activeItemKey, detailRevision]);

  const detailLoading =
    activeItem !== null &&
    detail?.id !== activeItem.id &&
    detailFailedId !== activeItem.id;

  const markRead = useCallback(
    (itemId: number) => {
      setReadIds((prev) => {
        if (prev.has(itemId)) return prev;
        const next = new Set(prev);
        next.add(itemId);
        persistReadIds(next);
        return next;
      });
    },
    [persistReadIds],
  );

  const handleToggleRead = useCallback(
    (itemId: number) => {
      setReadIds((prev) => {
        const next = new Set(prev);
        if (next.has(itemId)) {
          next.delete(itemId);
        } else {
          next.add(itemId);
        }
        persistReadIds(next);
        return next;
      });
    },
    [persistReadIds],
  );

  const handleMarkAllRead = useCallback(() => {
    setReadIds((prev) => {
      const next = new Set(prev);
      for (const item of baseQueue) {
        next.add(item.id);
      }
      persistReadIds(next);
      return next;
    });
    setFeedback("All inbox notifications marked as read.");
  }, [baseQueue, persistReadIds]);

  const handleSelectItem = useCallback(
    (item: IssueSummary) => {
      setSelectedId(item.id);
      markRead(item.id);
    },
    [markRead],
  );

  const patchItem = useCallback(
    async (
      item: IssueSummary,
      payload: UpdateIssuePayload,
      actionKey: string,
      message: string,
    ) => {
      setError(null);
      setFeedback(null);
      setBusyAction(actionKey);
      setBusyItemId(item.id);
      try {
        const updated = await issuesApi.update(item.id, payload);
        setDetail((current) => (current?.id === item.id ? updated : current));
        setFeedback(`${item.key} ${message}`);
        await onMutated();
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setBusyAction(null);
        setBusyItemId(null);
      }
    },
    [onMutated],
  );

  const handleToggleLabel = useCallback(
    async (item: IssueSummary, label: IssueLabel, attached: boolean) => {
      setError(null);
      setBusyAction("labels");
      setBusyItemId(item.id);
      try {
        const nextLabels = attached
          ? await issuesApi.detachLabel(item.id, label.id)
          : await issuesApi.attachLabel(item.id, label.id);
        setDetail((current) =>
          current?.id === item.id ? { ...current, labels: nextLabels } : current,
        );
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
        setBusyItemId(null);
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
        setFeedback(`Comment posted on ${item.key}.`);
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

  const handleQuickAccept = useCallback(
    (item: IssueSummary) => {
      void patchItem(
        item,
        {
          status: "todo",
          ...(item.assignee_id === null && currentUserId !== null
            ? { assignee_id: currentUserId }
            : {}),
        },
        "accept",
        "accepted to Sprint.",
      );
    },
    [currentUserId, patchItem],
  );

  const handleQuickDecline = useCallback(
    (item: IssueSummary) => {
      void patchItem(
        item,
        { status: "canceled" },
        "decline",
        "declined and archived.",
      );
    },
    [patchItem],
  );

  // Linear-style Inbox Keyboard Shortcuts (J/K, A, S, U, E)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;
      if (visibleQueue.length === 0) return;

      const key = e.key.toLowerCase();
      const currentIndex = activeItem
        ? visibleQueue.findIndex((i) => i.id === activeItem.id)
        : -1;

      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const nextIndex =
          currentIndex < visibleQueue.length - 1 ? currentIndex + 1 : 0;
        const nextItem = visibleQueue[nextIndex];
        if (nextItem) handleSelectItem(nextItem);
        return;
      }

      if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prevIndex =
          currentIndex > 0 ? currentIndex - 1 : visibleQueue.length - 1;
        const prevItem = visibleQueue[prevIndex];
        if (prevItem) handleSelectItem(prevItem);
        return;
      }

      if (!activeItem || busyAction !== null) return;

      if (key === "a") {
        e.preventDefault();
        handleQuickAccept(activeItem);
      } else if (key === "s") {
        e.preventDefault();
        void patchItem(
          activeItem,
          {
            status: "in_progress",
            ...(activeItem.assignee_id === null && currentUserId !== null
              ? { assignee_id: currentUserId }
              : {}),
          },
          "start",
          "started (In Progress).",
        );
      } else if (key === "u") {
        e.preventDefault();
        handleToggleRead(activeItem.id);
      } else if (key === "e") {
        e.preventDefault();
        handleQuickDecline(activeItem);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    visibleQueue,
    activeItem,
    busyAction,
    currentUserId,
    handleSelectItem,
    handleQuickAccept,
    handleQuickDecline,
    handleToggleRead,
    patchItem,
  ]);

  if (baseQueue.length === 0) {
    return (
      <InboxZeroState
        onOpenWorkItems={onOpenWorkItems}
        onOpenCreate={onOpenCreate}
      />
    );
  }

  return (
    <div className="animate-fade-up relative flex h-full flex-col overflow-hidden">
      {/* Error Banner (inline, only on error) */}
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2">
          <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {/* Split-Pane Layout: Queue Feed (Left) + Live Preview & Properties (Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr] xl:grid-cols-[380px_1fr]">
        <InboxQueuePane
          items={visibleQueue}
          counts={counts}
          filter={filter}
          sortBy={sortBy}
          search={search}
          displayOptions={displayOptions}
          readIds={readIds}
          activeItemId={activeItem?.id ?? null}
          busyItemId={busyItemId}
          onFilterChange={setFilter}
          onSortChange={setSortBy}
          onSearchChange={setSearch}
          onDisplayOptionsChange={handleDisplayOptionsChange}
          onSelectItem={handleSelectItem}
          onToggleRead={handleToggleRead}
          onMarkAllRead={handleMarkAllRead}
          onQuickAccept={handleQuickAccept}
          onQuickDecline={handleQuickDecline}
          onResetFilters={() => {
            setFilter("all");
            setSearch("");
          }}
        />

        <InboxPreviewPane
          key={activeItem?.id ?? "empty"}
          item={activeItem}
          detail={detail}
          detailLoading={detailLoading}
          users={users}
          workspaceLabels={workspaceLabels}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          isUnread={activeItem ? !readIds.has(activeItem.id) : false}
          busyAction={busyAction}
          commentSubmitting={commentSubmitting}
          onPatch={patchItem}
          onToggleLabel={handleToggleLabel}
          onToggleSubIssue={handleToggleSubIssue}
          onSubmitComment={handleSubmitComment}
          onToggleRead={handleToggleRead}
          onSelectIssue={onSelectIssue}
        />
      </div>

      {/* Subtle Floating Toast Feedback */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up pointer-events-auto fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 py-2 text-xs font-medium text-[var(--plane-text)] shadow-[0_14px_38px_rgba(0,0,0,0.35)]"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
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
