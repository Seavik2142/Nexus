"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BoardViewIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CycleIcon,
  EditIcon,
  FilterSlidersIcon,
  FocusTargetIcon,
  IntakeIcon,
  LayersIcon,
  ListViewIcon,
  PlusIcon,
  PriorityIcon,
  PullRequestIcon,
  SearchIcon,
  StarIcon,
  StatusIcon,
  TagIcon,
  TrashIcon,
  UserCheckIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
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
  priority: IssuePriority | "all";
  assignee: ViewAssigneeFilter;
  labelId: string;
  search: string;
}

export interface SavedViewItem {
  id: string;
  name: string;
  description: string;
  icon: ViewIconType;
  visibility: ViewVisibility;
  favorite: boolean;
  ownerName: string;
  updatedAt: string;
  builtin?: boolean;
  filters: SavedViewFilters;
}

type ViewScopeTab = "all" | "favorites" | "workspace" | "personal";
type SortOrder = "name" | "issues" | "updated";
type DetailDisplayMode = "list" | "board";
type FilterPopover = "status" | "priority" | "assignee" | "label" | null;

const STORAGE_KEY = "nexus-saved-views-v2";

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
  const glyph = size === "md" ? "size-3.5" : "size-3.5";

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

function buildDefaultViews(ownerName: string): SavedViewItem[] {
  const now = "2026-12-08T00:00:00.000Z";
  return [
    {
      id: "view-active-sprint",
      name: "Active Sprint",
      description: "Issues currently in progress across the team",
      icon: "cycle",
      visibility: "workspace",
      favorite: true,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "in_progress",
        priority: "all",
        assignee: "any",
        labelId: "",
        search: "",
      },
    },
    {
      id: "view-ready-review",
      name: "Ready for Review",
      description: "Deliverables waiting on peer review and sign-off",
      icon: "review",
      visibility: "workspace",
      favorite: true,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "in_review",
        priority: "all",
        assignee: "any",
        labelId: "",
        search: "",
      },
    },
    {
      id: "view-high-priority",
      name: "Urgent Blockers",
      description: "Critical urgent issues requiring immediate attention",
      icon: "target",
      visibility: "workspace",
      favorite: false,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "all",
        priority: "urgent",
        assignee: "any",
        labelId: "",
        search: "",
      },
    },
    {
      id: "view-unassigned-triage",
      name: "Unassigned Triage",
      description: "Open issues without an owner ready for assignment",
      icon: "intake",
      visibility: "workspace",
      favorite: false,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "all",
        priority: "all",
        assignee: "unassigned",
        labelId: "",
        search: "",
      },
    },
    {
      id: "view-my-focus",
      name: "My Active Focus",
      description: "Open issues assigned directly to you",
      icon: "layers",
      visibility: "personal",
      favorite: false,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "all",
        priority: "all",
        assignee: "mine",
        labelId: "",
        search: "",
      },
    },
    {
      id: "view-shipped",
      name: "Completed Deliverables",
      description: "Work items completed and shipped in this workspace",
      icon: "sliders",
      visibility: "workspace",
      favorite: false,
      ownerName,
      updatedAt: now,
      builtin: true,
      filters: {
        status: "done",
        priority: "all",
        assignee: "any",
        labelId: "",
        search: "",
      },
    },
  ];
}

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

/**
 * Animated Linear-style empty-state illustration (compositor-only).
 */
function LinearViewsEmptyIllustration() {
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
            d="m44 33 10 5.25L44 43.5 34 38.25 44 33Z"
            stroke="var(--plane-accent)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="m34 44 10 5.25L54 44M34 49.5 44 54.75 54 49.5"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}

/* -------------------------- CREATE / EDIT MODAL --------------------------- */

interface ViewFormModalProps {
  open: boolean;
  workspaceName: string;
  ownerName: string;
  issues: IssueSummary[];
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
      key={props.initialView?.id ?? "new-view"}
      {...props}
    />
  );
}

function ViewFormDialog({
  workspaceName,
  ownerName,
  issues,
  users,
  workspaceLabels,
  currentUserId,
  initialView,
  onClose,
  onSave,
}: ViewFormModalProps) {
  const isEditing = Boolean(initialView);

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
      priority,
      assignee,
      labelId,
      search: searchTerm.trim(),
    }),
    [status, priority, assignee, labelId, searchTerm],
  );

  const liveMatchCount = useMemo(
    () => filterIssuesByView(issues, draftFilters, currentUserId).length,
    [issues, draftFilters, currentUserId],
  );

  function submitForm() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("View name is required.");
      return;
    }

    onSave({
      id: initialView?.id ?? createViewId(trimmed),
      name: trimmed,
      description:
        description.trim() || "Custom filtered view over workspace issues",
      icon,
      visibility,
      favorite: initialView?.favorite ?? false,
      ownerName: initialView?.ownerName ?? ownerName,
      updatedAt: nowIso(),
      builtin: initialView?.builtin ?? false,
      filters: draftFilters,
    });
    onClose();
  }

  const selectedLabel = workspaceLabels.find((l) => String(l.id) === labelId);

  const assigneeLabel = (() => {
    if (assignee === "any") return "Assignee";
    if (assignee === "mine") return "Assigned to me";
    if (assignee === "unassigned") return "Unassigned";
    const id = Number(assignee.slice(5));
    return users.find((u) => u.id === id)?.name ?? "Assignee";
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
        {/* Top Linear Modal Header */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="truncate text-[var(--plane-text-muted)]">
              {workspaceName}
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

        {/* Body */}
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

          {/* Linear Filter Pill Row */}
          <div className="space-y-2.5 border-t border-[var(--plane-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[var(--plane-text-muted)]">
                Filters
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                {liveMatchCount} matching{" "}
                {liveMatchCount === 1 ? "issue" : "issues"}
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
                    status !== "all"
                      ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  {status !== "all" && (
                    <StatusIcon status={status} className="size-3.5" />
                  )}
                  <span>
                    {status === "all" ? "Status" : STATUS_MAP[status].label}
                  </span>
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
                        setStatus("all");
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                    >
                      <span>Any status</span>
                      {status === "all" && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                    {ISSUE_STATUSES.map((s) => (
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
                          <StatusIcon status={s.value} className="size-3.5" />
                          <span>{s.label}</span>
                        </span>
                        {status === s.value && (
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

              {/* Assignee */}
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
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9px] font-semibold text-[var(--plane-accent-text)]">
                              {getInitials(u.name)}
                            </span>
                            <span className="truncate">{u.name}</span>
                          </span>
                          {assignee === val && (
                            <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Label */}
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
                  <span>{selectedLabel ? `#${selectedLabel.name}` : "Label"}</span>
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
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Optional keyword match (e.g. auth, API, mobile)..."
              aria-label="Keyword filter"
              className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
            />
          </div>

          {/* Visibility Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-3.5">
            <div className="text-xs">
              <p className="font-medium text-[var(--plane-text)]">Visibility</p>
              <p className="text-[11px] text-[var(--plane-text-muted)]">
                {visibility === "workspace"
                  ? "Shared with everyone in this workspace"
                  : "Private to your personal sidebar & views"}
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

        {/* Footer */}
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
              className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
            >
              <span>{isEditing ? "Save view" : "Save"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ------------------------- LINEAR VIEWS WORKSPACE ------------------------- */

interface ViewsWorkspaceViewProps {
  workspaceName: string;
  currentUserName: string | null;
  issues: IssueSummary[];
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  onSelectIssue: (key: string) => void;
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
  workspaceName,
  currentUserName,
  issues,
  users,
  workspaceLabels,
  currentUserId,
  onSelectIssue,
  onCreateIssue,
  onApplyPreset,
}: ViewsWorkspaceViewProps) {
  const defaultOwner = currentUserName ?? users[0]?.name ?? "Workspace";

  const [views, setViews] = useState<SavedViewItem[]>(() =>
    buildDefaultViews(defaultOwner),
  );
  const [scopeTab, setScopeTab] = useState<ViewScopeTab>("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("name");
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [showFilterTags, setShowFilterTags] = useState(true);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);

  // Full-canvas opened View state (Linear drill-in pattern!)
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

  // Modal & delete state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingView, setEditingView] = useState<SavedViewItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const detailFilterRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted views safely after mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedViewItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setViews(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Dismiss menus on outside click / Esc
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        displayMenuOpen &&
        displayMenuRef.current &&
        !displayMenuRef.current.contains(target)
      ) {
        setDisplayMenuOpen(false);
      }
      if (
        detailFilterPopover &&
        detailFilterRef.current &&
        !detailFilterRef.current.contains(target)
      ) {
        setDetailFilterPopover(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (displayMenuOpen || detailFilterPopover) {
        setDisplayMenuOpen(false);
        setDetailFilterPopover(null);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [displayMenuOpen, detailFilterPopover]);

  const persistViews = useCallback((next: SavedViewItem[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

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

  const issueCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of views) {
      map[v.id] = filterIssuesByView(issues, v.filters, currentUserId).length;
    }
    return map;
  }, [views, issues, currentUserId]);

  const tabCounts = useMemo(
    () => ({
      all: views.length,
      favorites: views.filter((v) => v.favorite).length,
      workspace: views.filter((v) => v.visibility === "workspace").length,
      personal: views.filter((v) => v.visibility === "personal").length,
    }),
    [views],
  );

  const visibleViews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return views
      .filter((v) => {
        if (scopeTab === "favorites" && !v.favorite) return false;
        if (scopeTab === "workspace" && v.visibility !== "workspace") {
          return false;
        }
        if (scopeTab === "personal" && v.visibility !== "personal") {
          return false;
        }
        if (!q) return true;
        return (
          v.name.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortOrder === "issues") {
          return (issueCountMap[b.id] ?? 0) - (issueCountMap[a.id] ?? 0);
        }
        if (sortOrder === "updated") {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        return a.name.localeCompare(b.name);
      });
  }, [views, scopeTab, search, sortOrder, issueCountMap]);

  const openedView = useMemo(
    () =>
      openedViewId ? (views.find((v) => v.id === openedViewId) ?? null) : null,
    [views, openedViewId],
  );

  const activeDetailFilters =
    openedView && draftFilters ? draftFilters : openedView?.filters ?? null;

  const detailIssues = useMemo(() => {
    if (!activeDetailFilters) return [];
    return filterIssuesByView(issues, activeDetailFilters, currentUserId);
  }, [issues, activeDetailFilters, currentUserId]);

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

  function handleBackToDirectory() {
    setOpenedViewId(null);
    setDraftFilters(null);
    setDetailFilterPopover(null);
  }

  function handleToggleFavorite(viewId: string) {
    const next = views.map((v) =>
      v.id === viewId ? { ...v, favorite: !v.favorite } : v,
    );
    setViews(next);
    persistViews(next);
  }

  function handleSaveView(saved: SavedViewItem) {
    const exists = views.some((v) => v.id === saved.id);
    const next = exists
      ? views.map((v) => (v.id === saved.id ? saved : v))
      : [saved, ...views];
    setViews(next);
    persistViews(next);
    if (openedViewId === saved.id) {
      setDraftFilters({ ...saved.filters });
    }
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
      handleBackToDirectory();
    }
    setConfirmDeleteId(null);
  }

  function formatFilterPills(filters: SavedViewFilters): string[] {
    const pills: string[] = [];
    if (filters.status !== "all") {
      pills.push(STATUS_MAP[filters.status].label);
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
    if (filters.labelId) {
      const l = labelMap.get(filters.labelId);
      if (l) pills.push(`#${l.name}`);
    }
    if (filters.search) pills.push(`"${filters.search}"`);
    return pills;
  }

  /* ==================== FULL-CANVAS OPENED VIEW PAGE ==================== */
  if (openedView && activeDetailFilters) {
    const activeLabel = labelMap.get(activeDetailFilters.labelId);
    const assigneePillText = (() => {
      if (activeDetailFilters.assignee === "mine") return "Assigned to me";
      if (activeDetailFilters.assignee === "unassigned") return "Unassigned";
      if (activeDetailFilters.assignee.startsWith("user:")) {
        return (
          userMap.get(Number(activeDetailFilters.assignee.slice(5)))?.name ??
          "Member"
        );
      }
      return null;
    })();

    return (
      <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)]">
        {/* Linear Top Breadcrumb Bar */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleBackToDirectory}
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
              {detailIssues.length}
            </span>
            <button
              type="button"
              onClick={() => handleToggleFavorite(openedView.id)}
              aria-label={
                openedView.favorite
                  ? "Remove from favorites"
                  : "Add to favorites"
              }
              className={`ml-0.5 flex size-6 shrink-0 items-center justify-center rounded-md transition hover:bg-[var(--plane-hover)] ${
                openedView.favorite
                  ? "text-amber-500"
                  : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              }`}
            >
              <StarIcon filled={openedView.favorite} className="size-3.5" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* List / Board Switcher */}
            <div
              role="group"
              aria-label="View display mode"
              className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setDetailMode("list")}
                aria-label="List view"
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
                aria-label="Board view"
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

            <button
              type="button"
              onClick={() => {
                setEditingView(openedView);
                setModalOpen(true);
              }}
              className="hidden h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] sm:inline-flex"
            >
              <EditIcon className="size-3" />
              <span>Edit</span>
            </button>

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
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <PlusIcon className="size-3.5" />
              <span>New issue</span>
            </button>
          </div>
        </header>

        {/* Linear Live Editable Filter Bar */}
        <div
          ref={detailFilterRef}
          className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)]/50 px-4 py-1.5 sm:px-5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Active Filter Pills with instant × dismiss */}
            {activeDetailFilters.status !== "all" && (
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] pl-2 pr-1 text-[11.5px] text-[var(--plane-text)]">
                <span className="text-[var(--plane-text-muted)]">Status</span>
                <StatusIcon
                  status={activeDetailFilters.status}
                  className="size-3"
                />
                <span className="font-medium">
                  {STATUS_MAP[activeDetailFilters.status].label}
                </span>
                <button
                  type="button"
                  aria-label="Clear status filter"
                  onClick={() =>
                    setDraftFilters((prev) =>
                      prev ? { ...prev, status: "all" } : prev,
                    )
                  }
                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3" />
                </button>
              </span>
            )}

            {activeDetailFilters.priority !== "all" && (
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] pl-2 pr-1 text-[11.5px] text-[var(--plane-text)]">
                <span className="text-[var(--plane-text-muted)]">Priority</span>
                <PriorityIcon
                  priority={activeDetailFilters.priority}
                  className="size-3"
                />
                <span className="font-medium">
                  {PRIORITY_MAP[activeDetailFilters.priority].label}
                </span>
                <button
                  type="button"
                  aria-label="Clear priority filter"
                  onClick={() =>
                    setDraftFilters((prev) =>
                      prev ? { ...prev, priority: "all" } : prev,
                    )
                  }
                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3" />
                </button>
              </span>
            )}

            {assigneePillText && (
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] pl-2 pr-1 text-[11.5px] text-[var(--plane-text)]">
                <span className="text-[var(--plane-text-muted)]">Assignee</span>
                <span className="font-medium">{assigneePillText}</span>
                <button
                  type="button"
                  aria-label="Clear assignee filter"
                  onClick={() =>
                    setDraftFilters((prev) =>
                      prev ? { ...prev, assignee: "any" } : prev,
                    )
                  }
                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3" />
                </button>
              </span>
            )}

            {activeLabel && (
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] pl-2 pr-1 text-[11.5px] text-[var(--plane-text)]">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: activeLabel.color }}
                />
                <span className="font-medium">#{activeLabel.name}</span>
                <button
                  type="button"
                  aria-label="Clear label filter"
                  onClick={() =>
                    setDraftFilters((prev) =>
                      prev ? { ...prev, labelId: "" } : prev,
                    )
                  }
                  className="rounded p-0.5 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3" />
                </button>
              </span>
            )}

            {/* Quick + Filter Triggers */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setDetailFilterPopover((p) =>
                    p === "status" ? null : "status",
                  )
                }
                className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed border-[var(--plane-border-strong)] px-2 text-[11.5px] font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-accent)] hover:text-[var(--plane-text)]"
              >
                <FilterSlidersIcon className="size-3" />
                <span>Filter</span>
              </button>

              {detailFilterPopover && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-8 left-0 z-40 w-56 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
                >
                  <div className="mb-1.5 flex gap-1 border-b border-[var(--plane-border)] pb-1.5 text-[11px]">
                    {(["status", "priority", "assignee", "label"] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setDetailFilterPopover(tab)}
                          className={`rounded px-2 py-0.5 font-medium capitalize ${
                            detailFilterPopover === tab
                              ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                              : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          {tab}
                        </button>
                      ),
                    )}
                  </div>

                  {detailFilterPopover === "status" && (
                    <div className="space-y-0.5">
                      {ISSUE_STATUSES.map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => {
                            setDraftFilters((prev) =>
                              prev ? { ...prev, status: s.value } : prev,
                            );
                            setDetailFilterPopover(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <StatusIcon status={s.value} className="size-3.5" />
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

                  {detailFilterPopover === "assignee" && (
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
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
                            setDraftFilters((prev) =>
                              prev ? { ...prev, assignee: opt.id } : prev,
                            );
                            setDetailFilterPopover(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                        >
                          <span>{opt.label}</span>
                          {activeDetailFilters.assignee === opt.id && (
                            <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                          )}
                        </button>
                      ))}
                      {users.map((u) => {
                        const val: ViewAssigneeFilter = `user:${u.id}`;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setDraftFilters((prev) =>
                                prev ? { ...prev, assignee: val } : prev,
                              );
                              setDetailFilterPopover(null);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span className="truncate">{u.name}</span>
                            {activeDetailFilters.assignee === val && (
                              <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {detailFilterPopover === "label" && (
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                      {workspaceLabels.map((lbl) => (
                        <button
                          key={lbl.id}
                          type="button"
                          onClick={() => {
                            setDraftFilters((prev) =>
                              prev ? { ...prev, labelId: String(lbl.id) } : prev,
                            );
                            setDetailFilterPopover(null);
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
                          {activeDetailFilters.labelId === String(lbl.id) && (
                            <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Save Changes / Open in Issues */}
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
                className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
              >
                <span>Open in Issues</span>
                <ChevronRightIcon className="size-3" />
              </button>
            )}
          </div>
        </div>

        {/* Full-Canvas View Body (List or Board or Empty State) */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {detailIssues.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
              <LinearViewsEmptyIllustration />
              <h2 className="text-balance text-base font-semibold text-[var(--plane-text)]">
                No issues match this view
              </h2>
              <p className="mt-1.5 max-w-sm text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
                Adjust the filter rules above or create a new issue that fits{" "}
                <span className="font-medium text-[var(--plane-text)]">
                  {openedView.name}
                </span>
                .
              </p>
              <div className="mt-5 flex items-center gap-2">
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
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Create new issue</span>
                </button>
              </div>
            </div>
          ) : detailMode === "list" ? (
            /* Linear Full-Width Grouped Issue List */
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
                        <StatusIcon
                          status={group.status}
                          className="size-3.5"
                        />
                        <span>{STATUS_MAP[group.status].label}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                          {group.items.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Add issue to ${STATUS_MAP[group.status].label}`}
                        onClick={() =>
                          onCreateIssue({
                            status: group.status,
                            assignToMe:
                              activeDetailFilters.assignee === "mine",
                          })
                        }
                        className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                            className="group flex h-11 w-full min-w-0 items-center gap-2.5 px-4 text-left transition hover:bg-[var(--plane-hover)] sm:gap-3 sm:px-5"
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

                            <div className="hidden items-center gap-1.5 md:flex">
                              {item.labels.slice(0, 2).map((lbl) => (
                                <span
                                  key={lbl.id}
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
                                >
                                  <span
                                    className="size-1.5 rounded-full"
                                    style={{ backgroundColor: lbl.color }}
                                  />
                                  {lbl.name}
                                </span>
                              ))}
                            </div>

                            {item.due_date && (
                              <span className="hidden shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] lg:inline-flex">
                                <CalendarIcon className="size-3" />
                                {formatShortDate(item.due_date)}
                              </span>
                            )}

                            <span className="hidden w-12 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline">
                              {formatCompactRelative(item.updated_at)}
                            </span>

                            {item.assignee ? (
                              <span
                                title={item.assignee.name}
                                className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]"
                              >
                                {getInitials(item.assignee.name)}
                              </span>
                            ) : (
                              <span className="size-5 shrink-0 rounded-full border border-dashed border-[var(--plane-border-strong)]" />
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
            /* Linear Board View inside View */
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
                    <button
                      type="button"
                      aria-label={`Add issue to ${STATUS_MAP[group.status].label}`}
                      onClick={() => onCreateIssue({ status: group.status })}
                      className="rounded p-1 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    >
                      <PlusIcon className="size-3.5" />
                    </button>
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
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {item.labels.slice(0, 2).map((lbl) => (
                              <span
                                key={lbl.id}
                                className="inline-flex items-center gap-1 rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--plane-text-secondary)]"
                              >
                                <span
                                  className="size-1.5 rounded-full"
                                  style={{ backgroundColor: lbl.color }}
                                />
                                {lbl.name}
                              </span>
                            ))}
                          </div>
                          {item.assignee && (
                            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9px] font-semibold text-[var(--plane-accent-text)]">
                              {getInitials(item.assignee.name)}
                            </span>
                          )}
                        </div>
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
          workspaceName={workspaceName}
          ownerName={defaultOwner}
          issues={issues}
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

  /* ==================== LINEAR FULL-BLEED VIEWS DIRECTORY ==================== */
  const hasFilters = scopeTab !== "all" || search.trim().length > 0;

  return (
    <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)]">
      {/* 1. Linear Top Tab Bar (h-11, razor-thin border-b) */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3 overflow-x-auto">
          <h1 className="shrink-0 text-[13px] font-semibold text-[var(--plane-text)]">
            Views
          </h1>

          <span
            aria-hidden="true"
            className="h-3.5 w-px shrink-0 bg-[var(--plane-border)]"
          />

          <div
            role="tablist"
            aria-label="Filter views"
            className="flex items-center gap-1"
          >
            {(
              [
                { id: "all", label: "All views" },
                { id: "favorites", label: "Favorites" },
                { id: "workspace", label: "Workspace" },
                { id: "personal", label: "Personal" },
              ] as Array<{ id: ViewScopeTab; label: string }>
            ).map((tab) => {
              const active = scopeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScopeTab(tab.id)}
                  className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition ${
                    active
                      ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                      : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {tabCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Display Popover + New view */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayMenuOpen((prev) => !prev)}
              aria-expanded={displayMenuOpen}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <FilterSlidersIcon className="size-3.5" />
              <span className="hidden sm:inline">Display</span>
            </button>

            {displayMenuOpen && (
              <div className="animate-modal-in absolute top-9 right-0 z-40 w-56 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Ordering
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]">
                    {(
                      [
                        { id: "name", label: "Name" },
                        { id: "issues", label: "Issues" },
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

          <button
            type="button"
            onClick={() => {
              setEditingView(null);
              setModalOpen(true);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="size-3.5" />
            <span>New view</span>
          </button>
        </div>
      </header>

      {/* 2. Linear Sub-Toolbar (Inline Search + Count) */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)]/40 px-4 sm:px-5">
        <div className="relative w-full max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter views by name..."
            aria-label="Filter views by name"
            className="h-7 w-full rounded-md border border-transparent bg-transparent pr-7 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] transition focus:border-[var(--plane-border-strong)] focus:bg-[var(--plane-surface)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="size-3" />
            </button>
          )}
        </div>

        <span className="hidden font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] sm:inline">
          {visibleViews.length}{" "}
          {visibleViews.length === 1 ? "view" : "views"}
        </span>
      </div>

      {/* 3. Full-Bleed Linear Table OR Empty State */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibleViews.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
            <LinearViewsEmptyIllustration />
            <h2 className="text-balance text-base font-semibold text-[var(--plane-text)]">
              {hasFilters ? "No matching views" : "No views yet"}
            </h2>
            <p className="mt-1.5 max-w-sm text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
              {hasFilters
                ? "Try clearing your filter or switching tabs to see all saved views."
                : "Views let you save filtered issue lists and share them across your workspace."}
            </p>
            <div className="mt-5">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setScopeTab("all");
                    setSearch("");
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
                >
                  Reset filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingView(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Create new view</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            {/* Linear Column Header Strip */}
            <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_120px_130px_76px_76px_68px] items-center gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-2 text-[11px] font-medium text-[var(--plane-text-muted)] md:grid">
              <span>Name</span>
              <span>Visibility</span>
              <span>Owner</span>
              <span className="text-right">Issues</span>
              <span className="text-right">Updated</span>
              <span className="sr-only">Actions</span>
            </div>

            {/* Razor-Thin Full-Bleed Linear Rows */}
            <div className="divide-y divide-[var(--plane-border)]/70">
              {visibleViews.map((view) => {
                const count = issueCountMap[view.id] ?? 0;
                const pills = formatFilterPills(view.filters);
                const confirmingDelete = confirmDeleteId === view.id;

                return (
                  <div
                    key={view.id}
                    className="group flex flex-col gap-2 px-4 py-2.5 transition hover:bg-[var(--plane-hover)] sm:px-5 md:grid md:grid-cols-[minmax(0,1fr)_120px_130px_76px_76px_68px] md:items-center md:gap-3"
                  >
                    {/* Name + Emblem + Optional Description & Filter Pills */}
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(view.id)}
                        aria-label={
                          view.favorite
                            ? `Remove ${view.name} from favorites`
                            : `Favorite ${view.name}`
                        }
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
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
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

                    {/* Visibility */}
                    <div className="hidden items-center gap-1.5 text-xs text-[var(--plane-text-secondary)] md:flex">
                      {view.visibility === "workspace" ? (
                        <UsersGroupIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                      ) : (
                        <UserCheckIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                      )}
                      <span className="capitalize">{view.visibility}</span>
                    </div>

                    {/* Owner */}
                    <div className="hidden min-w-0 items-center gap-1.5 text-xs text-[var(--plane-text-secondary)] md:flex">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                        {getInitials(view.ownerName)}
                      </span>
                      <span className="truncate">
                        {view.ownerName.split(/\s+/)[0]}
                      </span>
                    </div>

                    {/* Issue Count */}
                    <div className="hidden text-right font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] md:block">
                      {count}
                    </div>

                    {/* Updated */}
                    <div className="hidden text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] md:block">
                      {formatCompactRelative(view.updatedAt)}
                    </div>

                    {/* Hover Actions + Mobile Meta */}
                    <div className="flex items-center justify-between pl-8 md:justify-end md:pl-0">
                      <div className="flex items-center gap-2 text-[11px] text-[var(--plane-text-muted)] md:hidden">
                        <span className="capitalize">{view.visibility}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">
                          {count} {count === 1 ? "issue" : "issues"}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100">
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
                              className="rounded border border-[var(--plane-border)] px-1.5 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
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
                              title="Edit view"
                              className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                            >
                              <EditIcon className="size-3.5" />
                            </button>
                            {!view.builtin && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(view.id)}
                                aria-label={`Delete ${view.name}`}
                                title="Delete view"
                                className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                              >
                                <TrashIcon className="size-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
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
        workspaceName={workspaceName}
        ownerName={defaultOwner}
        issues={issues}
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
