"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CubeIcon,
  DisplaySlidersIcon,
  EditIcon,
  IssuesStackIcon,
  PlusIcon,
  PriorityIcon,
  ProjectProgressPie,
  SearchIcon,
  ShieldCheckIcon,
  StatusIcon,
  TagIcon,
  TeamSquareIcon,
  TrashIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import type { WorkspaceProject } from "@/components/plane/SidebarActionModals";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getInitials } from "@/lib/issue-meta";
import type { IssueLabel, IssueSummary, TeamMember } from "@/types/issue";

type TeamColor = "indigo" | "rose" | "emerald" | "amber" | "sky" | "slate";
type TeamVisibility = "workspace" | "private";
type TeamTab = "all" | "joined";
type VisibilityFilter = "all" | TeamVisibility;
type SortField = "name" | "members" | "issues";
type SortDir = "asc" | "desc";

export interface WorkspaceTeam {
  id: string;
  name: string;
  key: string;
  description: string;
  color: TeamColor;
  visibility: TeamVisibility;
  memberIds: number[];
  labelScope: string | null;
  isPrimary?: boolean;
}

const STORAGE_KEY = "nexus-teams-v1";

const TEAM_COLORS: Array<{
  id: TeamColor;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  {
    id: "indigo",
    label: "Indigo",
    badgeClass:
      "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)] ring-[var(--plane-accent)]/30",
    dotClass: "bg-[var(--plane-accent)]",
  },
  {
    id: "rose",
    label: "Rose",
    badgeClass: "bg-rose-500/12 text-rose-500 ring-rose-500/25",
    dotClass: "bg-rose-500",
  },
  {
    id: "emerald",
    label: "Emerald",
    badgeClass: "bg-emerald-500/12 text-emerald-500 ring-emerald-500/25",
    dotClass: "bg-emerald-500",
  },
  {
    id: "amber",
    label: "Amber",
    badgeClass: "bg-amber-500/12 text-amber-500 ring-amber-500/25",
    dotClass: "bg-amber-500",
  },
  {
    id: "sky",
    label: "Sky",
    badgeClass: "bg-sky-500/12 text-sky-500 ring-sky-500/25",
    dotClass: "bg-sky-500",
  },
  {
    id: "slate",
    label: "Slate",
    badgeClass:
      "bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] ring-[var(--plane-border-strong)]",
    dotClass: "bg-slate-400",
  },
];

function getTeamColorMeta(color: TeamColor) {
  return TEAM_COLORS.find((c) => c.id === color) ?? TEAM_COLORS[0];
}

function buildDefaultTeams(
  primaryName: string,
  users: TeamMember[],
): WorkspaceTeam[] {
  const allIds = users.map((u) => u.id);
  const subsetFrontend = allIds.slice(0, Math.max(1, Math.min(3, allIds.length)));
  const subsetBackend = allIds.slice(0, Math.max(1, Math.min(2, allIds.length)));

  return [
    {
      id: "team-nexus-core",
      name: primaryName,
      key: "NEX",
      description:
        "Core product engineering team owning architecture, APIs, and sprint delivery.",
      color: "rose",
      visibility: "workspace",
      memberIds: allIds,
      labelScope: null,
      isPrimary: true,
    },
    {
      id: "team-frontend-experience",
      name: "Frontend & Design Systems",
      key: "UI",
      description:
        "Interface craft, responsive screens, accessibility, and motion polish.",
      color: "indigo",
      visibility: "workspace",
      memberIds: subsetFrontend,
      labelScope: "frontend",
    },
    {
      id: "team-platform-api",
      name: "Platform & Infrastructure",
      key: "API",
      description:
        "Backend services, authentication security, database performance, and CI.",
      color: "emerald",
      visibility: "workspace",
      memberIds: subsetBackend,
      labelScope: "backend",
    },
  ];
}

let teamSeq = 0;

function createTeamId(name: string): string {
  teamSeq += 1;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `team-${slug || "custom"}-${Date.now()}-${teamSeq}`;
}

function deriveTeamKey(raw: string): string {
  const clean = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "");
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}${words[2]?.[0] ?? ""}`.slice(0, 4);
  }
  return (words[0] ?? "TM").slice(0, 3);
}

function getIssuesForTeam(
  issues: IssueSummary[],
  team: WorkspaceTeam,
): IssueSummary[] {
  if (!team.labelScope) return issues;
  const target = team.labelScope.toLowerCase();
  const byLabel = issues.filter((item) =>
    item.labels.some((lbl) => lbl.name.toLowerCase() === target),
  );
  if (byLabel.length > 0) return byLabel;
  return issues.filter(
    (item) =>
      team.memberIds.length > 0 &&
      item.assignee_id !== null &&
      team.memberIds.includes(item.assignee_id),
  );
}

/**
 * Animated precision Teams empty-state emblem (compositor-only).
 */
function TeamsEmptyIllustration() {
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
          <circle
            cx="44"
            cy="39.5"
            r="4.25"
            stroke="var(--plane-accent)"
            strokeWidth="1.5"
          />
          <path
            d="M36.5 51.5c1.4-3.3 4.2-4.8 7.5-4.8s6.1 1.5 7.5 4.8"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

/* ------------------------ CREATE / EDIT TEAM MODAL ------------------------ */

interface TeamFormModalProps {
  open: boolean;
  workspaceName: string;
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  existingKeys: string[];
  initialTeam: WorkspaceTeam | null;
  onClose: () => void;
  onSave: (team: WorkspaceTeam) => void;
}

function TeamFormModal(props: TeamFormModalProps) {
  if (!props.open) return null;
  return (
    <TeamFormDialog key={props.initialTeam?.id ?? "new-team"} {...props} />
  );
}

function TeamFormDialog({
  workspaceName,
  users,
  workspaceLabels,
  currentUserId,
  existingKeys,
  initialTeam,
  onClose,
  onSave,
}: TeamFormModalProps) {
  const isEditing = Boolean(initialTeam);

  const [name, setName] = useState(initialTeam?.name ?? "");
  const [keyPrefix, setKeyPrefix] = useState(initialTeam?.key ?? "");
  const [description, setDescription] = useState(
    initialTeam?.description ?? "",
  );
  const [color, setColor] = useState<TeamColor>(initialTeam?.color ?? "indigo");
  const [visibility, setVisibility] = useState<TeamVisibility>(
    initialTeam?.visibility ?? "workspace",
  );
  const [labelScope, setLabelScope] = useState<string>(
    initialTeam?.labelScope ?? "",
  );
  const [memberIds, setMemberIds] = useState<number[]>(
    initialTeam?.memberIds ??
      (currentUserId !== null ? [currentUserId] : users.slice(0, 1).map((u) => u.id)),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  function toggleMember(userId: number) {
    setMemberIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  function submitTeam() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Team name is required.");
      return;
    }

    const finalKey = (keyPrefix.trim() || deriveTeamKey(trimmed))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5);

    if (!finalKey) {
      setError("Team identifier must include at least one letter or number.");
      return;
    }

    const otherKeys = existingKeys
      .map((k) => k.toUpperCase())
      .filter((k) => !isEditing || k !== initialTeam?.key.toUpperCase());

    if (otherKeys.includes(finalKey)) {
      setError(`Team identifier "${finalKey}" is already in use.`);
      return;
    }

    onSave({
      id: initialTeam?.id ?? createTeamId(trimmed),
      name: trimmed,
      key: finalKey,
      description:
        description.trim() || "Engineering team and workflow ownership track.",
      color,
      visibility,
      memberIds,
      labelScope: labelScope || null,
      isPrimary: initialTeam?.isPrimary,
    });
    onClose();
  }

  const colorMeta = getTeamColorMeta(color);

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit team" : "Create team"}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitTeam();
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submitTeam();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="truncate text-[var(--plane-text-muted)]">
              {workspaceName}
            </span>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <span className="font-medium text-[var(--plane-text)]">
              {isEditing ? `Edit ${initialTeam?.key}` : "Create team"}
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Team Emblem + Name + Identifier */}
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ${colorMeta.badgeClass}`}
            >
              <TeamSquareIcon className="size-5" />
            </span>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Team name (e.g. Mobile Engineering)"
                  aria-label="Team name"
                  autoFocus
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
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
                    placeholder={name.trim() ? deriveTeamKey(name) : "MOB"}
                    aria-label="Team identifier"
                    className="w-12 bg-transparent text-right font-mono text-xs font-semibold uppercase text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description of team ownership..."
                aria-label="Team description"
                className="w-full bg-transparent text-[13px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Emblem Color & Privacy */}
          <div className="grid grid-cols-1 gap-4 border-t border-[var(--plane-border)] pt-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                Team emblem accent
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TEAM_COLORS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setColor(opt.id)}
                    aria-label={`${opt.label} color`}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium transition ${
                      color === opt.id
                        ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <span className={`size-2 rounded-full ${opt.dotClass}`} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                Team privacy
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "workspace", label: "Workspace" },
                    { id: "private", label: "Private" },
                  ] as Array<{ id: TeamVisibility; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVisibility(opt.id)}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                      visibility === opt.id
                        ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {opt.id === "workspace" ? (
                      <UsersGroupIcon className="size-3.5" />
                    ) : (
                      <ShieldCheckIcon className="size-3.5" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Issue Stream Scope */}
          <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-3.5">
            <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
              Issue stream scope (optional label)
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setLabelScope("")}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
                  !labelScope
                    ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                    : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                <TagIcon className="size-3" />
                <span>All workspace issues</span>
              </button>
              {workspaceLabels.map((lbl) => {
                const val = lbl.name.toLowerCase();
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() => setLabelScope(val)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
                      labelScope === val
                        ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: lbl.color }}
                    />
                    <span>#{lbl.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assign Team Members */}
          <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                Team members
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                {memberIds.length} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {users.map((u) => {
                const selected = memberIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleMember(u.id)}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-full border pl-1 pr-2.5 text-xs transition ${
                      selected
                        ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <span className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                      {getInitials(u.name)}
                    </span>
                    <span>{u.name}</span>
                    {selected && <CheckIcon className="size-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex h-12 shrink-0 items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <span className="hidden text-[11px] text-[var(--plane-text-muted)] sm:inline">
            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1 font-mono text-[10px]">
              ⌘↵
            </kbd>{" "}
            to {isEditing ? "save changes" : "create team"}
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
              <span>{isEditing ? "Save changes" : "Create team"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* --------------------------- MAIN TEAMS VIEW ------------------------------ */

interface TeamsViewProps {
  workspaceName: string;
  teamName: string;
  users: TeamMember[];
  currentUserId: number | null;
  issues: IssueSummary[];
  projects: WorkspaceProject[];
  workspaceLabels: IssueLabel[];
  onSelectIssue: (key: string) => void;
  onOpenIssues: () => void;
  onOpenProjects: () => void;
  onOpenMembers: () => void;
}

export function TeamsView({
  workspaceName,
  teamName,
  users,
  currentUserId,
  issues,
  projects,
  workspaceLabels,
  onSelectIssue,
  onOpenIssues,
  onOpenProjects,
  onOpenMembers,
}: TeamsViewProps) {
  const [teams, setTeams] = useState<WorkspaceTeam[]>(() =>
    buildDefaultTeams(teamName, users),
  );
  const [tab, setTab] = useState<TeamTab>("all");
  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showDescriptions, setShowDescriptions] = useState(true);
  const [showProgress, setShowProgress] = useState(true);

  const [filterOpen, setFilterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [openedTeamId, setOpenedTeamId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<WorkspaceTeam | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filterRef = useRef<HTMLDivElement | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted teams safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as WorkspaceTeam[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setTeams(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Dismiss popovers on outside click / Esc
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        filterOpen &&
        filterRef.current &&
        !filterRef.current.contains(target)
      ) {
        setFilterOpen(false);
      }
      if (
        displayOpen &&
        displayRef.current &&
        !displayRef.current.contains(target)
      ) {
        setDisplayOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setFilterOpen(false);
        setDisplayOpen(false);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterOpen, displayOpen]);

  const persistTeams = useCallback((next: WorkspaceTeam[]) => {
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

  const effectiveUserId = currentUserId ?? users[0]?.id ?? null;

  const isMemberOf = useCallback(
    (team: WorkspaceTeam) => {
      if (effectiveUserId === null) return Boolean(team.isPrimary);
      if (team.isPrimary && team.memberIds.length === 0) return true;
      return team.memberIds.includes(effectiveUserId);
    },
    [effectiveUserId],
  );

  const teamStatsMap = useMemo(() => {
    const map: Record<
      string,
      {
        issues: IssueSummary[];
        open: number;
        done: number;
        pct: number;
        projectCount: number;
        resolvedMembers: TeamMember[];
      }
    > = {};

    for (const team of teams) {
      const scopedIssues = getIssuesForTeam(issues, team);
      const open = scopedIssues.filter(
        (i) => i.status !== "done" && i.status !== "canceled",
      ).length;
      const done = scopedIssues.filter((i) => i.status === "done").length;
      const pct =
        scopedIssues.length > 0
          ? Math.round((done / scopedIssues.length) * 100)
          : 0;
      const matchingProjects = team.labelScope
        ? projects.filter(
            (p) =>
              p.labelName?.toLowerCase() === team.labelScope?.toLowerCase() ||
              !p.labelName,
          )
        : projects;
      const resolvedMembers =
        team.memberIds.length > 0
          ? team.memberIds
              .map((id) => userMap.get(id))
              .filter((u): u is TeamMember => Boolean(u))
          : team.isPrimary
            ? users
            : [];

      map[team.id] = {
        issues: scopedIssues,
        open,
        done,
        pct,
        projectCount: matchingProjects.length,
        resolvedMembers,
      };
    }

    return map;
  }, [teams, issues, projects, userMap, users]);

  const visibleTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams
      .filter((t) => {
        if (tab === "joined" && !isMemberOf(t)) return false;
        if (visibilityFilter !== "all" && t.visibility !== visibilityFilter) {
          return false;
        }
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.key.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === "members") {
          cmp =
            (teamStatsMap[a.id]?.resolvedMembers.length ?? 0) -
            (teamStatsMap[b.id]?.resolvedMembers.length ?? 0);
        } else if (sortField === "issues") {
          cmp =
            (teamStatsMap[a.id]?.issues.length ?? 0) -
            (teamStatsMap[b.id]?.issues.length ?? 0);
        } else {
          cmp = a.name.localeCompare(b.name);
        }
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [teams, tab, visibilityFilter, search, sortField, sortDir, isMemberOf, teamStatsMap]);

  const openedTeam = useMemo(
    () =>
      openedTeamId ? (teams.find((t) => t.id === openedTeamId) ?? null) : null,
    [teams, openedTeamId],
  );

  function handleToggleJoin(teamId: string) {
    if (effectiveUserId === null) return;
    const next = teams.map((t) => {
      if (t.id !== teamId) return t;
      const exists = t.memberIds.includes(effectiveUserId);
      const updatedMembers = exists
        ? t.memberIds.filter((id) => id !== effectiveUserId)
        : [...t.memberIds, effectiveUserId];
      return { ...t, memberIds: updatedMembers };
    });
    setTeams(next);
    persistTeams(next);
  }

  function handleToggleTeamMember(teamId: string, userId: number) {
    const next = teams.map((t) => {
      if (t.id !== teamId) return t;
      const exists = t.memberIds.includes(userId);
      const updated = exists
        ? t.memberIds.filter((id) => id !== userId)
        : [...t.memberIds, userId];
      return { ...t, memberIds: updated };
    });
    setTeams(next);
    persistTeams(next);
  }

  function handleSaveTeam(saved: WorkspaceTeam) {
    const exists = teams.some((t) => t.id === saved.id);
    const next = exists
      ? teams.map((t) => (t.id === saved.id ? saved : t))
      : [...teams, saved];
    setTeams(next);
    persistTeams(next);
  }

  function handleDeleteTeam(teamId: string) {
    const remaining = teams.filter((t) => t.id !== teamId);
    if (remaining.length === 0) return;
    setTeams(remaining);
    persistTeams(remaining);
    if (openedTeamId === teamId) setOpenedTeamId(null);
    setConfirmDeleteId(null);
  }

  function handleSortNameClick() {
    if (sortField === "name") {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField("name");
      setSortDir("asc");
    }
  }

  const joinedCount = teams.filter((t) => isMemberOf(t)).length;

  /* ======================= DRILL-IN TEAM DETAIL VIEW ====================== */
  if (openedTeam) {
    const stats = teamStatsMap[openedTeam.id];
    const colorMeta = getTeamColorMeta(openedTeam.color);
    const joined = isMemberOf(openedTeam);

    return (
      <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
        {/* Top Breadcrumb Bar */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOpenedTeamId(null)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <ChevronLeftIcon className="size-3.5" />
              <span>Teams</span>
            </button>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <span
              className={`flex size-6 shrink-0 items-center justify-center rounded-md ring-1 ${colorMeta.badgeClass}`}
            >
              <TeamSquareIcon className="size-3.5" />
            </span>
            <h1 className="truncate text-[13px] font-semibold text-[var(--plane-text)]">
              {openedTeam.name}
            </h1>
            <span className="shrink-0 rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--plane-text-muted)]">
              {openedTeam.key}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleToggleJoin(openedTeam.id)}
              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition ${
                joined
                  ? "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  : "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
              }`}
            >
              {joined ? (
                <>
                  <CheckIcon className="size-3" />
                  <span>Joined</span>
                </>
              ) : (
                <>
                  <PlusIcon className="size-3" />
                  <span>Join team</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTeam(openedTeam);
                setModalOpen(true);
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <EditIcon className="size-3" />
              <span className="hidden sm:inline">Edit team</span>
            </button>

            <button
              type="button"
              onClick={onOpenIssues}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <IssuesStackIcon className="size-3.5" />
              <span>Open Issues</span>
            </button>
          </div>
        </header>

        {/* Scrollable Team Overview Content */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1160px] space-y-5 px-4 py-5 sm:px-6 sm:py-6">
            {/* Team Description & Quick Nav */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="max-w-2xl text-pretty text-[13px] text-[var(--plane-text-secondary)]">
                {openedTeam.description}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenProjects}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
                >
                  <CubeIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Projects</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenMembers}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
                >
                  <UsersGroupIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Workspace members</span>
                </button>
              </div>
            </div>

            {/* Unified 4-Metric Architectural Strip */}
            <div className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
              <div className="grid grid-cols-2 divide-y divide-[var(--plane-border)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-4">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Open issues
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--plane-text)]">
                    {stats?.open ?? 0}
                  </p>
                </div>
                <div className="border-l border-[var(--plane-border)] p-4 sm:border-l-0">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Completed
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-500">
                    {stats?.done ?? 0}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Completion rate
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--plane-text)]">
                    {stats?.pct ?? 0}%
                  </p>
                </div>
                <div className="border-l border-[var(--plane-border)] p-4 sm:border-l-0">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Team members
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--plane-text)]">
                    {stats?.resolvedMembers.length ?? 0}
                  </p>
                </div>
              </div>
            </div>

            {/* 2-Column Body: Team Issues + Team Roster */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
              {/* Team Issues */}
              <section className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-3">
                  <h2 className="text-xs font-semibold text-[var(--plane-text)]">
                    Active Team Issues
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenIssues}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--plane-accent-text)] hover:underline"
                  >
                    <span>View all</span>
                    <ChevronRightIcon className="size-3" />
                  </button>
                </div>

                {!stats || stats.issues.length === 0 ? (
                  <div className="px-4 py-10 text-center text-xs text-[var(--plane-text-muted)]">
                    No issues scoped to this team yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--plane-border)]">
                    {stats.issues.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectIssue(item.key)}
                        className="group flex w-full min-w-0 items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-[var(--plane-hover)]"
                      >
                        <PriorityIcon
                          priority={item.priority}
                          className="size-3.5 shrink-0"
                        />
                        <span className="w-13 shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                          {item.key}
                        </span>
                        <StatusIcon
                          status={item.status}
                          className="size-3.5 shrink-0"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                          {item.title}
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

              {/* Team Roster with Inline Add / Remove Toggle */}
              <section className="overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-3">
                  <h2 className="text-xs font-semibold text-[var(--plane-text)]">
                    Team Roster
                  </h2>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                    {stats?.resolvedMembers.length ?? 0}/{users.length}
                  </span>
                </div>

                <div className="divide-y divide-[var(--plane-border)]">
                  {users.map((member) => {
                    const assignedOpen = issues.filter(
                      (i) =>
                        i.assignee_id === member.id &&
                        i.status !== "done" &&
                        i.status !== "canceled",
                    ).length;
                    const inTeam = openedTeam.memberIds.includes(member.id);

                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[10px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60">
                            {getInitials(member.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[var(--plane-text)]">
                              {member.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--plane-text-muted)]">
                              {assignedOpen} open{" "}
                              {assignedOpen === 1 ? "issue" : "issues"}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleToggleTeamMember(openedTeam.id, member.id)
                          }
                          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                            inTeam
                              ? "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-rose-500/40 hover:text-rose-500"
                              : "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                          }`}
                        >
                          {inTeam ? (
                            <>
                              <CheckIcon className="size-3" />
                              <span>Member</span>
                            </>
                          ) : (
                            <>
                              <PlusIcon className="size-3" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </div>

        <TeamFormModal
          open={modalOpen}
          workspaceName={workspaceName}
          users={users}
          workspaceLabels={workspaceLabels}
          currentUserId={currentUserId}
          existingKeys={teams.map((t) => t.key)}
          initialTeam={editingTeam}
          onClose={() => {
            setModalOpen(false);
            setEditingTeam(null);
          }}
          onSave={handleSaveTeam}
        />
      </div>
    );
  }

  /* ==================== FULL-BLEED LINEAR TEAMS DIRECTORY ================= */
  const hasFilters =
    tab !== "all" || visibilityFilter !== "all" || search.trim().length > 0;

  return (
    <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Top Linear Header Bar (h-10) */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex items-center gap-2">
          <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
            Teams
          </h1>
          <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
            {teams.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenMembers}
            className="hidden h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] sm:inline-flex"
          >
            <UsersGroupIcon className="size-3.5" />
            <span>Members</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTeam(null);
              setModalOpen(true);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <PlusIcon className="size-3.5" />
            <span>Create team</span>
          </button>
        </div>
      </header>

      {/* Row 2: Tabs + Search + Circular Filter & Display Buttons (h-11) */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div
            role="tablist"
            aria-label="Team membership filter"
            className="flex shrink-0 items-center gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "all"}
              onClick={() => setTab("all")}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                tab === "all"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                  : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <span>All teams</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                {teams.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "joined"}
              onClick={() => setTab("joined")}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                tab === "joined"
                  ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                  : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              <span>Joined</span>
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                {joinedCount}
              </span>
            </button>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px shrink-0 bg-[var(--plane-border)] sm:inline-block"
          />

          <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
            <SearchIcon className="size-3.5 shrink-0 text-[var(--plane-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find teams..."
              aria-label="Find teams"
              className="w-full max-w-xs bg-transparent text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Filter & Display Circles */}
        <div className="flex shrink-0 items-center gap-1.5">
          {visibilityFilter !== "all" && (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2 text-[11px] font-medium capitalize text-[var(--plane-text)]">
              <span>{visibilityFilter}</span>
              <button
                type="button"
                onClick={() => setVisibilityFilter("all")}
                aria-label="Clear privacy filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}

          <div ref={filterRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDisplayOpen(false);
                setFilterOpen((prev) => !prev);
              }}
              aria-label="Filter teams"
              aria-expanded={filterOpen}
              className={`flex size-7 items-center justify-center rounded-full border transition ${
                filterOpen || visibilityFilter !== "all"
                  ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                className="size-3.5"
                aria-hidden="true"
              >
                <path
                  d="M2.5 4h11M4.75 8h6.5M6.75 12h2.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            {filterOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
              >
                <p className="px-2.5 py-1 text-[10.5px] font-medium text-[var(--plane-text-muted)]">
                  Team privacy
                </p>
                {(
                  [
                    { id: "all", label: "All teams" },
                    { id: "workspace", label: "Workspace" },
                    { id: "private", label: "Private" },
                  ] as Array<{ id: VisibilityFilter; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setVisibilityFilter(opt.id);
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                  >
                    <span>{opt.label}</span>
                    {visibilityFilter === opt.id && (
                      <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div ref={displayRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setFilterOpen(false);
                setDisplayOpen((prev) => !prev);
              }}
              aria-label="Teams display options"
              aria-expanded={displayOpen}
              className={`flex size-7 items-center justify-center rounded-full border transition ${
                displayOpen
                  ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <DisplaySlidersIcon className="size-3.5" />
            </button>

            {displayOpen && (
              <div className="animate-modal-in absolute top-9 right-0 z-40 w-56 space-y-3 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                    Sort by
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11px]">
                    {(
                      [
                        { id: "name", label: "Name" },
                        { id: "members", label: "Members" },
                        { id: "issues", label: "Issues" },
                      ] as Array<{ id: SortField; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortField(opt.id)}
                        className={`rounded-md py-1 font-medium transition ${
                          sortField === opt.id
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
                      Show completion pie
                    </span>
                    <input
                      type="checkbox"
                      checked={showProgress}
                      onChange={(e) => setShowProgress(e.target.checked)}
                      className="accent-[var(--plane-accent)]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-Bleed Linear Teams Table */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibleTeams.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
            <TeamsEmptyIllustration />
            <h2 className="text-balance text-base font-semibold text-[var(--plane-text)]">
              {hasFilters ? "No matching teams" : "No teams yet"}
            </h2>
            <p className="mt-1.5 max-w-sm text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
              {hasFilters
                ? "Try clearing your search or switching tabs to view all workspace teams."
                : "Create a team to organize engineers, assign issue streams, and track project progress."}
            </p>
            <div className="mt-5">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setTab("all");
                    setVisibilityFilter("all");
                    setSearch("");
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] hover:border-[var(--plane-border-strong)]"
                >
                  Reset filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeam(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Create team</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            {/* Sticky Column Header Strip */}
            <div className="sticky top-0 z-10 hidden items-center gap-4 border-b border-[var(--plane-border)]/70 bg-[var(--plane-canvas)] px-4 py-2.5 text-[11.5px] font-medium text-[var(--plane-text-muted)] sm:px-5 md:flex">
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={handleSortNameClick}
                  className="inline-flex items-center gap-1 transition hover:text-[var(--plane-text)]"
                >
                  <span>Name</span>
                  <span aria-hidden="true" className="text-[10.5px]">
                    {sortField === "name"
                      ? sortDir === "asc"
                        ? "↓"
                        : "↑"
                      : ""}
                  </span>
                </button>
              </div>
              <div className="w-24 shrink-0">Membership</div>
              <div className="w-20 shrink-0">Identifier</div>
              <div className="w-28 shrink-0">Members</div>
              <div className="w-20 shrink-0 text-right">Projects</div>
              <div className="w-28 shrink-0 text-right">Issues</div>
              <div className="w-16 shrink-0" />
            </div>

            <div className="divide-y divide-[var(--plane-border)]/45">
              {visibleTeams.map((team) => {
                const stats = teamStatsMap[team.id];
                const colorMeta = getTeamColorMeta(team.color);
                const joined = isMemberOf(team);
                const confirmingDelete = confirmDeleteId === team.id;

                return (
                  <div
                    key={team.id}
                    className="group flex flex-col gap-2.5 px-4 py-3 transition hover:bg-[var(--plane-hover)] sm:px-5 md:flex-row md:items-center md:gap-4"
                  >
                    {/* Team Identity */}
                    <button
                      type="button"
                      onClick={() => setOpenedTeamId(team.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg ring-1 ${colorMeta.badgeClass}`}
                      >
                        <TeamSquareIcon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                            {team.name}
                          </span>
                          {team.visibility === "private" && (
                            <span className="shrink-0 rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-px text-[10px] text-[var(--plane-text-muted)]">
                              Private
                            </span>
                          )}
                        </div>
                        {showDescriptions && (
                          <p className="mt-0.5 truncate text-xs text-[var(--plane-text-muted)]">
                            {team.description}
                          </p>
                        )}
                      </div>
                    </button>

                    {/* Columns */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pl-10 md:contents md:pl-0">
                      {/* Membership */}
                      <div className="md:w-24 md:shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleJoin(team.id)}
                          className={`inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition ${
                            joined
                              ? "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                              : "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                          }`}
                        >
                          {joined ? (
                            <>
                              <CheckIcon className="size-3" />
                              <span>Joined</span>
                            </>
                          ) : (
                            <>
                              <PlusIcon className="size-3" />
                              <span>Join</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Identifier */}
                      <div className="font-mono text-xs text-[var(--plane-text-secondary)] md:w-20 md:shrink-0">
                        {team.key}
                      </div>

                      {/* Members Stack */}
                      <div className="flex items-center gap-2 md:w-28 md:shrink-0">
                        <div className="flex -space-x-1.5">
                          {(stats?.resolvedMembers ?? [])
                            .slice(0, 3)
                            .map((member) => (
                              <span
                                key={member.id}
                                title={member.name}
                                className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text)] ring-2 ring-[var(--plane-canvas)]"
                              >
                                {getInitials(member.name)}
                              </span>
                            ))}
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[var(--plane-text-secondary)]">
                          {stats?.resolvedMembers.length ?? 0}
                        </span>
                      </div>

                      {/* Projects Count */}
                      <div className="hidden text-right font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] md:block md:w-20 md:shrink-0">
                        {stats?.projectCount ?? 0}
                      </div>

                      {/* Issues + Completion Pie */}
                      <div className="flex items-center justify-end gap-2 md:w-28 md:shrink-0">
                        <span className="whitespace-nowrap font-mono text-xs tabular-nums text-[var(--plane-text-secondary)]">
                          {stats?.open ?? 0}/{stats?.issues.length ?? 0}
                        </span>
                        {showProgress && (
                          <ProjectProgressPie
                            percent={stats?.pct ?? 0}
                            className="size-3.5 shrink-0 text-[var(--plane-text-secondary)]"
                          />
                        )}
                      </div>

                      {/* Hover Actions */}
                      <div className="flex w-16 shrink-0 items-center justify-end gap-0.5 md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100">
                        {confirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteTeam(team.id)}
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
                                setEditingTeam(team);
                                setModalOpen(true);
                              }}
                              aria-label={`Edit ${team.name}`}
                              title="Edit team"
                              className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                            >
                              <EditIcon className="size-3.5" />
                            </button>
                            {!team.isPrimary && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(team.id)}
                                aria-label={`Delete ${team.name}`}
                                title="Delete team"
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

      <TeamFormModal
        open={modalOpen}
        workspaceName={workspaceName}
        users={users}
        workspaceLabels={workspaceLabels}
        currentUserId={currentUserId}
        existingKeys={teams.map((t) => t.key)}
        initialTeam={editingTeam}
        onClose={() => {
          setModalOpen(false);
          setEditingTeam(null);
        }}
        onSave={handleSaveTeam}
      />
    </div>
  );
}
