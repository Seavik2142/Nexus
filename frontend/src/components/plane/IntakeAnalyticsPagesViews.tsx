"use client";

import { useState } from "react";
import {
  AnalyticsIcon,
  CheckIcon,
  FilterSlidersIcon,
  IntakeIcon,
  PageDocIcon,
  PlusIcon,
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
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
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F4F6F9]">
          Intake &amp; Triage Queue
        </h2>
        <p className="mt-1 text-[13px] text-[#8B94A5]">
          Review backlog or unassigned work items before committing them to your
          active sprint.
        </p>
      </div>

      {error && (
        <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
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
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#16181D] p-4 transition hover:border-white/[0.15]"
              >
                <button
                  type="button"
                  onClick={() => onSelectIssue(item.key)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2 text-xs text-[#7A8496]">
                    <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                    <span className="font-mono">{item.key}</span>
                    <PriorityIcon priority={item.priority} className="h-3.5 w-3.5" />
                    {!item.assignee && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] text-amber-300">
                        Unassigned
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[14px] font-medium text-[#F4F6F9] hover:text-[#7CA4FF]">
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F76FF] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#3264E8] disabled:opacity-50"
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
                    className="rounded-lg border border-white/[0.1] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#D5DCE6] transition hover:border-white/[0.2] disabled:opacity-50"
                  >
                    Start
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void triageItem(item, "canceled", "declined (Canceled)")
                    }
                    className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs text-[#8B94A5] transition hover:border-rose-500/35 hover:text-rose-300 disabled:opacity-50"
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
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F4F6F9]">
            Workspace Analytics
          </h2>
          <p className="mt-1 text-[13px] text-[#8B94A5]">
            Real-time metrics computed directly from your Laravel work items.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#3F76FF]/30 bg-[#3F76FF]/15 px-3 py-1.5 font-mono text-xs font-medium text-[#7CA4FF]">
          <AnalyticsIcon className="h-4 w-4" />
          {pct}% Done
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Status Breakdown */}
        <div className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5">
          <h3 className="text-[14px] font-semibold text-[#F4F6F9]">
            Distribution by State
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_STATUSES.map((s) => {
              const count = issues.filter((i) => i.status === s.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={s.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[#D5DCE6]">
                      <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                      {s.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#8B94A5]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-[#3F76FF]"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5">
          <h3 className="text-[14px] font-semibold text-[#F4F6F9]">
            Distribution by Priority
          </h3>
          <div className="mt-4 space-y-3">
            {ISSUE_PRIORITIES.map((p) => {
              const count = issues.filter((i) => i.priority === p.value).length;
              const width = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={p.value} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[#D5DCE6]">
                      <PriorityIcon priority={p.value} className="h-3.5 w-3.5" />
                      {p.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#8B94A5]">
                      {count} ({width}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-sky-400"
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
      <div className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5">
        <h3 className="text-[14px] font-semibold text-[#F4F6F9]">
          Team Workload
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {users.map((member) => {
            const assigned = issues.filter((i) => i.assignee_id === member.id);
            const completed = assigned.filter((i) => i.status === "done").length;
            return (
              <div
                key={member.id}
                className="rounded-lg border border-white/[0.07] bg-[#121419] p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3F76FF]/20 text-xs font-semibold text-[#9EC0FF]">
                    {getInitials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[#F4F6F9]">
                      {member.name}
                    </p>
                    <p className="truncate text-[11px] text-[#7A8496]">
                      {member.email}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-xs text-[#9AA3B2]">
                  <span>{assigned.length} assigned</span>
                  <span className="text-emerald-400">{completed} done</span>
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
  onApplyPreset: (filter: { status?: IssueStatus | "all"; search?: string }) => void;
}

export function SavedViewsView({ issues, onApplyPreset }: SavedViewsProps) {
  const presets = [
    {
      title: "Active Sprint Work",
      description: "Work items currently in progress across the engineering team.",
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
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F4F6F9]">
          Saved Views
        </h2>
        <p className="mt-1 text-[13px] text-[#8B94A5]">
          One-click filtered perspectives over your project work items.
        </p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {presets.map((preset) => (
          <button
            key={preset.title}
            type="button"
            onClick={preset.action}
            className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5 text-left transition hover:border-[#3F76FF]/45 hover:bg-[#1A1D24]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#F4F6F9]">
                <FilterSlidersIcon className="h-4 w-4 text-[#5C8DFF]" />
                {preset.title}
              </span>
              <span className="rounded-md bg-[#3F76FF]/15 px-2 py-0.5 font-mono text-xs tabular-nums text-[#7CA4FF]">
                {preset.count}
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-[#8B94A5]">
              {preset.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------- 4. PAGES (WIKI) ---------------------------- */

interface ProjectPageDoc {
  id: string;
  title: string;
  updated: string;
  content: string;
}

const INITIAL_PAGES: ProjectPageDoc[] = [
  {
    id: "arch",
    title: "Architecture & API v1 Overview",
    updated: "Updated today",
    content:
      "Nexus pairs a Next.js 16 + React 19 + TypeScript frontend with a Laravel 13 REST backend.\n\nKey endpoints:\n- /api/v1/auth/* — SHA-256 session tokens, cookie auth, token rotation, and instant revocation\n- /api/v1/workspaces/* — Multi-tenant isolation with Owner, Admin, Member, and Viewer RBAC\n- /api/v1/issues/* — Full work item CRUD, comments, labels, bidirectional relations, and sub-issues",
  },
  {
    id: "release",
    title: "Cycle 14 Release Checklist",
    updated: "Updated 2h ago",
    content:
      "1. Verify backend PHPUnit Integration & Feature suites (21 tests passing)\n2. Verify frontend TypeScript typegen, ESLint, and client integration tests\n3. Audit loading skeletons, empty states, and 401/403/422 error recovery across all panels\n4. Run production Next.js build in GitHub Actions CI",
  },
];

export function PagesView() {
  const [pages, setPages] = useState<ProjectPageDoc[]>(INITIAL_PAGES);
  const [activeId, setActiveId] = useState<string>(INITIAL_PAGES[0].id);

  const activePage = pages.find((p) => p.id === activeId) ?? pages[0];

  function handleCreatePage() {
    const id = `doc-${Date.now()}`;
    const next: ProjectPageDoc = {
      id,
      title: `Untitled Spec ${pages.length + 1}`,
      updated: "Just now",
      content: "Write project notes, PRDs, or technical decisions here...",
    };
    setPages((prev) => [next, ...prev]);
    setActiveId(id);
  }

  function updateActive(patch: Partial<ProjectPageDoc>) {
    setPages((prev) =>
      prev.map((doc) =>
        doc.id === activePage.id ? { ...doc, ...patch, updated: "Just now" } : doc,
      ),
    );
  }

  return (
    <div className="animate-fade-up grid h-full grid-cols-1 divide-y divide-white/[0.07] md:grid-cols-[260px_1fr] md:divide-x md:divide-y-0">
      <div className="space-y-3 bg-[#14161B] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#6C7585]">
            Project Pages
          </h3>
          <button
            type="button"
            onClick={handleCreatePage}
            className="inline-flex items-center gap-1 rounded-md bg-[#3F76FF]/15 px-2 py-1 text-xs font-medium text-[#7CA4FF] transition hover:bg-[#3F76FF]/25"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="space-y-1">
          {pages.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveId(doc.id)}
              className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                doc.id === activePage.id
                  ? "bg-[#3F76FF]/15 text-[#7CA4FF]"
                  : "text-[#A3ACBC] hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <PageDocIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{doc.title}</p>
                <p className="text-[11px] text-[#6C7585]">{doc.updated}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col space-y-4 overflow-y-auto p-6">
        <input
          type="text"
          value={activePage.title}
          onChange={(e) => updateActive({ title: e.target.value })}
          aria-label="Page title"
          className="w-full bg-transparent text-2xl font-semibold tracking-[-0.02em] text-[#F4F6F9] focus:outline-none"
        />
        <textarea
          value={activePage.content}
          onChange={(e) => updateActive({ content: e.target.value })}
          aria-label="Page content"
          rows={14}
          className="w-full flex-1 resize-none rounded-xl border border-white/[0.08] bg-[#16181D] p-4 text-sm leading-7 text-[#D5DCE6] focus:border-[#3F76FF] focus:outline-none"
        />
      </div>
    </div>
  );
}
