"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AnalyticsIcon,
  BoardViewIcon,
  CalendarIcon,
  CommentIcon,
  CycleIcon,
  FilterSlidersIcon,
  LayersIcon,
  ListViewIcon,
  MenuIcon,
  ModuleIcon,
  PageDocIcon,
  PlusIcon,
  PriorityIcon,
  RefreshIcon,
  SearchIcon,
  SpinnerIcon,
  SpreadsheetIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
  TimelineIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { AuthSessionModal } from "@/components/issues/AuthSessionModal";
import {
  CommandPalette,
  type CommandViewMode,
} from "@/components/issues/CommandPalette";
import { IssueDetailPanel } from "@/components/issues/IssueDetailPanel";
import {
  type PlaneSection,
  WorkspaceSidebar,
} from "@/components/issues/WorkspaceSidebar";
import {
  CalendarView,
  TimelineView,
} from "@/components/plane/CalendarTimelineViews";
import { CyclesView, ModulesView } from "@/components/plane/CyclesModulesView";
import { HomeDashboardView } from "@/components/plane/HomeDashboardView";
import {
  AnalyticsView,
  IntakeView,
  PagesView,
  SavedViewsView,
} from "@/components/plane/IntakeAnalyticsPagesViews";
import { KanbanBoardView } from "@/components/plane/KanbanBoardView";
import { ProjectSettingsView } from "@/components/plane/ProjectSettingsView";
import {
  CreateProjectModal,
  DEFAULT_PROJECTS,
  InvitePeopleModal,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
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
import { usePlaneTheme } from "@/lib/use-plane-theme";
import type { AuthMeResponse } from "@/types/auth";
import type {
  IssueLabel,
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
} from "@/types/issue";

type WorkLayoutMode = CommandViewMode;

const PROJECTS_STORAGE_KEY = "nexus-workspace-projects-v1";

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
  inbox: "Inbox",
  my_tasks: "My tasks",
  members: "Members",
  work_items: "Work Items",
  cycles: "Cycles",
  modules: "Modules",
  views: "Views",
  pages: "Pages",
  analytics: "Analytics",
  settings: "Settings",
};

const PROJECT_SUB_TABS: Array<{
  id: PlaneSection;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    id: "work_items",
    label: "Work Items",
    icon: <LayersIcon className="h-3.5 w-3.5" />,
  },
  {
    id: "cycles",
    label: "Cycles",
    icon: <CycleIcon className="h-3.5 w-3.5" />,
  },
  {
    id: "modules",
    label: "Modules",
    icon: <ModuleIcon className="h-3.5 w-3.5" />,
  },
  {
    id: "views",
    label: "Views",
    icon: <FilterSlidersIcon className="h-3.5 w-3.5" />,
  },
  {
    id: "pages",
    label: "Pages",
    icon: <PageDocIcon className="h-3.5 w-3.5" />,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: <AnalyticsIcon className="h-3.5 w-3.5" />,
  },
];

const PROJECT_SECTION_SET = new Set<PlaneSection>(
  PROJECT_SUB_TABS.map((t) => t.id),
);

function filterIssuesForProject(
  issues: IssueSummary[],
  project: WorkspaceProject,
): IssueSummary[] {
  if (!project.labelName) return issues;
  const target = project.labelName.toLowerCase();
  const byLabel = issues.filter((item) =>
    item.labels.some((l) => l.name.toLowerCase() === target),
  );
  if (byLabel.length > 0) return byLabel;
  return issues.filter((item) => item.title.toLowerCase().includes(target));
}

export function IssueWorkspace() {
  const router = useRouter();
  const { theme, setTheme, toggleTheme } = usePlaneTheme();

  const [issues, setIssues] = useState<IssueSummary[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  const [users, setUsers] = useState<TeamMember[]>([]);
  const [workspaceLabels, setWorkspaceLabels] = useState<IssueLabel[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState<string | null>(null);

  // Projects state (persisted in localStorage)
  const [projects, setProjects] =
    useState<WorkspaceProject[]>(DEFAULT_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    DEFAULT_PROJECTS[0].id,
  );

  // Navigation & Multi-layout Controls
  const [activeSection, setActiveSection] =
    useState<PlaneSection>("work_items");
  const [layoutMode, setLayoutMode] = useState<WorkLayoutMode>("list");
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "all">("all");
  const [labelFilter, setLabelFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  // Selected Work Item
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Modals: Command Palette, Auth, Create Project, Invite People
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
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

  const loadIssues = useCallback(
    async (signal?: AbortSignal, silent = false) => {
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
    },
    [],
  );

  // Mount: load issues, labels, users, auth session, projects, and URL params
  useEffect(() => {
    const controller = new AbortController();

    try {
      const saved = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkspaceProject[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTimeout(() => setProjects(parsed), 0);
        }
      }
    } catch {
      // Ignore storage errors
    }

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

      if (
        e.key.toLowerCase() === "c" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setCreateOpen(true);
        setCreateError(null);
      } else if (e.key === "[" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key === "Escape") {
        if (createProjectOpen) {
          setCreateProjectOpen(false);
        } else if (inviteOpen) {
          setInviteOpen(false);
        } else if (createOpen) {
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
  }, [
    createProjectOpen,
    inviteOpen,
    createOpen,
    authModalOpen,
    commandOpen,
    selectedKey,
  ]);

  const currentUserId = authState?.user.id ?? users[0]?.id ?? null;

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId],
  );

  const isInProjectView = PROJECT_SECTION_SET.has(activeSection);

  const projectProgressMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const proj of projects) {
      const scoped = filterIssuesForProject(issues, proj);
      const total = scoped.length;
      const done = scoped.filter((i) => i.status === "done").length;
      map[proj.id] = total > 0 ? Math.round((done / total) * 100) : 0;
    }
    return map;
  }, [projects, issues]);

  const activeProjectIssues = useMemo(
    () =>
      isInProjectView && activeProject
        ? filterIssuesForProject(issues, activeProject)
        : issues,
    [issues, isInProjectView, activeProject],
  );

  const sidebarCounts = useMemo(
    () => ({
      inbox: issues.filter((i) => i.status === "backlog" || !i.assignee_id)
        .length,
      myTasks: currentUserId
        ? issues.filter(
            (i) =>
              i.assignee_id === currentUserId &&
              i.status !== "done" &&
              i.status !== "canceled",
          ).length
        : 0,
      members: users.length,
    }),
    [issues, currentUserId, users.length],
  );

  const filteredIssues = useMemo(() => {
    const source =
      activeSection === "my_tasks" ? issues : activeProjectIssues;

    return source.filter((item) => {
      if (activeSection === "my_tasks" && currentUserId !== null) {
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
  }, [
    issues,
    activeProjectIssues,
    activeSection,
    currentUserId,
    statusFilter,
    labelFilter,
    searchQuery,
  ]);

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
    })).filter((group) => group.items.length > 0);
  }, [filteredIssues]);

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

  function handleCreateProject(project: WorkspaceProject) {
    setProjects((prev) => {
      const next = [...prev, project];
      try {
        window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setActiveProjectId(project.id);
    setActiveSection("work_items");
    setLabelFilter("");
    setStatusFilter("all");
    handleCloseDetail();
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
    activeSection === "work_items" || activeSection === "my_tasks";
  const hasActiveFilters =
    statusFilter !== "all" || labelFilter !== "" || searchQuery.trim() !== "";

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Minimal Clean Workspace Sidebar */}
      <WorkspaceSidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileRailOpen}
        activeSection={activeSection}
        projects={projects}
        activeProjectId={activeProject.id}
        projectProgressMap={projectProgressMap}
        authState={authState}
        apiOnline={!issuesError}
        theme={theme}
        counts={sidebarCounts}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onToggleTheme={toggleTheme}
        onCloseMobile={() => setMobileRailOpen(false)}
        onSelectSection={(section) => {
          setActiveSection(section);
          setLabelFilter("");
          if (section !== "work_items") {
            setStatusFilter("all");
          }
          if (section === "settings" || section === "members") {
            handleCloseDetail();
          }
          setMobileRailOpen(false);
        }}
        onSelectProject={(projectId) => {
          setActiveProjectId(projectId);
          setLabelFilter("");
          setStatusFilter("all");
          if (!PROJECT_SECTION_SET.has(activeSection)) {
            setActiveSection("work_items");
          }
          handleCloseDetail();
          setMobileRailOpen(false);
        }}
        onOpenCreateProject={() => {
          setCreateProjectOpen(true);
          setMobileRailOpen(false);
        }}
        onOpenCreateWorkItem={() => {
          setCreateOpen(true);
          setCreateError(null);
          setMobileRailOpen(false);
        }}
        onOpenInvitePeople={() => {
          setInviteOpen(true);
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
        {/* Top Breadcrumb & Controls Header (54px aligned with sidebar) */}
        <header className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Open workspace navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--plane-border)] text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] lg:hidden"
            >
              <MenuIcon className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              {isInProjectView ? (
                <>
                  <span className="hidden rounded bg-[var(--plane-accent-soft)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--plane-accent-text)] sm:inline-block">
                    {activeProject.key}
                  </span>
                  <span className="hidden truncate text-[13.5px] font-medium text-[var(--plane-text-secondary)] sm:inline">
                    {activeProject.name}
                  </span>
                  <span className="hidden text-[var(--plane-text-muted)] sm:inline">
                    /
                  </span>
                </>
              ) : null}
              <h1 className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>

            {showWorkItemControls && (
              <span className="rounded-md bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[12px] tabular-nums text-[var(--plane-text-secondary)]">
                {filteredIssues.length}
              </span>
            )}

            {labelFilter && (
              <span className="hidden items-center gap-1 rounded-full border border-[var(--plane-accent)]/35 bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[11px] text-[var(--plane-accent-text)] sm:inline-flex">
                <TagIcon className="h-3 w-3" />
                {workspaceLabels.find((l) => String(l.id) === labelFilter)
                  ?.name ?? "Label"}
                <button
                  type="button"
                  onClick={() => setLabelFilter("")}
                  aria-label="Clear label filter"
                  className="ml-0.5 hover:text-[var(--plane-text)]"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {showWorkItemControls && (
              <>
                <div className="relative hidden w-40 md:block xl:w-48">
                  <SearchIcon className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter work items..."
                    className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] py-1.5 pl-8 pr-6 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-1.5 top-1.5 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                    >
                      <XIcon className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* 5-Way Layout Switcher: List | Kanban | Table | Calendar | Timeline */}
                <div
                  role="tablist"
                  aria-label="Work items layout"
                  className="flex items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11.5px]"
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
                      {
                        id: "calendar",
                        label: "Calendar",
                        icon: <CalendarIcon className="h-3.5 w-3.5" />,
                      },
                      {
                        id: "timeline",
                        label: "Timeline",
                        icon: <TimelineIcon className="h-3.5 w-3.5" />,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={layoutMode === tab.id}
                      title={tab.label}
                      onClick={() => {
                        setLayoutMode(tab.id);
                        if (tab.id !== "list") {
                          handleCloseDetail();
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium transition duration-150 ${
                        layoutMode === tab.id
                          ? "bg-[var(--plane-accent)] text-white shadow-xs"
                          : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      {tab.icon}
                      <span className="hidden 2xl:inline">{tab.label}</span>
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
              className="rounded-lg p-1.5 text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <RefreshIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateOpen(true);
                setCreateError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 py-1.5 text-xs font-medium text-white shadow-[0_1px_10px_rgba(63,118,255,0.35)] transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Work Item</span>
            </button>
          </div>
        </header>

        {/* Sleek Project Sub-Navigation Bar when viewing any Project */}
        {isInProjectView && (
          <div
            role="tablist"
            aria-label={`${activeProject.name} views`}
            className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-1.5"
          >
            {PROJECT_SUB_TABS.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveSection(tab.id);
                    if (tab.id !== "work_items") {
                      handleCloseDetail();
                    }
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                      : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <span
                    className={
                      active
                        ? "text-[var(--plane-accent-text)]"
                        : "text-[var(--plane-text-muted)]"
                    }
                  >
                    {tab.icon}
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Content + Optional Right Work Item Detail Drawer */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <section
            className={`min-h-0 flex-1 overflow-y-auto bg-[var(--plane-canvas)] ${
              selectedKey
                ? "hidden border-r border-[var(--plane-border)] xl:block xl:max-w-[460px] 2xl:max-w-[520px]"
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
            ) : activeSection === "inbox" ? (
              <IntakeView
                issues={issues}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "members" ? (
              <ProjectSettingsView
                key="members-tab"
                defaultTab="members"
                theme={theme}
                onSetTheme={setTheme}
                authState={authState}
                users={users}
                workspaceLabels={workspaceLabels}
                onLabelsChanged={() => loadWorkspaceLabels()}
                onAuthChanged={(next) => setAuthState(next)}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            ) : activeSection === "cycles" ? (
              <CyclesView
                issues={activeProjectIssues}
                onSelectIssue={handleSelectIssue}
              />
            ) : activeSection === "modules" ? (
              <ModulesView
                issues={activeProjectIssues}
                labels={workspaceLabels}
                onSelectIssue={handleSelectIssue}
                onSelectLabel={(labelId) => {
                  setLabelFilter(labelId);
                  setActiveSection("work_items");
                }}
              />
            ) : activeSection === "analytics" ? (
              <AnalyticsView issues={activeProjectIssues} users={users} />
            ) : activeSection === "views" ? (
              <SavedViewsView
                issues={activeProjectIssues}
                onApplyPreset={(preset) => {
                  setStatusFilter(preset.status ?? "all");
                  if (preset.search !== undefined)
                    setSearchQuery(preset.search);
                  setActiveSection("work_items");
                  setLayoutMode("list");
                }}
              />
            ) : activeSection === "pages" ? (
              <PagesView />
            ) : activeSection === "settings" ? (
              <ProjectSettingsView
                key="general-tab"
                defaultTab="general"
                theme={theme}
                onSetTheme={setTheme}
                authState={authState}
                users={users}
                workspaceLabels={workspaceLabels}
                onLabelsChanged={() => loadWorkspaceLabels()}
                onAuthChanged={(next) => setAuthState(next)}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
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
                        className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                      >
                        Reset filters
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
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
              <KanbanBoardView
                issues={filteredIssues}
                onSelectIssue={handleSelectIssue}
                onCreateInStatus={(status) => {
                  setNewStatus(status);
                  setCreateOpen(true);
                  setCreateError(null);
                }}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : layoutMode === "calendar" && !selectedKey ? (
              <CalendarView
                issues={filteredIssues}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : layoutMode === "timeline" && !selectedKey ? (
              <TimelineView
                issues={filteredIssues}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : (
              /* Grouped List View */
              <div className="animate-fade-up pb-6">
                <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      statusFilter === "all"
                        ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                          ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                          : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                      <div className="sticky top-0 z-10 flex items-center justify-between border-y border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2">
                        <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--plane-text)]">
                          <StatusIcon
                            status={group.status}
                            className="h-4 w-4"
                          />
                          <span>{meta.label}</span>
                          <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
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
                          className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="divide-y divide-[var(--plane-border)]">
                        {group.items.map((item) => {
                          const isSelected = selectedKey === item.key;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectIssue(item.key)}
                              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                                isSelected
                                  ? "bg-[var(--plane-accent-soft)]"
                                  : "hover:bg-[var(--plane-hover)]"
                              }`}
                            >
                              <PriorityIcon
                                priority={item.priority}
                                className="h-4 w-4 shrink-0"
                              />
                              <span className="w-14 shrink-0 font-mono text-xs text-[var(--plane-text-muted)]">
                                {item.key}
                              </span>
                              <StatusIcon
                                status={item.status}
                                className="h-4 w-4 shrink-0"
                              />
                              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[var(--plane-text)]">
                                {item.title}
                              </span>

                              <div className="flex shrink-0 items-center gap-2.5">
                                {!selectedKey &&
                                  item.labels.slice(0, 2).map((label) => (
                                    <span
                                      key={label.id}
                                      className="hidden items-center gap-1 rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2 py-0.5 text-[11px] text-[var(--plane-text-secondary)] md:inline-flex"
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
                                    className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]"
                                  >
                                    <SubIssueIcon className="h-3.5 w-3.5" />
                                    {item.completed_sub_issues_count}/
                                    {item.sub_issues_count}
                                  </span>
                                )}
                                {item.comments_count > 0 && (
                                  <span
                                    title="Comments"
                                    className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]"
                                  >
                                    <CommentIcon className="h-3.5 w-3.5" />
                                    {item.comments_count}
                                  </span>
                                )}
                                {!selectedKey && item.due_date && (
                                  <span className="hidden font-mono text-[11px] text-[var(--plane-text-muted)] sm:inline">
                                    {formatShortDate(item.due_date)}
                                  </span>
                                )}
                                {item.assignee && (
                                  <span
                                    title={item.assignee.name}
                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[10px] font-semibold text-[var(--plane-accent-text)]"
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
            <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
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
          className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[13vh] backdrop-blur-xs"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create new work item"
        >
          <form
            onSubmit={handleCreateIssue}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-xl overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[var(--plane-text-secondary)]">
                <span className="rounded bg-[var(--plane-accent-soft)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--plane-accent-text)]">
                  {activeProject.key}
                </span>
                <span className="font-medium text-[var(--plane-text)]">
                  Create Work Item
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                className="w-full bg-transparent text-base font-medium text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />

              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={4}
                placeholder="Add description, acceptance criteria, or notes..."
                className="w-full resize-none bg-transparent text-sm leading-6 text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as IssueStatus)}
                  aria-label="Work item state"
                  className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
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
                  className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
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
                  className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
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
                  className="rounded-lg px-3 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingIssue}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
                >
                  {creatingIssue && <SpinnerIcon className="h-3.5 w-3.5" />}
                  Create Work Item
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Create Project Modal */}
      <CreateProjectModal
        open={createProjectOpen}
        workspaceLabels={workspaceLabels}
        onClose={() => setCreateProjectOpen(false)}
        onCreateProject={handleCreateProject}
      />

      {/* Invite People Modal */}
      <InvitePeopleModal
        open={inviteOpen}
        authState={authState}
        onClose={() => setInviteOpen(false)}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Command Palette (⌘K) */}
      <CommandPalette
        open={commandOpen}
        issues={issues}
        theme={theme}
        onClose={() => setCommandOpen(false)}
        onSelectIssue={(key) => {
          setActiveSection("work_items");
          handleSelectIssue(key);
        }}
        onOpenCreateIssue={() => {
          setCreateOpen(true);
          setCreateError(null);
        }}
        onOpenCreateProject={() => setCreateProjectOpen(true)}
        onOpenInvitePeople={() => setInviteOpen(true)}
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
        onOpenSettings={() => {
          setActiveSection("settings");
          handleCloseDetail();
        }}
        onToggleTheme={toggleTheme}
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
