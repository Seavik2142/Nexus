"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ExpandScreenIcon,
  LinkIcon,
  MinimizeScreenIcon,
  PlusIcon,
  PriorityIcon,
  PullRequestIcon,
  SidebarPanelIcon,
  SpinnerIcon,
  StatusIcon,
  TrashIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import { formatCompactRelative } from "@/lib/inbox-utils";
import { getInitials, STATUS_MAP } from "@/lib/issue-meta";
import type { IssueSummary } from "@/types/issue";

type AgentScope = "all" | "mine" | "in_review" | "unassigned";

interface AgentMetric {
  label: string;
  value: string;
  tone?: "accent" | "emerald" | "amber" | "neutral";
}

interface AgentMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  createdAt: string;
  attachedIssueKey?: string | null;
  metrics?: AgentMetric[];
  items?: IssueSummary[];
}

interface AgentThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: AgentMessage[];
}

interface AgentViewProps {
  userName: string | null;
  currentUserId: number | null;
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

const STORAGE_KEY = "nexus-agent-threads-v1";

const SCOPE_OPTIONS: Array<{ id: AgentScope; label: string }> = [
  { id: "all", label: "All issues" },
  { id: "mine", label: "My issues" },
  { id: "in_review", label: "In Review" },
  { id: "unassigned", label: "Unassigned" },
];

const STARTER_CARDS = [
  {
    id: "summary",
    title: "Sprint Summary",
    description: "Analyze completion rate, active workload, and cycle health",
    buttonText: "Run summary",
    prompt: "Summarize sprint health & completion",
  },
  {
    id: "triage",
    title: "Triage Priority",
    description: "Surface urgent, high-priority, and unassigned work items",
    buttonText: "Find priority work",
    prompt: "Find high-priority or unassigned work",
  },
  {
    id: "reviews",
    title: "Pending Reviews",
    description: "Inspect deliverables waiting in Review for team sign-off",
    buttonText: "Check reviews",
    prompt: "Show items awaiting review",
  },
  {
    id: "create",
    title: "Create New Issue",
    description: "Draft and assign a new work item directly into your sprint",
    buttonText: "Draft issue",
    prompt: "__DRAFT_CREATE__",
  },
];

const QUICK_ACTION_CHIPS = [
  { label: "Summarize Sprint", prompt: "Summarize sprint health & completion" },
  { label: "Find Blockers", prompt: "Find high-priority or unassigned work" },
  { label: "Check Reviews", prompt: "Show items awaiting review" },
  { label: "Auto-Claim Urgent", prompt: "Auto-claim urgent unassigned issues" },
  { label: "Create Issue", prompt: "__DRAFT_CREATE__" },
];

let messageSeq = 0;

function createMessageId(prefix: "u" | "a"): string {
  messageSeq += 1;
  return `${prefix}-${Date.now()}-${messageSeq}`;
}

function createEmptyThread(): AgentThread {
  return {
    id: `thread-${Date.now()}`,
    title: "New conversation",
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

/**
 * Animated precision Agent emblem matching the Nexus Empty State motion system.
 * GPU-composited (transform + opacity only) with full prefers-reduced-motion support.
 */
function AgentHeroIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group relative mb-5 flex size-24 items-center justify-center"
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        className="size-24 text-[var(--plane-text-muted)] transition-transform duration-200 ease-out group-hover:scale-[1.04]"
      >
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="3.5 4.5"
          className="nexus-orbit-slow"
        />
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke="var(--plane-accent)"
          strokeOpacity="0.65"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="38 203"
          className="nexus-orbit-arc"
        />
        <g className="nexus-reticle-breathe">
          <circle
            cx="44"
            cy="44"
            r="27"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <path
            d="M44 10v5M44 73v5M10 44h5M73 44h5"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>

        {/* Floating geometric paper-plane emblem */}
        <g className="nexus-icon-float">
          <rect
            x="24"
            y="24"
            width="40"
            height="40"
            rx="11"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.34"
            strokeWidth="1.3"
          />
          <path
            d="M34.5 34.5 55 42.25 46.5 46.25 42.5 54.75 34.5 34.5Z"
            stroke="var(--plane-accent)"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M34.5 34.5 46.5 46.25"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle
            cx="33"
            cy="54"
            r="1.8"
            fill="var(--plane-accent)"
            className="nexus-row-dot-1"
          />
          <circle
            cx="54.5"
            cy="33.5"
            r="1.6"
            fill="currentColor"
            fillOpacity="0.55"
            className="nexus-row-dot-2"
          />
        </g>
      </svg>
    </div>
  );
}

export function AgentView({
  userName,
  currentUserId,
  issues,
  onSelectIssue,
  onMutated,
}: AgentViewProps) {
  const [threads, setThreads] = useState<AgentThread[]>(() => [
    createEmptyThread(),
  ]);
  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => threads[0].id,
  );
  const [fullScreen, setFullScreen] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [scope, setScope] = useState<AgentScope>("all");
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [attachedIssueKey, setAttachedIssueKey] = useState<string | null>(null);

  const [input, setInput] = useState("");
  const [working, setWorking] = useState(false);
  const [busyCardIssueId, setBusyCardIssueId] = useState<number | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scopeMenuRef = useRef<HTMLDivElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);

  const firstName = userName ? userName.split(/\s+/)[0] : null;

  // Hydrate persisted conversation threads safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as AgentThread[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setThreads(parsed);
            setActiveThreadId(parsed[0].id);
          }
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
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Dismiss popovers on outside click / Esc, and exit full screen on Esc when idle
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        scopeMenuOpen &&
        scopeMenuRef.current &&
        !scopeMenuRef.current.contains(target)
      ) {
        setScopeMenuOpen(false);
      }
      if (
        attachMenuOpen &&
        attachMenuRef.current &&
        !attachMenuRef.current.contains(target)
      ) {
        setAttachMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (scopeMenuOpen || attachMenuOpen) {
        setScopeMenuOpen(false);
        setAttachMenuOpen(false);
      } else if (fullScreen) {
        setFullScreen(false);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [scopeMenuOpen, attachMenuOpen, fullScreen]);

  const persistThreads = useCallback((next: AgentThread[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 15)));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateThreads = useCallback(
    (updater: (prev: AgentThread[]) => AgentThread[]) => {
      setThreads((prev) => {
        const next = updater(prev);
        persistThreads(next);
        return next;
      });
    },
    [persistThreads],
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0],
    [threads, activeThreadId],
  );

  // Smooth scroll to latest message when thread grows
  useEffect(() => {
    if (activeThread.messages.length > 0) {
      feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeThread.messages.length, working]);

  const scopedIssues = useMemo(() => {
    switch (scope) {
      case "mine":
        return currentUserId !== null
          ? issues.filter((i) => i.assignee_id === currentUserId)
          : issues;
      case "in_review":
        return issues.filter((i) => i.status === "in_review");
      case "unassigned":
        return issues.filter(
          (i) =>
            i.assignee_id === null &&
            i.status !== "done" &&
            i.status !== "canceled",
        );
      default:
        return issues;
    }
  }, [issues, scope, currentUserId]);

  const attachedIssue = useMemo(
    () =>
      attachedIssueKey
        ? (issues.find((i) => i.key === attachedIssueKey) ?? null)
        : null,
    [issues, attachedIssueKey],
  );

  function handleNewChat() {
    const fresh = createEmptyThread();
    updateThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setAttachedIssueKey(null);
    setInput("");
    setError(null);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  }

  function handleClearChat() {
    updateThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: "New conversation",
              updatedAt: new Date().toISOString(),
              messages: [],
            }
          : t,
      ),
    );
    setError(null);
    setFeedback("Conversation cleared.");
  }

  function handleDeleteThread(threadId: string) {
    const remaining = threads.filter((t) => t.id !== threadId);
    if (remaining.length === 0) {
      const fresh = createEmptyThread();
      setThreads([fresh]);
      persistThreads([fresh]);
      setActiveThreadId(fresh.id);
      return;
    }
    setThreads(remaining);
    persistThreads(remaining);
    if (threadId === activeThreadId) {
      setActiveThreadId(remaining[0].id);
    }
  }

  function handlePrimeCreateMode() {
    setInput("Create: ");
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 0);
  }

  async function handleCopyMessage(msg: AgentMessage) {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMsgId(msg.id);
      setFeedback("Response copied to clipboard.");
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      setFeedback("Unable to copy response.");
    }
  }

  async function handleInlineIssueAction(
    item: IssueSummary,
    action: "assign" | "approve" | "todo",
  ) {
    setError(null);
    setBusyCardIssueId(item.id);
    try {
      if (action === "assign" && currentUserId !== null) {
        await issuesApi.update(item.id, { assignee_id: currentUserId });
        setFeedback(`${item.key} assigned to you.`);
      } else if (action === "approve") {
        await issuesApi.update(item.id, { status: "done" });
        setFeedback(`${item.key} approved and marked Done.`);
      } else if (action === "todo") {
        await issuesApi.update(item.id, { status: "todo" });
        setFeedback(`${item.key} moved to Todo.`);
      }
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyCardIssueId(null);
    }
  }

  async function runPrompt(raw: string) {
    if (raw === "__DRAFT_CREATE__") {
      handlePrimeCreateMode();
      return;
    }

    const prompt = raw.trim();
    if (!prompt || working) return;

    const targetThreadId = activeThread.id;
    const nowIso = new Date().toISOString();
    const userMsg: AgentMessage = {
      id: createMessageId("u"),
      role: "user",
      text: prompt,
      createdAt: nowIso,
      attachedIssueKey,
    };

    const appendMessages = (newMsgs: AgentMessage[], maybeTitle?: string) => {
      updateThreads((prev) =>
        prev.map((t) => {
          if (t.id !== targetThreadId) return t;
          const nextTitle =
            t.messages.length === 0 && maybeTitle ? maybeTitle : t.title;
          return {
            ...t,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: [...t.messages, ...newMsgs],
          };
        }),
      );
    };

    const derivedTitle =
      prompt.length > 42 ? `${prompt.slice(0, 42).trim()}...` : prompt;
    appendMessages([userMsg], derivedTitle);

    const activeAttachment = attachedIssue;
    setInput("");
    setAttachedIssueKey(null);
    setError(null);
    setWorking(true);

    try {
      const lower = prompt.toLowerCase();
      const source = scopedIssues;

      // 1. Live Create Issue Command
      const createMatch = prompt.match(
        /^(?:create(?:\s+issue|\s+work\s+item|\s+task)?)\s*[:\-]\s*(.+)$/i,
      );
      if (createMatch) {
        const title = createMatch[1].trim();
        const created = await issuesApi.create({
          title,
          status: "todo",
          priority: "medium",
          assignee_id: currentUserId,
          reporter_id: currentUserId ?? undefined,
        });
        await onMutated();
        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text: `Created ${created.key} in Todo${currentUserId ? " and assigned it to you" : ""}. You can open its full detail view or update properties below.`,
            metrics: [
              { label: "Created", value: created.key, tone: "emerald" },
              { label: "Status", value: "Todo", tone: "accent" },
            ],
            items: [created],
          },
        ]);
        return;
      }

      // 2. Auto-Claim Urgent Unassigned Issues
      if (lower.includes("auto-claim") || lower.includes("claim urgent")) {
        if (currentUserId === null) {
          appendMessages([
            {
              id: createMessageId("a"),
              role: "assistant",
              createdAt: new Date().toISOString(),
              text: "Sign in to claim unassigned issues automatically.",
            },
          ]);
          return;
        }
        const targets = issues.filter(
          (i) =>
            i.assignee_id === null &&
            i.status !== "done" &&
            i.status !== "canceled" &&
            (i.priority === "urgent" || i.priority === "high"),
        );
        if (targets.length === 0) {
          appendMessages([
            {
              id: createMessageId("a"),
              role: "assistant",
              createdAt: new Date().toISOString(),
              text: "Every urgent and high-priority issue already has an assigned owner. Nothing needed claiming.",
              metrics: [{ label: "Claimed", value: "0", tone: "emerald" }],
            },
          ]);
          return;
        }
        for (const t of targets) {
          await issuesApi.update(t.id, { assignee_id: currentUserId });
        }
        await onMutated();
        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text: `Assigned ${targets.length} high-priority unassigned ${targets.length === 1 ? "issue" : "issues"} directly to you:`,
            metrics: [
              {
                label: "Assigned to you",
                value: String(targets.length),
                tone: "emerald",
              },
            ],
            items: targets,
          },
        ]);
        return;
      }

      // 3. Attached issue deep breakdown
      if (activeAttachment) {
        const subText =
          activeAttachment.sub_issues_count > 0
            ? `${activeAttachment.completed_sub_issues_count}/${activeAttachment.sub_issues_count} sub-issues completed`
            : "no sub-issues linked";
        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text: `Analysis for ${activeAttachment.key} ("${activeAttachment.title}"): Currently ${STATUS_MAP[activeAttachment.status].label} at ${activeAttachment.priority} priority with ${subText} and ${activeAttachment.comments_count} ${activeAttachment.comments_count === 1 ? "comment" : "comments"}. Recommended next step: ${activeAttachment.assignee_id === null ? "assign an owner and confirm target due date." : activeAttachment.status === "in_review" ? "complete peer review and approve into Done." : "review sub-issue progress and move into Review once verified."}`,
            metrics: [
              {
                label: "Status",
                value: STATUS_MAP[activeAttachment.status].label,
                tone: "accent",
              },
              {
                label: "Priority",
                value: activeAttachment.priority,
                tone:
                  activeAttachment.priority === "urgent" ? "amber" : "neutral",
              },
              {
                label: "Comments",
                value: String(activeAttachment.comments_count),
                tone: "neutral",
              },
            ],
            items: [activeAttachment],
          },
        ]);
        return;
      }

      // 4. Pending Reviews
      if (lower.includes("review")) {
        const inReview = source.filter((i) => i.status === "in_review");
        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text:
              inReview.length > 0
                ? `Found ${inReview.length} ${inReview.length === 1 ? "deliverable" : "deliverables"} currently awaiting peer review. You can approve directly or open full detail below:`
                : "Your review queue is clear — no work items are currently waiting in Review.",
            metrics: [
              {
                label: "In Review",
                value: String(inReview.length),
                tone: inReview.length > 0 ? "accent" : "emerald",
              },
            ],
            items: inReview,
          },
        ]);
        return;
      }

      // 5. High-priority, blockers, or unassigned work
      if (
        lower.includes("unassigned") ||
        lower.includes("priority") ||
        lower.includes("blocker") ||
        lower.includes("triage")
      ) {
        const matches = source.filter(
          (i) =>
            i.status !== "done" &&
            i.status !== "canceled" &&
            (i.assignee_id === null ||
              i.priority === "urgent" ||
              i.priority === "high"),
        );
        const unassignedCount = matches.filter(
          (i) => i.assignee_id === null,
        ).length;
        const urgentCount = matches.filter(
          (i) => i.priority === "urgent" || i.priority === "high",
        ).length;

        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text:
              matches.length > 0
                ? `Surfaced ${matches.length} priority or unassigned ${matches.length === 1 ? "item" : "items"} needing immediate attention:`
                : "Everything urgent is assigned and moving smoothly.",
            metrics: [
              { label: "Urgent / High", value: String(urgentCount), tone: "amber" },
              {
                label: "Unassigned",
                value: String(unassignedCount),
                tone: unassignedCount > 0 ? "accent" : "emerald",
              },
            ],
            items: matches.slice(0, 6),
          },
        ]);
        return;
      }

      // 6. Sprint Summary & Health
      if (
        lower.includes("summary") ||
        lower.includes("summarize") ||
        lower.includes("sprint") ||
        lower.includes("health") ||
        lower.includes("status")
      ) {
        const total = source.length;
        const done = source.filter((i) => i.status === "done").length;
        const inProg = source.filter((i) => i.status === "in_progress").length;
        const inRev = source.filter((i) => i.status === "in_review").length;
        const unassigned = source.filter(
          (i) =>
            i.assignee_id === null &&
            i.status !== "done" &&
            i.status !== "canceled",
        ).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        appendMessages([
          {
            id: createMessageId("a"),
            role: "assistant",
            createdAt: new Date().toISOString(),
            text: `Workspace Sprint Snapshot: ${done} of ${total} items completed (${pct}%). Focus next on finishing active In Progress work and clearing the Review queue below:`,
            metrics: [
              { label: "Completed", value: `${pct}% (${done}/${total})`, tone: "emerald" },
              { label: "In Progress", value: String(inProg), tone: "accent" },
              { label: "In Review", value: String(inRev), tone: "amber" },
              { label: "Unassigned", value: String(unassigned), tone: "neutral" },
            ],
            items: source
              .filter(
                (i) => i.status === "in_progress" || i.status === "in_review",
              )
              .slice(0, 5),
          },
        ]);
        return;
      }

      // 7. General live search over scoped issues
      const matches = source.filter(
        (i) =>
          i.title.toLowerCase().includes(lower) ||
          i.key.toLowerCase().includes(lower) ||
          (i.assignee?.name.toLowerCase().includes(lower) ?? false) ||
          i.labels.some((l) => l.name.toLowerCase().includes(lower)),
      );
      appendMessages([
        {
          id: createMessageId("a"),
          role: "assistant",
          createdAt: new Date().toISOString(),
          text:
            matches.length > 0
              ? `Found ${matches.length} matching ${matches.length === 1 ? "issue" : "issues"} for "${prompt}":`
              : `No matching workspace issues found for "${prompt}". Click "Create Issue" below or type "Create: ${prompt}" to create it right away.`,
          items: matches.slice(0, 6),
        },
      ]);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      appendMessages([
        {
          id: createMessageId("a"),
          role: "assistant",
          createdAt: new Date().toISOString(),
          text: `Action could not be completed: ${msg}`,
        },
      ]);
    } finally {
      setWorking(false);
    }
  }

  const activeScopeLabel =
    SCOPE_OPTIONS.find((s) => s.id === scope)?.label ?? "All issues";

  const wrapperClass = fullScreen
    ? "animate-fade-up fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]"
    : "animate-fade-up relative flex h-full w-full flex-col overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]";

  return (
    <div className={wrapperClass}>
      {/* Top Full-Screen Executive Agent Toolbar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
              historyOpen
                ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            }`}
          >
            <SidebarPanelIcon className="h-3.5 w-3.5" />
            <span>History</span>
            <span className="font-mono text-[10.5px] tabular-nums opacity-75">
              {threads.length}
            </span>
          </button>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-[var(--plane-border)] sm:inline-block"
          />

          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]">
              <AgentPlaneIcon className="h-3.5 w-3.5" />
            </span>
            <h2 className="truncate text-[13.5px] font-semibold text-[var(--plane-text)]">
              Nexus Agent
            </h2>
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-300 md:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Live Workspace
            </span>
          </div>
        </div>

        {/* Right Labeled Action Buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span>New chat</span>
          </button>

          {activeThread.messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="hidden h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] sm:inline-flex"
            >
              <TrashIcon className="h-3 w-3" />
              <span>Clear chat</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullScreen((prev) => !prev)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
              fullScreen
                ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                : "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)] hover:brightness-110"
            }`}
          >
            {fullScreen ? (
              <>
                <MinimizeScreenIcon className="h-3.5 w-3.5" />
                <span>Exit full screen</span>
              </>
            ) : (
              <>
                <ExpandScreenIcon className="h-3.5 w-3.5" />
                <span>Full screen</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Inline Error Banner */}
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2 sm:px-6">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {/* Main Full-Screen Body: Collapsible History Rail + Centered Full-Height Chat Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {historyOpen && (
          <aside
            aria-label="Agent conversation history"
            className="flex w-64 shrink-0 flex-col border-r border-[var(--plane-border)] bg-[var(--plane-sidebar)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-3.5 py-2.5">
              <span className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
                Recent threads
              </span>
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <PlusIcon className="h-3 w-3" />
                <span>New</span>
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-1.5">
              {threads.map((thread) => {
                const active = thread.id === activeThread.id;
                return (
                  <div
                    key={thread.id}
                    className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                      active
                        ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                        : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveThreadId(thread.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate">{thread.title}</p>
                      <p className="mt-0.5 text-[10.5px] font-normal text-[var(--plane-text-muted)]">
                        {thread.messages.length}{" "}
                        {thread.messages.length === 1 ? "message" : "messages"}{" "}
                        · {formatCompactRelative(thread.updatedAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(thread.id)}
                      aria-label={`Delete ${thread.title}`}
                      className="hidden rounded p-1 text-[var(--plane-text-muted)] hover:bg-[var(--plane-surface)] hover:text-rose-500 group-hover:inline-flex"
                    >
                      <TrashIcon className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Primary Full-Height Agent Column */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Scrollable Conversation OR Centered Welcome Stage */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {activeThread.messages.length === 0 ? (
              <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-5 py-10 sm:px-8">
                <AgentHeroIllustration />

                <h1 className="text-balance text-center text-[22px] font-semibold text-[var(--plane-text)] sm:text-[26px]">
                  {firstName
                    ? `How can I help today, ${firstName}?`
                    : "How can Nexus Agent help today?"}
                </h1>
                <p className="mt-2 max-w-md text-pretty text-center text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]">
                  Analyze live sprint progress, triage urgent or unassigned
                  work, inspect pending reviews, or create issues directly from
                  natural commands.
                </p>

                {/* 2x2 Action Cards with Clear Professional Button Texts */}
                <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  {STARTER_CARDS.map((card) => (
                    <div
                      key={card.id}
                      className="flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition duration-150 hover:border-[var(--plane-border-strong)]"
                    >
                      <div>
                        <p className="text-[13.5px] font-semibold text-[var(--plane-text)]">
                          {card.title}
                        </p>
                        <p className="mt-1 text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
                          {card.description}
                        </p>
                      </div>
                      <div className="mt-4">
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => void runPrompt(card.prompt)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-accent)]/50 hover:text-[var(--plane-accent-text)] disabled:opacity-50"
                        >
                          <span>{card.buttonText}</span>
                          <ChevronRightIcon className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
                {activeThread.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${
                        isUser ? "justify-end" : "justify-start"
                      }`}
                    >
                      {!isUser && (
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-accent-text)]">
                          <AgentPlaneIcon className="h-3.5 w-3.5" />
                        </span>
                      )}

                      <div
                        className={`flex min-w-0 max-w-[88%] flex-col gap-2.5 ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        {msg.attachedIssueKey && (
                          <button
                            type="button"
                            onClick={() => {
                              setFullScreen(false);
                              onSelectIssue(msg.attachedIssueKey!);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--plane-accent-text)] hover:border-[var(--plane-accent)]/50"
                          >
                            <LinkIcon className="h-3 w-3" />
                            <span>{msg.attachedIssueKey}</span>
                          </button>
                        )}

                        <div
                          className={`rounded-xl px-4 py-3 text-pretty text-[13.5px] leading-relaxed ${
                            isUser
                              ? "bg-[var(--plane-accent)] text-white"
                              : "border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text)]"
                          }`}
                        >
                          {msg.text}
                        </div>

                        {/* Structured Sprint / Triage Metric Chips */}
                        {msg.metrics && msg.metrics.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {msg.metrics.map((metric) => (
                              <div
                                key={metric.label}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-2.5 py-1 text-xs"
                              >
                                <span className="text-[var(--plane-text-muted)]">
                                  {metric.label}
                                </span>
                                <span
                                  className={`font-mono font-semibold tabular-nums ${
                                    metric.tone === "emerald"
                                      ? "text-emerald-500"
                                      : metric.tone === "amber"
                                        ? "text-amber-500"
                                        : metric.tone === "accent"
                                          ? "text-[var(--plane-accent-text)]"
                                          : "text-[var(--plane-text)]"
                                  }`}
                                >
                                  {metric.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Interactive Returned Issue Cards with Labeled Action Buttons */}
                        {msg.items && msg.items.length > 0 && (
                          <div className="w-full divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                            {msg.items.map((item) => {
                              const liveIssue =
                                issues.find((i) => i.id === item.id) ?? item;
                              const isBusy = busyCardIssueId === liveIssue.id;
                              return (
                                <div
                                  key={liveIssue.id}
                                  className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs transition hover:bg-[var(--plane-hover)]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFullScreen(false);
                                      onSelectIssue(liveIssue.key);
                                    }}
                                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                  >
                                    <PriorityIcon
                                      priority={liveIssue.priority}
                                      className="h-3.5 w-3.5 shrink-0"
                                    />
                                    <StatusIcon
                                      status={liveIssue.status}
                                      className="h-3.5 w-3.5 shrink-0"
                                    />
                                    <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                                      {liveIssue.key}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-medium text-[var(--plane-text)] hover:text-[var(--plane-accent-text)]">
                                      {liveIssue.title}
                                    </span>
                                  </button>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    {liveIssue.assignee_id === null &&
                                      currentUserId !== null && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() =>
                                            void handleInlineIssueAction(
                                              liveIssue,
                                              "assign",
                                            )
                                          }
                                          className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] disabled:opacity-50"
                                        >
                                          <UserCheckIcon className="h-3 w-3" />
                                          <span>Assign to me</span>
                                        </button>
                                      )}

                                    {liveIssue.status === "in_review" && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleInlineIssueAction(
                                            liveIssue,
                                            "approve",
                                          )
                                        }
                                        className="inline-flex h-6 items-center gap-1 rounded-md bg-emerald-600 px-2 text-[11px] font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
                                      >
                                        <CheckIcon className="h-3 w-3" />
                                        <span>Approve</span>
                                      </button>
                                    )}

                                    {liveIssue.status === "backlog" && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleInlineIssueAction(
                                            liveIssue,
                                            "todo",
                                          )
                                        }
                                        className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)] disabled:opacity-50"
                                      >
                                        <span>Move to Todo</span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFullScreen(false);
                                        onSelectIssue(liveIssue.key);
                                      }}
                                      className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 text-[11px] font-medium text-[var(--plane-accent-text)] transition hover:border-[var(--plane-accent)]/50"
                                    >
                                      <span>Open detail</span>
                                      <ChevronRightIcon className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {!isUser && (
                          <div className="flex items-center gap-2 text-[11px] text-[var(--plane-text-muted)]">
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg)}
                              className="rounded px-1.5 py-0.5 font-medium transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                            >
                              {copiedMsgId === msg.id
                                ? "Copied"
                                : "Copy response"}
                            </button>
                            <span>·</span>
                            <span>{formatCompactRelative(msg.createdAt)}</span>
                          </div>
                        )}
                      </div>

                      {isUser && (
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[10px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]">
                          {getInitials(userName ?? "You")}
                        </span>
                      )}
                    </div>
                  );
                })}

                {working && (
                  <div className="flex items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-accent-text)]">
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs text-[var(--plane-text-muted)]">
                      Analyzing workspace context...
                    </span>
                  </div>
                )}

                <div ref={feedEndRef} />
              </div>
            )}
          </div>

          {/* Docked Bottom Multi-Line Composer + Labeled Quick Actions */}
          <div className="shrink-0 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 pt-3 pb-4 sm:px-6">
            <div className="mx-auto w-full max-w-3xl space-y-2.5">
              {/* Labeled Quick Action Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {QUICK_ACTION_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={working}
                    onClick={() => void runPrompt(chip.prompt)}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] disabled:opacity-50"
                  >
                    {chip.label === "Check Reviews" && (
                      <PullRequestIcon className="h-3 w-3 text-[var(--plane-text-muted)]" />
                    )}
                    {chip.label === "Create Issue" && (
                      <PlusIcon className="h-3 w-3 text-[var(--plane-text-muted)]" />
                    )}
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>

              {/* Composer Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runPrompt(input);
                }}
                className="rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] transition focus-within:border-[var(--plane-accent)]"
              >
                {attachedIssue && (
                  <div className="flex items-center gap-2 border-b border-[var(--plane-border)] px-3.5 py-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--plane-accent)]/35 bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--plane-accent-text)]">
                      <StatusIcon
                        status={attachedIssue.status}
                        className="h-3 w-3"
                      />
                      <span className="font-mono">{attachedIssue.key}</span>
                      <span className="max-w-[220px] truncate">
                        {attachedIssue.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachedIssueKey(null)}
                        aria-label="Remove attached issue"
                        className="ml-0.5 rounded p-0.5 hover:bg-black/10"
                      >
                        <XIcon className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      !e.nativeEvent.isComposing &&
                      (e.metaKey || e.ctrlKey || !e.shiftKey) &&
                      e.key === "Enter"
                    ) {
                      e.preventDefault();
                      void runPrompt(input);
                    }
                  }}
                  placeholder='Ask Nexus Agent about your sprint, reviews, or type "Create: <issue title>"...'
                  aria-label="Ask Nexus Agent"
                  className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13.5px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--plane-border)]/70 px-3 py-2">
                  {/* Left Context Controls (with clear text labels) */}
                  <div className="flex items-center gap-1.5">
                    {/* Scope Picker */}
                    <div ref={scopeMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setScopeMenuOpen((prev) => !prev)}
                        aria-expanded={scopeMenuOpen}
                        aria-haspopup="menu"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                      >
                        <span>Scope: {activeScopeLabel}</span>
                        <ChevronDownIcon className="h-3 w-3 opacity-70" />
                      </button>

                      {scopeMenuOpen && (
                        <div
                          role="menu"
                          className="animate-modal-in absolute bottom-9 left-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                        >
                          {SCOPE_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={scope === opt.id}
                              onClick={() => {
                                setScope(opt.id);
                                setScopeMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                            >
                              <span>{opt.label}</span>
                              {scope === opt.id && (
                                <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Attach Issue Picker */}
                    <div ref={attachMenuRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setAttachMenuOpen((prev) => !prev)}
                        aria-expanded={attachMenuOpen}
                        aria-haspopup="menu"
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                      >
                        <LinkIcon className="h-3 w-3" />
                        <span>Attach issue</span>
                      </button>

                      {attachMenuOpen && (
                        <div
                          role="menu"
                          className="animate-modal-in absolute bottom-9 left-0 z-40 max-h-60 w-72 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                        >
                          <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                            Attach issue context
                          </p>
                          {issues.slice(0, 12).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setAttachedIssueKey(item.key);
                                setAttachMenuOpen(false);
                                window.setTimeout(
                                  () => textareaRef.current?.focus(),
                                  0,
                                );
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                            >
                              <StatusIcon
                                status={item.status}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                                {item.key}
                              </span>
                              <span className="min-w-0 flex-1 truncate">
                                {item.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Primary Send Button */}
                  <div className="flex items-center gap-2">
                    <span className="hidden text-[11px] text-[var(--plane-text-muted)] sm:inline">
                      Press{" "}
                      <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
                        ↵
                      </kbd>{" "}
                      to send
                    </span>
                    <button
                      type="submit"
                      disabled={working || !input.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
                    >
                      {working ? (
                        <SpinnerIcon className="h-3.5 w-3.5" />
                      ) : (
                        <AgentPlaneIcon className="h-3.5 w-3.5" />
                      )}
                      <span>Send prompt</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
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
