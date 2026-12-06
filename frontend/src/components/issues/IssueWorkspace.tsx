"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BoardViewIcon,
  CommentIcon,
  ListViewIcon,
  MenuIcon,
  PlusIcon,
  PriorityIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  SpreadsheetIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { AuthSessionModal } from "@/components/issues/AuthSessionModal";
import { CommandPalette } from "@/components/issues/CommandPalette";
import { IssueDetailPanel } from "@/components/issues/IssueDetailPanel";
import {
  type PlaneSection,
  WorkspaceSidebar,
} from "@/components/issues/WorkspaceSidebar";
import { CyclesView, ModulesView } from "@/components/plane/CyclesModulesView";
import { HomeDashboardView } from "@/components/plane/HomeDashboardView";
import {
  AnalyticsView,
  IntakeView,
  PagesView,
  SavedViewsView,
} from "@/components/plane/IntakeAnalyticsPagesViews";
import { SpreadsheetView } from "@/components/plane/SpreadsheetView";
import {
  EmptyState,
  ErrorBanner,
  IssueListSkeleton,
} from "@/components/ui/StateViews";
import {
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

type WorkLayoutMode = "list" | "board" | "spreadsheet";

const GROUP_ORDER: IssueStatus[] = [
  "in_progress",
  "in_review",
  "todo",
  "backlog",
  "done",
  "canceled",
];

const SECTION_TITLES: Record<PlaneSection, string> = {
  home: "Home",
  your_work: "Your Work",
  analytics: "Analytics",
  work_items: "Work Items",
  cycles: "Cycles",
  modules: "Modules",
  views: "Views",
  pages: "Pages",
  intake: "Intake",
};

export function IssueWorkspace() {
  const router = useRouter();

  const [issues, setIssues] = useState<IssueSummary[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  const [users, setUsers] = useState<TeamMember[]>([]);
  const [workspaceLabels, setWorkspaceLabels] = useState<IssueLabel[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState<string | null>(null);

  // Plane Navigation & Multi-layout Controls
  const [activeSection, setActiveSection] = useState<PlaneSection>("work_items");
  const [layoutMode, setLayoutMode] = useState<WorkLayoutMode>("list");
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "all">("all");
  const [labelFilter, setLabelFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  // Selected Work Item
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Command Palette & Auth/Session Modal
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authState, setAuthState] = useState<AuthMeResponse | null>(null);

  // Create Work Item Modal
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

  const loadIssues = useCallback(async (signal?: AbortSignal, silent = false) => {
    if (!silent) {
      setIssuesLoading(true);
    }
    setIssuesError(null);
    try {
      const data = await issuesApi.list({}, signal);
      setIssues(data);
      setSelectedKey((current) => {
        if (current) return current;
        const urlParam =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("issue")
            : null;
        return urlParam || null;
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setIssuesError(getErrorMessage(err));
    } finally {
      setIssuesLoading(false);
    }
  }, []);

  // Mount: load issues, labels, users, auth session, and check query params
  useEffect(() => {
    const controller = new AbortController();

    issuesApi
      .list({}, controller.signal)
      .then((data) => {
        setIssues(data);
        setIssuesError(null);
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const issueParam = params.get("issue");
          if (issueParam) {
            setSelectedKey(issueParam);
            setActiveSection("work_items");
          }
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIssuesError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIssuesLoading(false);
        }
      });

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
      .catch(() => setAuthState(null));

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("auth") === "login") {
        setTimeout(() => setAuthModalOpen(true), 0);
      }
      const viewParam = params.get("section") as PlaneSection | null;
      if (viewParam && viewParam in SECTION_TITLES) {
        setTimeout(() => setActiveSection(viewParam), 0);
      }
    }

    setUnauthorizedHandler(() => setAuthState(null));

    return () => {
      controller.abort();
      setUnauthorizedHandler(null);
    };
  }, []);

  // Global keyboard shortcuts: ⌘K, C, [, Esc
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
      } else if (e.key === "[" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key === "Escape") {
        if (createOpen) {
          setCreateOpen(false);
        } else if (authModalOpen) {
          setAuthModalOpen(false);
        } else if (commandOpen) {
          setCommandOpen(false);
        } else if (selectedKey) {
          setSelectedKey(null);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createOpen, authModalOpen, commandOpen, selectedKey]);

  const currentUserId = authState?.user.id ?? users[0]?.id ?? null;

  const sidebarCounts = useMemo(
    () => ({
      all: issues.length,
      intake: issues.filter((i) => i.status === "backlog" || !i.assignee_id)
        .length,
      modules: issues.filter((i) => i.sub_issues_count > 0).length + workspaceLabels.length,
      yourWork: currentUserId
        ? issues.filter((i) => i.assignee_id === currentUserId).length
        : 0,
    }),
    [issues, workspaceLabels.length, currentUserId],
  );

  const filteredIssues = useMemo(() => {
    return issues.filter((item) => {
      if (activeSection === "your_work" && currentUserId !== null) {
        if (item.assignee_id !== currentUserId) return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (
        labelFilter &&
        !item.labels.some((l) => String(l.id) === labelFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchKey = item.key.toLowerCase().includes(q);
        const matchTitle = item.title.toLowerCase().includes(q);
        if (!matchKey && !matchTitle) return false;
      }
      return true;
    });
  }, [issues, activeSection, currentUserId, statusFilter, labelFilter, searchQuery]);

  const groupedIssues = useMemo(() => {
    const map = new Map<IssueStatus, IssueSummary[]>();
    for (const status of GROUP_ORDER) {
      map.set(status, []);
    }
    for (const item of filteredIssues) {
      map.get(item.status)?.push(item);
    }
    return GROUP_ORDER.map((status) => ({
      status,
      items: map.get(status) ?? [],
    })).filter((group) => layoutMode === "board" || group.items.length > 0);
  }, [filteredIssues, layoutMode]);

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
      setCreateError({ message: "Work item title is required.", details: [] });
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
      setActiveSection("work_items");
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
    setIssues((prev) => prev.filter((item) => item.id !== deletedId));
    handleCloseDetail();
  }

  const showWorkItemControls =
    activeSection === "work_items" || activeSection === "your_work";
  const hasActiveFilters =
    statusFilter !== "all" || labelFilter !== "" || searchQuery.trim() !== "";

  return (
    <div className="flex h-dvh overflow-hidden bg-[#111317] text-[#F4F6F9]">
      {/* Plane Workspace + Project Sidebar */}
      <WorkspaceSidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileRailOpen}
        activeSection={activeSection}
        labelFilter={labelFilter}
        workspaceLabels={workspaceLabels}
        authState={authState}
        apiOnline={!issuesError}
        counts={sidebarCounts}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileRailOpen(false)}
        onSelectSection={(section) => {
          setActiveSection(section);
          if (section !== "work_items") {
            setStatusFilter("all");
          }
          setMobileRailOpen(false);
        }}
        onSelectLabelFilter={(id) => {
          setLabelFilter(id);
          setMobileRailOpen(false);
        }}
        onOpenCreate={() => {
          setCreateOpen(true);
          setCreateError(null);
          setMobileRailOpen(false);
        }}
        onOpenCommand={() => {
          setCommandOpen(true);
          setMobileRailOpen(false);
        }}
        onOpenAuth={() => {
          setAuthModalOpen(true);
          setMobileRailOpen(false);
        }}
      />

      {/* Right Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Plane Top Breadcrumb & Controls Header (52px aligned with sidebar) */}
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#14161B] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] text-[#9AA3B2] transition hover:border-white/[0.18] hover:text-white lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden rounded bg-[#3F76FF]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#7CA4FF] sm:inline-block">
                NEX
              </span>
              <span className="hidden text-[#5A6270] sm:inline">/</span>
              <h1 className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[#F4F6F9]">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>

            {showWorkItemControls && (
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[12px] tabular-nums text-[#9AA3B2]">
                {filteredIssues.length}
              </span>
            )}

            {labelFilter && (
              <span className="hidden items-center gap-1 rounded-full border border-[#3F76FF]/35 bg-[#3F76FF]/15 px-2 py-0.5 text-[11px] text-[#8BB0FF] sm:inline-flex">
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
            {showWorkItemControls && (
              <>
                <div className="relative hidden w-44 sm:block md:w-52">
                  <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#6C7585]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter work items..."
                    className="w-full rounded-lg border border-white/[0.09] bg-[#111317] py-1.5 pl-8 pr-6 text-xs text-[#F4F6F9] placeholder:text-[#6C7585] focus:border-[#3F76FF] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-1.5 top-1.5 rounded p-0.5 text-[#6C7585] hover:text-white"
                    >
                      <XIcon className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Plane 3-Way Layout Switcher: List | Kanban | Spreadsheet */}
                <div
                  role="tablist"
                  aria-label="Work items layout"
                  className="flex items-center rounded-lg border border-white/[0.09] bg-[#111317] p-0.5 text-[11.5px]"
                >
                  {(
                    [
                      {
                        id: "list",
                        label: "List",
                        icon: <ListViewIcon className="h-3.5 w-3.5" />,
                      },
                      {
                        id: "board",
                        label: "Kanban",
                        icon: <BoardViewIcon className="h-3.5 w-3.5" />,
                      },
                      {
                        id: "spreadsheet",
                        label: "Table",
                        icon: <SpreadsheetIcon className="h-3.5 w-3.5" />,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={layoutMode === tab.id}
                      onClick={() => {
                        setLayoutMode(tab.id);
                        if (tab.id !== "list") {
                          handleCloseDetail();
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition duration-150 ${
                        layoutMode === tab.id
                          ? "bg-[#3F76FF] text-white shadow-xs"
                          : "text-[#8B94A5] hover:text-white"
                      }`}
                    >
                      {tab.icon}
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadIssues(undefined, false)}
              title="Refresh data"
              aria-label="Refresh data"
              className="rounded-lg p-1.5 text-[#8B94A5] transition hover:bg-white/[0.06] hover:text-white"
            >
              <RefreshIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateOpen(true);
                setCreateError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F76FF] px-3 py-1.5 text-xs font-medium text-white shadow-[0_1px_10px_rgba(63,118,255,0.35)] transition hover:bg-[#3264E8] active:scale-[0.98]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Work Item</span>
            </button>
          </div>
        </header>

        {/* Main Content + Optional Right Work Item Detail Drawer */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <section
            className={`min-h-0 flex-1 overflow-y-auto bg-[#111317] ${
              selectedKey
                ? "hidden border-r border-white/[0.08] xl:block xl:max-w-[460px] 2xl:max-w-[520px]"
                : "block"
            }`}
          >
            {issuesLoading ? (
              <IssueListSkeleton rows={7} />
            ) : issuesError ? (
              <div className="p-5">
                <ErrorBanner
                  title="Unable to load workspace data"
                  message={issuesError}
                  onRetry={() => void loadIssues(undefined, false)}
                />
              </div>
            ) : activeSection === "home" ? (
              <HomeDashboardView
                userName={authState?.user.name ?? null}
                workspaceName={
                  authState?.workspaces[0]?.name ?? "Nexus Engineering"
                }
                issues={issues}
                onSelectIssue={handleSelectIssue}
                onOpenCreate={() => setCreateOpen(true)}
                onJumpToStatus={(status) => {
                  setStatusFilter(status);
                  setActiveSection("work_items");
                  setLayoutMode("list");
                }}
                onOpenWorkItems={() => setActiveSection("work_items")}
              />
            ) : activeSection === "cycles" ? (
              <CyclesView issues={issues} onSelectIssue={handleSelectIssue} />
            ) : activeSection === "modules" ? (
              <ModulesView
                issues={issues}
                labels={workspaceLabels}
                onSelectIssue={handleSelectIssue}
                onSelectLabel={(labelId) => {
                  setLabelFilter(labelId);
                  setActiveSection("work_items");
                }}
              />
            ) : activeSection === "intake" ? (
              <IntakeView
                issues={issues}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "analytics" ? (
              <AnalyticsView issues={issues} users={users} />
            ) : activeSection === "views" ? (
              <SavedViewsView
                issues={issues}
                onApplyPreset={(preset) => {
                  setStatusFilter(preset.status ?? "all");
                  if (preset.search !== undefined) setSearchQuery(preset.search);
                  setActiveSection("work_items");
                  setLayoutMode("list");
                }}
              />
            ) : activeSection === "pages" ? (
              <PagesView />
            ) : filteredIssues.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<SearchIcon className="h-4 w-4" />}
                  title={
                    hasActiveFilters
                      ? "No matching work items"
                      : "No work items yet"
                  }
                  description={
                    hasActiveFilters
                      ? "Try clearing your active status, label, or search filters."
                      : "Press C or click Add Work Item to create your first task."
                  }
                  action={
                    hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("all");
                          setLabelFilter("");
                          setSearchQuery("");
                        }}
                        className="rounded-lg border border-white/[0.1] bg-[#181B21] px-3 py-1.5 text-xs font-medium text-[#D5DCE6] hover:bg-white/[0.08]"
                      >
                        Reset filters
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F76FF] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3264E8]"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                        Add Work Item
                      </button>
                    )
                  }
                />
              </div>
            ) : layoutMode === "spreadsheet" && !selectedKey ? (
              <SpreadsheetView
                issues={filteredIssues}
                users={users}
                selectedKey={selectedKey}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : layoutMode === "board" && !selectedKey ? (
              /* Plane Kanban Board View */
              <div className="animate-fade-up flex h-full gap-3.5 overflow-x-auto p-4">
                {groupedIssues
                  .filter((g) => g.status !== "canceled")
                  .map((group) => {
                    const meta = STATUS_MAP[group.status];
                    return (
                      <div
                        key={group.status}
                        className="flex w-[300px] shrink-0 flex-col rounded-xl border border-white/[0.08] bg-[#15171C]"
                      >
                        <div className="flex items-center justify-between border-b border-white/[0.07] px-3.5 py-2.5">
                          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F4F6F9]">
                            <StatusIcon
                              status={group.status}
                              className="h-4 w-4"
                            />
                            <span>{meta.label}</span>
                            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#8B94A5]">
                              {group.items.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setNewStatus(group.status);
                              setCreateOpen(true);
                            }}
                            aria-label={`Add work item to ${meta.label}`}
                            className="rounded-md p-1 text-[#7A8496] transition hover:bg-white/[0.07] hover:text-white"
                          >
                            <PlusIcon className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="space-y-2.5 overflow-y-auto p-2.5">
                          {group.items.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#6C7585]">
                              No work items
                            </p>
                          ) : (
                            group.items.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelectIssue(item.key)}
                                className="w-full rounded-lg border border-white/[0.08] bg-[#1B1E25] p-3.5 text-left transition hover:border-[#3F76FF]/45 hover:bg-[#20242D]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11.5px] font-medium text-[#7A8496]">
                                    {item.key}
                                  </span>
                                  <PriorityIcon
                                    priority={item.priority}
                                    className="h-4 w-4"
                                  />
                                </div>
                                <p className="mt-1.5 line-clamp-2 text-[13.5px] font-medium leading-snug text-[#F4F6F9]">
                                  {item.title}
                                </p>
                                <div className="mt-3 flex items-center justify-between gap-2">
                                  <div className="flex flex-wrap gap-1">
                                    {item.labels.slice(0, 2).map((label) => (
                                      <span
                                        key={label.id}
                                        className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-[#B8C0CE]"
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
                                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3F76FF]/20 text-[10px] font-semibold text-[#9EC0FF]"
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
              /* Plane Grouped List View */
              <div className="animate-fade-up pb-6">
                {/* Optional Quick State Filter Pills Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.07] bg-[#13151A] px-4 py-2">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      statusFilter === "all"
                        ? "bg-[#3F76FF]/20 text-[#7CA4FF]"
                        : "text-[#8B94A5] hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    All states
                  </button>
                  {ISSUE_STATUSES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setStatusFilter(s.value)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        statusFilter === s.value
                          ? "bg-[#3F76FF]/20 text-[#7CA4FF]"
                          : "text-[#8B94A5] hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      <StatusIcon status={s.value} className="h-3.5 w-3.5" />
                      {s.label}
                    </button>
                  ))}
                </div>

                {groupedIssues.map((group) => {
                  const meta = STATUS_MAP[group.status];
                  return (
                    <div key={group.status}>
                      <div className="sticky top-0 z-10 flex items-center justify-between border-y border-white/[0.07] bg-[#15171C]/95 px-4 py-2 backdrop-blur-xs">
                        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#E6EBF3]">
                          <StatusIcon status={group.status} className="h-4 w-4" />
                          <span>{meta.label}</span>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#8B94A5]">
                            {group.items.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewStatus(group.status);
                            setCreateOpen(true);
                          }}
                          aria-label={`Add work item in ${meta.label}`}
                          className="rounded-md p-1 text-[#7A8496] transition hover:bg-white/[0.07] hover:text-white"
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="divide-y divide-white/[0.045]">
                        {group.items.map((item) => {
                          const isSelected = selectedKey === item.key;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectIssue(item.key)}
                              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                                isSelected
                                  ? "bg-[#3F76FF]/[0.14]"
                                  : "hover:bg-white/[0.03]"
                              }`}
                            >
                              <PriorityIcon
                                priority={item.priority}
                                className="h-4 w-4 shrink-0"
                              />
                              <span className="w-14 shrink-0 font-mono text-xs text-[#7A8496]">
                                {item.key}
                              </span>
                              <StatusIcon
                                status={item.status}
                                className="h-4 w-4 shrink-0"
                              />
                              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#F4F6F9]">
                                {item.title}
                              </span>

                              <div className="flex shrink-0 items-center gap-2.5">
                                {!selectedKey &&
                                  item.labels.slice(0, 2).map((label) => (
                                    <span
                                      key={label.id}
                                      className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#B8C0CE] md:inline-flex"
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
                                    className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#7A8496]"
                                  >
                                    <SubIssueIcon className="h-3.5 w-3.5" />
                                    {item.completed_sub_issues_count}/
                                    {item.sub_issues_count}
                                  </span>
                                )}
                                {item.comments_count > 0 && (
                                  <span
                                    title="Comments"
                                    className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#7A8496]"
                                  >
                                    <CommentIcon className="h-3.5 w-3.5" />
                                    {item.comments_count}
                                  </span>
                                )}
                                {!selectedKey && item.due_date && (
                                  <span className="hidden font-mono text-[11px] text-[#7A8496] sm:inline">
                                    {formatShortDate(item.due_date)}
                                  </span>
                                )}
                                {item.assignee && (
                                  <span
                                    title={item.assignee.name}
                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[#3F76FF]/20 text-[10px] font-semibold text-[#9EC0FF]"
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

          {/* Right Work Item Detail Drawer */}
          {selectedKey && (
            <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#111317]">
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

      {/* Create Work Item Modal */}
      {createOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[13vh] backdrop-blur-xs"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create new work item"
        >
          <form
            onSubmit={handleCreateIssue}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#16181D] shadow-[0_28px_100px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#9AA3B2]">
                <span className="rounded bg-[#3F76FF]/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#7CA4FF]">
                  NEX
                </span>
                <span className="font-medium text-[#F4F6F9]">
                  Create Work Item
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1 text-[#7A8496] hover:bg-white/[0.06] hover:text-white"
              >
                <XIcon className="h-4 w-4" />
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
                placeholder="Work item title"
                autoFocus
                className="w-full bg-transparent text-base font-medium text-[#F4F6F9] placeholder:text-[#6C7585] focus:outline-none"
              />

              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={4}
                placeholder="Add description, acceptance criteria, or notes..."
                className="w-full resize-none bg-transparent text-sm leading-6 text-[#D5DCE6] placeholder:text-[#6C7585] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#121419] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as IssueStatus)}
                  aria-label="Work item state"
                  className="rounded-md border border-white/[0.1] bg-[#1A1D24] px-2.5 py-1 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none"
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
                  aria-label="Work item priority"
                  className="rounded-md border border-white/[0.1] bg-[#1A1D24] px-2.5 py-1 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none"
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
                  aria-label="Work item assignee"
                  className="rounded-md border border-white/[0.1] bg-[#1A1D24] px-2.5 py-1 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none"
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
                  className="rounded-lg px-3 py-1.5 text-xs text-[#9AA3B2] transition hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingIssue}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3F76FF] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#3264E8] disabled:opacity-60"
                >
                  {creatingIssue && <SpinnerIcon className="h-3.5 w-3.5" />}
                  Create Work Item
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
        onSelectIssue={(key) => {
          setActiveSection("work_items");
          handleSelectIssue(key);
        }}
        onOpenCreateIssue={() => {
          setCreateOpen(true);
          setCreateError(null);
        }}
        onSetViewMode={(mode) => {
          setActiveSection("work_items");
          setLayoutMode(mode);
          if (mode !== "list") {
            handleCloseDetail();
          }
        }}
        onSetStatusFilter={(status) => {
          setActiveSection("work_items");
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
