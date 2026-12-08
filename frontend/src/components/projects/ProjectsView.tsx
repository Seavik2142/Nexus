"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BoardViewIcon,
  CalendarIcon,
  CheckIcon,
  DisplaySlidersIcon,
  EditIcon,
  FilterSlidersIcon,
  LayersIcon,
  ListViewIcon,
  PageDocIcon,
  PlusIcon,
  PriorityIcon,
  ProjectProgressPie,
  SearchIcon,
  StarIcon,
  TeamSquareIcon,
  TimelineIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  PROJECT_STATUS_MAP,
  PROJECT_STATUSES,
  ProjectIcon,
  type ProjectIconType,
  type ProjectStatus,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import {
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  PRIORITY_MAP,
} from "@/lib/issue-meta";
import type { IssuePriority, TeamMember } from "@/types/issue";

type StatusFilter = "all" | ProjectStatus;
type PriorityFilter = "all" | IssuePriority;
type DisplayMode = "list" | "board" | "timeline";
type SortOrder = "name" | "progress" | "target" | "priority";

export interface ProjectsViewProps {
  scope?: "workspace" | "team";
  teamName?: string;
  projects: WorkspaceProject[];
  users: TeamMember[];
  projectProgressMap: Record<string, number>;
  projectCountsMap: Record<string, { total: number; open: number }>;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
  onQuickCreateProject: (project: WorkspaceProject) => void;
  onEditProject: (project: WorkspaceProject) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenViews?: () => void;
}

interface ProjectTemplate {
  id: string;
  name: string;
  key: string;
  icon: ProjectIconType;
  status: ProjectStatus;
  priority: IssuePriority;
  summary: string;
  description: string;
  labelName: string | null;
}

const STARTER_PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "tpl-core-platform",
    name: "Core Platform",
    key: "CORE",
    icon: "building",
    status: "in_progress",
    priority: "high",
    summary: "Core API reliability, authentication, and workspace workflows.",
    description:
      "Primary engineering track covering backend APIs, workspace permissions, inbox notifications, and core workflow performance.",
    labelName: null,
  },
  {
    id: "tpl-public-launch",
    name: "Public Launch",
    key: "LNCH",
    icon: "rocket",
    status: "planned",
    priority: "high",
    summary: "Launch readiness, onboarding polish, and documentation rollout.",
    description:
      "Cross-functional launch track covering responsive screens, onboarding flows, and external launch milestones.",
    labelName: "frontend",
  },
  {
    id: "tpl-design-system",
    name: "Design System",
    key: "DSGN",
    icon: "layers",
    status: "in_progress",
    priority: "medium",
    summary: "Shared UI tokens, accessible primitives, and motion guidelines.",
    description:
      "Unified interface tokens, keyboard navigation standards, and component architecture across workspace views.",
    labelName: "design",
  },
  {
    id: "tpl-api-webhooks",
    name: "API & Webhooks",
    key: "API",
    icon: "folder",
    status: "backlog",
    priority: "medium",
    summary: "Developer endpoints, webhook delivery retries, and audit logs.",
    description:
      "External integrations, scoped tokens, rate limiting, and webhook delivery telemetry.",
    labelName: "backend",
  },
];

const PRIORITY_RANK: Record<IssuePriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

const QUICK_VIEWS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All projects" },
  { id: "in_progress", label: "In Progress" },
  { id: "planned", label: "Planned" },
  { id: "backlog", label: "Backlog" },
  { id: "paused", label: "Paused" },
  { id: "completed", label: "Completed" },
];

let templateSeq = 0;

function createTemplateProjectId(slug: string): string {
  templateSeq += 1;
  return `${slug}-${Date.now()}-${templateSeq}`;
}

/* --------------------- ISOMETRIC CUBE CLUSTER MARK ------------------------ */

interface IsoCubeSpec {
  id: string;
  x: number;
  y: number;
  strokeOpacity: number;
  delayMs: number;
  hoverShiftClass: string;
  highlight?: boolean;
}

function IsoCubePath({
  cx,
  cy,
  strokeOpacity,
  highlight = false,
}: {
  cx: number;
  cy: number;
  strokeOpacity: number;
  highlight?: boolean;
}) {
  const w = 9.2;
  const h = 5.3;
  const d = 10.8;

  const top = `M ${cx} ${cy} L ${cx + w} ${cy + h} L ${cx} ${cy + 2 * h} L ${cx - w} ${cy + h} Z`;
  const left = `M ${cx - w} ${cy + h} L ${cx} ${cy + 2 * h} L ${cx} ${cy + 2 * h + d} L ${cx - w} ${cy + h + d} Z`;
  const right = `M ${cx + w} ${cy + h} L ${cx} ${cy + 2 * h} L ${cx} ${cy + 2 * h + d} L ${cx + w} ${cy + h + d} Z`;

  return (
    <g>
      <path
        d={left}
        fill="var(--plane-canvas)"
        fillOpacity={highlight ? "0.98" : "0.92"}
        stroke="currentColor"
        strokeOpacity={strokeOpacity}
        strokeWidth={highlight ? "1.3" : "1.1"}
        strokeLinejoin="round"
      />
      <path
        d={right}
        fill="var(--plane-canvas)"
        fillOpacity={highlight ? "0.98" : "0.92"}
        stroke="currentColor"
        strokeOpacity={strokeOpacity}
        strokeWidth={highlight ? "1.3" : "1.1"}
        strokeLinejoin="round"
      />
      <path
        d={top}
        fill={highlight ? "var(--plane-surface)" : "var(--plane-canvas)"}
        fillOpacity={highlight ? "0.98" : "0.92"}
        stroke="currentColor"
        strokeOpacity={strokeOpacity}
        strokeWidth={highlight ? "1.35" : "1.1"}
        strokeLinejoin="round"
      />
      {highlight && (
        <g className="nexus-cube-edge-pulse">
          <path
            d={top}
            fill="var(--plane-accent)"
            fillOpacity="0.14"
            stroke="var(--plane-accent)"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d={right}
            fill="none"
            stroke="var(--plane-accent)"
            strokeOpacity="0.65"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
}

/**
 * Iconic Linear-style 2x2x2 isometric wireframe cube cluster with staggered
 * wave breathing, precision hero-module lift & dock cycle, and hover expansion
 * (GPU-composited transform + opacity only; respects prefers-reduced-motion).
 */
function LinearProjectsCubeIllustration() {
  const originX = 33;
  const originTopY = 14;
  const sx = 11.2;
  const sy = 6.5;
  const dz = 13.4;

  // Painter's algorithm order: back-to-front, bottom-to-top
  const cubes: IsoCubeSpec[] = [
    // Bottom layer (z = 0)
    {
      id: "b-back",
      x: originX,
      y: originTopY + dz,
      strokeOpacity: 0.24,
      delayMs: 0,
      hoverShiftClass: "group-hover:translate-y-[0.5px]",
    },
    {
      id: "b-left",
      x: originX - sx,
      y: originTopY + dz + sy,
      strokeOpacity: 0.34,
      delayMs: 180,
      hoverShiftClass: "group-hover:-translate-x-[1px] group-hover:translate-y-[0.8px]",
    },
    {
      id: "b-right",
      x: originX + sx,
      y: originTopY + dz + sy,
      strokeOpacity: 0.36,
      delayMs: 360,
      hoverShiftClass: "group-hover:translate-x-[1px] group-hover:translate-y-[0.8px]",
    },
    {
      id: "b-front",
      x: originX,
      y: originTopY + dz + 2 * sy,
      strokeOpacity: 0.44,
      delayMs: 540,
      hoverShiftClass: "group-hover:translate-y-[1.2px]",
    },
    // Top layer (z = 1)
    {
      id: "t-back",
      x: originX,
      y: originTopY,
      strokeOpacity: 0.42,
      delayMs: 240,
      hoverShiftClass: "group-hover:-translate-y-[1.6px]",
    },
    {
      id: "t-left",
      x: originX - sx,
      y: originTopY + sy,
      strokeOpacity: 0.54,
      delayMs: 420,
      hoverShiftClass: "group-hover:-translate-x-[1.4px] group-hover:-translate-y-[1px]",
    },
    {
      id: "t-hero",
      x: originX + sx,
      y: originTopY + sy - 0.8,
      strokeOpacity: 0.94,
      delayMs: 0,
      hoverShiftClass: "group-hover:translate-x-[2px] group-hover:-translate-y-[2.6px]",
      highlight: true,
    },
    {
      id: "t-front",
      x: originX,
      y: originTopY + 2 * sy,
      strokeOpacity: 0.64,
      delayMs: 680,
      hoverShiftClass: "group-hover:-translate-y-[0.8px]",
    },
  ];

  return (
    <div
      aria-hidden="true"
      className="group mb-4 inline-flex cursor-default items-center"
    >
      <svg
        viewBox="0 0 68 72"
        fill="none"
        className="size-[72px] overflow-visible text-[var(--plane-text)]"
      >
        {/* Subtle isometric ground shadow synced with cluster elevation */}
        <ellipse
          cx="33"
          cy="65.5"
          rx="18"
          ry="4.2"
          fill="currentColor"
          fillOpacity="0.16"
          className="nexus-cube-shadow"
        />

        {cubes.map((cube) => (
          <g
            key={cube.id}
            className={`transition-transform duration-300 ease-out ${cube.hoverShiftClass}`}
          >
            <g
              className={cube.highlight ? "nexus-cube-dock" : "nexus-cube-wave"}
              style={
                cube.highlight
                  ? undefined
                  : { animationDelay: `${cube.delayMs}ms` }
              }
            >
              <IsoCubePath
                cx={cube.x}
                cy={cube.y}
                strokeOpacity={cube.strokeOpacity}
                highlight={cube.highlight}
              />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ------------------------- DOCUMENTATION MODAL ---------------------------- */

interface ProjectsDocsModalProps {
  open: boolean;
  onClose: () => void;
  onCreateFromTemplate: (tpl: ProjectTemplate) => void;
  onOpenNewProject: () => void;
}

function ProjectsDocsModal({
  open,
  onClose,
  onCreateFromTemplate,
  onOpenNewProject,
}: ProjectsDocsModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Projects documentation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-2xl"
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--plane-text)]">
            <PageDocIcon className="size-4 text-[var(--plane-accent-text)]" />
            <span>Projects Documentation</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close documentation"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--plane-text)]">
              Organizing Work with Projects
            </h3>
            <p className="text-pretty leading-relaxed text-[var(--plane-text-secondary)]">
              Projects group related issues, milestones, and specifications
              around a single deliverable outcome—such as a feature launch,
              platform migration, or quarterly initiative.
            </p>
            <ul className="space-y-1.5 pt-1 text-[var(--plane-text-secondary)]">
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Press{" "}
                  <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    N
                  </kbd>{" "}
                  then{" "}
                  <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    P
                  </kbd>{" "}
                  anytime on this screen to launch a new project.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Switch between <strong className="text-[var(--plane-text)]">List</strong>,{" "}
                  <strong className="text-[var(--plane-text)]">Board</strong>, and{" "}
                  <strong className="text-[var(--plane-text)]">Timeline</strong>{" "}
                  layouts from the Display menu.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Scope a project to a workspace label to automatically track
                  open issues and completion percentage.
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 border-t border-[var(--plane-border)] pt-4">
            <p className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
              Starter blueprints
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STARTER_PROJECT_TEMPLATES.map((tpl) => {
                const statusMeta = PROJECT_STATUS_MAP[tpl.status];
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onCreateFromTemplate(tpl);
                      onClose();
                    }}
                    className="group flex flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-3 text-left transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-7 items-center justify-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] group-hover:text-[var(--plane-accent-text)]">
                        <ProjectIcon icon={tpl.icon} className="size-3.5" />
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[var(--plane-text-muted)]">
                        <span
                          className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <p className="truncate font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                        {tpl.name}
                      </p>
                      <span className="rounded bg-[var(--plane-elevated)] px-1 py-px font-mono text-[9.5px] text-[var(--plane-text-muted)]">
                        {tpl.key}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[var(--plane-text-muted)]">
                      {tpl.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex h-12 shrink-0 items-center justify-end gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenNewProject();
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="size-3.5" />
            <span>New project</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- MAIN COMPONENT ----------------------------- */

export function ProjectsView({
  scope = "workspace",
  teamName = "Mao Seavik",
  projects,
  users,
  projectProgressMap,
  projectCountsMap,
  onSelectProject,
  onOpenCreateProject,
  onQuickCreateProject,
  onEditProject,
  onDeleteProject,
  onOpenViews,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [leadFilter, setLeadFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [displayMode, setDisplayMode] = useState<DisplayMode>("list");
  const [sortOrder, setSortOrder] = useState<SortOrder>("name");
  const [showSummary, setShowSummary] = useState(true);
  const [showPriority, setShowPriority] = useState(true);
  const [showLead, setShowLead] = useState(true);
  const [showTargetDate, setShowTargetDate] = useState(true);
  const [showProgress, setShowProgress] = useState(true);
  const [teamFavorite, setTeamFavorite] = useState(false);

  const [viewsMenuOpen, setViewsMenuOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const viewsMenuRef = useRef<HTMLDivElement | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const chordArmedRef = useRef(false);
  const chordTimerRef = useRef<number | null>(null);

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (!viewsMenuOpen && !filterMenuOpen && !displayMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (viewsMenuRef.current && !viewsMenuRef.current.contains(target)) {
        setViewsMenuOpen(false);
      }
      if (filterMenuRef.current && !filterMenuRef.current.contains(target)) {
        setFilterMenuOpen(false);
      }
      if (displayMenuRef.current && !displayMenuRef.current.contains(target)) {
        setDisplayMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setViewsMenuOpen(false);
        setFilterMenuOpen(false);
        setDisplayMenuOpen(false);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [viewsMenuOpen, filterMenuOpen, displayMenuOpen]);

  // Live `N` then `P` keyboard chord to create a new project
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (docsOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "n" && !chordArmedRef.current) {
        chordArmedRef.current = true;
        if (chordTimerRef.current !== null) {
          window.clearTimeout(chordTimerRef.current);
        }
        chordTimerRef.current = window.setTimeout(() => {
          chordArmedRef.current = false;
          chordTimerRef.current = null;
        }, 1200);
        return;
      }

      if (key === "p" && chordArmedRef.current) {
        e.preventDefault();
        chordArmedRef.current = false;
        if (chordTimerRef.current !== null) {
          window.clearTimeout(chordTimerRef.current);
          chordTimerRef.current = null;
        }
        onOpenCreateProject();
        return;
      }

      if (chordArmedRef.current) {
        chordArmedRef.current = false;
        if (chordTimerRef.current !== null) {
          window.clearTimeout(chordTimerRef.current);
          chordTimerRef.current = null;
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (chordTimerRef.current !== null) {
        window.clearTimeout(chordTimerRef.current);
      }
    };
  }, [docsOpen, onOpenCreateProject]);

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
    const list = projects.filter((project) => {
      const st = project.status ?? "planned";
      if (statusFilter !== "all" && st !== statusFilter) return false;
      const pr = project.priority ?? "medium";
      if (priorityFilter !== "all" && pr !== priorityFilter) return false;
      if (leadFilter === "unassigned" && project.leadId != null) return false;
      if (
        leadFilter !== "all" &&
        leadFilter !== "unassigned" &&
        String(project.leadId ?? "") !== leadFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        project.name.toLowerCase().includes(q) ||
        project.key.toLowerCase().includes(q) ||
        (project.summary?.toLowerCase().includes(q) ?? false) ||
        (project.labelName?.toLowerCase().includes(q) ?? false)
      );
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "progress") {
        return (projectProgressMap[b.id] ?? 0) - (projectProgressMap[a.id] ?? 0);
      }
      if (sortOrder === "priority") {
        const ra = PRIORITY_RANK[a.priority ?? "medium"];
        const rb = PRIORITY_RANK[b.priority ?? "medium"];
        return ra - rb || a.name.localeCompare(b.name);
      }
      if (sortOrder === "target") {
        const da = a.targetDate ?? "9999-12-31";
        const db = b.targetDate ?? "9999-12-31";
        return da.localeCompare(db) || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [
    projects,
    statusFilter,
    priorityFilter,
    leadFilter,
    search,
    sortOrder,
    projectProgressMap,
  ]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (leadFilter !== "all" ? 1 : 0) +
    (search.trim().length > 0 ? 1 : 0);

  function resetFilters() {
    setStatusFilter("all");
    setPriorityFilter("all");
    setLeadFilter("all");
    setSearch("");
  }

  function handleCreateFromTemplate(tpl: ProjectTemplate) {
    const slug = tpl.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const created: WorkspaceProject = {
      id: createTemplateProjectId(slug),
      name: tpl.name,
      key: tpl.key,
      icon: tpl.icon,
      labelName: tpl.labelName,
      summary: tpl.summary,
      description: tpl.description,
      status: tpl.status,
      priority: tpl.priority,
      leadId: users[0]?.id ?? null,
      startDate: null,
      targetDate: null,
    };
    onQuickCreateProject(created);
  }

  const activeLeadName =
    leadFilter === "unassigned"
      ? "Unassigned"
      : leadFilter !== "all"
        ? (userMap.get(Number(leadFilter))?.name ?? "Lead")
        : null;

  return (
    <div className="flex min-h-full flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Minimal Linear Header Bar */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {scope === "team" ? (
            <>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/25">
                <TeamSquareIcon className="size-3.5" />
              </span>
              <span className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                {teamName}
              </span>
              <span className="text-xs text-[var(--plane-text-muted)]">›</span>
              <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
                Projects
              </h1>
              <button
                type="button"
                onClick={() => setTeamFavorite((prev) => !prev)}
                aria-label="Favorite team projects"
                aria-pressed={teamFavorite}
                className={`flex size-6 items-center justify-center rounded-md transition hover:bg-[var(--plane-hover)] ${
                  teamFavorite
                    ? "text-amber-500"
                    : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                }`}
              >
                <StarIcon filled={teamFavorite} className="size-3.5" />
              </button>
            </>
          ) : (
            <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
              Projects
            </h1>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCreateProject}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <PlusIcon className="size-3.5" />
          <span>New project</span>
        </button>
      </header>

      {/* Row 2: All projects pill + Views trigger (left) | Circular Filter & Display controls (right) */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            aria-pressed={statusFilter === "all"}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
              statusFilter === "all"
                ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <span>All projects</span>
            {projects.length > 0 && (
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                {projects.length}
              </span>
            )}
          </button>

          {statusFilter !== "all" && (
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--plane-elevated)] px-3 text-xs font-medium text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
            >
              <span
                className={`size-1.5 rounded-full ${PROJECT_STATUS_MAP[statusFilter].dotClass}`}
              />
              <span>{PROJECT_STATUS_MAP[statusFilter].label}</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                {statusCounts[statusFilter]}
              </span>
            </button>
          )}

          {/* Subtle Stacked-Layers Quick Views Menu Button (matches reference screenshot) */}
          <div ref={viewsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setViewsMenuOpen((prev) => !prev);
                setFilterMenuOpen(false);
                setDisplayMenuOpen(false);
              }}
              aria-label="Project views"
              aria-expanded={viewsMenuOpen}
              title="Project views"
              className={`flex size-7 items-center justify-center rounded-md transition ${
                viewsMenuOpen
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <LayersIcon className="size-3.5" />
            </button>

            {viewsMenuOpen && (
              <div className="animate-modal-in absolute top-9 left-0 z-40 w-52 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl">
                <p className="px-2 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Project views
                </p>
                {QUICK_VIEWS.map((view) => {
                  const selected = statusFilter === view.id;
                  return (
                    <button
                      key={view.id}
                      type="button"
                      onClick={() => {
                        setStatusFilter(view.id);
                        setViewsMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition ${
                        selected
                          ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                          : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {view.id === "all" ? (
                          <LayersIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                        ) : (
                          <span
                            className={`size-2 rounded-full ${PROJECT_STATUS_MAP[view.id].dotClass}`}
                          />
                        )}
                        <span>{view.label}</span>
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                        {statusCounts[view.id]}
                      </span>
                    </button>
                  );
                })}
                {onOpenViews && (
                  <div className="mt-1 border-t border-[var(--plane-border)] pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setViewsMenuOpen(false);
                        onOpenViews();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <PlusIcon className="size-3.5" />
                      <span>Manage custom views</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Circular Filter + Display Buttons */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Filter Popover */}
          <div ref={filterMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setFilterMenuOpen((prev) => !prev);
                setDisplayMenuOpen(false);
                setViewsMenuOpen(false);
              }}
              aria-label="Filter projects"
              aria-expanded={filterMenuOpen}
              className={`relative flex size-7 items-center justify-center rounded-full border transition ${
                filterMenuOpen || activeFilterCount > 0
                  ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <FilterSlidersIcon className="size-3.5" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[var(--plane-accent)]" />
              )}
            </button>

            {filterMenuOpen && (
              <div className="animate-modal-in absolute top-9 right-0 z-40 w-68 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
                    Filter projects
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-[11px] font-medium text-[var(--plane-accent-text)] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Search */}
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, key, summary..."
                    aria-label="Search projects"
                    className="h-7 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pr-7 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                    >
                      <XIcon className="size-3" />
                    </button>
                  )}
                </div>

                {/* Status Filter */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Status
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_VIEWS.map((opt) => {
                      const active = statusFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStatusFilter(opt.id)}
                          className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                            active
                              ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                              : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          {opt.id !== "all" && (
                            <span
                              className={`size-1.5 rounded-full ${PROJECT_STATUS_MAP[opt.id].dotClass}`}
                            />
                          )}
                          <span>{opt.id === "all" ? "All" : opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Priority Filter */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Priority
                  </p>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setPriorityFilter("all")}
                      className={`inline-flex h-6 items-center rounded-md border px-2 text-[11px] font-medium transition ${
                        priorityFilter === "all"
                          ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                          : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      All
                    </button>
                    {ISSUE_PRIORITIES.map((p) => {
                      const active = priorityFilter === p.value;
                      return (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setPriorityFilter(p.value)}
                          className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                            active
                              ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                              : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          <PriorityIcon priority={p.value} className="size-3" />
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Lead Filter */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="projects-lead-filter"
                    className="block text-[11px] font-medium text-[var(--plane-text-muted)]"
                  >
                    Lead
                  </label>
                  <select
                    id="projects-lead-filter"
                    value={leadFilter}
                    onChange={(e) => setLeadFilter(e.target.value)}
                    className="h-7 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                  >
                    <option value="all">All leads</option>
                    <option value="unassigned">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Display Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDisplayMenuOpen((prev) => !prev);
                setFilterMenuOpen(false);
                setViewsMenuOpen(false);
              }}
              aria-label="Display options"
              aria-expanded={displayMenuOpen}
              className={`flex size-7 items-center justify-center rounded-full border transition ${
                displayMenuOpen || displayMode !== "list"
                  ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <DisplaySlidersIcon className="size-3.5" />
            </button>

            {displayMenuOpen && (
              <div className="animate-modal-in absolute top-9 right-0 z-40 w-64 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                {/* Layout Switcher */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Layout
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]">
                    {(
                      [
                        {
                          id: "list",
                          label: "List",
                          icon: <ListViewIcon className="size-3" />,
                        },
                        {
                          id: "board",
                          label: "Board",
                          icon: <BoardViewIcon className="size-3" />,
                        },
                        {
                          id: "timeline",
                          label: "Timeline",
                          icon: <TimelineIcon className="size-3" />,
                        },
                      ] as Array<{
                        id: DisplayMode;
                        label: string;
                        icon: React.ReactNode;
                      }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDisplayMode(opt.id)}
                        className={`inline-flex items-center justify-center gap-1 rounded-md py-1 font-medium transition ${
                          displayMode === opt.id
                            ? "bg-[var(--plane-surface)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                            : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ordering */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Ordering
                  </p>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]">
                    {(
                      [
                        { id: "name", label: "Name" },
                        { id: "progress", label: "Progress" },
                        { id: "priority", label: "Priority" },
                        { id: "target", label: "Target date" },
                      ] as Array<{ id: SortOrder; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortOrder(opt.id)}
                        className={`rounded-md py-1 font-medium transition ${
                          sortOrder === opt.id
                            ? "bg-[var(--plane-surface)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                            : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Display Properties */}
                <div className="space-y-2 border-t border-[var(--plane-border)] pt-2.5 text-xs">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Display properties
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {[
                      {
                        label: "Summary",
                        active: showSummary,
                        toggle: () => setShowSummary((v) => !v),
                      },
                      {
                        label: "Priority",
                        active: showPriority,
                        toggle: () => setShowPriority((v) => !v),
                      },
                      {
                        label: "Lead",
                        active: showLead,
                        toggle: () => setShowLead((v) => !v),
                      },
                      {
                        label: "Target date",
                        active: showTargetDate,
                        toggle: () => setShowTargetDate((v) => !v),
                      },
                      {
                        label: "Progress",
                        active: showProgress,
                        toggle: () => setShowProgress((v) => !v),
                      },
                    ].map((prop) => (
                      <button
                        key={prop.label}
                        type="button"
                        onClick={prop.toggle}
                        aria-pressed={prop.active}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                          prop.active
                            ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                            : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        {prop.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Active Filter Strip (only shown when filters are applied) */}
      {activeFilterCount > 0 && projects.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[var(--plane-border)]/70 bg-[var(--plane-sidebar)]/50 px-4 py-1.5 text-[11px] sm:px-5">
          {statusFilter !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[var(--plane-text-secondary)]">
              Status: {PROJECT_STATUS_MAP[statusFilter].label}
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                aria-label="Remove status filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}
          {priorityFilter !== "all" && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[var(--plane-text-secondary)]">
              Priority: {PRIORITY_MAP[priorityFilter].label}
              <button
                type="button"
                onClick={() => setPriorityFilter("all")}
                aria-label="Remove priority filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}
          {activeLeadName && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[var(--plane-text-secondary)]">
              Lead: {activeLeadName}
              <button
                type="button"
                onClick={() => setLeadFilter("all")}
                aria-label="Remove lead filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}
          {search.trim() && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[var(--plane-text-secondary)]">
              Search: &ldquo;{search.trim()}&rdquo;
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Remove search filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto text-[11px] font-medium text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {projects.length === 0 ? (
          /* Matches Linear reference screenshot 1-to-1 */
          <div className="flex min-h-full items-center justify-center px-6 py-16">
            <div className="w-full max-w-[390px] text-left">
              <LinearProjectsCubeIllustration />

              <h2 className="text-balance text-[15px] font-semibold text-[var(--plane-text)]">
                Projects
              </h2>

              <p className="mt-2.5 text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                Projects are larger units of work with a clear outcome, such as
                a new feature you want to ship. They can be shared across
                multiple teams and are comprised of issues and optional
                documents.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenCreateProject}
                  className="inline-flex h-8.5 items-center gap-2 rounded-full bg-[var(--plane-accent)] px-4 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
                >
                  <span>Create new project</span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded border border-white/25 bg-white/15 px-1 font-mono text-[10px] leading-none text-white">
                      N
                    </kbd>
                    <span className="text-[11px] font-normal text-white/75">
                      then
                    </span>
                    <kbd className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded border border-white/25 bg-white/15 px-1 font-mono text-[10px] leading-none text-white">
                      P
                    </kbd>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDocsOpen(true)}
                  className="inline-flex h-8.5 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-4 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
                >
                  Documentation
                </button>
              </div>
            </div>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-semibold text-[var(--plane-text)]">
              No matching projects
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              Try clearing your active filters or search query.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
            >
              Reset filters
            </button>
          </div>
        ) : displayMode === "list" ? (
          /* Clean Full-Bleed Linear Projects Table */
          <div>
            <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_124px_92px_132px_108px_116px_68px] items-center gap-3 border-b border-[var(--plane-border)]/70 bg-[var(--plane-canvas)] px-5 py-2.5 text-[11.5px] font-medium text-[var(--plane-text-muted)] lg:grid">
              <span>Name</span>
              <span>Status</span>
              <span>{showPriority ? "Priority" : ""}</span>
              <span>{showLead ? "Lead" : ""}</span>
              <span>{showTargetDate ? "Target date" : ""}</span>
              <span className="text-right">
                {showProgress ? "Progress" : ""}
              </span>
              <span className="sr-only">Actions</span>
            </div>

            <div className="divide-y divide-[var(--plane-border)]/50">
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

                return (
                  <div
                    key={project.id}
                    className="group flex flex-col gap-2.5 px-4 py-3 transition hover:bg-[var(--plane-hover)] sm:px-5 lg:grid lg:grid-cols-[minmax(0,1fr)_124px_92px_132px_108px_116px_68px] lg:items-center lg:gap-3"
                  >
                    {/* Identity */}
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="flex min-w-0 items-center gap-2.5 text-left"
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] transition group-hover:text-[var(--plane-accent-text)]">
                        <ProjectIcon icon={project.icon} className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                            {project.name}
                          </span>
                          <span className="shrink-0 font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                            {project.key}
                          </span>
                        </div>
                        {showSummary && project.summary && (
                          <p className="mt-0.5 truncate text-xs text-[var(--plane-text-muted)]">
                            {project.summary}
                          </p>
                        )}
                      </div>
                    </button>

                    {/* Mobile Metadata Strip */}
                    <div className="flex flex-wrap items-center gap-2 pl-9.5 text-xs lg:hidden">
                      <span className="inline-flex items-center gap-1.5 text-[var(--plane-text-secondary)]">
                        <span
                          className={`size-2 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </span>
                      {showPriority && (
                        <span className="inline-flex items-center gap-1 capitalize text-[var(--plane-text-muted)]">
                          <PriorityIcon
                            priority={priority}
                            className="size-3"
                          />
                          {priority}
                        </span>
                      )}
                      {showTargetDate && project.targetDate && (
                        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                          {formatShortDate(project.targetDate)}
                        </span>
                      )}
                      {showProgress && (
                        <span className="ml-auto font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                          {pct}% ({counts.open}/{counts.total})
                        </span>
                      )}
                    </div>

                    {/* Desktop Status */}
                    <div className="hidden items-center gap-2 text-xs text-[var(--plane-text-secondary)] lg:flex">
                      <span
                        className={`size-2 shrink-0 rounded-full ${statusMeta.dotClass}`}
                      />
                      <span className="truncate">{statusMeta.label}</span>
                    </div>

                    {/* Desktop Priority */}
                    <div className="hidden items-center gap-1.5 text-xs capitalize text-[var(--plane-text-secondary)] lg:flex">
                      {showPriority && (
                        <>
                          <PriorityIcon
                            priority={priority}
                            className="size-3.5"
                          />
                          <span className="truncate">{priority}</span>
                        </>
                      )}
                    </div>

                    {/* Desktop Lead */}
                    <div className="hidden min-w-0 items-center gap-2 lg:flex">
                      {showLead &&
                        (lead ? (
                          <>
                            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                              {getInitials(lead.name)}
                            </span>
                            <span className="truncate text-xs text-[var(--plane-text-secondary)]">
                              {lead.name.split(/\s+/)[0]}
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-[var(--plane-text-muted)]">
                            —
                          </span>
                        ))}
                    </div>

                    {/* Desktop Target Date */}
                    <div className="hidden items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] lg:flex">
                      {showTargetDate &&
                        (project.targetDate ? (
                          <>
                            <CalendarIcon className="size-3 text-[var(--plane-text-muted)]" />
                            <span>{formatShortDate(project.targetDate)}</span>
                          </>
                        ) : (
                          <span className="text-[var(--plane-text-muted)]">
                            —
                          </span>
                        ))}
                    </div>

                    {/* Desktop Progress */}
                    <div className="hidden items-center justify-end gap-2 lg:flex">
                      {showProgress && (
                        <>
                          <ProjectProgressPie
                            percent={pct}
                            className="size-3.5 text-[var(--plane-text-secondary)]"
                          />
                          <span className="font-mono text-xs tabular-nums text-[var(--plane-text)]">
                            {pct}%
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                            {counts.total}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Hover Actions */}
                    <div className="flex items-center justify-end gap-0.5 lg:opacity-0 lg:transition lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                      {confirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProject(project.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-rose-600 px-1.5 py-0.5 text-[10.5px] font-medium text-white hover:bg-rose-500"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-[var(--plane-border)] px-1 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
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
                            className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                          >
                            <EditIcon className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(project.id)}
                            aria-label={`Delete ${project.name}`}
                            className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <TrashIcon className="size-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : displayMode === "board" ? (
          /* Clean Status Board View */
          <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-5">
            {PROJECT_STATUSES.map((statusCol) => {
              const items = filteredProjects.filter(
                (p) => (p.status ?? "planned") === statusCol.value,
              );
              return (
                <div
                  key={statusCol.value}
                  className="flex flex-col rounded-xl border border-[var(--plane-border)] bg-[var(--plane-sidebar)]/60 p-2.5"
                >
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--plane-text)]">
                      <span
                        className={`size-2 rounded-full ${statusCol.dotClass}`}
                      />
                      <span>{statusCol.label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                        {items.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenCreateProject}
                      aria-label={`New ${statusCol.label} project`}
                      className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    >
                      <PlusIcon className="size-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {items.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[var(--plane-border)]/70 px-3 py-5 text-center text-[11px] text-[var(--plane-text-muted)]">
                        No projects
                      </div>
                    ) : (
                      items.map((project) => {
                        const pct = projectProgressMap[project.id] ?? 0;
                        const lead =
                          project.leadId != null
                            ? (userMap.get(project.leadId) ?? null)
                            : null;
                        return (
                          <div
                            key={project.id}
                            className="group rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 transition hover:border-[var(--plane-border-strong)]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectProject(project.id)}
                                className="flex min-w-0 items-center gap-2 text-left"
                              >
                                <span className="flex size-6 shrink-0 items-center justify-center rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)]">
                                  <ProjectIcon
                                    icon={project.icon}
                                    className="size-3"
                                  />
                                </span>
                                <span className="truncate text-xs font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                                  {project.name}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditProject(project)}
                                aria-label={`Edit ${project.name}`}
                                className="flex size-6 shrink-0 items-center justify-center rounded text-[var(--plane-text-muted)] opacity-0 transition group-hover:opacity-100 hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                              >
                                <EditIcon className="size-3" />
                              </button>
                            </div>

                            {showSummary && project.summary && (
                              <p className="mt-1.5 line-clamp-2 text-[11.5px] text-[var(--plane-text-muted)]">
                                {project.summary}
                              </p>
                            )}

                            <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--plane-text-muted)]">
                              <div className="flex items-center gap-1.5">
                                {showPriority && (
                                  <PriorityIcon
                                    priority={project.priority ?? "medium"}
                                    className="size-3"
                                  />
                                )}
                                {showLead && lead && (
                                  <span
                                    title={lead.name}
                                    className="flex size-4.5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text)]"
                                  >
                                    {getInitials(lead.name)}
                                  </span>
                                )}
                              </div>
                              {showProgress && (
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--plane-text-secondary)]">
                                  <ProjectProgressPie
                                    percent={pct}
                                    className="size-3"
                                  />
                                  {pct}%
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Clean Lightweight Timeline Roadmap View */
          <div className="divide-y divide-[var(--plane-border)]/50">
            <div className="sticky top-0 z-10 hidden grid-cols-[240px_120px_minmax(0,1fr)_90px] items-center gap-4 border-b border-[var(--plane-border)]/70 bg-[var(--plane-canvas)] px-5 py-2.5 text-[11.5px] font-medium text-[var(--plane-text-muted)] md:grid">
              <span>Project</span>
              <span>Window</span>
              <span>Delivery track</span>
              <span className="text-right">Completion</span>
            </div>

            {filteredProjects.map((project) => {
              const pct = projectProgressMap[project.id] ?? 0;
              const statusMeta =
                PROJECT_STATUS_MAP[project.status ?? "planned"];
              const dateRange =
                project.startDate && project.targetDate
                  ? `${formatShortDate(project.startDate)} → ${formatShortDate(project.targetDate)}`
                  : project.targetDate
                    ? `Due ${formatShortDate(project.targetDate)}`
                    : "No dates set";

              return (
                <div
                  key={project.id}
                  className="group grid grid-cols-1 items-center gap-3 px-4 py-3.5 transition hover:bg-[var(--plane-hover)] sm:px-5 md:grid-cols-[240px_120px_minmax(0,1fr)_90px] md:gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="flex min-w-0 items-center gap-2.5 text-left"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)]">
                      <ProjectIcon icon={project.icon} className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                        {project.name}
                      </p>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--plane-text-muted)]">
                        <span
                          className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </span>
                    </div>
                  </button>

                  <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                    {dateRange}
                  </span>

                  <div className="relative h-6 w-full overflow-hidden rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                    <div
                      className="flex h-full items-center bg-[var(--plane-accent)]/20 px-2 transition-all duration-200"
                      style={{ width: `${Math.max(pct, 8)}%` }}
                    >
                      <span className="truncate font-mono text-[10px] font-medium text-[var(--plane-accent-text)]">
                        {project.key}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 font-mono text-xs tabular-nums text-[var(--plane-text)]">
                    <ProjectProgressPie
                      percent={pct}
                      className="size-3.5 text-[var(--plane-text-secondary)]"
                    />
                    <span>{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ProjectsDocsModal
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        onCreateFromTemplate={handleCreateFromTemplate}
        onOpenNewProject={onOpenCreateProject}
      />
    </div>
  );
}
