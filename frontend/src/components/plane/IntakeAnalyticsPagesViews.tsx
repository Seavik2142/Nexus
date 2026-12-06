"use client";

import { useMemo, useState } from "react";
import {
  AnalyticsIcon,
  CheckIcon,
  EditIcon,
  FilterSlidersIcon,
  IntakeIcon,
  PageDocIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  TrashIcon,
} from "@/components/icons/IssueIcons";
import { EmptyState, ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import {
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

/* ------------------------- 1. INTAKE (TRIAGE) VIEW ------------------------ */

interface IntakeViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

export function IntakeView({
  issues,
  onSelectIssue,
  onMutated,
}: IntakeViewProps) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const queue = issues.filter(
    (i) => i.status === "backlog" || i.assignee_id === null,
  );

  async function triageItem(
    item: IssueSummary,
    nextStatus: IssueStatus,
    label: string,
  ) {
    setError(null);
    setFeedback(null);
    setBusyId(item.id);
    try {
      await issuesApi.update(item.id, { status: nextStatus });
      setFeedback(`${item.key} ${label}.`);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-5 p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
          Intake &amp; Triage Queue
        </h2>
        <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
          Review backlog or unassigned work items before committing them to your
          active sprint.
        </p>
      </div>

      {error && (
        <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
          <CheckIcon className="h-3.5 w-3.5" />
          {feedback}
        </div>
      )}

      {queue.length === 0 ? (
        <EmptyState
          icon={<IntakeIcon className="h-5 w-5" />}
          title="Intake queue is empty"
          description="Every work item has been triaged and assigned to an active workflow state."
        />
      ) : (
        <div className="space-y-3">
          {queue.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition hover:border-[var(--plane-border-strong)]"
              >
                <button
                  type="button"
                  onClick={() => onSelectIssue(item.key)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2 text-xs text-[var(--plane-text-muted)]">
                    <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                    <span className="font-mono">{item.key}</span>
                    <PriorityIcon
                      priority={item.priority}
                      className="h-3.5 w-3.5"
                    />
                    {!item.assignee && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-600 dark:text-amber-300">
                        Unassigned
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[14px] font-medium text-[var(--plane-text)] hover:text-[var(--plane-accent-text)]">
                    {item.title}
                  </p>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void triageItem(item, "todo", "accepted to Todo")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
                  >
                    {isBusy && <SpinnerIcon className="h-3 w-3" />}
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void triageItem(
                        item,
                        "in_progress",
                        "started (In Progress)",
                      )
                    }
                    className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] disabled:opacity-50"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void triageItem(item, "canceled", "declined (Canceled)")
                    }
                    className="rounded-lg border border-[var(--plane-border)] px-3 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:border-rose-500/35 hover:text-rose-500 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------------------- 2. ANALYTICS VIEW --------------------------- */

interface AnalyticsViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
}

export function AnalyticsView({ issues, users }: AnalyticsViewProps) {
  const total = issues.length;
  const done = issues.filter((i) => i.status === "done").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Workspace Analytics
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Real-time metrics computed directly from your Laravel work items.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--plane-accent-text)]">
          <AnalyticsIcon className="h-4 w-4" />
          {pct}% Done
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Status Breakdown */}
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Distribution by State
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_STATUSES.map((s) => {
              const count = issues.filter((i) => i.status === s.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={s.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--plane-text)]">
                      <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                      {s.label}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--plane-text-secondary)]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full bg-[var(--plane-accent)]"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Distribution by Priority
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_PRIORITIES.map((p) => {
              const count = issues.filter((i) => i.priority === p.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={p.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--plane-text)]">
                      <PriorityIcon
                        priority={p.value}
                        className="h-3.5 w-3.5"
                      />
                      {p.label}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--plane-text-secondary)]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                    <div
                      className="h-full rounded-full bg-sky-500"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Team Workload */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
          Team Workload
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {users.map((member) => {
            const assigned = issues.filter((i) => i.assignee_id === member.id);
            const completed = assigned.filter((i) => i.status === "done").length;
            return (
              <div
                key={member.id}
                className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-xs font-semibold text-[var(--plane-accent-text)]">
                    {getInitials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                      {member.name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--plane-text-muted)]">
                      {member.email}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[var(--plane-border)] pt-2.5 font-mono text-xs text-[var(--plane-text-secondary)]">
                  <span>{assigned.length} assigned</span>
                  <span className="text-emerald-500">{completed} done</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- 3. SAVED VIEWS ----------------------------- */

interface SavedViewsProps {
  issues: IssueSummary[];
  onApplyPreset: (filter: {
    status?: IssueStatus | "all";
    search?: string;
  }) => void;
}

export function SavedViewsView({ issues, onApplyPreset }: SavedViewsProps) {
  const presets = [
    {
      title: "Active Sprint Work",
      description:
        "Work items currently in progress across the engineering team.",
      count: issues.filter((i) => i.status === "in_progress").length,
      action: () => onApplyPreset({ status: "in_progress" }),
    },
    {
      title: "Ready for Review",
      description: "Pull requests and deliverables awaiting peer review.",
      count: issues.filter((i) => i.status === "in_review").length,
      action: () => onApplyPreset({ status: "in_review" }),
    },
    {
      title: "Upcoming Todo",
      description: "Prioritized work items accepted and ready to start.",
      count: issues.filter((i) => i.status === "todo").length,
      action: () => onApplyPreset({ status: "todo" }),
    },
    {
      title: "Completed Deliverables",
      description: "All work items marked Done in this workspace.",
      count: issues.filter((i) => i.status === "done").length,
      action: () => onApplyPreset({ status: "done" }),
    },
  ];

  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-5 p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
          Saved Views
        </h2>
        <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
          One-click filtered perspectives over your project work items.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {presets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            onClick={preset.action}
            className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5 text-left transition hover:border-[var(--plane-accent)]/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[var(--plane-text)]">
                <FilterSlidersIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
                {preset.title}
              </span>
              <span className="rounded-md bg-[var(--plane-accent-soft)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--plane-accent-text)]">
                {preset.count}
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-[var(--plane-text-secondary)]">
              {preset.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- 4. RICH PAGES (WIKI) ----------------------- */

interface ProjectPageDoc {
  id: string;
  title: string;
  badge: string;
  accent: string;
  updated: string;
  content: string;
}

const PAGE_BADGES = ["📘", "🚀", "📐", "🔐", "⚡", "🧪"];
const PAGE_ACCENTS = [
  "from-[#3F76FF] to-sky-500",
  "from-emerald-500 to-teal-500",
  "from-violet-500 to-indigo-500",
  "from-amber-500 to-orange-500",
];

const INITIAL_PAGES: ProjectPageDoc[] = [
  {
    id: "arch",
    title: "Architecture & API v1 Overview",
    badge: "📘",
    accent: PAGE_ACCENTS[0],
    updated: "Updated today",
    content: `# Nexus Engineering Platform
Nexus pairs a Next.js 16 + React 19 + TypeScript frontend with a Laravel 13 REST backend.

## Core API Modules
- \`/api/v1/auth/*\` — SHA-256 session tokens, HttpOnly cookie auth, token rotation, and revocation
- \`/api/v1/workspaces/*\` — Multi-tenant isolation with Owner, Admin, Member, and Viewer RBAC
- \`/api/v1/issues/*\` — Full work item CRUD, comments, labels, bidirectional relations, and sub-issues

## UI Views Checklist
- [x] Grouped List & Inline Spreadsheet Table
- [x] Drag-and-Drop Kanban Board
- [x] Interactive Calendar & Gantt Timeline
- [x] Light & Dark Theme Tokens`,
  },
  {
    id: "release",
    title: "Cycle 14 Release Checklist",
    badge: "🚀",
    accent: PAGE_ACCENTS[1],
    updated: "Updated 2h ago",
    content: `# Release Readiness
Pre-flight verification steps before merging to \`main\`.

## Quality Gates
- [x] Backend PHPUnit Integration & Feature suites (21 tests passing)
- [x] Frontend TypeScript typegen, ESLint, and client integration tests
- [x] Loading skeletons, empty states, and 401/403/422 error recovery
- [ ] Run production Next.js build in GitHub Actions CI

## Deployment Notes
Keep database migrations idempotent and verify CORS origins for web clients.`,
  },
];

export function PagesView() {
  const [pages, setPages] = useState<ProjectPageDoc[]>(INITIAL_PAGES);
  const [activeId, setActiveId] = useState<string>(INITIAL_PAGES[0].id);
  const [pageSearch, setPageSearch] = useState("");
  const [mode, setMode] = useState<"preview" | "edit">("preview");

  const filteredPages = useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q),
    );
  }, [pages, pageSearch]);

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0];

  const wordCount = useMemo(() => {
    const words = activePage.content.trim().split(/\s+/).filter(Boolean);
    return words.length;
  }, [activePage.content]);

  function handleCreatePage() {
    const id = `doc-${Date.now()}`;
    const next: ProjectPageDoc = {
      id,
      title: `Untitled Spec ${pages.length + 1}`,
      badge: PAGE_BADGES[pages.length % PAGE_BADGES.length],
      accent: PAGE_ACCENTS[pages.length % PAGE_ACCENTS.length],
      updated: "Just now",
      content: `# New Technical Spec\n\n## Goals\n- [ ] Define problem statement\n- [ ] Outline API contract\n\nWrite project notes, PRDs, or technical decisions here...`,
    };
    setPages((prev) => [next, ...prev]);
    setActiveId(id);
    setMode("edit");
  }

  function handleDuplicatePage() {
    const id = `doc-${Date.now()}`;
    const copy: ProjectPageDoc = {
      ...activePage,
      id,
      title: `${activePage.title} (Copy)`,
      updated: "Just now",
    };
    setPages((prev) => [copy, ...prev]);
    setActiveId(id);
  }

  function handleDeletePage() {
    if (pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== activePage.id);
    setPages(remaining);
    setActiveId(remaining[0].id);
  }

  function updateActive(patch: Partial<ProjectPageDoc>) {
    setPages((prev) =>
      prev.map((doc) =>
        doc.id === activePage.id
          ? { ...doc, ...patch, updated: "Just now" }
          : doc,
      ),
    );
  }

  function toggleChecklistLine(lineIndex: number) {
    const lines = activePage.content.split("\n");
    const target = lines[lineIndex];
    if (target === undefined) return;
    if (target.startsWith("- [ ] ")) {
      lines[lineIndex] = target.replace("- [ ] ", "- [x] ");
    } else if (target.startsWith("- [x] ") || target.startsWith("- [X] ")) {
      lines[lineIndex] = target.replace(/^- \[[xX]\] /, "- [ ] ");
    }
    updateActive({ content: lines.join("\n") });
  }

  const lines = activePage.content.split("\n");

  return (
    <div className="animate-fade-up grid h-full grid-cols-1 divide-y divide-[var(--plane-border)] md:grid-cols-[276px_1fr] md:divide-x md:divide-y-0">
      {/* Left Pages Navigation */}
      <div className="flex flex-col space-y-3 bg-[var(--plane-sidebar)] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
            Project Pages
          </h3>
          <button
            type="button"
            onClick={handleCreatePage}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--plane-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--plane-accent-text)] transition hover:brightness-110"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
          <input
            type="text"
            value={pageSearch}
            onChange={(e) => setPageSearch(e.target.value)}
            placeholder="Search pages..."
            className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {filteredPages.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveId(doc.id)}
              className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                doc.id === activePage.id
                  ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                  : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <span className="mt-0.5 text-sm leading-none">{doc.badge}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{doc.title}</p>
                <p className="text-[11px] text-[var(--plane-text-muted)]">
                  {doc.updated}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right Rich Page Document Canvas */}
      <div className="flex min-h-0 flex-col overflow-y-auto bg-[var(--plane-canvas)]">
        {/* Cover Accent Strip */}
        <div
          className={`h-2 w-full shrink-0 bg-gradient-to-r ${activePage.accent}`}
        />

        {/* Page Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-6 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[var(--plane-text-muted)]">
            <PageDocIcon className="h-3.5 w-3.5" />
            <span>{activePage.updated}</span>
            <span>·</span>
            <span className="font-mono">{wordCount} words</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Edit / Preview Segmented Toggle */}
            <div className="inline-flex rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  mode === "preview"
                    ? "bg-[var(--plane-accent)] text-white"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setMode("edit")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  mode === "edit"
                    ? "bg-[var(--plane-accent)] text-white"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                <EditIcon className="h-3 w-3" />
                Edit
              </button>
            </div>

            <button
              type="button"
              onClick={handleDuplicatePage}
              className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
            >
              Duplicate
            </button>

            {pages.length > 1 && (
              <button
                type="button"
                onClick={handleDeletePage}
                aria-label="Delete current page"
                className="rounded-lg border border-[var(--plane-border)] p-1.5 text-[var(--plane-text-muted)] transition hover:border-rose-500/40 hover:text-rose-500"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Document Body */}
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col space-y-5 p-6 sm:p-8">
          {/* Badge & Accent Pickers */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {PAGE_BADGES.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => updateActive({ badge: emoji })}
                  className={`flex h-7 w-7 items-center justify-center rounded-md text-sm transition ${
                    activePage.badge === emoji
                      ? "bg-[var(--plane-accent-soft)] ring-1 ring-[var(--plane-accent)]"
                      : "opacity-65 hover:bg-[var(--plane-hover)] hover:opacity-100"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {PAGE_ACCENTS.map((gradient) => (
                <button
                  key={gradient}
                  type="button"
                  onClick={() => updateActive({ accent: gradient })}
                  aria-label="Select cover accent"
                  className={`h-4 w-7 rounded-full bg-gradient-to-r ${gradient} transition ${
                    activePage.accent === gradient
                      ? "ring-2 ring-[var(--plane-accent)] ring-offset-2 ring-offset-[var(--plane-canvas)]"
                      : "opacity-65 hover:opacity-100"
                  }`}
                />
              ))}
            </div>
          </div>

          <input
            type="text"
            value={activePage.title}
            onChange={(e) => updateActive({ title: e.target.value })}
            aria-label="Page title"
            className="w-full bg-transparent text-2xl font-semibold tracking-[-0.02em] text-[var(--plane-text)] focus:outline-none"
          />

          {mode === "edit" ? (
            <textarea
              value={activePage.content}
              onChange={(e) => updateActive({ content: e.target.value })}
              aria-label="Page content"
              rows={16}
              placeholder="Supports # Headings, - bullets, and - [ ] interactive checklists..."
              className="w-full flex-1 resize-none rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 font-mono text-[13px] leading-7 text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
            />
          ) : (
            <div className="space-y-2.5 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-6">
              {lines.map((line, idx) => {
                if (line.startsWith("# ")) {
                  return (
                    <h2
                      key={idx}
                      className="pt-1 text-lg font-semibold tracking-[-0.015em] text-[var(--plane-text)]"
                    >
                      {line.slice(2)}
                    </h2>
                  );
                }
                if (line.startsWith("## ")) {
                  return (
                    <h3
                      key={idx}
                      className="pt-2 text-[14.5px] font-semibold text-[var(--plane-text)]"
                    >
                      {line.slice(3)}
                    </h3>
                  );
                }
                if (line.startsWith("- [ ] ") || line.startsWith("- [x] ") || line.startsWith("- [X] ")) {
                  const checked = !line.startsWith("- [ ] ");
                  const text = line.slice(6);
                  return (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1 text-sm transition hover:bg-[var(--plane-hover)]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistLine(idx)}
                        className="mt-1 h-4 w-4 rounded accent-[var(--plane-accent)]"
                      />
                      <span
                        className={
                          checked
                            ? "text-[var(--plane-text-muted)] line-through"
                            : "text-[var(--plane-text)]"
                        }
                      >
                        {text}
                      </span>
                    </label>
                  );
                }
                if (line.startsWith("- ")) {
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 pl-1 text-sm leading-6 text-[var(--plane-text-secondary)]"
                    >
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--plane-accent)]" />
                      <span>{line.slice(2)}</span>
                    </div>
                  );
                }
                if (line.trim() === "") {
                  return <div key={idx} className="h-1.5" />;
                }
                return (
                  <p
                    key={idx}
                    className="text-sm leading-7 text-[var(--plane-text-secondary)]"
                  >
                    {line}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
