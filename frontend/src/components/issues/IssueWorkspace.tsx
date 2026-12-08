"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CommentIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { AgentView } from "@/components/agent/AgentView";
import { AutomationsView } from "@/components/automations/AutomationsView";
import { DocumentsView } from "@/components/documents/DocumentsView";
import { InboxView } from "@/components/inbox/InboxView";
import { AuthSessionModal } from "@/components/issues/AuthSessionModal";
import {
  CommandPalette,
  type CommandViewMode,
} from "@/components/issues/CommandPalette";
import { IssueDetailPanel } from "@/components/issues/IssueDetailPanel";
import { MyIssuesView } from "@/components/issues/MyIssuesView";
import { MembersView } from "@/components/members/MembersView";
import {
  PROJECT_SECTION_SET,
  SECTION_TITLES,
  WorkspaceNavbar,
} from "@/components/issues/WorkspaceNavbar";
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
import { AnalyticsView } from "@/components/plane/IntakeAnalyticsPagesViews";
import { KanbanBoardView } from "@/components/plane/KanbanBoardView";
import { ProjectSettingsView } from "@/components/plane/ProjectSettingsView";
import {
  CreateProjectModal,
  DEFAULT_PROJECTS,
  InvitePeopleModal,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { SpreadsheetView } from "@/components/plane/SpreadsheetView";
import { ProjectsView } from "@/components/projects/ProjectsView";
import { ReviewsView } from "@/components/reviews/ReviewsView";
import { TeamHomeView } from "@/components/teams/TeamHomeView";
import { TeamsView } from "@/components/teams/TeamsView";
import { ViewsWorkspaceView } from "@/components/views/ViewsWorkspaceView";
import {
  CustomizeSidebarModal,
  DEFAULT_SIDEBAR_PREFS,
  normalizeSidebarPrefs,
  type SidebarPreferences,
} from "@/components/workspace/SidebarFeatureViews";
import {
  EmptyState,
  ErrorBanner,
  IssueListSkeleton,
} from "@/components/ui/StateViews";
import {
  authApi,
  getErrorMessage,
  getFieldErrors,
  inboxApi,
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

const PROJECTS_STORAGE_KEY = "nexus-workspace-projects-v2";
const LEGACY_PROJECTS_STORAGE_KEY = "nexus-workspace-projects-v1";
const LEGACY_DEFAULT_PROJECT_IDS = new Set(["nexus-core", "platform-launch"]);
const SIDEBAR_PREFS_STORAGE_KEY = "nexus-sidebar-prefs-v1";

const GROUP_ORDER: IssueStatus[] = [
  "in_progress",
  "in_review",
  "todo",
  "backlog",
  "done",
  "canceled",
];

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
  const [inboxUnreadCount, setInboxUnreadCount] = useState<number>(0);
  const [workspaceLabels, setWorkspaceLabels] = useState<IssueLabel[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState<string | null>(null);

  // Projects state (persisted in localStorage; starts clean matching Linear Projects)
  const [projects, setProjects] = useState<WorkspaceProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    DEFAULT_PROJECTS[0].id,
  );

  // Navigation & Multi-layout Controls (defaults to Home Dashboard after sign-in)
  const [activeSection, setActiveSection] = useState<PlaneSection>("home");
  const [layoutMode, setLayoutMode] = useState<WorkLayoutMode>("list");
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "all">("all");
  const [labelFilter, setLabelFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  // Selected Work Item
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Modals & Authentication Gate State
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<WorkspaceProject | null>(
    null,
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const [membersRefreshToken, setMembersRefreshToken] = useState(0);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [sidebarPrefs, setSidebarPrefs] =
    useState<SidebarPreferences>(DEFAULT_SIDEBAR_PREFS);
  const [authStatus, setAuthStatus] = useState<
    "checking" | "authenticated" | "unauthenticated"
  >("checking");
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
        inboxApi
          .list({}, signal)
          .then((res) => setInboxUnreadCount(res.meta.counts.unread))
          .catch(() => {
            // Non-blocking
          });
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

  const handleInboxCountsChange = useCallback(
    (next: { unread: number }) => setInboxUnreadCount(next.unread),
    [],
  );

  const handleAuthChanged = useCallback(
    (next: AuthMeResponse | null) => {
      if (!next) {
        setAuthModalOpen(false);
        setAuthState(null);
        setAuthStatus("unauthenticated");
        router.replace("/login");
        return;
      }
      setAuthState(next);
      setAuthStatus("authenticated");
    },
    [router],
  );

  // Mount: verify session first; redirect to /login if unauthenticated
  useEffect(() => {
    const controller = new AbortController();

    try {
      const saved = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (saved !== null) {
        const parsed = JSON.parse(saved) as WorkspaceProject[];
        if (Array.isArray(parsed)) {
          setTimeout(() => setProjects(parsed), 0);
        }
      } else {
        const legacy = window.localStorage.getItem(LEGACY_PROJECTS_STORAGE_KEY);
        if (legacy) {
          const parsedLegacy = JSON.parse(legacy) as WorkspaceProject[];
          if (Array.isArray(parsedLegacy)) {
            const customOnly = parsedLegacy.filter(
              (p) => !LEGACY_DEFAULT_PROJECT_IDS.has(p.id),
            );
            if (customOnly.length > 0) {
              setTimeout(() => setProjects(customOnly), 0);
            }
          }
        }
      }
      const savedPrefs = window.localStorage.getItem(SIDEBAR_PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsedPrefs = normalizeSidebarPrefs(JSON.parse(savedPrefs));
        setTimeout(() => setSidebarPrefs(parsedPrefs), 0);
      }
    } catch {
      // Ignore storage errors
    }

    authApi
      .me(controller.signal)
      .then((me) => {
        if (controller.signal.aborted) return;
        setAuthState(me);
        setAuthStatus("authenticated");

        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const issueParam = params.get("issue");
          const viewParam = params.get("section") as PlaneSection | null;
          if (issueParam) {
            setSelectedKey(issueParam);
            setActiveSection("work_items");
          } else if (viewParam && viewParam in SECTION_TITLES) {
            setActiveSection(viewParam);
          }
        }

        issuesApi
          .list({}, controller.signal)
          .then((data) => {
            setIssues(data);
            setIssuesError(null);
          })
          .catch((err: unknown) => {
            if (err instanceof DOMException && err.name === "AbortError")
              return;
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
            if (err instanceof DOMException && err.name === "AbortError")
              return;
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

        inboxApi
          .list({}, controller.signal)
          .then((res) => setInboxUnreadCount(res.meta.counts.unread))
          .catch(() => {
            // Non-blocking
          });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setAuthState(null);
        setAuthStatus("unauthenticated");
        let loginPath = "/login";
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          params.delete("auth");
          const qs = params.toString();
          const target = qs
            ? `${window.location.pathname}?${qs}`
            : window.location.pathname;
          if (target !== "/issues") {
            loginPath = `/login?next=${encodeURIComponent(target)}`;
          }
        }
        router.replace(loginPath);
      });

    setUnauthorizedHandler(() => {
      setAuthState(null);
      setAuthStatus("unauthenticated");
      router.replace("/login");
    });

    return () => {
      controller.abort();
      setUnauthorizedHandler(null);
    };
  }, [router]);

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
        if (activeSection === "my_tasks" && authState?.user.id) {
          setNewAssigneeId(String(authState.user.id));
        }
        setCreateOpen(true);
        setCreateError(null);
      } else if (e.key === "[" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      } else if (e.key === "Escape") {
        if (customizeOpen) {
          // Handled inside CustomizeSidebarModal so open dropdowns dismiss first
          return;
        } else if (createProjectOpen) {
          // Handled inside CreateProjectModal so inner popovers dismiss first
          return;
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
    activeSection,
    authState?.user.id,
    customizeOpen,
    createProjectOpen,
    inviteOpen,
    createOpen,
    authModalOpen,
    commandOpen,
    selectedKey,
  ]);

  const currentUserId = authState?.user.id ?? users[0]?.id ?? null;

  const activeProject = useMemo(
    () =>
      projects.find((p) => p.id === activeProjectId) ??
      projects[0] ??
      DEFAULT_PROJECTS[0],
    [projects, activeProjectId],
  );

  const isInProjectView = PROJECT_SECTION_SET.has(activeSection);

  const { projectProgressMap, projectCountsMap } = useMemo(() => {
    const progress: Record<string, number> = {};
    const counts: Record<string, { total: number; open: number }> = {};
    for (const proj of projects) {
      const scoped = filterIssuesForProject(issues, proj);
      const total = scoped.length;
      const done = scoped.filter((i) => i.status === "done").length;
      const open = scoped.filter(
        (i) => i.status !== "done" && i.status !== "canceled",
      ).length;
      progress[proj.id] = total > 0 ? Math.round((done / total) * 100) : 0;
      counts[proj.id] = { total, open };
    }
    return { projectProgressMap: progress, projectCountsMap: counts };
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
      inbox: inboxUnreadCount,
      myTasks: currentUserId
        ? issues.filter(
            (i) =>
              i.assignee_id === currentUserId &&
              i.status !== "done" &&
              i.status !== "canceled",
          ).length
        : 0,
      reviews: issues.filter((i) => i.status === "in_review").length,
      members: users.length,
    }),
    [inboxUnreadCount, issues, currentUserId, users.length],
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

  function handleUpdateSidebarPrefs(next: SidebarPreferences) {
    setSidebarPrefs(next);
    try {
      window.localStorage.setItem(
        SIDEBAR_PREFS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage errors
    }
  }

  function handleQuickCreateProject(project: WorkspaceProject) {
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
  }

  function handleCreateProject(project: WorkspaceProject) {
    handleQuickCreateProject(project);
    if (activeSection !== "projects" && activeSection !== "team_projects") {
      setActiveSection("work_items");
      setLabelFilter("");
      setStatusFilter("all");
      handleCloseDetail();
    }
  }

  function handleUpdateProject(updated: WorkspaceProject) {
    setProjects((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      try {
        window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleDeleteProject(projectId: string) {
    const remaining = projects.filter((p) => p.id !== projectId);
    setProjects(remaining);
    try {
      window.localStorage.setItem(
        PROJECTS_STORAGE_KEY,
        JSON.stringify(remaining),
      );
    } catch {
      // Ignore storage errors
    }
    if (activeProjectId === projectId) {
      setActiveProjectId(remaining[0]?.id ?? DEFAULT_PROJECTS[0].id);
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
        reporter_id: currentUserId ?? undefined,
      });
      setNewTitle("");
      setNewDescription("");
      setNewStatus("todo");
      setNewPriority("medium");
      setNewAssigneeId("");
      setCreateOpen(false);
      await loadIssues(undefined, true);
      if (activeSection !== "my_tasks") {
        setActiveSection("work_items");
        handleSelectIssue(created.key);
      }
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
    !selectedKey && activeSection === "work_items";
  const hasActiveFilters =
    statusFilter !== "all" || labelFilter !== "" || searchQuery.trim() !== "";

  if (authStatus !== "authenticated") {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[var(--plane-canvas)] text-[var(--plane-text)]">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)]">
            <NexusLogo className="h-6 w-6 text-[var(--plane-accent)]" />
          </div>
          <div className="flex items-center gap-2 text-sm text-[var(--plane-text-secondary)]">
            <SpinnerIcon className="h-4 w-4 text-[var(--plane-accent)]" />
            <span>
              {authStatus === "checking"
                ? "Verifying your session..."
                : "Redirecting to sign in..."}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Linear-Style Workspace & Team Sidebar */}
      <WorkspaceSidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileRailOpen}
        activeSection={activeSection}
        prefs={sidebarPrefs}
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
          handleCloseDetail();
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
        onOpenCustomizeSidebar={() => {
          setCustomizeOpen(true);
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
        <WorkspaceNavbar
          activeSection={activeSection}
          activeProject={activeProject}
          isInProjectView={isInProjectView}
          showWorkItemControls={showWorkItemControls}
          filteredCount={filteredIssues.length}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          labelFilter={labelFilter}
          workspaceLabels={workspaceLabels}
          layoutMode={layoutMode}
          theme={theme}
          refreshing={issuesLoading}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onOpenMobileMenu={() => setMobileRailOpen(true)}
          onSelectSection={(section) => {
            setActiveSection(section);
            if (section !== "work_items") {
              handleCloseDetail();
            }
          }}
          onSearchChange={setSearchQuery}
          onStatusFilterChange={setStatusFilter}
          onLabelFilterChange={setLabelFilter}
          onLayoutModeChange={(mode) => {
            setLayoutMode(mode);
            if (mode !== "list") {
              handleCloseDetail();
            }
          }}
          onToggleTheme={toggleTheme}
          onRefresh={() => void loadIssues(undefined, false)}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenCreate={() => {
            setCreateOpen(true);
            setCreateError(null);
          }}
        />

        {/* Main Content or Full-Viewport Issue Detail */}
        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {selectedKey ? (
            <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
              <IssueDetailPanel
                issueKey={selectedKey}
                backLabel={SECTION_TITLES[activeSection]}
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
          ) : (
            <section className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[var(--plane-canvas)]">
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
                currentUserId={currentUserId}
                workspaceName={
                  authState?.workspaces[0]?.name ?? "Nexus Engineering"
                }
                apiOnline={!issuesError}
                issues={issues}
                users={users}
                projects={projects}
                projectProgressMap={projectProgressMap}
                onSelectIssue={handleSelectIssue}
                onSelectProject={(projectId) => {
                  setActiveProjectId(projectId);
                  setLabelFilter("");
                  setStatusFilter("all");
                  setActiveSection("work_items");
                  handleCloseDetail();
                }}
                onOpenCreate={() => {
                  setCreateOpen(true);
                  setCreateError(null);
                }}
                onOpenCreateProject={() => setCreateProjectOpen(true)}
                onJumpToStatus={(status) => {
                  setStatusFilter(status);
                  setActiveSection("work_items");
                  setLayoutMode("list");
                }}
                onOpenWorkItems={() => setActiveSection("work_items")}
                onOpenBoard={() => {
                  setActiveSection("work_items");
                  setLayoutMode("board");
                  handleCloseDetail();
                }}
                onOpenMyTasks={() => {
                  setActiveSection("my_tasks");
                  setStatusFilter("all");
                  handleCloseDetail();
                }}
                onOpenInbox={() => {
                  setActiveSection("inbox");
                  handleCloseDetail();
                }}
                onOpenReviews={() => {
                  setActiveSection("reviews");
                  handleCloseDetail();
                }}
                onOpenDocuments={() => {
                  setActiveSection("pages");
                  handleCloseDetail();
                }}
                onOpenAgent={() => {
                  setActiveSection("agent");
                  handleCloseDetail();
                }}
                onOpenMembers={() => {
                  setActiveSection("members");
                  handleCloseDetail();
                }}
                onOpenSettings={() => {
                  setActiveSection("settings");
                  handleCloseDetail();
                }}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "team_home" ? (
              <TeamHomeView
                teamName={authState?.user.name ?? "Mao Seavik"}
                users={users}
                onOpenDocuments={() => {
                  setActiveSection("pages");
                  handleCloseDetail();
                }}
                onOpenAutomations={() => {
                  setActiveSection("automations");
                  handleCloseDetail();
                }}
                onOpenAgent={() => {
                  setActiveSection("agent");
                  handleCloseDetail();
                }}
                onOpenIssues={() => {
                  setActiveSection("work_items");
                  handleCloseDetail();
                }}
                onOpenProjects={() => {
                  setActiveSection("projects");
                  handleCloseDetail();
                }}
                onOpenMembers={() => {
                  setActiveSection("members");
                  handleCloseDetail();
                }}
                onOpenTeams={() => {
                  setActiveSection("teams");
                  handleCloseDetail();
                }}
                onOpenCreateIssue={() => {
                  setCreateOpen(true);
                  setCreateError(null);
                }}
              />
            ) : activeSection === "inbox" ? (
              <InboxView
                users={users}
                workspaceLabels={workspaceLabels}
                currentUserId={currentUserId}
                currentUserName={authState?.user.name ?? null}
                onSelectIssue={handleSelectIssue}
                onOpenCreate={() => {
                  setCreateOpen(true);
                  setCreateError(null);
                }}
                onOpenWorkItems={() => setActiveSection("work_items")}
                onMutated={() => loadIssues(undefined, true)}
                onCountsChange={handleInboxCountsChange}
              />
            ) : activeSection === "my_tasks" ? (
              <MyIssuesView
                issues={issues}
                currentUserId={currentUserId}
                onSelectIssue={handleSelectIssue}
                onCreateIssue={(defaults) => {
                  setNewStatus(defaults?.status ?? "todo");
                  setNewAssigneeId(
                    defaults?.assignToMe && currentUserId !== null
                      ? String(currentUserId)
                      : "",
                  );
                  setCreateError(null);
                  setCreateOpen(true);
                }}
                onOpenAllIssues={() => {
                  setActiveSection("work_items");
                  setStatusFilter("all");
                }}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "reviews" ? (
              <ReviewsView
                issues={issues}
                users={users}
                currentUserId={currentUserId}
                currentUserName={authState?.user.name ?? null}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "agent" ? (
              <AgentView
                userName={authState?.user.name ?? null}
                currentUserId={currentUserId}
                issues={issues}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "projects" ||
              activeSection === "team_projects" ? (
              <ProjectsView
                key={activeSection}
                scope={activeSection === "team_projects" ? "team" : "workspace"}
                teamName={authState?.user.name ?? "Mao Seavik"}
                projects={projects}
                users={users}
                projectProgressMap={projectProgressMap}
                projectCountsMap={projectCountsMap}
                onSelectProject={(projectId) => {
                  setActiveProjectId(projectId);
                  setLabelFilter("");
                  setStatusFilter("all");
                  setActiveSection("work_items");
                  handleCloseDetail();
                }}
                onOpenCreateProject={() => {
                  setEditingProject(null);
                  setCreateProjectOpen(true);
                }}
                onQuickCreateProject={handleQuickCreateProject}
                onEditProject={(project) => {
                  setEditingProject(project);
                  setCreateProjectOpen(true);
                }}
                onDeleteProject={handleDeleteProject}
                onOpenViews={() => {
                  setActiveSection(
                    activeSection === "team_projects" ? "team_views" : "views",
                  );
                  handleCloseDetail();
                }}
              />
            ) : activeSection === "automations" ? (
              <AutomationsView
                workspaceName={
                  authState?.workspaces[0]?.name ?? "Nexus Engineering"
                }
                issues={issues}
                workspaceLabels={workspaceLabels}
                currentUserId={currentUserId}
                onSelectIssue={handleSelectIssue}
                onMutated={() => loadIssues(undefined, true)}
              />
            ) : activeSection === "teams" ? (
              <TeamsView
                workspaceName={
                  authState?.workspaces[0]?.name ?? "Nexus Engineering"
                }
                teamName={authState?.user.name ?? "Mao Seavik"}
                users={users}
                currentUserId={currentUserId}
                issues={issues}
                projects={projects}
                workspaceLabels={workspaceLabels}
                onSelectIssue={handleSelectIssue}
                onOpenIssues={() => setActiveSection("work_items")}
                onOpenProjects={() => setActiveSection("projects")}
                onOpenMembers={() => setActiveSection("members")}
              />
            ) : activeSection === "members" ? (
              <MembersView
                authState={authState}
                users={users}
                issues={issues}
                refreshToken={membersRefreshToken}
                onOpenInvitePeople={() => setInviteOpen(true)}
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
            ) : activeSection === "views" || activeSection === "team_views" ? (
              <ViewsWorkspaceView
                key={activeSection}
                scope={activeSection === "team_views" ? "team" : "workspace"}
                teamName={authState?.user.name ?? "Mao Seavik"}
                workspaceName={
                  authState?.workspaces[0]?.name ?? "Nexus Engineering"
                }
                currentUserName={authState?.user.name ?? null}
                issues={issues}
                projects={projects}
                projectProgressMap={projectProgressMap}
                users={users}
                workspaceLabels={workspaceLabels}
                currentUserId={currentUserId}
                onSelectIssue={handleSelectIssue}
                onSelectProject={(projectId) => {
                  setActiveProjectId(projectId);
                  setLabelFilter("");
                  setStatusFilter("all");
                  setActiveSection("work_items");
                  handleCloseDetail();
                }}
                onCreateIssue={(defaults) => {
                  setNewStatus(defaults?.status ?? "todo");
                  setNewAssigneeId(
                    defaults?.assignToMe && currentUserId !== null
                      ? String(currentUserId)
                      : "",
                  );
                  setCreateError(null);
                  setCreateOpen(true);
                }}
                onApplyPreset={(preset) => {
                  setStatusFilter(preset.status ?? "all");
                  setLabelFilter(preset.labelId ?? "");
                  setSearchQuery(preset.search ?? "");
                  setActiveSection("work_items");
                  setLayoutMode(preset.layout ?? "list");
                  handleCloseDetail();
                }}
              />
            ) : activeSection === "pages" ? (
              <DocumentsView
                userName={authState?.user.name ?? null}
                issues={issues}
                onSelectIssue={handleSelectIssue}
              />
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
                onAuthChanged={handleAuthChanged}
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

      {/* Create / Edit Project Modal */}
      <CreateProjectModal
        open={createProjectOpen}
        workspaceName={authState?.workspaces[0]?.name ?? "Nexus Engineering"}
        workspaceLabels={workspaceLabels}
        users={users}
        existingKeys={projects.map((p) => p.key)}
        initialProject={editingProject}
        onClose={() => {
          setCreateProjectOpen(false);
          setEditingProject(null);
        }}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
      />

      {/* Invite People Modal */}
      <InvitePeopleModal
        open={inviteOpen}
        authState={authState}
        onClose={() => {
          setInviteOpen(false);
          setMembersRefreshToken((prev) => prev + 1);
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Customize Sidebar Modal */}
      <CustomizeSidebarModal
        open={customizeOpen}
        prefs={sidebarPrefs}
        onChange={handleUpdateSidebarPrefs}
        onClose={() => setCustomizeOpen(false)}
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
