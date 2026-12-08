"use client";

import { useState } from "react";
import {
  AgentPlaneIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronRightIcon,
  FocusTargetIcon,
  IntakeIcon,
  KeyboardIcon,
  LifebuoyIcon,
  PullRequestIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { APP_VERSION } from "@/components/issues/WorkspaceSidebar";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import type { HomeSummaryMetrics } from "@/lib/home-metrics";
import type { IssueSummary } from "@/types/issue";

type SupportCategory =
  | "Workspace help"
  | "Bug report"
  | "Feature request"
  | "Performance";

const SUPPORT_CATEGORIES: SupportCategory[] = [
  "Workspace help",
  "Bug report",
  "Feature request",
  "Performance",
];

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["⌘", "K"], label: "Open command palette" },
  { keys: ["C"], label: "Create new issue" },
  { keys: ["["], label: "Toggle workspace sidebar" },
  { keys: ["Esc"], label: "Close modal or exit full screen" },
  { keys: ["↵"], label: "Send message in Agent & Reviews" },
];

interface HomeSupportScreenProps {
  open: boolean;
  workspaceName: string;
  userName: string | null;
  currentUserId: number | null;
  apiOnline: boolean;
  summary: HomeSummaryMetrics;
  projectCount: number;
  memberCount: number;
  onClose: () => void;
  onSelectIssue: (key: string) => void;
  onOpenInbox: () => void;
  onOpenMyTasks: () => void;
  onOpenReviews: () => void;
  onOpenAgent: () => void;
  onOpenMembers: () => void;
  onMutated: () => Promise<void>;
}

/**
 * Animated precision Support emblem using compositor-only transform/opacity keyframes.
 */
function SupportHeroEmblem() {
  return (
    <div
      aria-hidden="true"
      className="group relative flex size-14 shrink-0 items-center justify-center"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="size-14 text-[var(--plane-text-muted)] transition-transform duration-200 ease-out group-hover:scale-[1.04]"
      >
        <circle
          cx="32"
          cy="32"
          r="27"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="3 4"
          className="nexus-orbit-slow"
        />
        <circle
          cx="32"
          cy="32"
          r="27"
          stroke="var(--plane-accent)"
          strokeOpacity="0.65"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="28 144"
          className="nexus-orbit-arc"
        />
        <g className="nexus-icon-float">
          <rect
            x="17"
            y="17"
            width="30"
            height="30"
            rx="8.5"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.34"
            strokeWidth="1.25"
          />
          <circle
            cx="32"
            cy="32"
            r="8.25"
            stroke="var(--plane-accent)"
            strokeWidth="1.5"
          />
          <circle
            cx="32"
            cy="32"
            r="3.4"
            stroke="currentColor"
            strokeOpacity="0.7"
            strokeWidth="1.3"
          />
          <path
            d="m26.2 26.2 3.3 3.3m5 5 3.3 3.3m0-11.6-3.3 3.3m-5 5-3.3 3.3"
            stroke="var(--plane-accent)"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function HomeSupportScreen({
  open,
  workspaceName,
  userName,
  currentUserId,
  apiOnline,
  summary,
  projectCount,
  memberCount,
  onClose,
  onSelectIssue,
  onOpenInbox,
  onOpenMyTasks,
  onOpenReviews,
  onOpenAgent,
  onOpenMembers,
  onMutated,
}: HomeSupportScreenProps) {
  const [category, setCategory] = useState<SupportCategory>("Workspace help");
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<IssueSummary | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  if (!open) return null;

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setError("Please enter a short summary for your support request.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const descriptionLines = [
        `**Support Category:** ${category}`,
        `**Workspace:** ${workspaceName}`,
        userName ? `**Submitted By:** ${userName}` : null,
        `**App Version:** ${APP_VERSION}`,
        "",
        details.trim() || "No additional details provided.",
      ].filter((line): line is string => line !== null);

      const created = await issuesApi.create({
        title: `[Support · ${category}] ${trimmedSubject}`,
        description: descriptionLines.join("\n"),
        status: "backlog",
        priority: category === "Bug report" ? "high" : "medium",
        reporter_id: currentUserId ?? undefined,
      });

      setCreatedTicket(created);
      setSubject("");
      setDetails("");
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyDiagnostics() {
    const diag = [
      `Nexus Support Diagnostics`,
      `Workspace: ${workspaceName}`,
      `Version: ${APP_VERSION}`,
      `Service Status: ${apiOnline ? "Operational" : "Reconnecting"}`,
      `Issues: ${summary.total} total (${summary.active} active, ${summary.completed} completed, ${summary.overdue} overdue)`,
      `Projects: ${projectCount} · Members: ${memberCount}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(diag);
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      setError("Unable to copy diagnostics to clipboard.");
    }
  }

  const quickRoutes = [
    {
      label: "Open Inbox",
      description: "Review mentions, comments, and assignments",
      icon: <IntakeIcon className="size-4" />,
      action: () => {
        onClose();
        onOpenInbox();
      },
    },
    {
      label: "Open My Issues",
      description: "Focus on work items assigned to you",
      icon: <FocusTargetIcon className="size-4" />,
      action: () => {
        onClose();
        onOpenMyTasks();
      },
    },
    {
      label: "Open Reviews",
      description: "Approve or request changes on deliverables",
      icon: <PullRequestIcon className="size-4" />,
      action: () => {
        onClose();
        onOpenReviews();
      },
    },
    {
      label: "Open Nexus Agent",
      description: "Run sprint summaries and triage commands",
      icon: <AgentPlaneIcon className="size-4" />,
      action: () => {
        onClose();
        onOpenAgent();
      },
    },
    {
      label: "Manage Members",
      description: "Review team roles and active workload",
      icon: <UsersGroupIcon className="size-4" />,
      action: () => {
        onClose();
        onOpenMembers();
      },
    },
  ];

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Workspace Support and Resources"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex h-dvh w-full max-w-2xl flex-col overflow-hidden border-l border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] text-[var(--plane-text)] shadow-2xl"
      >
        {/* Top Support Screen Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]">
              <LifebuoyIcon className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[var(--plane-text)]">
                Support &amp; Workspace Center
              </h2>
              <p className="truncate text-[11px] text-[var(--plane-text-muted)]">
                {workspaceName} · {APP_VERSION}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-3.5" />
            <span>Close</span>
          </button>
        </header>

        {/* Scrollable Support Content */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {/* Hero + Live Workspace Health */}
          <section className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <SupportHeroEmblem />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-balance text-[15px] font-semibold text-[var(--plane-text)]">
                      Workspace Diagnostics &amp; Help
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        apiOnline
                          ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                          : "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          apiOnline ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      {apiOnline ? "All systems operational" : "Reconnecting"}
                    </span>
                  </div>
                  <p className="mt-1 text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
                    Check live workspace telemetry, jump to any surface, review
                    keyboard shortcuts, or log a tracked support ticket.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyDiagnostics()}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                {copiedDiag ? (
                  <>
                    <CheckIcon className="size-3.5 text-emerald-500" />
                    <span>Diagnostics copied</span>
                  </>
                ) : (
                  <>
                    <ShieldCheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                    <span>Copy diagnostics</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--plane-border)] pt-4 sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
                <p className="text-[11px] text-[var(--plane-text-muted)]">
                  Synced issues
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                  {summary.total}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
                <p className="text-[11px] text-[var(--plane-text-muted)]">
                  Active sprint
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                  {summary.active}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
                <p className="text-[11px] text-[var(--plane-text-muted)]">
                  Projects
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                  {projectCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2">
                <p className="text-[11px] text-[var(--plane-text-muted)]">
                  Members
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[var(--plane-text)]">
                  {memberCount}
                </p>
              </div>
            </div>
          </section>

          {/* Submit Support Request / Feedback Form */}
          <section className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
            <div className="mb-3.5">
              <h3 className="text-sm font-semibold text-[var(--plane-text)]">
                Submit a Support Request
              </h3>
              <p className="mt-0.5 text-pretty text-xs text-[var(--plane-text-muted)]">
                Log a workspace issue, bug report, or feature request directly
                into your backlog for tracking.
              </p>
            </div>

            {error && (
              <div className="mb-3">
                <ErrorBanner
                  compact
                  message={error}
                  onDismiss={() => setError(null)}
                />
              </div>
            )}

            {createdTicket && (
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="size-4 shrink-0" />
                  <span>
                    Logged <strong className="font-mono">{createdTicket.key}</strong>{" "}
                    into your workspace backlog.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectIssue(createdTicket.key);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-emerald-500"
                >
                  <span>Open ticket</span>
                  <ChevronRightIcon className="size-3" />
                </button>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitTicket(e)} className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {SUPPORT_CATEGORIES.map((item) => {
                  const active = category === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCategory(item)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                          : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="support-subject"
                  className="mb-1 block text-xs font-medium text-[var(--plane-text-secondary)]"
                >
                  Summary
                </label>
                <input
                  id="support-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Briefly describe what you need help with..."
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="support-details"
                  className="mb-1 block text-xs font-medium text-[var(--plane-text-secondary)]"
                >
                  Details &amp; Steps (optional)
                </label>
                <textarea
                  id="support-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Include steps to reproduce, expected outcome, or affected screen..."
                  className="w-full resize-none rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submitting || !subject.trim()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
                >
                  {submitting ? (
                    <SpinnerIcon className="size-3.5" />
                  ) : (
                    <LifebuoyIcon className="size-3.5" />
                  )}
                  <span>Submit support request</span>
                </button>
              </div>
            </form>
          </section>

          {/* Keyboard Shortcuts Reference */}
          <section className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <KeyboardIcon className="size-4 text-[var(--plane-text-muted)]" />
              <h3 className="text-sm font-semibold text-[var(--plane-text)]">
                Keyboard Shortcuts
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SHORTCUTS.map((shortcut) => (
                <div
                  key={shortcut.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2"
                >
                  <span className="truncate text-xs text-[var(--plane-text-secondary)]">
                    {shortcut.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {shortcut.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--plane-text)]"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Quick Workspace Destinations */}
          <section className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 sm:p-5">
            <h3 className="mb-3 text-sm font-semibold text-[var(--plane-text)]">
              Workspace Quick Access
            </h3>
            <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
              {quickRoutes.map((route) => (
                <button
                  key={route.label}
                  type="button"
                  onClick={route.action}
                  className="group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-accent-text)]">
                      {route.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                        {route.label}
                      </p>
                      <p className="truncate text-[11px] text-[var(--plane-text-muted)]">
                        {route.description}
                      </p>
                    </div>
                  </div>
                  <ChevronRightIcon className="size-3.5 shrink-0 text-[var(--plane-text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--plane-text)]" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
