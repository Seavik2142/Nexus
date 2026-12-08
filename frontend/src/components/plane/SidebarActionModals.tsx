"use client";

import { useEffect, useRef, useState } from "react";
import {
  BuildingIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  FolderIcon,
  LayersIcon,
  LinkIcon,
  PlusIcon,
  PriorityIcon,
  RocketIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  TagIcon,
  UserCheckIcon,
  UserPlusIcon,
  VideoCameraIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, workspacesApi } from "@/lib/api";
import {
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  PRIORITY_MAP,
} from "@/lib/issue-meta";
import type { AuthMeResponse, WorkspaceRole } from "@/types/auth";
import type { IssueLabel, IssuePriority, TeamMember } from "@/types/issue";

export type ProjectIconType =
  | "building"
  | "video"
  | "rocket"
  | "folder"
  | "layers";

export type ProjectStatus =
  | "backlog"
  | "planned"
  | "in_progress"
  | "paused"
  | "completed";

export interface WorkspaceProject {
  id: string;
  name: string;
  key: string;
  icon: ProjectIconType;
  labelName?: string | null;
  summary?: string | null;
  description?: string | null;
  status?: ProjectStatus;
  priority?: IssuePriority;
  leadId?: number | null;
  startDate?: string | null;
  targetDate?: string | null;
}

export interface ProjectStatusMeta {
  value: ProjectStatus;
  label: string;
  dotClass: string;
  pillClass: string;
}

export const PROJECT_STATUSES: ProjectStatusMeta[] = [
  {
    value: "in_progress",
    label: "In Progress",
    dotClass: "bg-amber-500",
    pillClass:
      "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    value: "planned",
    label: "Planned",
    dotClass: "bg-[var(--plane-accent)]",
    pillClass:
      "border-[var(--plane-accent)]/25 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]",
  },
  {
    value: "backlog",
    label: "Backlog",
    dotClass: "bg-slate-400",
    pillClass:
      "border-[var(--plane-border)] bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)]",
  },
  {
    value: "paused",
    label: "Paused",
    dotClass: "bg-rose-400",
    pillClass:
      "border-rose-500/25 bg-rose-500/10 text-rose-500 dark:text-rose-300",
  },
  {
    value: "completed",
    label: "Completed",
    dotClass: "bg-emerald-500",
    pillClass:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
];

export const PROJECT_STATUS_MAP: Record<ProjectStatus, ProjectStatusMeta> =
  PROJECT_STATUSES.reduce(
    (acc, item) => {
      acc[item.value] = item;
      return acc;
    },
    {} as Record<ProjectStatus, ProjectStatusMeta>,
  );

export const DEFAULT_PROJECTS: WorkspaceProject[] = [
  {
    id: "nexus-core",
    name: "Nexus Core",
    key: "NEX",
    icon: "building",
    labelName: null,
    summary: "Core workspace API, authentication, and real-time issue tracking.",
    description:
      "Primary engineering track covering backend APIs, workspace permissions, inbox notifications, and core workflow performance.",
    status: "in_progress",
    priority: "high",
    leadId: null,
    startDate: null,
    targetDate: null,
  },
  {
    id: "platform-launch",
    name: "Platform Launch",
    key: "PLT",
    icon: "rocket",
    labelName: "frontend",
    summary: "Public workspace polish, responsive screens, and launch readiness.",
    description:
      "Frontend experience upgrades across Home, Inbox, Reviews, Documents, and Nexus Agent ahead of general release.",
    status: "planned",
    priority: "medium",
    leadId: null,
    startDate: null,
    targetDate: null,
  },
];

let projectSeq = 0;

function createProjectId(slug: string): string {
  projectSeq += 1;
  return `${slug || "project"}-${Date.now()}-${projectSeq}`;
}

export function ProjectIcon({
  icon,
  className = "size-4 shrink-0",
}: {
  icon: ProjectIconType;
  className?: string;
}) {
  switch (icon) {
    case "building":
      return <BuildingIcon className={className} />;
    case "video":
      return <VideoCameraIcon className={className} />;
    case "rocket":
      return <RocketIcon className={className} />;
    case "folder":
      return <FolderIcon className={className} />;
    case "layers":
      return <LayersIcon className={className} />;
  }
}

/* --------------------- 1. CREATE / EDIT PROJECT MODAL --------------------- */

type ActivePopover =
  | "icon"
  | "status"
  | "priority"
  | "lead"
  | "dates"
  | "scope"
  | null;

interface CreateProjectModalProps {
  open: boolean;
  workspaceName?: string;
  workspaceLabels: IssueLabel[];
  users?: TeamMember[];
  existingKeys?: string[];
  initialProject?: WorkspaceProject | null;
  onClose: () => void;
  onCreateProject: (project: WorkspaceProject) => void;
  onUpdateProject?: (project: WorkspaceProject) => void;
}

const ICON_OPTIONS: Array<{ id: ProjectIconType; label: string }> = [
  { id: "building", label: "Core" },
  { id: "rocket", label: "Launch" },
  { id: "folder", label: "Track" },
  { id: "layers", label: "Stack" },
  { id: "video", label: "Media" },
];

export function CreateProjectModal(props: CreateProjectModalProps) {
  if (!props.open) return null;
  return (
    <CreateProjectDialog
      key={props.initialProject?.id ?? "new-project"}
      {...props}
    />
  );
}

function CreateProjectDialog({
  workspaceName = "Nexus Engineering",
  workspaceLabels,
  users = [],
  existingKeys = [],
  initialProject = null,
  onClose,
  onCreateProject,
  onUpdateProject,
}: CreateProjectModalProps) {
  const isEditing = Boolean(initialProject);

  const [name, setName] = useState(initialProject?.name ?? "");
  const [keyPrefix, setKeyPrefix] = useState(initialProject?.key ?? "");
  const [summary, setSummary] = useState(initialProject?.summary ?? "");
  const [description, setDescription] = useState(
    initialProject?.description ?? "",
  );
  const [icon, setIcon] = useState<ProjectIconType>(
    initialProject?.icon ?? "rocket",
  );
  const [status, setStatus] = useState<ProjectStatus>(
    initialProject?.status ?? "planned",
  );
  const [priority, setPriority] = useState<IssuePriority>(
    initialProject?.priority ?? "medium",
  );
  const [leadId, setLeadId] = useState<number | null>(
    initialProject?.leadId ?? null,
  );
  const [startDate, setStartDate] = useState(initialProject?.startDate ?? "");
  const [targetDate, setTargetDate] = useState(
    initialProject?.targetDate ?? "",
  );
  const [labelName, setLabelName] = useState<string>(
    initialProject?.labelName ?? "",
  );
  const [openPopover, setOpenPopover] = useState<ActivePopover>(null);
  const [error, setError] = useState<string | null>(null);

  const popoverScopeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        openPopover &&
        popoverScopeRef.current &&
        !popoverScopeRef.current.contains(e.target as Node)
      ) {
        setOpenPopover(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (openPopover) {
          e.stopPropagation();
          setOpenPopover(null);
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
  }, [openPopover, onClose]);

  function deriveKey(raw: string): string {
    const clean = raw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, "");
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}${words[2]?.[0] ?? words[1][1] ?? "X"}`.slice(
        0,
        4,
      );
    }
    return (words[0] ?? "PRJ").slice(0, 3);
  }

  function submitProject() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Project name is required.");
      return;
    }

    const finalKey = (keyPrefix.trim() || deriveKey(trimmed))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5);

    if (!finalKey) {
      setError("Project key must include at least one letter or number.");
      return;
    }

    const normalizedExisting = existingKeys
      .map((k) => k.toUpperCase())
      .filter((k) => !isEditing || k !== initialProject?.key.toUpperCase());

    if (normalizedExisting.includes(finalKey)) {
      setError(`Project key "${finalKey}" is already in use. Choose another key.`);
      return;
    }

    if (startDate && targetDate && targetDate < startDate) {
      setError("Target date must be on or after the start date.");
      return;
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const payload: WorkspaceProject = {
      id: initialProject?.id ?? createProjectId(slug),
      name: trimmed,
      key: finalKey,
      icon,
      labelName: labelName || null,
      summary: summary.trim() || null,
      description: description.trim() || null,
      status,
      priority,
      leadId,
      startDate: startDate || null,
      targetDate: targetDate || null,
    };

    if (isEditing && onUpdateProject) {
      onUpdateProject(payload);
    } else {
      onCreateProject(payload);
    }
    onClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitProject();
  }

  const selectedLead =
    leadId !== null ? (users.find((u) => u.id === leadId) ?? null) : null;
  const statusMeta = PROJECT_STATUS_MAP[status];
  const priorityMeta = PRIORITY_MAP[priority];
  const derivedPreviewKey = name.trim() ? deriveKey(name) : "PRJ";

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit project" : "Create new project"}
    >
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submitProject();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        {/* Linear-style Breadcrumb Header */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <span className="truncate font-medium text-[var(--plane-text-secondary)]">
              {workspaceName}
            </span>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <span className="font-semibold text-[var(--plane-text)]">
              {isEditing ? `Edit ${initialProject?.key}` : "New project"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div
          ref={popoverScopeRef}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
        >
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Project Icon + Title + Key Row */}
          <div className="flex items-start gap-3">
            {/* Interactive Icon Picker */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) => (prev === "icon" ? null : "icon"))
                }
                aria-label="Choose project icon"
                aria-expanded={openPopover === "icon"}
                className="flex size-10 items-center justify-center rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-canvas)] text-[var(--plane-accent-text)] transition hover:border-[var(--plane-accent)]"
              >
                <ProjectIcon icon={icon} className="size-4.5" />
              </button>

              {openPopover === "icon" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-12 left-0 z-40 w-56 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-2 shadow-xl"
                >
                  <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                    Project emblem
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ICON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setIcon(opt.id);
                          setOpenPopover(null);
                        }}
                        title={opt.label}
                        className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[10px] font-medium transition ${
                          icon === opt.id
                            ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                            : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        <ProjectIcon icon={opt.id} className="size-4" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Name + Short Summary */}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Project name"
                  aria-label="Project name"
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                />
                <div className="flex shrink-0 items-center gap-1 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-1 focus-within:border-[var(--plane-accent)]">
                  <span className="text-[10px] font-medium uppercase text-[var(--plane-text-muted)]">
                    Key
                  </span>
                  <input
                    type="text"
                    value={keyPrefix}
                    onChange={(e) => {
                      setKeyPrefix(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      );
                      if (error) setError(null);
                    }}
                    maxLength={5}
                    placeholder={derivedPreviewKey}
                    aria-label="Project key"
                    className="w-12 bg-transparent text-right font-mono text-xs font-semibold uppercase text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <input
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Add a short one-line summary..."
                aria-label="Project short summary"
                className="w-full bg-transparent text-[13px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Property Pill Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {/* 1. Status Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "status" ? null : "status",
                  )
                }
                aria-expanded={openPopover === "status"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <span className={`size-2 rounded-full ${statusMeta.dotClass}`} />
                <span>{statusMeta.label}</span>
                <ChevronDownIcon className="size-3 text-[var(--plane-text-muted)]" />
              </button>

              {openPopover === "status" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 left-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  {PROJECT_STATUSES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setStatus(opt.value);
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className={`size-2 rounded-full ${opt.dotClass}`} />
                        <span>{opt.label}</span>
                      </span>
                      {status === opt.value && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Priority Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) =>
                    prev === "priority" ? null : "priority",
                  )
                }
                aria-expanded={openPopover === "priority"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <PriorityIcon priority={priority} className="size-3.5" />
                <span>{priorityMeta.label}</span>
                <ChevronDownIcon className="size-3 text-[var(--plane-text-muted)]" />
              </button>

              {openPopover === "priority" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 left-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  {ISSUE_PRIORITIES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setPriority(opt.value);
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <PriorityIcon priority={opt.value} className="size-3.5" />
                        <span>{opt.label}</span>
                      </span>
                      {priority === opt.value && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Lead Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) => (prev === "lead" ? null : "lead"))
                }
                aria-expanded={openPopover === "lead"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                {selectedLead ? (
                  <>
                    <span className="flex size-4 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9px] font-semibold text-[var(--plane-accent-text)]">
                      {getInitials(selectedLead.name)}
                    </span>
                    <span className="max-w-[110px] truncate">
                      {selectedLead.name}
                    </span>
                  </>
                ) : (
                  <>
                    <UserCheckIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                    <span className="text-[var(--plane-text-secondary)]">
                      Lead
                    </span>
                  </>
                )}
                <ChevronDownIcon className="size-3 text-[var(--plane-text-muted)]" />
              </button>

              {openPopover === "lead" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 left-0 z-40 max-h-56 w-56 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setLeadId(null);
                      setOpenPopover(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  >
                    <span>No lead</span>
                    {leadId === null && (
                      <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                  {users.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => {
                        setLeadId(member.id);
                        setOpenPopover(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[9.5px] font-semibold text-[var(--plane-accent-text)]">
                          {getInitials(member.name)}
                        </span>
                        <span className="truncate">{member.name}</span>
                      </span>
                      {leadId === member.id && (
                        <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Schedule Dates Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) => (prev === "dates" ? null : "dates"))
                }
                aria-expanded={openPopover === "dates"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <CalendarIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span className="tabular-nums">
                  {targetDate
                    ? `Target ${formatShortDate(targetDate)}`
                    : startDate
                      ? `Starts ${formatShortDate(startDate)}`
                      : "Target date"}
                </span>
                <ChevronDownIcon className="size-3 text-[var(--plane-text-muted)]" />
              </button>

              {openPopover === "dates" && (
                <div className="animate-modal-in absolute top-9 left-0 z-40 w-64 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-secondary)]">
                      Start date
                    </span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--plane-text-secondary)]">
                      Target date
                    </span>
                    <input
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                  </label>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStartDate("");
                        setTargetDate("");
                      }}
                      className="text-[11px] font-medium text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                    >
                      Clear dates
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenPopover(null)}
                      className="rounded-md bg-[var(--plane-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 5. Issue Stream Scope Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenPopover((prev) => (prev === "scope" ? null : "scope"))
                }
                aria-expanded={openPopover === "scope"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
              >
                <TagIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>{labelName ? `Scope: #${labelName}` : "All issues"}</span>
                <ChevronDownIcon className="size-3 text-[var(--plane-text-muted)]" />
              </button>

              {openPopover === "scope" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-9 left-0 z-40 max-h-56 w-56 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                    Issue filter stream
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLabelName("");
                      setOpenPopover(null);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                  >
                    <span>All workspace issues</span>
                    {!labelName && (
                      <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                  {workspaceLabels.map((lbl) => {
                    const val = lbl.name.toLowerCase();
                    return (
                      <button
                        key={lbl.id}
                        type="button"
                        onClick={() => {
                          setLabelName(val);
                          setOpenPopover(null);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: lbl.color }}
                          />
                          <span>#{lbl.name}</span>
                        </span>
                        {labelName === val && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Project Brief / Description */}
          <div className="border-t border-[var(--plane-border)] pt-4">
            <label
              htmlFor="project-description"
              className="mb-1.5 block text-[11.5px] font-medium text-[var(--plane-text-muted)]"
            >
              Description &amp; milestones
            </label>
            <textarea
              id="project-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a concise project brief, objectives, scope boundaries, or key deliverables..."
              className="w-full resize-none rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Clean Action Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
          <span className="hidden text-[11px] text-[var(--plane-text-muted)] sm:inline">
            Press{" "}
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
              ⌘↵
            </kbd>{" "}
            to {isEditing ? "save changes" : "create project"}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
            >
              {isEditing ? (
                <CheckIcon className="size-3.5" />
              ) : (
                <PlusIcon className="size-3.5" />
              )}
              <span>{isEditing ? "Save changes" : "Create project"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ------------------------- 2. INVITE PEOPLE MODAL ------------------------- */

interface InvitePeopleModalProps {
  open: boolean;
  authState: AuthMeResponse | null;
  onClose: () => void;
  onOpenAuth: () => void;
}

const INVITE_ROLES: WorkspaceRole[] = ["member", "admin", "viewer", "owner"];

export function InvitePeopleModal(props: InvitePeopleModalProps) {
  if (!props.open) return null;
  return <InvitePeopleDialog {...props} />;
}

function InvitePeopleDialog({
  authState,
  onClose,
  onOpenAuth,
}: InvitePeopleModalProps) {
  const workspaces = authState?.workspaces ?? [];
  const [workspaceId, setWorkspaceId] = useState<number>(
    workspaces[0]?.id ?? 0,
  );
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("member");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedWorkspace =
    workspaces.find((w) => w.id === workspaceId) ?? workspaces[0] ?? null;

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWorkspace) return;
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter a teammate's email address.");
      return;
    }

    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await workspacesApi.addMember(selectedWorkspace.id, {
        email: trimmed,
        role,
      });
      setSuccess(
        `Added ${trimmed} to ${selectedWorkspace.name} as ${role}.`,
      );
      setEmail("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyInviteLink() {
    const slug = selectedWorkspace?.slug ?? "nexus-engineering";
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/workspace?invite=${encodeURIComponent(slug)}`
        : `/workspace?invite=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Invite people to workspace"
    >
      <div
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <UserPlusIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Invite people
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {authState && selectedWorkspace ? (
            <form onSubmit={handleInvite} className="space-y-3">
              {workspaces.length > 1 && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                    Workspace
                  </span>
                  <select
                    value={selectedWorkspace.id}
                    onChange={(e) => setWorkspaceId(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name} ({ws.role})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Email address
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="teammate@nexus.dev"
                  autoFocus
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Workspace role
                </span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs capitalize text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                >
                  {INVITE_ROLES.filter(
                    (r) =>
                      r !== "owner" || selectedWorkspace.role === "owner",
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <SpinnerIcon className="h-3.5 w-3.5" />
                ) : (
                  <UserPlusIcon className="h-3.5 w-3.5" />
                )}
                Send workspace invite
              </button>
            </form>
          ) : (
            <div className="space-y-3 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-4">
              <p className="text-xs leading-5 text-[var(--plane-text-secondary)]">
                Sign in with your Nexus workspace account (demo:{" "}
                <code className="rounded bg-[var(--plane-elevated)] px-1 py-0.5 font-mono text-[11px]">
                  seavik@nexus.dev
                </code>
                ) to invite teammates and assign workspace roles.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                Sign in to invite members
              </button>
            </div>
          )}

          {/* Shareable Invite Link */}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-3.5">
            <span className="text-xs text-[var(--plane-text-muted)]">
              Or share a direct workspace link
            </span>
            <button
              type="button"
              onClick={() => void handleCopyInviteLink()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
            >
              {copiedLink ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
                  Copied!
                </>
              ) : (
                <>
                  <LinkIcon className="h-3.5 w-3.5" />
                  Copy invite link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
