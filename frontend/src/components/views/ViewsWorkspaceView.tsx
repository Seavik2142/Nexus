"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BoardViewIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CubeIcon,
  CycleIcon,
  DisplaySlidersIcon,
  EditIcon,
  FilterSlidersIcon,
  FocusTargetIcon,
  IntakeIcon,
  LayersIcon,
  ListViewIcon,
  PageDocIcon,
  PlusIcon,
  PriorityIcon,
  ProjectProgressPie,
  PullRequestIcon,
  SearchIcon,
  StarIcon,
  StatusIcon,
  TagIcon,
  TeamSquareIcon,
  TrashIcon,
  UserCheckIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  PROJECT_STATUS_MAP,
  PROJECT_STATUSES,
  ProjectIcon,
  type ProjectStatus,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { ErrorBanner } from "@/components/ui/StateViews";
import { formatCompactRelative } from "@/lib/inbox-utils";
import {
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  PRIORITY_MAP,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type {
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
} from "@/types/issue";

export type ViewTarget = "issues" | "projects";
export type ViewVisibility = "workspace" | "personal";
export type ViewAssigneeFilter =
  | "any"
  | "mine"
  | "unassigned"
  | `user:${number}`;
export type ViewIconType =
  | "layers"
  | "cycle"
  | "review"
  | "target"
  | "intake"
  | "sliders";

export interface SavedViewFilters {
  status: IssueStatus | "all";
  projectStatus: ProjectStatus | "all";
  priority: IssuePriority | "all";
  assignee: ViewAssigneeFilter;
  labelId: string;
  search: string;
}

export interface SavedViewItem {
  id: string;
  target: ViewTarget;
  name: string;
  description: string;
  icon: ViewIconType;
  visibility: ViewVisibility;
  favorite: boolean;
  ownerName: string;
  updatedAt: string;
  filters: SavedViewFilters;
}

type SortOrder = "name" | "count" | "updated";
type DetailDisplayMode = "list" | "board";
type FilterPopover = "status" | "priority" | "assignee" | "label" | null;

const GROUP_ORDER: IssueStatus[] = [
  "in_progress",
  "in_review",
  "todo",
  "backlog",
  "done",
  "canceled",
];

const VIEW_ICON_OPTIONS: Array<{
  id: ViewIconType;
  label: string;
  tintClass: string;
}> = [
  {
    id: "layers",
    label: "Stack",
    tintClass: "text-[var(--plane-accent-text)] bg-[var(--plane-accent-soft)]",
  },
  {
    id: "cycle",
    label: "Sprint",
    tintClass: "text-amber-500 bg-amber-500/12",
  },
  {
    id: "review",
    label: "Review",
    tintClass: "text-sky-500 bg-sky-500/12",
  },
  {
    id: "target",
    label: "Focus",
    tintClass: "text-rose-500 bg-rose-500/12",
  },
  {
    id: "intake",
    label: "Triage",
    tintClass: "text-emerald-500 bg-emerald-500/12",
  },
  {
    id: "sliders",
    label: "Filter",
    tintClass: "text-[var(--plane-text-secondary)] bg-[var(--plane-elevated)]",
  },
];

const STARTER_TEMPLATES: Array<{
  id: string;
  target: ViewTarget;
  name: string;
  description: string;
  icon: ViewIconType;
  filters: SavedViewFilters;
}> = [
  {
    id: "starter-active",
    target: "issues",
    name: "Active Sprint",
    description: "Issues currently in progress across the team",
    icon: "cycle",
    filters: {
      status: "in_progress",
      projectStatus: "all",
      priority: "all",
      assignee: "any",
      labelId: "",
      search: "",
    },
  },
  {
    id: "starter-review",
    target: "issues",
    name: "Ready for Review",
    description: "Deliverables waiting on peer review and sign-off",
    icon: "review",
    filters: {
      status: "in_review",
      projectStatus: "all",
      priority: "all",
      assignee: "any",
      labelId: "",
      search: "",
    },
  },
  {
    id: "starter-urgent",
    target: "issues",
    name: "Urgent Blockers",
    description: "Critical work items marked Urgent",
    icon: "target",
    filters: {
      status: "all",
      projectStatus: "all",
      priority: "urgent",
      assignee: "any",
      labelId: "",
      search: "",
    },
  },
  {
    id: "starter-projects-active",
    target: "projects",
    name: "In Progress Projects",
    description: "Active workspace projects currently in delivery",
    icon: "layers",
    filters: {
      status: "all",
      projectStatus: "in_progress",
      priority: "all",
      assignee: "any",
      labelId: "",
      search: "",
    },
  },
];

let viewSeq = 0;

function createViewId(name: string): string {
  viewSeq += 1;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `view-${slug || "custom"}-${Date.now()}-${viewSeq}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function areFiltersEqual(a: SavedViewFilters, b: SavedViewFilters): boolean {
  return (
    a.status === b.status &&
    a.projectStatus === b.projectStatus &&
    a.priority === b.priority &&
    a.assignee === b.assignee &&
    a.labelId === b.labelId &&
    a.search === b.search
  );
}

function filterIssuesByView(
  issues: IssueSummary[],
  filters: SavedViewFilters,
  currentUserId: number | null,
): IssueSummary[] {
  return issues.filter((item) => {
    if (filters.status !== "all" && item.status !== filters.status) {
      return false;
    }
    if (filters.priority !== "all" && item.priority !== filters.priority) {
      return false;
    }
    if (filters.assignee === "mine") {
      if (currentUserId === null || item.assignee_id !== currentUserId) {
        return false;
      }
      if (
        filters.status === "all" &&
        (item.status === "done" || item.status === "canceled")
      ) {
        return false;
      }
    } else if (filters.assignee === "unassigned") {
      if (item.assignee_id !== null) return false;
      if (
        filters.status === "all" &&
        (item.status === "done" || item.status === "canceled")
      ) {
        return false;
      }
    } else if (filters.assignee.startsWith("user:")) {
      const targetId = Number(filters.assignee.slice(5));
      if (item.assignee_id !== targetId) return false;
    }
    if (
      filters.labelId &&
      !item.labels.some((lbl) => String(lbl.id) === filters.labelId)
    ) {
      return false;
    }
    if (filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const match =
        item.title.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        item.labels.some((lbl) => lbl.name.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });
}

function filterProjectsByView(
  projects: WorkspaceProject[],
  filters: SavedViewFilters,
  currentUserId: number | null,
): WorkspaceProject[] {
  return projects.filter((proj) => {
    const st = proj.status ?? "planned";
    const prio = proj.priority ?? "medium";
    if (filters.projectStatus !== "all" && st !== filters.projectStatus) {
      return false;
    }
    if (filters.priority !== "all" && prio !== filters.priority) {
      return false;
    }
    if (filters.assignee === "mine") {
      if (currentUserId === null || proj.leadId !== currentUserId) return false;
    } else if (filters.assignee === "unassigned") {
      if (proj.leadId != null) return false;
    } else if (filters.assignee.startsWith("user:")) {
      const targetId = Number(filters.assignee.slice(5));
      if (proj.leadId !== targetId) return false;
    }
    if (filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const match =
        proj.name.toLowerCase().includes(q) ||
        proj.key.toLowerCase().includes(q) ||
        (proj.summary?.toLowerCase().includes(q) ?? false);
      if (!match) return false;
    }
    return true;
  });
}

function ViewEmblem({
  icon = "layers",
  size = "sm",
}: {
  icon?: ViewIconType;
  size?: "sm" | "md";
}) {
  const option =
    VIEW_ICON_OPTIONS.find((o) => o.id === icon) ?? VIEW_ICON_OPTIONS[0];
  const box = size === "md" ? "size-7 rounded-lg" : "size-6 rounded-md";
  const glyph = "size-3.5";

  const svg = (() => {
    switch (icon) {
      case "cycle":
        return <CycleIcon className={glyph} />;
      case "review":
        return <PullRequestIcon className={glyph} />;
      case "target":
        return <FocusTargetIcon className={glyph} />;
      case "intake":
        return <IntakeIcon className={glyph} />;
      case "sliders":
        return <FilterSlidersIcon className={glyph} />;
      default:
        return <LayersIcon className={glyph} />;
    }
  })();

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${box} ${option.tintClass}`}
    >
      {svg}
    </span>
  );
}

/**
 * Iconic Linear isometric stacked-layers Views illustration.
 * Uses subtle GPU-composited transform animation with reduced-motion fallback.
 */
function LinearStackedViewsIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group/stack mb-6 inline-flex size-20 items-center justify-start"
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        className="size-20 text-[var(--plane-text-muted)]"
      >
        {/* Bottom-most faint stacked plate */}
        <path
          d="M18 59.5 43 72c2 1 4.4 1 6.4 0L73 59.5c1.6-.8 1.6-3.1 0-3.9L49.4 43.8c-2-1-4.4-1-6.4 0L18 55.6c-1.6.8-1.6 3.1 0 3.9Z"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* 3rd plate */}
        <path
          d="M18 53.5 43 66c2 1 4.4 1 6.4 0L73 53.5c1.6-.8 1.6-3.1 0-3.9L49.4 37.8c-2-1-4.4-1-6.4 0L18 49.6c-1.6.8-1.6 3.1 0 3.9Z"
          fill="var(--plane-canvas)"
          fillOpacity="0.55"
          stroke="currentColor"
          strokeOpacity="0.34"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* 2nd main surface plate */}
        <path
          d="M18 47.5 43 60c2 1 4.4 1 6.4 0L73 47.5c1.6-.8 1.6-3.1 0-3.9L49.4 31.8c-2-1-4.4-1-6.4 0L18 43.6c-1.6.8-1.6 3.1 0 3.9Z"
          fill="var(--plane-surface)"
          stroke="currentColor"
          strokeOpacity="0.58"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Hinged open top view sheet with gentle float */}
        <g className="nexus-icon-float">
          <path
            d="M18 43.2 29.5 16.5c.8-1.9 2.9-2.8 4.8-2.2l22.2 6.8c2 .6 2.9 2.9 2 4.8L46.4 51.6c-.8 1.7-2.8 2.4-4.5 1.6L19.4 46.8c-1.5-.7-2.1-2.2-1.4-3.6Z"
            fill="var(--plane-surface)"
            stroke="var(--plane-text)"
            strokeOpacity="0.88"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M27.5 34.5 45.5 40.5"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

/* ------------------------- DOCUMENTATION MODAL ---------------------------- */

interface ViewsDocsModalProps {
  open: boolean;
  onClose: () => void;
  onCreateFromTemplate: (
    tpl: (typeof STARTER_TEMPLATES)[number],
  ) => void;
  onOpenNewView: () => void;
}

function ViewsDocsModal({
  open,
  onClose,
  onCreateFromTemplate,
  onOpenNewView,
}: ViewsDocsModalProps) {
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
      aria-label="Views documentation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-2xl"
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--plane-text)]">
            <PageDocIcon className="size-4 text-[var(--plane-accent-text)]" />
            <span>Views Documentation</span>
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
              How Custom Views Work
            </h3>
            <p className="text-pretty leading-relaxed text-[var(--plane-text-secondary)]">
              Views let you save any combination of status, priority, assignee,
              label, or keyword filters into a live, reusable list for both{" "}
              <strong className="text-[var(--plane-text)]">Issues</strong> and{" "}
              <strong className="text-[var(--plane-text)]">Projects</strong>.
            </p>
            <ul className="space-y-1.5 pt-1 text-[var(--plane-text-secondary)]">
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Press{" "}
                  <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    ⌥
                  </kbd>{" "}
                  <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    V
                  </kbd>{" "}
                  anytime inside Views to create a new view instantly.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Click any saved view to open it full-canvas, tweak filters on
                  the fly, and save changes in one click.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                <span>
                  Choose <strong className="text-[var(--plane-text)]">Workspace</strong>{" "}
                  visibility to share with everyone or{" "}
                  <strong className="text-[var(--plane-text)]">Personal</strong>{" "}
                  to keep it private.
                </span>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 border-t border-[var(--plane-border)] pt-4">
            <p className="text-[11px] font-semibold uppercase text-[var(--plane-text-muted)]">
              Quick-start templates
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STARTER_TEMPLATES.map((tpl) => (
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
                    <ViewEmblem icon={tpl.icon} size="sm" />
                    <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 text-[10px] capitalize text-[var(--plane-text-muted)]">
                      {tpl.target}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                    {tpl.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--plane-text-muted)]">
                    {tpl.description}
                  </p>
                </button>
              ))}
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
              onOpenNewView();
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="size-3.5" />
            <span>Create custom view</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------- CREATE / EDIT MODAL --------------------------- */

interface ViewFormModalProps {
  open: boolean;
  breadcrumbLabel: string;
  ownerName: string;
  defaultTarget: ViewTarget;
  issues: IssueSummary[];
  projects: WorkspaceProject[];
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  initialView: SavedViewItem | null;
  onClose: () => void;
  onSave: (view: SavedViewItem) => void;
}

function ViewFormModal(props: ViewFormModalProps) {
  if (!props.open) return null;
  return (
    <ViewFormDialog
      key={props.initialView?.id ?? `new-view-${props.defaultTarget}`}
      {...props}
    />
  );
}

function ViewFormDialog({
  breadcrumbLabel,
  ownerName,
  defaultTarget,
  issues,
  projects,
  users,
  workspaceLabels,
  currentUserId,
  initialView,
  onClose,
  onSave,
}: ViewFormModalProps) {
  const isEditing = Boolean(initialView);

  const [target, setTarget] = useState<ViewTarget>(
    initialView?.target ?? defaultTarget,
  );
  const [name, setName] = useState(initialView?.name ?? "");
  const [description, setDescription] = useState(
    initialView?.description ?? "",
  );
  const [icon, setIcon] = useState<ViewIconType>(initialView?.icon ?? "layers");
  const [visibility, setVisibility] = useState<ViewVisibility>(
    initialView?.visibility ?? "workspace",
  );
  const [status, setStatus] = useState<IssueStatus | "all">(
    initialView?.filters.status ?? "all",
  );
  const [projectStatus, setProjectStatus] = useState<ProjectStatus | "all">(
    initialView?.filters.projectStatus ?? "all",
  );
  const [priority, setPriority] = useState<IssuePriority | "all">(
    initialView?.filters.priority ?? "all",
  );
  const [assignee, setAssignee] = useState<ViewAssigneeFilter>(
    initialView?.filters.assignee ?? "any",
  );
  const [labelId, setLabelId] = useState<string>(
    initialView?.filters.labelId ?? "",
  );
  const [searchTerm, setSearchTerm] = useState(
    initialView?.filters.search ?? "",
  );
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [openPopover, setOpenPopover] = useState<FilterPopover>(null);
  const [error, setError] = useState<string | null>(null);

  const scopeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        (openPopover || iconMenuOpen) &&
        scopeRef.current &&
        !scopeRef.current.contains(e.target as Node)
      ) {
        setOpenPopover(null);
        setIconMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (openPopover || iconMenuOpen) {
          e.stopPropagation();
          setOpenPopover(null);
          setIconMenuOpen(false);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [openPopover, iconMenuOpen, onClose]);

  const draftFilters: SavedViewFilters = useMemo(
    () => ({
      status,
      projectStatus,
      priority,
      assignee,
      labelId,
      search: searchTerm.trim(),
    }),
    [status, projectStatus, priority, assignee, labelId, searchTerm],
  );

  const liveMatchCount = useMemo(
    () =>
      target === "issues"
        ? filterIssuesByView(issues, draftFilters, currentUserId).length
        : filterProjectsByView(projects, draftFilters, currentUserId).length,
    [target, issues, projects, draftFilters, currentUserId],
  );

  function submitForm() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("View name is required.");
      return;
    }

    onSave({
      id: initialView?.id ?? createViewId(trimmed),
      target,
      name: trimmed,
      description:
        description.trim() ||
        `Custom filtered ${target === "issues" ? "issue" : "project"} view`,
      icon,
      visibility,
      favorite: initialView?.favorite ?? false,
      ownerName: initialView?.ownerName ?? ownerName,
      updatedAt: nowIso(),
      filters: draftFilters,
    });
    onClose();
  }

  const selectedLabel = workspaceLabels.find((l) => String(l.id) === labelId);

  const assigneeLabel = (() => {
    if (assignee === "any") return target === "issues" ? "Assignee" : "Lead";
    if (assignee === "mine") return "Assigned to me";
    if (assignee === "unassigned") return "Unassigned";
    const id = Number(assignee.slice(5));
    return users.find((u) => u.id === id)?.name ?? "Member";
  })();

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit view" : "New view"}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitForm();
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submitForm();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="truncate text-[var(--plane-text-muted)]">
              {breadcrumbLabel}
            </span>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <span className="font-medium text-[var(--plane-text)]">
              {isEditing ? "Edit view" : "New view"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>

        <div
          ref={scopeRef}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Target Type Switch (Issues vs Projects) */}
          {!isEditing && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                View type
              </span>
              <div className="inline-flex rounded-full border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-xs">
                {(["issues", "projects"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTarget(t)}
                    className={`rounded-full px-3 py-0.5 font-medium capitalize transition ${
                      target === t
                        ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                        : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Icon + Name + Description */}
          <div className="flex items-start gap-3">
            <div className="relative shrink-0 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  setIconMenuOpen((prev) => !prev);
                }}
                aria-label="Choose view icon"
                className="flex size-9 items-center justify-center rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] transition hover:border-[var(--plane-accent)]"
              >
                <ViewEmblem icon={icon} size="md" />
              </button>

              {iconMenuOpen && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-11 left-0 z-40 w-52 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-2 shadow-xl"
                >
                  <p className="px-1.5 pb-1.5 text-[10.5px] font-medium text-[var(--plane-text-muted)]">
                    View icon
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VIEW_ICON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setIcon(opt.id);
                          setIconMenuOpen(false);
                        }}
                        className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[10.5px] transition ${
                          icon === opt.id
                            ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] text-[var(--plane-text)]"
                            : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)]"
                        }`}
                      >
                        <ViewEmblem icon={opt.id} size="sm" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="View name"
                aria-label="View name"
                autoFocus
                className="w-full bg-transparent text-base font-semibold text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                aria-label="View description"
                className="w-full bg-transparent text-[13px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Filter Pills */}
          <div className="space-y-2.5 border-t border-[var(--plane-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[var(--plane-text-muted)]">
                Filters
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                {liveMatchCount} matching{" "}
                {target === "issues"
                  ? liveMatchCount === 1
                    ? "issue"
                    : "issues"
                  : liveMatchCount === 1
                    ? "project"
                    : "projects"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Status */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIconMenuOpen(false);
                    setOpenPopover((p) => (p === "status" ? null : "status"));
                  }}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                    (target === "issues" ? status : projectStatus) !== "all"
                      ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  {target === "issues" ? (
                    <>
                      {status !== "all" && (
                        <StatusIcon status={status} className="size-3.5" />
                      )}
                      <span>
                        {status === "all" ? "Status" : STATUS_MAP[status].label}
                      </span>
                    </>
                  ) : (
                    <span>
                      {projectStatus === "all"
                        ? "Status"
                        : PROJECT_STATUS_MAP[projectStatus].label}
                    </span>
                  )}
                  <ChevronDownIcon className="size-3 opacity-60" />
                </button>

                {openPopover === "status" && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-8 left-0 z-40 w-44 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (target === "issues") setStatus("all");
                        else setProjectStatus("all");
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                    >
                      <span>Any status</span>
                      {(target === "issues" ? status : projectStatus) ===
                        "all" && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                    {target === "issues"
                      ? ISSUE_STATUSES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => {
                              setStatus(s.value);
                              setOpenPopover(null);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <StatusIcon
                                status={s.value}
                                className="size-3.5"
                              />
                              <span>{s.label}</span>
                            </span>
                            {status === s.value && (
                              <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                            )}
                          </button>
                        ))
                      : PROJECT_STATUSES.map((ps) => (
                          <button
                            key={ps.value}
                            type="button"
                            onClick={() => {
                              setProjectStatus(ps.value);
                              setOpenPopover(null);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`size-2 rounded-full ${ps.dotClass}`}
                              />
                              <span>{ps.label}</span>
                            </span>
                            {projectStatus === ps.value && (
                              <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                            )}
                          </button>
                        ))}
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIconMenuOpen(false);
                    setOpenPopover((p) =>
                      p === "priority" ? null : "priority",
                    );
                  }}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                    priority !== "all"
                      ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  {priority !== "all" && (
                    <PriorityIcon priority={priority} className="size-3.5" />
                  )}
                  <span>
                    {priority === "all"
                      ? "Priority"
                      : PRIORITY_MAP[priority].label}
                  </span>
                  <ChevronDownIcon className="size-3 opacity-60" />
                </button>

                {openPopover === "priority" && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-8 left-0 z-40 w-44 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPriority("all");
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                    >
                      <span>Any priority</span>
                      {priority === "all" && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                    {ISSUE_PRIORITIES.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => {
                          setPriority(p.value);
                          setOpenPopover(null);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <PriorityIcon priority={p.value} className="size-3.5" />
                          <span>{p.label}</span>
                        </span>
                        {priority === p.value && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Assignee / Lead */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIconMenuOpen(false);
                    setOpenPopover((p) =>
                      p === "assignee" ? null : "assignee",
                    );
                  }}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                    assignee !== "any"
                      ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <UserCheckIcon className="size-3.5 opacity-80" />
                  <span className="max-w-[120px] truncate">{assigneeLabel}</span>
                  <ChevronDownIcon className="size-3 opacity-60" />
                </button>

                {openPopover === "assignee" && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-8 left-0 z-40 max-h-56 w-52 overflow-y-auto rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                  >
                    {(
                      [
                        { id: "any", label: "Anyone" },
                        { id: "mine", label: "Assigned to me" },
                        { id: "unassigned", label: "Unassigned" },
                      ] as Array<{ id: ViewAssigneeFilter; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setAssignee(opt.id);
                          setOpenPopover(null);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                      >
                        <span>{opt.label}</span>
                        {assignee === opt.id && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    ))}
                    {users.length > 0 && (
                      <div className="my-1 border-t border-[var(--plane-border)]" />
                    )}
                    {users.map((u) => {
                      const val: ViewAssigneeFilter = `user:${u.id}`;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setAssignee(val);
                            setOpenPopover(null);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span className="truncate">{u.name}</span>
                          {assignee === val && (
                            <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Label (Issues only) */}
              {target === "issues" && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setIconMenuOpen(false);
                      setOpenPopover((p) => (p === "label" ? null : "label"));
                    }}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                      labelId
                        ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <TagIcon className="size-3.5 opacity-80" />
                    <span>
                      {selectedLabel ? `#${selectedLabel.name}` : "Label"}
                    </span>
                    <ChevronDownIcon className="size-3 opacity-60" />
                  </button>

                  {openPopover === "label" && (
                    <div
                      role="menu"
                      className="animate-modal-in absolute top-8 left-0 z-40 max-h-56 w-52 overflow-y-auto rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setLabelId("");
                          setOpenPopover(null);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                      >
                        <span>Any label</span>
                        {!labelId && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                      {workspaceLabels.map((lbl) => (
                        <button
                          key={lbl.id}
                          type="button"
                          onClick={() => {
                            setLabelId(String(lbl.id));
                            setOpenPopover(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: lbl.color }}
                            />
                            <span>#{lbl.name}</span>
                          </span>
                          {labelId === String(lbl.id) && (
                            <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Optional keyword match..."
              aria-label="Keyword filter"
              className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
            />
          </div>

          {/* Visibility */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-3.5">
            <div className="text-xs">
              <p className="font-medium text-[var(--plane-text)]">Visibility</p>
              <p className="text-[11px] text-[var(--plane-text-muted)]">
                {visibility === "workspace"
                  ? "Shared with everyone in this workspace"
                  : "Private to your personal views"}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-xs">
              {(["workspace", "personal"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setVisibility(mode)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                    visibility === mode
                      ? "bg-[var(--plane-surface)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                      : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <span className="hidden text-[11px] text-[var(--plane-text-muted)] sm:inline">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
              ⌘↵
            </kbd>{" "}
            to save
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
            >
              <span>{isEditing ? "Save view" : "Save"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ------------------------- MAIN VIEWS WORKSPACE --------------------------- */

interface ViewsWorkspaceViewProps {
  scope?: "workspace" | "team";
  teamName?: string;
  workspaceName: string;
  currentUserName: string | null;
  issues: IssueSummary[];
  projects: WorkspaceProject[];
  projectProgressMap: Record<string, number>;
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  onSelectIssue: (key: string) => void;
  onSelectProject: (projectId: string) => void;
  onCreateIssue: (defaults?: {
    status?: IssueStatus;
    assignToMe?: boolean;
  }) => void;
  onApplyPreset: (filter: {
    status?: IssueStatus | "all";
    labelId?: string;
    search?: string;
    layout?: "list" | "board";
  }) => void;
}

export function ViewsWorkspaceView({
  scope = "workspace",
  teamName = "Mao Seavik",
  workspaceName,
  currentUserName,
  issues,
  projects,
  projectProgressMap,
  users,
  workspaceLabels,
  currentUserId,
  onSelectIssue,
  onSelectProject,
  onCreateIssue,
  onApplyPreset,
}: ViewsWorkspaceViewProps) {
  const storageKey =
    scope === "team" ? "nexus-team-views-v3" : "nexus-workspace-views-v3";
  const defaultOwner = currentUserName ?? users[0]?.name ?? "Workspace";

  const [views, setViews] = useState<SavedViewItem[]>([]);
  const [targetTab, setTargetTab] = useState<ViewTarget>("issues");
  const [teamFavorite, setTeamFavorite] = useState(false);

  // Display popover controls
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("name");
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [showFilterTags, setShowFilterTags] = useState(true);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);

  // Drill-in opened view state
  const [openedViewId, setOpenedViewId] = useState<string | null>(null);
  const [draftFilters, setDraftFilters] = useState<SavedViewFilters | null>(
    null,
  );
  const [detailMode, setDetailMode] = useState<DetailDisplayMode>("list");
  const [detailFilterPopover, setDetailFilterPopover] =
    useState<FilterPopover>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<
    Partial<Record<IssueStatus, boolean>>
  >({});

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [editingView, setEditingView] = useState<SavedViewItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const detailFilterRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted views safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedViewItem[];
          if (Array.isArray(parsed)) {
            setViews(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  // Option+V (Alt+V) shortcut to create new view just like Linear!
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      const targetEl = e.target as HTMLElement | null;
      const isEditable =
        targetEl instanceof HTMLInputElement ||
        targetEl instanceof HTMLTextAreaElement ||
        targetEl instanceof HTMLSelectElement ||
        Boolean(targetEl?.isContentEditable);

      if (
        !isEditable &&
        e.altKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        (e.key.toLowerCase() === "v" || e.code === "KeyV")
      ) {
        e.preventDefault();
        setEditingView(null);
        setModalOpen(true);
      } else if (e.key === "Escape") {
        if (displayMenuOpen || detailFilterPopover) {
          setDisplayMenuOpen(false);
          setDetailFilterPopover(null);
        }
      }
    }
    function handleOutside(e: MouseEvent) {
      const targetNode = e.target as Node;
      if (
        displayMenuOpen &&
        displayMenuRef.current &&
        !displayMenuRef.current.contains(targetNode)
      ) {
        setDisplayMenuOpen(false);
      }
      if (
        detailFilterPopover &&
        detailFilterRef.current &&
        !detailFilterRef.current.contains(targetNode)
      ) {
        setDetailFilterPopover(null);
      }
    }
    window.addEventListener("keydown", handleKey);
    window.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("mousedown", handleOutside);
    };
  }, [displayMenuOpen, detailFilterPopover]);

  const persistViews = useCallback(
    (next: SavedViewItem[]) => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    },
    [storageKey],
  );

  const userMap = useMemo(() => {
    const map = new Map<number, TeamMember>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const labelMap = useMemo(() => {
    const map = new Map<string, IssueLabel>();
    for (const l of workspaceLabels) map.set(String(l.id), l);
    return map;
  }, [workspaceLabels]);

  const matchCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of views) {
      map[v.id] =
        v.target === "issues"
          ? filterIssuesByView(issues, v.filters, currentUserId).length
          : filterProjectsByView(projects, v.filters, currentUserId).length;
    }
    return map;
  }, [views, issues, projects, currentUserId]);

  const visibleViews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return views
      .filter((v) => {
        if (v.target !== targetTab) return false;
        if (favoritesOnly && !v.favorite) return false;
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortOrder === "count") {
          return (matchCountMap[b.id] ?? 0) - (matchCountMap[a.id] ?? 0);
        }
        if (sortOrder === "updated") {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        return a.name.localeCompare(b.name);
      });
  }, [views, targetTab, favoritesOnly, search, sortOrder, matchCountMap]);

  const openedView = useMemo(
    () =>
      openedViewId ? (views.find((v) => v.id === openedViewId) ?? null) : null,
    [views, openedViewId],
  );

  const activeDetailFilters =
    openedView && draftFilters ? draftFilters : openedView?.filters ?? null;

  const detailIssues = useMemo(() => {
    if (!openedView || openedView.target !== "issues" || !activeDetailFilters) {
      return [];
    }
    return filterIssuesByView(issues, activeDetailFilters, currentUserId);
  }, [openedView, issues, activeDetailFilters, currentUserId]);

  const detailProjects = useMemo(() => {
    if (
      !openedView ||
      openedView.target !== "projects" ||
      !activeDetailFilters
    ) {
      return [];
    }
    return filterProjectsByView(projects, activeDetailFilters, currentUserId);
  }, [openedView, projects, activeDetailFilters, currentUserId]);

  const groupedDetailIssues = useMemo(() => {
    const map = new Map<IssueStatus, IssueSummary[]>();
    for (const status of GROUP_ORDER) map.set(status, []);
    for (const item of detailIssues) map.get(item.status)?.push(item);
    return GROUP_ORDER.map((status) => ({
      status,
      items: map.get(status) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [detailIssues]);

  const hasUnsavedDetailFilters =
    openedView !== null &&
    draftFilters !== null &&
    !areFiltersEqual(openedView.filters, draftFilters);

  function handleOpenView(view: SavedViewItem) {
    setOpenedViewId(view.id);
    setDraftFilters({ ...view.filters });
    setDetailFilterPopover(null);
  }

  function handleSaveView(saved: SavedViewItem) {
    const exists = views.some((v) => v.id === saved.id);
    const next = exists
      ? views.map((v) => (v.id === saved.id ? saved : v))
      : [saved, ...views];
    setViews(next);
    persistViews(next);
    setTargetTab(saved.target);
    if (openedViewId === saved.id) {
      setDraftFilters({ ...saved.filters });
    }
  }

  function handleCreateFromTemplate(
    tpl: (typeof STARTER_TEMPLATES)[number],
  ) {
    const created: SavedViewItem = {
      id: createViewId(tpl.name),
      target: tpl.target,
      name: tpl.name,
      description: tpl.description,
      icon: tpl.icon,
      visibility: "workspace",
      favorite: false,
      ownerName: defaultOwner,
      updatedAt: nowIso(),
      filters: { ...tpl.filters },
    };
    const next = [created, ...views];
    setViews(next);
    persistViews(next);
    setTargetTab(tpl.target);
  }

  function handleToggleFavorite(viewId: string) {
    const next = views.map((v) =>
      v.id === viewId ? { ...v, favorite: !v.favorite } : v,
    );
    setViews(next);
    persistViews(next);
  }

  function handleSaveInlineFilters() {
    if (!openedView || !draftFilters) return;
    const updated: SavedViewItem = {
      ...openedView,
      updatedAt: nowIso(),
      filters: { ...draftFilters },
    };
    const next = views.map((v) => (v.id === updated.id ? updated : v));
    setViews(next);
    persistViews(next);
  }

  function handleDeleteView(viewId: string) {
    const remaining = views.filter((v) => v.id !== viewId);
    setViews(remaining);
    persistViews(remaining);
    if (openedViewId === viewId) {
      setOpenedViewId(null);
      setDraftFilters(null);
    }
    setConfirmDeleteId(null);
  }

  function formatFilterPills(
    target: ViewTarget,
    filters: SavedViewFilters,
  ): string[] {
    const pills: string[] = [];
    if (target === "issues" && filters.status !== "all") {
      pills.push(STATUS_MAP[filters.status].label);
    }
    if (target === "projects" && filters.projectStatus !== "all") {
      pills.push(PROJECT_STATUS_MAP[filters.projectStatus].label);
    }
    if (filters.priority !== "all") {
      pills.push(PRIORITY_MAP[filters.priority].label);
    }
    if (filters.assignee === "mine") {
      pills.push("Assigned to me");
    } else if (filters.assignee === "unassigned") {
      pills.push("Unassigned");
    } else if (filters.assignee.startsWith("user:")) {
      const u = userMap.get(Number(filters.assignee.slice(5)));
      if (u) pills.push(u.name.split(/\s+/)[0]);
    }
    if (target === "issues" && filters.labelId) {
      const l = labelMap.get(filters.labelId);
      if (l) pills.push(`#${l.name}`);
    }
    if (filters.search) pills.push(`"${filters.search}"`);
    return pills;
  }

  const breadcrumbLabel =
    scope === "team" ? `${teamName} › Views` : workspaceName;

  /* ==================== FULL-CANVAS OPENED VIEW PAGE ==================== */
  if (openedView && activeDetailFilters) {
    const count =
      openedView.target === "issues"
        ? detailIssues.length
        : detailProjects.length;

    return (
      <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)]">
        <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setOpenedViewId(null);
                setDraftFilters(null);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronLeftIcon className="size-3.5" />
              <span>Views</span>
            </button>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <ViewEmblem icon={openedView.icon} size="sm" />
            <h1 className="truncate text-[13px] font-semibold text-[var(--plane-text)]">
              {openedView.name}
            </h1>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
              {count}
            </span>
            <button
              type="button"
              onClick={() => handleToggleFavorite(openedView.id)}
              aria-label="Toggle favorite"
              className={`flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-[var(--plane-hover)] ${
                openedView.favorite
                  ? "text-amber-500"
                  : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              }`}
            >
              <StarIcon filled={openedView.favorite} className="size-3.5" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {openedView.target === "issues" && (
              <div
                role="group"
                aria-label="Display layout"
                className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setDetailMode("list")}
                  aria-pressed={detailMode === "list"}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11.5px] font-medium transition ${
                    detailMode === "list"
                      ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                      : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <ListViewIcon className="size-3" />
                  <span className="hidden sm:inline">List</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailMode("board")}
                  aria-pressed={detailMode === "board"}
                  className={`inline-flex h-6 items-center gap-1 rounded px-2 text-[11.5px] font-medium transition ${
                    detailMode === "board"
                      ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                      : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <BoardViewIcon className="size-3" />
                  <span className="hidden sm:inline">Board</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingView(openedView);
                setModalOpen(true);
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <EditIcon className="size-3" />
              <span className="hidden sm:inline">Edit</span>
            </button>

            {openedView.target === "issues" && (
              <button
                type="button"
                onClick={() =>
                  onCreateIssue({
                    status:
                      activeDetailFilters.status !== "all"
                        ? activeDetailFilters.status
                        : "todo",
                    assignToMe: activeDetailFilters.assignee === "mine",
                  })
                }
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
              >
                <PlusIcon className="size-3.5" />
                <span>New issue</span>
              </button>
            )}
          </div>
        </header>

        {/* Live Filter Bar */}
        <div
          ref={detailFilterRef}
          className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)]/40 px-4 py-1.5 sm:px-5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {formatFilterPills(openedView.target, activeDetailFilters).map(
              (pill) => (
                <span
                  key={pill}
                  className="inline-flex h-6 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 text-[11.5px] font-medium text-[var(--plane-text)]"
                >
                  {pill}
                </span>
              ),
            )}

            {openedView.target === "issues" && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setDetailFilterPopover((p) =>
                      p === "status" ? null : "status",
                    )
                  }
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed border-[var(--plane-border-strong)] px-2 text-[11.5px] font-medium text-[var(--plane-text-secondary)] hover:border-[var(--plane-accent)] hover:text-[var(--plane-text)]"
                >
                  <FilterSlidersIcon className="size-3" />
                  <span>Filter</span>
                </button>

                {detailFilterPopover && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute top-8 left-0 z-40 w-52 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
                  >
                    <div className="mb-1.5 flex gap-1 border-b border-[var(--plane-border)] pb-1.5 text-[11px]">
                      {(["status", "priority"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setDetailFilterPopover(tab)}
                          className={`rounded px-2 py-0.5 font-medium capitalize ${
                            detailFilterPopover === tab
                              ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                              : "text-[var(--plane-text-muted)]"
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    {detailFilterPopover === "status" && (
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDraftFilters((p) =>
                              p ? { ...p, status: "all" } : p,
                            );
                            setDetailFilterPopover(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span>Any status</span>
                        </button>
                        {ISSUE_STATUSES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => {
                              setDraftFilters((p) =>
                                p ? { ...p, status: s.value } : p,
                              );
                              setDetailFilterPopover(null);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <StatusIcon
                                status={s.value}
                                className="size-3.5"
                              />
                              <span>{s.label}</span>
                            </span>
                            {activeDetailFilters.status === s.value && (
                              <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {detailFilterPopover === "priority" && (
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDraftFilters((p) =>
                              p ? { ...p, priority: "all" } : p,
                            );
                            setDetailFilterPopover(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span>Any priority</span>
                        </button>
                        {ISSUE_PRIORITIES.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => {
                              setDraftFilters((prev) =>
                                prev ? { ...prev, priority: p.value } : prev,
                              );
                              setDetailFilterPopover(null);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <PriorityIcon
                                priority={p.value}
                                className="size-3.5"
                              />
                              <span>{p.label}</span>
                            </span>
                            {activeDetailFilters.priority === p.value && (
                              <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {hasUnsavedDetailFilters ? (
              <>
                <button
                  type="button"
                  onClick={() => setDraftFilters({ ...openedView.filters })}
                  className="rounded-md px-2 py-1 text-[11.5px] font-medium text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleSaveInlineFilters}
                  className="inline-flex h-6 items-center gap-1 rounded-md bg-[var(--plane-accent)] px-2.5 text-[11.5px] font-medium text-white hover:bg-[var(--plane-accent-hover)]"
                >
                  <CheckIcon className="size-3" />
                  <span>Save to view</span>
                </button>
              </>
            ) : (
              openedView.target === "issues" && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyPreset({
                      status: activeDetailFilters.status,
                      labelId: activeDetailFilters.labelId,
                      search: activeDetailFilters.search,
                      layout: detailMode,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                >
                  <span>Open in Issues</span>
                  <ChevronRightIcon className="size-3" />
                </button>
              )
            )}
          </div>
        </div>

        {/* Drill-In Body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {openedView.target === "projects" ? (
            detailProjects.length === 0 ? (
              <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
                <CubeIcon className="mb-3 size-6 text-[var(--plane-text-muted)]" />
                <p className="text-sm font-semibold text-[var(--plane-text)]">
                  No projects match this view
                </p>
                <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
                  Try adjusting this view&apos;s status or priority filters.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--plane-border)]/70">
                {detailProjects.map((project) => {
                  const pct = projectProgressMap[project.id] ?? 0;
                  const stMeta =
                    PROJECT_STATUS_MAP[project.status ?? "planned"];
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="group flex w-full items-center justify-between gap-4 px-5 py-3 text-left transition hover:bg-[var(--plane-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)]">
                          <ProjectIcon icon={project.icon} className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                              {project.name}
                            </span>
                            <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--plane-text-muted)]">
                              {project.key}
                            </span>
                          </div>
                          {project.summary && (
                            <p className="truncate text-xs text-[var(--plane-text-muted)]">
                              {project.summary}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${stMeta.pillClass}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${stMeta.dotClass}`}
                          />
                          {stMeta.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <ProjectProgressPie
                            percent={pct}
                            className="size-3.5 text-[var(--plane-text-secondary)]"
                          />
                          <span className="w-8 text-right font-mono text-xs tabular-nums text-[var(--plane-text-secondary)]">
                            {pct}%
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : detailIssues.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
              <p className="text-sm font-semibold text-[var(--plane-text)]">
                No issues match this view
              </p>
              <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
                Adjust the filter rules or create a new issue.
              </p>
            </div>
          ) : detailMode === "list" ? (
            <div className="divide-y divide-[var(--plane-border)]">
              {groupedDetailIssues.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.status]);
                return (
                  <section key={group.status}>
                    <div className="sticky top-0 z-10 flex h-9 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-5">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedGroups((prev) => ({
                            ...prev,
                            [group.status]: !prev[group.status],
                          }))
                        }
                        className="inline-flex items-center gap-2 text-xs font-medium text-[var(--plane-text)]"
                      >
                        <StatusIcon status={group.status} className="size-3.5" />
                        <span>{STATUS_MAP[group.status].label}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                          {group.items.length}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Add issue to ${STATUS_MAP[group.status].label}`}
                        onClick={() => onCreateIssue({ status: group.status })}
                        className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                      >
                        <PlusIcon className="size-3.5" />
                      </button>
                    </div>
                    {!isCollapsed && (
                      <div className="divide-y divide-[var(--plane-border)]/70">
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectIssue(item.key)}
                            className="group flex h-11 w-full min-w-0 items-center gap-3 px-4 text-left transition hover:bg-[var(--plane-hover)] sm:px-5"
                          >
                            <PriorityIcon
                              priority={item.priority}
                              className="size-3.5 shrink-0"
                            />
                            <span className="w-13 shrink-0 font-mono text-[11.5px] text-[var(--plane-text-muted)]">
                              {item.key}
                            </span>
                            <StatusIcon
                              status={item.status}
                              className="size-3.5 shrink-0"
                            />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                              {item.title}
                            </span>
                            {item.due_date && (
                              <span className="hidden shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] md:inline-flex">
                                <CalendarIcon className="size-3" />
                                {formatShortDate(item.due_date)}
                              </span>
                            )}
                            <span className="hidden w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline">
                              {formatCompactRelative(item.updated_at)}
                            </span>
                            {item.assignee && (
                              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                                {getInitials(item.assignee.name)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="flex h-full gap-3.5 overflow-x-auto p-4 sm:p-5">
              {groupedDetailIssues.map((group) => (
                <div
                  key={group.status}
                  className="flex w-72 shrink-0 flex-col rounded-xl border border-[var(--plane-border)] bg-[var(--plane-sidebar)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-3 py-2.5">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--plane-text)]">
                      <StatusIcon status={group.status} className="size-3.5" />
                      <span>{STATUS_MAP[group.status].label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                        {group.items.length}
                      </span>
                    </span>
                  </div>
                  <div className="space-y-2 overflow-y-auto p-2">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectIssue(item.key)}
                        className="group w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 text-left transition hover:border-[var(--plane-border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                            {item.key}
                          </span>
                          <PriorityIcon
                            priority={item.priority}
                            className="size-3.5"
                          />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                          {item.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ViewFormModal
          open={modalOpen}
          breadcrumbLabel={breadcrumbLabel}
          ownerName={defaultOwner}
          defaultTarget={targetTab}
          issues={issues}
          projects={projects}
          users={users}
          workspaceLabels={workspaceLabels}
          currentUserId={currentUserId}
          initialView={editingView}
          onClose={() => {
            setModalOpen(false);
            setEditingView(null);
          }}
          onSave={handleSaveView}
        />
      </div>
    );
  }

  /* ==================== LINEAR VIEWS DIRECTORY / ZERO STATE ==================== */
  const hasAnyForTab = views.some((v) => v.target === targetTab);

  return (
    <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Linear Header (Workspace "Views" OR Team "[Icon] Mao Seavik › Views ☆") */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {scope === "team" ? (
            <>
              <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/35">
                <TeamSquareIcon className="size-3.5" />
              </span>
              <span className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                {teamName}
              </span>
              <span className="text-xs text-[var(--plane-text-muted)]">›</span>
              <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
                Views
              </h1>
              <button
                type="button"
                onClick={() => setTeamFavorite((prev) => !prev)}
                aria-label="Favorite team views"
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
              Views
            </h1>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingView(null);
            setModalOpen(true);
          }}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <PlusIcon className="size-3.5" />
          <span>New view</span>
        </button>
      </header>

      {/* Row 2: Pill Tabs (Issues | Projects) + Circular Display Sliders Button */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="View category"
          className="flex items-center gap-1.5"
        >
          {(
            [
              { id: "issues", label: "Issues" },
              { id: "projects", label: "Projects" },
            ] as Array<{ id: ViewTarget; label: string }>
          ).map((tab) => {
            const active = targetTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTargetTab(tab.id)}
                className={`inline-flex h-7 items-center rounded-full px-3 text-xs font-medium transition ${
                  active
                    ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                    : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right: Circular Display Sliders Popover */}
        <div ref={displayMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setDisplayMenuOpen((prev) => !prev)}
            aria-label="Views display options"
            aria-expanded={displayMenuOpen}
            className={`flex size-7 items-center justify-center rounded-full border transition ${
              displayMenuOpen || favoritesOnly || search
                ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            }`}
          >
            <DisplaySlidersIcon className="size-3.5" />
          </button>

          {displayMenuOpen && (
            <div className="animate-modal-in absolute top-9 right-0 z-40 w-60 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
              <div className="relative">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter views..."
                  aria-label="Filter views"
                  className="h-7 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pr-7 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear filter"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                  >
                    <XIcon className="size-3" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                  Ordering
                </p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]">
                  {(
                    [
                      { id: "name", label: "Name" },
                      { id: "count", label: "Matches" },
                      { id: "updated", label: "Updated" },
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

              <div className="space-y-2 border-t border-[var(--plane-border)] pt-2.5 text-xs">
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="text-[var(--plane-text-secondary)]">
                    Favorites only
                  </span>
                  <input
                    type="checkbox"
                    checked={favoritesOnly}
                    onChange={(e) => setFavoritesOnly(e.target.checked)}
                    className="accent-[var(--plane-accent)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="text-[var(--plane-text-secondary)]">
                    Show descriptions
                  </span>
                  <input
                    type="checkbox"
                    checked={showDescriptions}
                    onChange={(e) => setShowDescriptions(e.target.checked)}
                    className="accent-[var(--plane-accent)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="text-[var(--plane-text-secondary)]">
                    Show filter tags
                  </span>
                  <input
                    type="checkbox"
                    checked={showFilterTags}
                    onChange={(e) => setShowFilterTags(e.target.checked)}
                    className="accent-[var(--plane-accent)]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Body: Iconic Linear Empty State OR Full-Bleed Views Table */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!hasAnyForTab ? (
          /* Matches Linear reference screenshots 1-to-1 */
          <div className="flex min-h-full items-center justify-center px-6 py-16">
            <div className="w-full max-w-[390px] text-left">
              <LinearStackedViewsIllustration />

              <h2 className="text-balance text-[15px] font-semibold text-[var(--plane-text)]">
                Views
              </h2>

              <p className="mt-2.5 text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                Create custom views using filters to show only the{" "}
                {targetTab === "issues" ? "issues" : "projects"} you want to
                see. You can save, share, and favorite these views for easy
                access and faster team collaboration.
              </p>

              <p className="mt-3 text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                You can also save any existing view by clicking the{" "}
                <LayersIcon className="mx-0.5 inline size-3.5 align-text-bottom text-[var(--plane-text-muted)]" />{" "}
                icon or by pressing{" "}
                <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-1 font-mono text-[10.5px] text-[var(--plane-text)]">
                  ⌥
                </kbd>{" "}
                <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-1 font-mono text-[10.5px] text-[var(--plane-text)]">
                  V
                </kbd>
                .
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setEditingView(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex h-8.5 items-center rounded-full bg-[var(--plane-accent)] px-4 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
                >
                  Create new view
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
        ) : visibleViews.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-semibold text-[var(--plane-text)]">
              No matching views
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              Clear your search or disable Favorites only in Display options.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFavoritesOnly(false);
              }}
              className="mt-4 inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div>
            <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_120px_130px_76px_76px_68px] items-center gap-3 border-b border-[var(--plane-border)]/70 bg-[var(--plane-canvas)] px-5 py-2.5 text-[11.5px] font-medium text-[var(--plane-text-muted)] md:grid">
              <span>Name</span>
              <span>Visibility</span>
              <span>Owner</span>
              <span className="text-right capitalize">{targetTab}</span>
              <span className="text-right">Updated</span>
              <span className="sr-only">Actions</span>
            </div>

            <div className="divide-y divide-[var(--plane-border)]/50">
              {visibleViews.map((view) => {
                const count = matchCountMap[view.id] ?? 0;
                const pills = formatFilterPills(view.target, view.filters);
                const confirmingDelete = confirmDeleteId === view.id;

                return (
                  <div
                    key={view.id}
                    className="group flex flex-col gap-2 px-4 py-3 transition hover:bg-[var(--plane-hover)] sm:px-5 md:grid md:grid-cols-[minmax(0,1fr)_120px_130px_76px_76px_68px] md:items-center md:gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(view.id)}
                        aria-label={`Favorite ${view.name}`}
                        className={`flex size-6 shrink-0 items-center justify-center rounded transition ${
                          view.favorite
                            ? "text-amber-500"
                            : "text-[var(--plane-text-muted)] opacity-45 hover:opacity-100 group-hover:opacity-100"
                        }`}
                      >
                        <StarIcon filled={view.favorite} className="size-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenView(view)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <ViewEmblem icon={view.icon} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                              {view.name}
                            </span>
                            {showDescriptions && view.description && (
                              <span className="hidden truncate text-xs text-[var(--plane-text-muted)] lg:inline">
                                {view.description}
                              </span>
                            )}
                          </div>
                          {showFilterTags && pills.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {pills.map((pill) => (
                                <span
                                  key={pill}
                                  className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-px text-[10.5px] text-[var(--plane-text-secondary)]"
                                >
                                  {pill}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </button>
                    </div>

                    <div className="hidden items-center gap-1.5 text-xs text-[var(--plane-text-secondary)] md:flex">
                      {view.visibility === "workspace" ? (
                        <UsersGroupIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                      ) : (
                        <UserCheckIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                      )}
                      <span className="capitalize">{view.visibility}</span>
                    </div>

                    <div className="hidden min-w-0 items-center gap-1.5 text-xs text-[var(--plane-text-secondary)] md:flex">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                        {getInitials(view.ownerName)}
                      </span>
                      <span className="truncate">
                        {view.ownerName.split(/\s+/)[0]}
                      </span>
                    </div>

                    <div className="hidden text-right font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] md:block">
                      {count}
                    </div>

                    <div className="hidden text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] md:block">
                      {formatCompactRelative(view.updatedAt)}
                    </div>

                    <div className="flex items-center justify-end gap-0.5 md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100">
                      {confirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteView(view.id)}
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
                            onClick={() => {
                              setEditingView(view);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${view.name}`}
                            className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                          >
                            <EditIcon className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(view.id)}
                            aria-label={`Delete ${view.name}`}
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
        )}
      </div>

      <ViewFormModal
        open={modalOpen}
        breadcrumbLabel={breadcrumbLabel}
        ownerName={defaultOwner}
        defaultTarget={targetTab}
        issues={issues}
        projects={projects}
        users={users}
        workspaceLabels={workspaceLabels}
        currentUserId={currentUserId}
        initialView={editingView}
        onClose={() => {
          setModalOpen(false);
          setEditingView(null);
        }}
        onSave={handleSaveView}
      />

      <ViewsDocsModal
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        onCreateFromTemplate={handleCreateFromTemplate}
        onOpenNewView={() => {
          setEditingView(null);
          setModalOpen(true);
        }}
      />
    </div>
  );
}
