"use client";

import {
  ChevronRightIcon,
  PlusIcon,
  ProjectProgressPie,
  StatusIcon,
} from "@/components/icons/IssueIcons";
import {
  ProjectIcon,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import type { HomeSummaryMetrics } from "@/lib/home-metrics";
import { getInitials } from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

interface HomeAnalyticsRowProps {
  summary: HomeSummaryMetrics;
  issues: IssueSummary[];
  users: TeamMember[];
  projects: WorkspaceProject[];
  projectProgressMap: Record<string, number>;
  onJumpToStatus: (status: IssueStatus) => void;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
  onOpenMembers: () => void;
}

const STATE_BAR_COLORS: Record<IssueStatus, string> = {
  done: "bg-emerald-500",
  in_review: "bg-[#3F76FF]",
  in_progress: "bg-amber-500",
  todo: "bg-slate-400 dark:bg-slate-500",
  backlog: "bg-slate-300 dark:bg-slate-700",
  canceled: "bg-rose-400/75",
};

export function HomeAnalyticsRow({
  summary,
  issues,
  users,
  projects,
  projectProgressMap,
  onJumpToStatus,
  onSelectProject,
  onOpenCreateProject,
  onOpenMembers,
}: HomeAnalyticsRowProps) {
  return (
    <section
      aria-label="Delivery pipeline and active projects"
      className="grid gap-4 lg:grid-cols-[1.35fr_1fr]"
    >
      {/* Left: Delivery Pipeline & State Distribution */}
      <div className="flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--plane-text)]">
                Delivery Pipeline
              </h3>
              <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                Work distribution across workflow states — click any bar to
                filter
              </p>
            </div>
            <span className="rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
              {summary.total} total
            </span>
          </div>

          {/* Stacked Multi-State Composition Bar */}
          <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
            {summary.statusBreakdown
              .filter((s) => s.count > 0)
              .map(({ meta, percent }) => (
                <button
                  key={meta.value}
                  type="button"
                  onClick={() => onJumpToStatus(meta.value)}
                  title={`${meta.label}: ${percent}%`}
                  style={{ width: `${Math.max(3, percent)}%` }}
                  className={`h-full transition hover:brightness-110 ${STATE_BAR_COLORS[meta.value]}`}
                />
              ))}
          </div>
        </div>

        {/* Interactive Column Bars */}
        <div className="mt-6">
          <div className="relative grid h-44 grid-cols-6 items-end gap-2.5 border-b border-[var(--plane-border)] pb-3">
            {/* Subtle Horizontal Reference Lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-[var(--plane-border)]/70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-2/4 border-t border-dashed border-[var(--plane-border)]/70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-dashed border-[var(--plane-border)]/70"
            />

            {summary.statusBreakdown.map(({ meta, count, percent }) => {
              const heightPct =
                count > 0
                  ? Math.max(16, Math.round((count / summary.maxStatusCount) * 100))
                  : 5;

              return (
                <button
                  key={meta.value}
                  type="button"
                  onClick={() => onJumpToStatus(meta.value)}
                  title={`${meta.label}: ${count} items (${percent}%)`}
                  className="group relative z-10 flex h-full flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[11.5px] font-medium tabular-nums text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-text)]">
                    {count}
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full max-w-[40px] rounded-t-md transition-all duration-300 group-hover:brightness-110 ${
                      count > 0
                        ? STATE_BAR_COLORS[meta.value]
                        : "bg-[var(--plane-elevated)]"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-6 gap-1.5 text-center">
            {summary.statusBreakdown.map(({ meta }) => (
              <button
                key={meta.value}
                type="button"
                onClick={() => onJumpToStatus(meta.value)}
                className="inline-flex flex-col items-center gap-1 truncate text-[11px] text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
              >
                <StatusIcon status={meta.value} className="h-3 w-3" />
                <span className="w-full truncate">{meta.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Active Projects + Team Pulse */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--plane-text)]">
                Active Projects
              </h3>
              <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                Progress across workspace tracks
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreateProject}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="space-y-2">
            {projects.map((project) => {
              const pct = projectProgressMap[project.id] ?? 0;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="group flex w-full items-center gap-3 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2.5 text-left transition hover:border-[var(--plane-accent)]/45"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-accent-text)]">
                    <ProjectIcon icon={project.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                        {project.name}
                      </span>
                      <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--plane-text-muted)]">
                        {project.key}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--plane-accent)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <ProjectProgressPie
                      percent={pct}
                      className="h-4 w-4 text-[var(--plane-text-secondary)]"
                    />
                    <span className="w-8 text-right font-mono text-[11.5px] tabular-nums text-[var(--plane-text-secondary)]">
                      {pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Team Pulse Strip */}
        <div className="border-t border-[var(--plane-border)] pt-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
              Team Workload
            </span>
            <button
              type="button"
              onClick={onOpenMembers}
              className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--plane-accent-text)] hover:underline"
            >
              Manage
              <ChevronRightIcon className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {users.slice(0, 4).map((member) => {
              const activeCount = issues.filter(
                (i) =>
                  i.assignee_id === member.id &&
                  i.status !== "done" &&
                  i.status !== "canceled",
              ).length;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]">
                      {getInitials(member.name)}
                    </span>
                    <span className="truncate text-xs font-medium text-[var(--plane-text)]">
                      {member.name.split(/\s+/)[0]}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                    {activeCount} open
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
