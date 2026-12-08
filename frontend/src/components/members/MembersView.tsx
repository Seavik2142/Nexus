"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  DisplaySlidersIcon,
  PlusIcon,
  SearchIcon,
  SpinnerIcon,
  TeamSquareIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, workspacesApi } from "@/lib/api";
import { formatShortDate, getInitials } from "@/lib/issue-meta";
import type {
  AuthMeResponse,
  WorkspaceMemberInfo,
  WorkspaceRole,
  WorkspaceSummary,
} from "@/types/auth";
import type { IssueSummary, TeamMember } from "@/types/issue";

type RoleFilter = "all" | WorkspaceRole | "application";
type SortField = "name" | "role" | "joined";
type SortDir = "asc" | "desc";

interface DisplayRow {
  rowKey: string;
  memberId: number | null;
  userId: number | null;
  name: string;
  handle: string;
  email: string | null;
  role: WorkspaceRole | "application";
  joinedAt: string;
  teamCode: string | null;
  isOnline: boolean;
  lastSeenLabel: string;
  isApplication: boolean;
}

const ALL_ROLES: WorkspaceRole[] = ["owner", "admin", "member", "viewer"];

const ROLE_ORDER: Record<WorkspaceRole | "application", number> = {
  application: 0,
  owner: 1,
  admin: 2,
  member: 3,
  viewer: 4,
};

const ROLE_LABELS: Record<WorkspaceRole | "application", string> = {
  application: "Application",
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

function deriveTeamCode(name: string): string {
  const firstWord = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)[0];
  return (firstWord ?? "NEX").slice(0, 3);
}

function deriveHandle(email: string | null, fallbackName: string): string {
  if (email && email.includes("@")) {
    return email.split("@")[0];
  }
  return fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function formatMonthDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  return formatShortDate(iso);
}

interface MembersViewProps {
  authState: AuthMeResponse | null;
  users: TeamMember[];
  issues: IssueSummary[];
  refreshToken: number;
  onOpenInvitePeople: () => void;
  onOpenAuth: () => void;
}

export function MembersView({
  authState,
  users,
  issues,
  refreshToken,
  onOpenInvitePeople,
  onOpenAuth,
}: MembersViewProps) {
  const workspaces = useMemo(
    () => authState?.workspaces ?? [],
    [authState?.workspaces],
  );
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(
    null,
  );

  const activeWorkspace: WorkspaceSummary | null =
    workspaces.find((w) => w.id === selectedWorkspaceId) ??
    workspaces[0] ??
    null;

  const [members, setMembers] = useState<WorkspaceMemberInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null);

  // Search, Filter, Display Controls
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [showTeams, setShowTeams] = useState(true);
  const [showLastSeen, setShowLastSeen] = useState(true);
  const [showApplication, setShowApplication] = useState(true);

  const [filterOpen, setFilterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [roleMenuMemberId, setRoleMenuMemberId] = useState<number | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  const filterRef = useRef<HTMLDivElement | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);
  const roleMenuRef = useRef<HTMLDivElement | null>(null);

  const loadMembers = useCallback(
    async (workspaceId: number, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const list = await workspacesApi.listMembers(workspaceId, signal);
        setMembers(list);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!activeWorkspace) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadMembers(activeWorkspace.id, controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeWorkspace, refreshToken, loadMembers]);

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
      if (
        roleMenuMemberId !== null &&
        roleMenuRef.current &&
        !roleMenuRef.current.contains(target)
      ) {
        setRoleMenuMemberId(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setFilterOpen(false);
        setDisplayOpen(false);
        setRoleMenuMemberId(null);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterOpen, displayOpen, roleMenuMemberId]);

  const canManageRoles =
    activeWorkspace?.role === "owner" || activeWorkspace?.role === "admin";
  const currentUserId = authState?.user.id ?? null;
  const teamCode = deriveTeamCode(activeWorkspace?.name ?? "Nexus");

  // Map userId -> latest activity date from workspace issues
  const latestActivityByUserId = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of issues) {
      if (item.assignee_id !== null) {
        const existing = map.get(item.assignee_id);
        if (!existing || item.updated_at > existing) {
          map.set(item.assignee_id, item.updated_at);
        }
      }
    }
    return map;
  }, [issues]);

  const rows = useMemo<DisplayRow[]>(() => {
    const base: DisplayRow[] = [];
    const workspaceCreated =
      activeWorkspace?.created_at ?? "2026-12-05T00:00:00.000Z";

    if (showApplication) {
      base.push({
        rowKey: "app-nexus",
        memberId: null,
        userId: null,
        name: "Nexus",
        handle: "nexus",
        email: null,
        role: "application",
        joinedAt: workspaceCreated,
        teamCode: null,
        isOnline: false,
        lastSeenLabel: formatMonthDay(
          activeWorkspace?.updated_at ?? workspaceCreated,
        ),
        isApplication: true,
      });
    }

    if (activeWorkspace && members.length > 0) {
      for (const m of members) {
        const displayName = m.user?.name ?? `User #${m.user_id}`;
        const email = m.user?.email ?? null;
        const isCurrent = currentUserId !== null && m.user_id === currentUserId;
        const lastIssueDate = latestActivityByUserId.get(m.user_id);

        base.push({
          rowKey: `member-${m.id}`,
          memberId: m.id,
          userId: m.user_id,
          name: displayName,
          handle: deriveHandle(email, displayName),
          email,
          role: m.role,
          joinedAt: m.created_at,
          teamCode,
          isOnline: isCurrent,
          lastSeenLabel: isCurrent
            ? "Online"
            : formatMonthDay(lastIssueDate ?? m.created_at),
          isApplication: false,
        });
      }
    } else {
      for (let i = 0; i < users.length; i += 1) {
        const u = users[i];
        const isCurrent = currentUserId !== null && u.id === currentUserId;
        const lastIssueDate = latestActivityByUserId.get(u.id);
        base.push({
          rowKey: `user-${u.id}`,
          memberId: null,
          userId: u.id,
          name: u.name,
          handle: deriveHandle(u.email, u.name),
          email: u.email,
          role: i === 0 ? "admin" : "member",
          joinedAt: workspaceCreated,
          teamCode,
          isOnline: isCurrent,
          lastSeenLabel: isCurrent
            ? "Online"
            : formatMonthDay(lastIssueDate ?? workspaceCreated),
          isApplication: false,
        });
      }
    }

    return base;
  }, [
    showApplication,
    activeWorkspace,
    members,
    users,
    currentUserId,
    latestActivityByUserId,
    teamCode,
  ]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((row) => {
        if (roleFilter !== "all" && row.role !== roleFilter) return false;
        if (!q) return true;
        return (
          row.name.toLowerCase().includes(q) ||
          row.handle.toLowerCase().includes(q) ||
          (row.email?.toLowerCase().includes(q) ?? false) ||
          ROLE_LABELS[row.role].toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === "role") {
          cmp = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
        } else if (sortField === "joined") {
          cmp = a.joinedAt.localeCompare(b.joinedAt);
        } else {
          cmp = a.name.localeCompare(b.name);
        }
        return sortDir === "asc" ? cmp : -cmp;
      });
  }, [rows, search, roleFilter, sortField, sortDir]);

  async function handleRoleChange(memberId: number, nextRole: WorkspaceRole) {
    if (!activeWorkspace) return;
    setError(null);
    setBusyMemberId(memberId);
    setRoleMenuMemberId(null);
    try {
      const updated = await workspacesApi.updateMemberRole(
        activeWorkspace.id,
        memberId,
        nextRole,
      );
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? updated : m)),
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(memberId: number) {
    if (!activeWorkspace) return;
    setError(null);
    setBusyMemberId(memberId);
    setConfirmRemoveId(null);
    try {
      await workspacesApi.removeMember(activeWorkspace.id, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyMemberId(null);
    }
  }

  function handleSortNameClick() {
    if (sortField === "name") {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField("name");
      setSortDir("asc");
    }
  }

  const availableRoles: WorkspaceRole[] =
    activeWorkspace?.role === "owner"
      ? ALL_ROLES
      : ALL_ROLES.filter((r) => r !== "owner");

  return (
    <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Top Linear Header Bar (h-10) */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
            Members
          </h1>
          {workspaces.length > 1 && activeWorkspace && (
            <select
              value={activeWorkspace.id}
              onChange={(e) => setSelectedWorkspaceId(Number(e.target.value))}
              aria-label="Select workspace"
              className="h-6 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 text-[11px] font-medium text-[var(--plane-text-secondary)] focus:border-[var(--plane-accent)] focus:outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenInvitePeople}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <PlusIcon className="size-3.5" />
          <span>Invite members</span>
        </button>
      </header>

      {/* Row 2: Borderless Find Members Bar + Circular Filter & Display Controls */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SearchIcon className="size-3.5 shrink-0 text-[var(--plane-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find members..."
            aria-label="Find members"
            className="w-full bg-transparent text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="rounded p-1 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {roleFilter !== "all" && (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2 text-[11px] font-medium text-[var(--plane-text)]">
              <span>{ROLE_LABELS[roleFilter]}</span>
              <button
                type="button"
                onClick={() => setRoleFilter("all")}
                aria-label="Clear role filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          )}

          {/* Filter by Role Circle Button */}
          <div ref={filterRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setDisplayOpen(false);
                setFilterOpen((prev) => !prev);
              }}
              aria-label="Filter members by role"
              aria-expanded={filterOpen}
              className={`flex size-7 items-center justify-center rounded-full border transition ${
                filterOpen || roleFilter !== "all"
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
                  Filter by role
                </p>
                {(
                  [
                    "all",
                    "owner",
                    "admin",
                    "member",
                    "viewer",
                    "application",
                  ] as RoleFilter[]
                ).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => {
                      setRoleFilter(role);
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                  >
                    <span>
                      {role === "all" ? "All roles" : ROLE_LABELS[role]}
                    </span>
                    {roleFilter === role && (
                      <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Display Options Circle Button */}
          <div ref={displayRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setFilterOpen(false);
                setDisplayOpen((prev) => !prev);
              }}
              aria-label="Member list display options"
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
                        { id: "role", label: "Role" },
                        { id: "joined", label: "Joined" },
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
                      Show Teams column
                    </span>
                    <input
                      type="checkbox"
                      checked={showTeams}
                      onChange={(e) => setShowTeams(e.target.checked)}
                      className="accent-[var(--plane-accent)]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="text-[var(--plane-text-secondary)]">
                      Show Last seen
                    </span>
                    <input
                      type="checkbox"
                      checked={showLastSeen}
                      onChange={(e) => setShowLastSeen(e.target.checked)}
                      className="accent-[var(--plane-accent)]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <span className="text-[var(--plane-text-secondary)]">
                      Show Application bot
                    </span>
                    <input
                      type="checkbox"
                      checked={showApplication}
                      onChange={(e) => setShowApplication(e.target.checked)}
                      className="accent-[var(--plane-accent)]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Error / Unauthenticated Notice */}
      {error && (
        <div className="shrink-0 border-b border-[var(--plane-border)] px-4 py-2.5 sm:px-5">
          <ErrorBanner
            compact
            message={error}
            onDismiss={() => setError(null)}
          />
        </div>
      )}

      {!authState && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2 text-xs sm:px-5">
          <span className="text-[var(--plane-text-secondary)]">
            Sign in to invite teammates and manage workspace roles.
          </span>
          <button
            type="button"
            onClick={onOpenAuth}
            className="font-medium text-[var(--plane-accent-text)] hover:underline"
          >
            Sign in
          </button>
        </div>
      )}

      {/* Full-Bleed Linear Members Table */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Column Headers */}
        <div className="sticky top-0 z-10 hidden items-center gap-4 border-b border-[var(--plane-border)]/70 bg-[var(--plane-canvas)] px-4 py-2.5 text-[11.5px] font-medium text-[var(--plane-text-muted)] sm:px-5 md:flex">
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={handleSortNameClick}
              className="inline-flex items-center gap-1 transition hover:text-[var(--plane-text)]"
            >
              <span>Name</span>
              <span aria-hidden="true" className="text-[10.5px]">
                {sortField === "name" ? (sortDir === "asc" ? "↓" : "↑") : ""}
              </span>
            </button>
          </div>
          <div className="w-28 shrink-0">Role</div>
          <div className="w-24 shrink-0">Joined</div>
          {showTeams && <div className="w-24 shrink-0">Teams</div>}
          {showLastSeen && <div className="w-28 shrink-0">Last seen</div>}
          {canManageRoles && <div className="w-12 shrink-0" />}
        </div>

        {/* Rows */}
        {loading && members.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--plane-text-muted)]">
            <SpinnerIcon className="size-4" />
            <span>Loading members...</span>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-[var(--plane-text)]">
              No members found
            </p>
            <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
              Try a different search query or clear your active role filter.
            </p>
            {(search || roleFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setRoleFilter("all");
                }}
                className="mt-4 inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] hover:border-[var(--plane-border-strong)]"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--plane-border)]/45">
            {filteredRows.map((row) => {
              const isPrivilegedRole =
                row.role === "admin" || row.role === "owner";
              const isBusy =
                row.memberId !== null && busyMemberId === row.memberId;
              const canEditRow =
                canManageRoles &&
                !row.isApplication &&
                row.memberId !== null &&
                row.userId !== currentUserId &&
                !(row.role === "owner" && activeWorkspace?.role !== "owner");
              const isConfirmingRemove =
                row.memberId !== null && confirmRemoveId === row.memberId;

              return (
                <div
                  key={row.rowKey}
                  className="group flex flex-col gap-2 px-4 py-3 transition hover:bg-[var(--plane-hover)] sm:px-5 md:flex-row md:items-center md:gap-4"
                >
                  {/* Name + Avatar + Handle */}
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {row.isApplication ? (
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--plane-text)] text-[var(--plane-canvas)]">
                        <NexusLogo className="size-4" />
                      </span>
                    ) : (
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[10.5px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60">
                        {getInitials(row.name)}
                      </span>
                    )}

                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium leading-tight text-[var(--plane-text)]">
                        {row.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs leading-tight text-[var(--plane-text-muted)]">
                        {row.handle}
                      </p>
                    </div>
                  </div>

                  {/* Role Column (Interactive RBAC badge for admins/owners) */}
                  <div className="flex items-center justify-between gap-3 pl-10 md:contents md:pl-0">
                    <div
                      ref={
                        roleMenuMemberId === row.memberId
                          ? roleMenuRef
                          : undefined
                      }
                      className="relative md:w-28 md:shrink-0"
                    >
                      {canEditRow && row.memberId !== null ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setRoleMenuMemberId((prev) =>
                                prev === row.memberId ? null : row.memberId,
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded text-xs font-medium transition ${
                              isPrivilegedRole
                                ? "bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[var(--plane-accent-text)] hover:brightness-110"
                                : "px-0 py-0.5 text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                            }`}
                          >
                            <span>{ROLE_LABELS[row.role]}</span>
                          </button>

                          {roleMenuMemberId === row.memberId && (
                            <div
                              role="menu"
                              className="animate-modal-in absolute top-7 left-0 z-40 w-36 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                            >
                              {availableRoles.map((r) => (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() =>
                                    void handleRoleChange(row.memberId!, r)
                                  }
                                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                                >
                                  <span>{ROLE_LABELS[r]}</span>
                                  {row.role === r && (
                                    <CheckIcon className="size-3 text-[var(--plane-accent-text)]" />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      ) : isPrivilegedRole ? (
                        <span className="inline-flex rounded bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--plane-accent-text)]">
                          {ROLE_LABELS[row.role]}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--plane-text-secondary)]">
                          {ROLE_LABELS[row.role]}
                        </span>
                      )}
                    </div>

                    {/* Joined */}
                    <div className="whitespace-nowrap font-mono text-xs tabular-nums text-[var(--plane-text-secondary)] md:w-24 md:shrink-0">
                      {formatMonthDay(row.joinedAt)}
                    </div>

                    {/* Teams */}
                    {showTeams && (
                      <div className="hidden md:block md:w-24 md:shrink-0">
                        {row.teamCode ? (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[var(--plane-text-secondary)]">
                            <TeamSquareIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                            <span className="font-mono text-[11.5px]">
                              {row.teamCode}
                            </span>
                          </span>
                        ) : null}
                      </div>
                    )}

                    {/* Last seen */}
                    {showLastSeen && (
                      <div className="whitespace-nowrap text-xs text-[var(--plane-text-secondary)] md:w-28 md:shrink-0">
                        {row.isOnline ? (
                          <span className="inline-flex items-center gap-1.5 text-[var(--plane-text-secondary)]">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            <span>Online</span>
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums text-[var(--plane-text-secondary)]">
                            {row.lastSeenLabel}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Subtle Remove Action on Hover */}
                    {canManageRoles && (
                      <div className="flex w-12 shrink-0 items-center justify-end">
                        {canEditRow && row.memberId !== null ? (
                          isConfirmingRemove ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleRemoveMember(row.memberId!)
                                }
                                className="rounded bg-rose-600 px-1.5 py-0.5 text-[10.5px] font-medium text-white hover:bg-rose-500"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="rounded border border-[var(--plane-border)] px-1 py-0.5 text-[10.5px] text-[var(--plane-text-secondary)]"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmRemoveId(row.memberId)}
                              aria-label={`Remove ${row.name}`}
                              title="Remove member"
                              className="flex size-6 items-center justify-center rounded text-[var(--plane-text-muted)] opacity-0 transition hover:bg-rose-500/10 hover:text-rose-500 group-hover:opacity-100 focus:opacity-100"
                            >
                              {isBusy ? (
                                <SpinnerIcon className="size-3.5" />
                              ) : (
                                <TrashIcon className="size-3.5" />
                              )}
                            </button>
                          )
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
