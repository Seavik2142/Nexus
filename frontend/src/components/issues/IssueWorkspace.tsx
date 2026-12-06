"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { AuthSessionModal } from "@/components/issues/AuthSessionModal";
import { CommandPalette } from "@/components/issues/CommandPalette";
import { IssueDetailPanel } from "@/components/issues/IssueDetailPanel";
import {
  EmptyState,
  ErrorBanner,
  IssueListSkeleton,
} from "@/components/ui/StateViews";
import {
  API_BASE_URL,
  authApi,
  getErrorMessage,
  getFieldErrors,
  issuesApi,
  labelsApi,
  setUnauthorizedHandler,
  usersApi,
} from "@/lib/api";
import {
  formatShortDate,
  getInitials,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  STATUS_MAP,
} from "@/lib/issue-meta";
import type { AuthMeResponse } from "@/types/auth";
import type {
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
} from "@/types/issue";

type NavPreset = "all" | "active" | "backlog" | "in_review" | "done";

const GROUP_ORDER: IssueStatus[] = [
  "in_progress",
  "in_review",
  "todo",
  "backlog",
  "done",
  "canceled",
];

export function IssueWorkspace() {
  const router = useRouter();

  const [issues, setIssues] = useState<IssueSummary[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  const [users, setUsers] = useState<TeamMember[]>([]);
  const [workspaceLabels, setWorkspaceLabels] = useState<IssueLabel[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState<string | null>(null);

  // Navigation, filters & view mode
  const [navPreset, setNavPreset] = useState<NavPreset>("all");
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "all">("all");
  const [labelFilter, setLabelFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  // Selected issue
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Command palette & auth session modal
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authState, setAuthState] = useState<AuthMeResponse | null>(null);

  // New issue composer modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newStatus, setNewStatus] = useState<IssueStatus>("todo");
  const [newPriority, setNewPriority] = useState<IssuePriority>("medium");
  const [newAssigneeId, setNewAssigneeId] = useState<string>("");
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [createError, setCreateError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  const loadWorkspaceLabels = useCallback(async (signal?: AbortSignal) => {
    setLabelsLoading(true);
    setLabelsError(null);
    try {
      const data = await labelsApi.list(signal);
      setWorkspaceLabels(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setLabelsError(getErrorMessage(err));
    } finally {
      setLabelsLoading(false);
    }
  }, []);

  const loadIssues = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!silent) {
        setIssuesLoading(true);
      }
      setIssuesError(null);
      try {
        const data = await issuesApi.list(
          {
            status: statusFilter,
            label: labelFilter || undefined,
            search: searchQuery,
          },
          signal,
        );
        setIssues(data);
        setSelectedKey((current) => {
          if (current) return current;
          const urlParam =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("issue")
              : null;
          if (urlParam) return urlParam;
          return data[0]?.key ?? null;
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIssuesError(getErrorMessage(err));
      } finally {
        setIssuesLoading(false);
      }
    },
    [statusFilter, labelFilter, searchQuery],
  );

  // Mount: load labels, users, current cookie session, and check ?auth=login
  useEffect(() => {
    const controller = new AbortController();

    labelsApi
      .list(controller.signal)
      .then((data) => {
        setWorkspaceLabels(data);
        setLabelsError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setLabelsError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLabelsLoading(false);
        }
      });

    usersApi
      .list(controller.signal)
      .then((data) => setUsers(data))
      .catch(() => {
        // Non-blocking
      });

    authApi
      .me(controller.signal)
      .then((me) => setAuthState(me))
      .catch(() => {
        setAuthState(null);
      });

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("auth") === "login") {
        setTimeout(() => setAuthModalOpen(true), 0);
      }
    }

    setUnauthorizedHandler(() => {
      setAuthState(null);
    });

    return () => {
      controller.abort();
      setUnauthorizedHandler(null);
    };
  }, []);

  // Load issues when filters change
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        void loadIssues(controller.signal, false);
      },
      searchQuery ? 160 : 0,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadIssues, searchQuery]);

  // Global Linear keyboard shortcuts (⌘K / Ctrl+K, C, Esc)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (isEditable) return;

      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setCreateOpen(true);
        setCreateError(null);
      } else if (e.key === "Escape") {
        if (createOpen) {
          setCreateOpen(false);
        } else if (authModalOpen) {
          setAuthModalOpen(false);
        } else if (commandOpen) {
          setCommandOpen(false);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createOpen, authModalOpen, commandOpen]);

  const displayedIssues = useMemo(() => {
    if (navPreset === "active") {
      return issues.filter(
        (i) =>
          i.status === "todo" ||
          i.status === "in_progress" ||
          i.status === "in_review",
      );
    }
    return issues;
  }, [issues, navPreset]);

  const groupedIssues = useMemo(() => {
    const map = new Map<IssueStatus, IssueSummary[]>();
    for (const status of GROUP_ORDER) {
      map.set(status, []);
    }
    for (const item of displayedIssues) {
      map.get(item.status)?.push(item);
    }
    return GROUP_ORDER.map((status) => ({
      status,
      items: map.get(status) ?? [],
    })).filter((group) => viewMode === "board" || group.items.length > 0);
  }, [displayedIssues, viewMode]);

  function applyNavPreset(preset: NavPreset) {
    setNavPreset(preset);
    if (preset === "all" || preset === "active") {
      setStatusFilter("all");
    } else {
      setStatusFilter(preset);
    }
    setMobileRailOpen(false);
  }

  function handleSelectIssue(idOrKey: number | string) {
    const matched = issues.find(
      (item) =>
        String(item.id) === String(idOrKey) ||
        item.key.toLowerCase() === String(idOrKey).toLowerCase(),
    );
    const nextKey = matched ? matched.key : String(idOrKey);
    setSelectedKey(nextKey);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("issue", nextKey);
      window.history.replaceState({}, "", url.toString());
    }
  }

  function handleCloseDetail() {
    setSelectedKey(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("issue");
      window.history.replaceState({}, "", url.toString());
    }
  }

  async function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setCreateError({ message: "Issue title is required.", details: [] });
      return;
    }

    setCreateError(null);
    setCreatingIssue(true);
    try {
      const created = await issuesApi.create({
        title: trimmed,
        description: newDescription.trim() || null,
        status: newStatus,
        priority: newPriority,
        assignee_id: newAssigneeId ? Number(newAssigneeId) : null,
      });
      setNewTitle("");
      setNewDescription("");
      setNewStatus("todo");
      setNewPriority("medium");
      setNewAssigneeId("");
      setCreateOpen(false);
      await loadIssues(undefined, true);
      handleSelectIssue(created.key);
    } catch (err) {
      setCreateError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setCreatingIssue(false);
    }
  }

  function handleIssueDeleted(deletedId: number) {
    const remaining = issues.filter((item) => item.id !== deletedId);
    setIssues(remaining);
    const nextKey = remaining[0]?.key ?? null;
    setSelectedKey(nextKey);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextKey) {
        url.searchParams.set("issue", nextKey);
      } else {
        url.searchParams.delete("issue");
      }
      window.history.replaceState({}, "", url.toString());
    }
  }

  const hasActiveFilters =
    statusFilter !== "all" ||
    navPreset !== "all" ||
    labelFilter !== "" ||
    searchQuery.trim().length > 0;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#08090A] text-[#F7F8F8]">
      {/* Mobile Sidebar Backdrop */}
      {mobileRailOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileRailOpen(false)}
        />
      )}

      {/* Linear Left Navigation Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[236px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0D0E10] transition-transform lg:static lg:translate-x-0 ${
          mobileRailOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Workspace Header */}
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-3">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-1 text-left transition hover:bg-white/[0.05]"
          >
            <NexusLogo className="h-4 w-4 shrink-0 text-[#F7F8F8]" />
            <span className="truncate text-[13px] font-medium text-[#F7F8F8]">
              {authState?.workspaces[0]?.name ?? "Nexus Eng"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            title={
              authState
                ? `Signed in as ${authState.user.name}`
                : "Sign in & manage sessions"
            }
            className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#5E6AD2]/20 text-[10px] font-semibold text-[#B4BDFF] transition hover:bg-[#5E6AD2]/35"
          >
            {authState ? getInitials(authState.user.name) : "?"}
          </button>
        </div>

        {/* Quick Actions: Command Search + New Issue */}
        <div className="flex items-center gap-1.5 px-3 py-2.5">
          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setCreateError(null);
            }}
            className="flex flex-1 items-center gap-2 rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] transition hover:border-white/[0.16] hover:bg-white/[0.07]"
          >
            <PlusIcon className="h-3.5 w-3.5 text-[#8E9BFF]" />
            <span>New issue</span>
            <kbd className="ml-auto rounded border border-white/[0.08] px-1 font-mono text-[10px] text-[#62666D]">
              C
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            title="Command menu (⌘K)"
            aria-label="Open command menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.04] text-[#8A8F98] transition hover:border-white/[0.16] hover:text-white"
          >
            <SearchIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
          <div className="space-y-0.5">
            <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#62666D]">
              Workspace
            </p>
            {[
              { id: "all" as const, label: "All Issues", status: "todo" as const },
              { id: "active" as const, label: "Active", status: "in_progress" as const },
              { id: "in_review" as const, label: "In Review", status: "in_review" as const },
              { id: "backlog" as const, label: "Backlog", status: "backlog" as const },
              { id: "done" as const, label: "Completed", status: "done" as const },
            ].map((nav) => {
              const active = navPreset === nav.id && !labelFilter;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setLabelFilter("");
                    applyNavPreset(nav.id);
                  }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs transition ${
                    active
                      ? "bg-white/[0.08] font-medium text-[#F7F8F8]"
                      : "text-[#8A8F98] hover:bg-white/[0.04] hover:text-[#D0D6E0]"
                  }`}
                >
                  <StatusIcon status={nav.status} className="h-3.5 w-3.5" />
                  <span className="flex-1 text-left">{nav.label}</span>
                </button>
              );
            })}
          </div>

          {/* Labels Filter Rail */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2 pb-1">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#62666D]">
                Labels
              </p>
              {labelFilter && (
                <button
                  type="button"
                  onClick={() => setLabelFilter("")}
                  className="text-[10px] text-[#8E9BFF] hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            {workspaceLabels.map((label) => {
              const isSelected = labelFilter === String(label.id);
              return (
                <button
                  key={label.id}
                  type="button"
                  onClick={() => {
                    setLabelFilter(isSelected ? "" : String(label.id));
                    setMobileRailOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition ${
                    isSelected
                      ? "bg-[#5E6AD2]/18 font-medium text-[#F7F8F8]"
                      : "text-[#8A8F98] hover:bg-white/[0.04] hover:text-[#D0D6E0]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    <span className="truncate">{label.name}</span>
                  </span>
                  {typeof label.issues_count === "number" && (
                    <span className="font-mono text-[10px] text-[#62666D]">
                      {label.issues_count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Left Rail Footer */}
        <div className="space-y-1.5 border-t border-white/[0.06] p-2.5 text-xs">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] text-[#8A8F98] transition hover:bg-white/[0.04] hover:text-[#F7F8F8]"
          >
            <span className="truncate">
              {authState ? authState.user.name : "Sign in / Sessions"}
            </span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                authState ? "bg-emerald-400" : "bg-[#62666D]"
              }`}
            />
          </button>

          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[#62666D]">
            <Link
              href="/"
              className="transition hover:text-[#D0D6E0]"
            >
              ← Product Home
            </Link>
            <span
              title={`API: ${API_BASE_URL}`}
              className="inline-flex items-center gap-1 font-mono text-[10px]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  issuesError ? "bg-rose-500" : "bg-emerald-400"
                }`}
              />
              API
            </span>
          </div>
        </div>
      </aside>

      {/* Center + Right Split Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top View Bar */}
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0B0C0E] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.08] text-[#8A8F98] hover:text-white lg:hidden"
            >
              <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
                <path
                  d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <h1 className="truncate text-[13px] font-medium text-[#F7F8F8]">
              {navPreset === "all"
                ? "All Issues"
                : navPreset === "active"
                  ? "Active Issues"
                  : STATUS_MAP[navPreset]?.label ?? "Issues"}
            </h1>

            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-[#8A8F98]">
              {displayedIssues.length}
            </span>

            {labelFilter && (
              <span className="hidden items-center gap-1 rounded-full border border-[#5E6AD2]/35 bg-[#5E6AD2]/15 px-2 py-0.5 text-[11px] text-[#A5B0FF] sm:inline-flex">
                <TagIcon className="h-3 w-3" />
                {workspaceLabels.find((l) => String(l.id) === labelFilter)
                  ?.name ?? "Label"}
                <button
                  type="button"
                  onClick={() => setLabelFilter("")}
                  aria-label="Clear label filter"
                  className="ml-0.5 hover:text-white"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Compact Search */}
            <div className="relative hidden w-48 sm:block md:w-56">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#62666D]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter issues..."
                className="w-full rounded-md border border-white/[0.08] bg-white/[0.03] py-1 pl-8 pr-6 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1.5 rounded p-0.5 text-[#62666D] hover:text-white"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* List / Board Switcher */}
            <div className="flex items-center rounded-md border border-white/[0.08] bg-[#08090A] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  viewMode === "list"
                    ? "bg-white/[0.1] text-[#F7F8F8]"
                    : "text-[#62666D] hover:text-[#D0D6E0]"
                }`}
              >
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  viewMode === "board"
                    ? "bg-white/[0.1] text-[#F7F8F8]"
                    : "text-[#62666D] hover:text-[#D0D6E0]"
                }`}
              >
                Board
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 font-mono text-[11px] text-[#8A8F98] transition hover:border-white/[0.16] hover:text-white md:inline-flex"
            >
              ⌘K
            </button>

            <button
              type="button"
              onClick={() => void loadIssues(undefined, false)}
              title="Reload issues"
              aria-label="Reload issues"
              className="rounded-md p-1.5 text-[#8A8F98] transition hover:bg-white/[0.06] hover:text-white"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Main Workspace Split (Issues Feed + Issue Detail Panel) */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Issues List / Board Pane */}
          <section
            className={`min-h-0 flex-1 overflow-y-auto bg-[#08090A] ${
              selectedKey
                ? "hidden border-r border-white/[0.07] xl:block xl:max-w-[440px] 2xl:max-w-[500px]"
                : "block"
            }`}
          >
            {issuesLoading ? (
              <IssueListSkeleton rows={7} />
            ) : issuesError ? (
              <div className="p-4">
                <ErrorBanner
                  title="Unable to load issues"
                  message={issuesError}
                  onRetry={() => void loadIssues(undefined, false)}
                />
              </div>
            ) : displayedIssues.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<SearchIcon className="h-4 w-4" />}
                  title={
                    hasActiveFilters ? "No matching issues" : "No issues yet"
                  }
                  description={
                    hasActiveFilters
                      ? "Adjust your filters or search terms to see more issues."
                      : "Press C or click New Issue to create your first task."
                  }
                  action={
                    hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={() => {
                          setNavPreset("all");
                          setStatusFilter("all");
                          setLabelFilter("");
                          setSearchQuery("");
                        }}
                        className="rounded-md border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#D0D6E0] transition hover:bg-white/[0.08]"
                      >
                        Clear filters
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#6E7BF2]"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Create issue
                      </button>
                    )
                  }
                />
              </div>
            ) : viewMode === "board" && !selectedKey ? (
              /* Linear Kanban Board View */
              <div className="flex h-full gap-3 overflow-x-auto p-4">
                {groupedIssues
                  .filter((g) => g.status !== "canceled")
                  .map((group) => {
                    const meta = STATUS_MAP[group.status];
                    return (
                      <div
                        key={group.status}
                        className="flex w-72 shrink-0 flex-col rounded-xl border border-white/[0.06] bg-[#0D0E10]"
                      >
                        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-2.5">
                          <div className="flex items-center gap-2 text-xs font-medium text-[#E5E7EB]">
                            <StatusIcon status={group.status} className="h-3.5 w-3.5" />
                            <span>{meta.label}</span>
                            <span className="font-mono text-[11px] text-[#62666D]">
                              {group.items.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setNewStatus(group.status);
                              setCreateOpen(true);
                            }}
                            aria-label={`Add issue to ${meta.label}`}
                            className="rounded p-1 text-[#62666D] transition hover:bg-white/[0.06] hover:text-white"
                          >
                            <PlusIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="space-y-2 overflow-y-auto p-2.5">
                          {group.items.length === 0 ? (
                            <p className="py-6 text-center text-[11px] text-[#62666D]">
                              No issues
                            </p>
                          ) : (
                            group.items.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelectIssue(item.key)}
                                className="w-full rounded-lg border border-white/[0.07] bg-[#131418] p-3 text-left transition hover:border-white/[0.16] hover:bg-[#181A20]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] text-[#62666D]">
                                    {item.key}
                                  </span>
                                  <PriorityIcon
                                    priority={item.priority}
                                    className="h-3.5 w-3.5"
                                  />
                                </div>
                                <p className="mt-1.5 line-clamp-2 text-[13px] font-medium leading-snug text-[#F7F8F8]">
                                  {item.title}
                                </p>
                                <div className="mt-2.5 flex items-center justify-between gap-2">
                                  <div className="flex flex-wrap gap-1">
                                    {item.labels.slice(0, 2).map((label) => (
                                      <span
                                        key={label.id}
                                        className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#9BA1A6]"
                                      >
                                        <span
                                          className="h-1.5 w-1.5 rounded-full"
                                          style={{
                                            backgroundColor: label.color,
                                          }}
                                        />
                                        {label.name}
                                      </span>
                                    ))}
                                  </div>
                                  {item.assignee && (
                                    <span
                                      title={item.assignee.name}
                                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-[#D0D6E0]"
                                    >
                                      {getInitials(item.assignee.name)}
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              /* Linear Grouped Status List View */
              <div className="pb-6">
                {groupedIssues.map((group) => {
                  const meta = STATUS_MAP[group.status];
                  return (
                    <div key={group.status}>
                      <div className="sticky top-0 z-10 flex items-center justify-between border-y border-white/[0.06] bg-[#0D0E10]/95 px-4 py-2 backdrop-blur-xs">
                        <div className="flex items-center gap-2 text-xs font-medium text-[#D0D6E0]">
                          <StatusIcon status={group.status} className="h-3.5 w-3.5" />
                          <span>{meta.label}</span>
                          <span className="font-mono text-[11px] text-[#62666D]">
                            {group.items.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewStatus(group.status);
                            setCreateOpen(true);
                          }}
                          aria-label={`Create issue in ${meta.label}`}
                          className="rounded p-0.5 text-[#62666D] transition hover:bg-white/[0.06] hover:text-white"
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="divide-y divide-white/[0.04]">
                        {group.items.map((item) => {
                          const isSelected = selectedKey === item.key;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectIssue(item.key)}
                              className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition ${
                                isSelected
                                  ? "bg-[#5E6AD2]/[0.14]"
                                  : "hover:bg-white/[0.03]"
                              }`}
                            >
                              <PriorityIcon
                                priority={item.priority}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="w-12 shrink-0 font-mono text-[11px] text-[#62666D]">
                                {item.key}
                              </span>
                              <StatusIcon
                                status={item.status}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#E5E7EB]">
                                {item.title}
                              </span>

                              <div className="flex shrink-0 items-center gap-2">
                                {!selectedKey &&
                                  item.labels.slice(0, 2).map((label) => (
                                    <span
                                      key={label.id}
                                      className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[#9BA1A6] md:inline-flex"
                                    >
                                      <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{ backgroundColor: label.color }}
                                      />
                                      {label.name}
                                    </span>
                                  ))}
                                {item.sub_issues_count > 0 && (
                                  <span
                                    title="Sub-issues completed"
                                    className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#62666D]"
                                  >
                                    <SubIssueIcon className="h-3 w-3" />
                                    {item.completed_sub_issues_count}/
                                    {item.sub_issues_count}
                                  </span>
                                )}
                                {item.comments_count > 0 && (
                                  <span
                                    title="Comments"
                                    className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#62666D]"
                                  >
                                    <CommentIcon className="h-3 w-3" />
                                    {item.comments_count}
                                  </span>
                                )}
                                {!selectedKey && item.due_date && (
                                  <span className="hidden font-mono text-[10px] text-[#62666D] sm:inline">
                                    {formatShortDate(item.due_date)}
                                  </span>
                                )}
                                {item.assignee && (
                                  <span
                                    title={item.assignee.name}
                                    className="flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-[#D0D6E0]"
                                  >
                                    {getInitials(item.assignee.name)}
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Issue Detail Panel */}
          {selectedKey && (
            <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0B0C0E]">
              <IssueDetailPanel
                issueKey={selectedKey}
                allIssues={issues}
                users={users}
                workspaceLabels={workspaceLabels}
                workspaceLabelsLoading={labelsLoading}
                workspaceLabelsError={labelsError}
                onRetryWorkspaceLabels={() => void loadWorkspaceLabels()}
                onWorkspaceLabelCreated={(created) =>
                  setWorkspaceLabels((prev) =>
                    [...prev, created].sort((a, b) =>
                      a.name.localeCompare(b.name),
                    ),
                  )
                }
                onSelectIssue={handleSelectIssue}
                onCloseDetail={handleCloseDetail}
                onIssueMutated={() => void loadIssues(undefined, true)}
                onIssueDeleted={handleIssueDeleted}
              />
            </main>
          )}
        </div>
      </div>

      {/* Create Issue Modal (Linear C shortcut style) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-xs"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create new issue"
        >
          <form
            onSubmit={handleCreateIssue}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#121316] shadow-[0_28px_100px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#8A8F98]">
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#D0D6E0]">
                  NEX
                </span>
                <span>New issue</span>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create issue modal"
                className="rounded p-1 text-[#62666D] hover:bg-white/[0.06] hover:text-white"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              {createError && (
                <ErrorBanner
                  compact
                  message={createError.message}
                  details={createError.details}
                  onDismiss={() => setCreateError(null)}
                />
              )}

              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Issue title"
                autoFocus
                className="w-full bg-transparent text-base font-medium text-[#F7F8F8] placeholder:text-[#62666D] focus:outline-none"
              />

              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={4}
                placeholder="Add description..."
                className="w-full resize-none bg-transparent text-sm leading-6 text-[#D0D6E0] placeholder:text-[#62666D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0E0F12] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as IssueStatus)}
                  aria-label="New issue status"
                  className="rounded-md border border-white/[0.1] bg-[#16181D] px-2 py-1 text-xs text-[#D0D6E0] focus:border-[#5E6AD2] focus:outline-none"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(e.target.value as IssuePriority)
                  }
                  aria-label="New issue priority"
                  className="rounded-md border border-white/[0.1] bg-[#16181D] px-2 py-1 text-xs text-[#D0D6E0] focus:border-[#5E6AD2] focus:outline-none"
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newAssigneeId}
                  onChange={(e) => setNewAssigneeId(e.target.value)}
                  aria-label="New issue assignee"
                  className="rounded-md border border-white/[0.1] bg-[#16181D] px-2 py-1 text-xs text-[#D0D6E0] focus:border-[#5E6AD2] focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md px-2.5 py-1.5 text-xs text-[#8A8F98] transition hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingIssue}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#6E7BF2] disabled:opacity-60"
                >
                  {creatingIssue && <SpinnerIcon className="h-3.5 w-3.5" />}
                  Create issue
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Command Palette (⌘K) */}
      <CommandPalette
        open={commandOpen}
        issues={issues}
        onClose={() => setCommandOpen(false)}
        onSelectIssue={handleSelectIssue}
        onOpenCreateIssue={() => {
          setCreateOpen(true);
          setCreateError(null);
        }}
        onSetViewMode={(mode) => {
          setViewMode(mode);
          if (mode === "board") {
            handleCloseDetail();
          }
        }}
        onSetStatusFilter={(status) => {
          setNavPreset(status === "all" ? "all" : (status as NavPreset));
          setStatusFilter(status);
        }}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onNavigateHome={() => router.push("/")}
      />

      {/* Auth & Workspace Session Manager Modal */}
      <AuthSessionModal
        open={authModalOpen}
        authState={authState}
        onClose={() => setAuthModalOpen(false)}
        onAuthChanged={(next) => setAuthState(next)}
      />
    </div>
  );
}
