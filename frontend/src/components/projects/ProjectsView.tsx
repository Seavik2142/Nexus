"use client";

import { useMemo, useState } from "react";
import {
  BoardViewIcon,
  CalendarIcon,
  ChevronRightIcon,
  EditIcon,
  ListViewIcon,
  PlusIcon,
  PriorityIcon,
  ProjectProgressPie,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  PROJECT_STATUS_MAP,
  ProjectIcon,
  type ProjectStatus,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { formatShortDate, getInitials } from "@/lib/issue-meta";
import type { TeamMember } from "@/types/issue";

type StatusFilter = "all" | ProjectStatus;
type DisplayMode = "list" | "cards";

interface ProjectsViewProps {
  projects: WorkspaceProject[];
  users: TeamMember[];
  projectProgressMap: Record<string, number>;
  projectCountsMap: Record<string, { total: number; open: number }>;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
  onEditProject: (project: WorkspaceProject) => void;
  onDeleteProject: (projectId: string) => void;
}

const FILTER_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "in_progress", label: "In Progress" },
  { id: "planned", label: "Planned" },
  { id: "completed", label: "Completed" },
];

/**
 * Animated precision Projects empty-state emblem (GPU-composited only).
 */
function ProjectsEmptyIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group relative mb-5 flex size-20 items-center justify-center"
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        className="size-20 text-[var(--plane-text-muted)] transition-transform duration-200 ease-out group-hover:scale-[1.04]"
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
          strokeDasharray="36 205"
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
            strokeOpacity="0.35"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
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
            d="M44 33.5 53 38.5v10l-9 5-9-5v-10l9-5Z"
            stroke="var(--plane-accent)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M35 38.5 44 43.5l9-5M44 43.5v10"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

export function ProjectsView({
  projects,
  users,
  projectProgressMap,
  projectCountsMap,
  onSelectProject,
  onOpenCreateProject,
  onEditProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [displayMode, setDisplayMode] = useState<DisplayMode>("list");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const userMap = useMemo(() => {
    const map = new Map<number, TeamMember>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: projects.length,
      backlog: 0,
      planned: 0,
      in_progress: 0,
      paused: 0,
      completed: 0,
    };
    for (const proj of projects) {
      const st = proj.status ?? "planned";
      counts[st] += 1;
    }
    return counts;
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((project) => {
      const st = project.status ?? "planned";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (!q) return true;
      return (
        project.name.toLowerCase().includes(q) ||
        project.key.toLowerCase().includes(q) ||
        (project.summary?.toLowerCase().includes(q) ?? false) ||
        (project.labelName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [projects, statusFilter, search]);

  const hasFilters = statusFilter !== "all" || search.trim().length > 0;

  return (
    <div className="animate-fade-up mx-auto w-full max-w-[1320px] space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Executive Projects Header */}
      <header className="flex flex-col gap-4 border-b border-[var(--plane-border)] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-balance text-xl font-semibold text-[var(--plane-text)] sm:text-2xl">
              Projects
            </h1>
            <span className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--plane-text-secondary)]">
              {projects.length}
            </span>
          </div>
          <p className="text-pretty text-[13px] text-[var(--plane-text-secondary)]">
            Organize product tracks, assign leads, monitor delivery velocity,
            and keep target dates visible across your workspace.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Display Toggle */}
          <div
            role="group"
            aria-label="Projects layout"
            className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setDisplayMode("list")}
              aria-pressed={displayMode === "list"}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                displayMode === "list"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
              }`}
            >
              <ListViewIcon className="size-3.5" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("cards")}
              aria-pressed={displayMode === "cards"}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                displayMode === "cards"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
              }`}
            >
              <BoardViewIcon className="size-3.5" />
              <span>Cards</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreateProject}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
          >
            <PlusIcon className="size-3.5" />
            <span>New project</span>
          </button>
        </div>
      </header>

      {/* Filter Tabs + Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter projects by status"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-1"
        >
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition ${
                  active
                    ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                  {statusCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects..."
            aria-label="Filter projects"
            className="h-9 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] pr-8 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear project filter"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] px-6 py-16 text-center">
          <ProjectsEmptyIllustration />
          <h2 className="text-balance text-base font-semibold text-[var(--plane-text)]">
            {hasFilters ? "No matching projects" : "No projects yet"}
          </h2>
          <p className="mt-1.5 max-w-sm text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
            {hasFilters
              ? "Try clearing your search or switching status filters to view all workspace projects."
              : "Create your first project to organize milestones, assign a lead, and track sprint completion."}
          </p>
          <div className="mt-5 flex items-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setSearch("");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                Reset filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCreateProject}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <PlusIcon className="size-3.5" />
                <span>Create project</span>
              </button>
            )}
          </div>
        </div>
      ) : displayMode === "list" ? (
        /* Responsive List / Architectural Table View */
        <div className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
          {/* Desktop Table Header */}
          <div className="hidden grid-cols-[minmax(0,1.8fr)_124px_92px_132px_112px_132px_80px] items-center gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-2.5 text-[11px] font-semibold uppercase text-[var(--plane-text-muted)] lg:grid">
            <span>Project</span>
            <span>Status</span>
            <span>Priority</span>
            <span>Lead</span>
            <span>Target</span>
            <span className="text-right">Progress</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="divide-y divide-[var(--plane-border)]">
            {filteredProjects.map((project) => {
              const pct = projectProgressMap[project.id] ?? 0;
              const counts = projectCountsMap[project.id] ?? {
                total: 0,
                open: 0,
              };
              const statusMeta =
                PROJECT_STATUS_MAP[project.status ?? "planned"];
              const priority = project.priority ?? "medium";
              const lead =
                project.leadId != null
                  ? (userMap.get(project.leadId) ?? null)
                  : null;
              const confirmingDelete = confirmDeleteId === project.id;
              const canDelete = projects.length > 1;

              return (
                <div
                  key={project.id}
                  className="group flex flex-col gap-3 px-4 py-3.5 transition hover:bg-[var(--plane-hover)] sm:px-5 lg:grid lg:grid-cols-[minmax(0,1.8fr)_124px_92px_132px_112px_132px_80px] lg:items-center lg:gap-3"
                >
                  {/* Project Identity */}
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-accent-text)]">
                      <ProjectIcon icon={project.icon} className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13.5px] font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                          {project.name}
                        </p>
                        <span className="shrink-0 rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--plane-text-muted)]">
                          {project.key}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--plane-text-muted)]">
                        {project.summary ||
                          (project.labelName
                            ? `Scoped to #${project.labelName}`
                            : "All workspace issues")}
                      </p>
                    </div>
                  </button>

                  {/* Mobile Compact Metadata Row */}
                  <div className="flex flex-wrap items-center gap-2 pl-12 lg:hidden">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.pillClass}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                      />
                      {statusMeta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-0.5 text-[11px] capitalize text-[var(--plane-text-secondary)]">
                      <PriorityIcon priority={priority} className="size-3" />
                      {priority}
                    </span>
                    {project.targetDate && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                        <CalendarIcon className="size-3" />
                        {formatShortDate(project.targetDate)}
                      </span>
                    )}
                    <span className="ml-auto font-mono text-xs font-medium tabular-nums text-[var(--plane-text)]">
                      {pct}% ({counts.open}/{counts.total})
                    </span>
                  </div>

                  {/* Desktop Columns */}
                  <div className="hidden lg:block">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.pillClass}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                      />
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="hidden items-center gap-1.5 text-xs capitalize text-[var(--plane-text-secondary)] lg:flex">
                    <PriorityIcon priority={priority} className="size-3.5" />
                    <span className="truncate">{priority}</span>
                  </div>

                  <div className="hidden min-w-0 items-center gap-2 lg:flex">
                    {lead ? (
                      <>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                          {getInitials(lead.name)}
                        </span>
                        <span className="truncate text-xs text-[var(--plane-text)]">
                          {lead.name.split(/\s+/)[0]}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-[var(--plane-text-muted)]">
                        Unassigned
                      </span>
                    )}
                  </div>

                  <div className="hidden font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] lg:block">
                    {project.targetDate
                      ? formatShortDate(project.targetDate)
                      : "—"}
                  </div>

                  <div className="hidden items-center justify-end gap-2 lg:flex">
                    <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                      {counts.open}/{counts.total}
                    </span>
                    <ProjectProgressPie
                      percent={pct}
                      className="size-4 shrink-0 text-[var(--plane-text-secondary)]"
                    />
                    <span className="w-8 text-right font-mono text-xs font-medium tabular-nums text-[var(--plane-text)]">
                      {pct}%
                    </span>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1 pl-12 lg:pl-0">
                    {confirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteProject(project.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white transition hover:bg-rose-500"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-[var(--plane-border)] px-1.5 py-1 text-[11px] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditProject(project)}
                          aria-label={`Edit ${project.name}`}
                          title="Edit project"
                          className="inline-flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                        >
                          <EditIcon className="size-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(project.id)}
                            aria-label={`Delete ${project.name}`}
                            title="Delete project"
                            className="inline-flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <TrashIcon className="size-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Responsive Card Grid View */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const pct = projectProgressMap[project.id] ?? 0;
            const counts = projectCountsMap[project.id] ?? {
              total: 0,
              open: 0,
            };
            const statusMeta = PROJECT_STATUS_MAP[project.status ?? "planned"];
            const priority = project.priority ?? "medium";
            const lead =
              project.leadId != null
                ? (userMap.get(project.leadId) ?? null)
                : null;

            return (
              <article
                key={project.id}
                className="group flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition duration-150 hover:border-[var(--plane-border-strong)] sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-accent-text)]">
                        <ProjectIcon icon={project.icon} className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-sm font-semibold text-[var(--plane-text)]">
                            {project.name}
                          </h3>
                          <span className="shrink-0 rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--plane-text-muted)]">
                            {project.key}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--plane-text-muted)]">
                          {project.labelName
                            ? `Scope: #${project.labelName}`
                            : "All workspace issues"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      aria-label={`Edit ${project.name}`}
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    >
                      <EditIcon className="size-3.5" />
                    </button>
                  </div>

                  <p className="line-clamp-2 text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
                    {project.summary ||
                      project.description ||
                      "Track milestones, deliverables, and issue velocity for this project."}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.pillClass}`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                      />
                      {statusMeta.label}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-0.5 text-[11px] capitalize text-[var(--plane-text-secondary)]">
                      <PriorityIcon priority={priority} className="size-3" />
                      {priority}
                    </span>

                    {project.targetDate && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                        <CalendarIcon className="size-3" />
                        {formatShortDate(project.targetDate)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-3 border-t border-[var(--plane-border)] pt-3.5">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-mono tabular-nums text-[var(--plane-text-muted)]">
                        {counts.open} open · {counts.total} total
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[var(--plane-text)]">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--plane-accent)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {lead ? (
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-[var(--plane-text-secondary)]">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                          {getInitials(lead.name)}
                        </span>
                        <span className="truncate">{lead.name}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--plane-text-muted)]">
                        No lead assigned
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-accent-text)]"
                    >
                      <span>Open issues</span>
                      <ChevronRightIcon className="size-3" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
