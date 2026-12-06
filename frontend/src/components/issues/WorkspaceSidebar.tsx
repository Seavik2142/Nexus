"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ComposeIcon,
  HomeIcon,
  IntakeIcon,
  MoonIcon,
  PlusIcon,
  ProjectProgressPie,
  SearchIcon,
  SettingsIcon,
  SidebarPanelIcon,
  SunIcon,
  UserPlusIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import {
  ProjectIcon,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { API_BASE_URL } from "@/lib/api";
import { getInitials } from "@/lib/issue-meta";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type { AuthMeResponse } from "@/types/auth";

export type PlaneSection =
  | "home"
  | "inbox"
  | "my_tasks"
  | "members"
  | "work_items"
  | "cycles"
  | "modules"
  | "views"
  | "pages"
  | "analytics"
  | "settings";

export const APP_VERSION = "v0.1.0";

interface WorkspaceSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeSection: PlaneSection;
  projects: WorkspaceProject[];
  activeProjectId: string;
  projectProgressMap: Record<string, number>;
  authState: AuthMeResponse | null;
  apiOnline: boolean;
  theme: PlaneTheme;
  counts: {
    inbox: number;
    myTasks: number;
    members: number;
  };
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onCloseMobile: () => void;
  onSelectSection: (section: PlaneSection) => void;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
  onOpenCreateWorkItem: () => void;
  onOpenInvitePeople: () => void;
  onOpenCommand: () => void;
  onOpenAuth: () => void;
}

const PROJECT_SECTIONS: Set<PlaneSection> = new Set([
  "work_items",
  "cycles",
  "modules",
  "views",
  "pages",
  "analytics",
]);

export function WorkspaceSidebar({
  collapsed,
  mobileOpen,
  activeSection,
  projects,
  activeProjectId,
  projectProgressMap,
  authState,
  apiOnline,
  theme,
  counts,
  onToggleCollapse,
  onToggleTheme,
  onCloseMobile,
  onSelectSection,
  onSelectProject,
  onOpenCreateProject,
  onOpenCreateWorkItem,
  onOpenInvitePeople,
  onOpenCommand,
  onOpenAuth,
}: WorkspaceSidebarProps) {
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const workspaceName = authState?.workspaces[0]?.name ?? "Nexus Engineering";
  const userName = authState?.user.name ?? "Nexus Admin";
  const userInitials = getInitials(userName);
  const isInProjectView = PROJECT_SECTIONS.has(activeSection);

  useEffect(() => {
    if (!workspaceMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setWorkspaceMenuOpen(false);
      }
    }
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, [workspaceMenuOpen]);

  const primaryNav: Array<{
    id: PlaneSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    pillBadge?: boolean;
  }> = [
    {
      id: "home",
      label: "Home",
      icon: <HomeIcon className="h-[17px] w-[17px] shrink-0" />,
    },
    {
      id: "inbox",
      label: "Inbox",
      icon: <IntakeIcon className="h-[17px] w-[17px] shrink-0" />,
      badge: counts.inbox,
      pillBadge: true,
    },
    {
      id: "my_tasks",
      label: "My tasks",
      icon: <CheckCircleIcon className="h-[17px] w-[17px] shrink-0" />,
      badge: counts.myTasks,
    },
    {
      id: "members",
      label: "Members",
      icon: <UsersGroupIcon className="h-[17px] w-[17px] shrink-0" />,
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-30 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        aria-label="Workspace sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-[var(--plane-border)] bg-[var(--plane-sidebar)] transition-[width,transform] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-[260px] lg:w-[68px]" : "w-[260px]"}`}
      >
        {/* Top Row: Workspace Switcher (left) + Search & User Initials Avatar (right) */}
        <div
          ref={menuRef}
          className={`relative flex h-[54px] shrink-0 items-center ${
            collapsed ? "justify-center px-2.5" : "justify-between gap-2 px-3.5"
          }`}
        >
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={() => setWorkspaceMenuOpen((prev) => !prev)}
                aria-expanded={workspaceMenuOpen}
                aria-haspopup="menu"
                className="group flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-[var(--plane-hover)]"
              >
                <span className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
                  {workspaceName}
                </span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--plane-text-muted)] transition-transform duration-150 group-hover:text-[var(--plane-text)] ${
                    workspaceMenuOpen ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenCommand}
                  title="Search & commands (⌘K)"
                  aria-label="Search workspace"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <SearchIcon className="h-[17px] w-[17px]" />
                </button>

                <button
                  type="button"
                  onClick={onOpenAuth}
                  title={
                    authState
                      ? `${authState.user.name} · Account & sessions`
                      : "Sign in & manage sessions"
                  }
                  aria-label="Account and sessions"
                  className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[11.5px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border)] transition hover:ring-[var(--plane-border-strong)]"
                >
                  {userInitials}
                  {authState && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[var(--plane-sidebar)]"
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:hidden"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar ([)"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[12px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border)] transition hover:ring-[var(--plane-accent)]"
            >
              {userInitials}
            </button>
          )}

          {/* Workspace Switcher Dropdown Popover */}
          {workspaceMenuOpen && !collapsed && (
            <div
              role="menu"
              className="animate-modal-in absolute top-[50px] left-3 right-3 z-50 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-2xl"
            >
              <div className="border-b border-[var(--plane-border)] px-2.5 py-2">
                <p className="truncate text-xs font-semibold text-[var(--plane-text)]">
                  {workspaceName}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--plane-text-muted)]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      apiOnline ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  {apiOnline ? "Connected to Laravel API" : "API Offline"}
                </p>
              </div>

              <div className="space-y-0.5 py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onOpenCreateWorkItem();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <ComposeIcon className="h-3.5 w-3.5" />
                    New work item
                  </span>
                  <kbd className="font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                    C
                  </kbd>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onToggleTheme();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  {theme === "dark" ? (
                    <SunIcon className="h-3.5 w-3.5" />
                  ) : (
                    <MoonIcon className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {theme === "dark"
                      ? "Switch to Light mode"
                      : "Switch to Dark mode"}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onToggleCollapse();
                  }}
                  className="hidden w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:flex"
                >
                  <span className="inline-flex items-center gap-2">
                    <SidebarPanelIcon className="h-3.5 w-3.5" />
                    Collapse sidebar
                  </span>
                  <kbd className="font-mono text-[10.5px] text-[var(--plane-text-muted)]">
                    [
                  </kbd>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <UsersGroupIcon className="h-3.5 w-3.5" />
                  <span>Workspaces &amp; sessions</span>
                </button>

                <Link
                  href="/"
                  role="menuitem"
                  onClick={() => setWorkspaceMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <HomeIcon className="h-3.5 w-3.5" />
                  <span>Product Home</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Primary Nav + Projects */}
        <nav
          aria-label="Main workspace navigation"
          className={`min-h-0 flex-1 overflow-y-auto pt-2 pb-4 ${
            collapsed ? "space-y-3 px-2.5" : "space-y-6 px-3"
          }`}
        >
          {/* Collapsed quick search trigger */}
          {collapsed && (
            <button
              type="button"
              onClick={onOpenCommand}
              title="Search & commands (⌘K)"
              aria-label="Search workspace"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <SearchIcon className="h-4 w-4" />
            </button>
          )}

          {/* Primary 4 Items: Home, Inbox, My tasks, Members */}
          <div className="space-y-1">
            {primaryNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex w-full items-center rounded-lg transition duration-150 ${
                    collapsed
                      ? "h-9 justify-center px-0"
                      : "h-9 gap-3 px-2.5 text-left"
                  } ${
                    active
                      ? "bg-[var(--plane-elevated)] font-semibold text-[var(--plane-text)]"
                      : "font-medium text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <span
                    className={
                      active
                        ? "text-[var(--plane-text)]"
                        : "text-[var(--plane-text-muted)] transition group-hover:text-[var(--plane-text)]"
                    }
                  >
                    {item.icon}
                  </span>

                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                        {item.label}
                      </span>

                      {typeof item.badge === "number" &&
                        item.badge > 0 &&
                        (item.pillBadge ? (
                          <span className="inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full bg-[#111827] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-white dark:bg-[#F4F6F9] dark:text-[#111317]">
                            {item.badge}
                          </span>
                        ) : (
                          <span className="pr-0.5 font-mono text-[12px] font-medium tabular-nums text-[var(--plane-text-muted)]">
                            {item.badge}
                          </span>
                        ))}
                    </>
                  )}

                  {collapsed &&
                    item.pillBadge &&
                    typeof item.badge === "number" &&
                    item.badge > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#111827] dark:bg-[#F4F6F9]"
                      />
                    )}
                </button>
              );
            })}
          </div>

          {/* Projects Section: Projects ⌄  + */}
          {!collapsed ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-2.5">
                <button
                  type="button"
                  onClick={() => setProjectsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 py-1 text-[13px] font-semibold tracking-[-0.01em] text-[var(--plane-text)] transition hover:opacity-85"
                >
                  <span>Projects</span>
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 text-[var(--plane-text-muted)] transition-transform duration-200 ${
                      projectsOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={onOpenCreateProject}
                  title="Create new project"
                  aria-label="Create new project"
                  className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="collapsible-grid" data-open={projectsOpen}>
                <div className="collapsible-inner space-y-1 pt-0.5">
                  {projects.map((project) => {
                    const active =
                      isInProjectView && activeProjectId === project.id;
                    const progressPct = projectProgressMap[project.id] ?? 0;

                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => onSelectProject(project.id)}
                        title={`${project.name} (${project.key}) · ${progressPct}% completed`}
                        className={`group flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left transition duration-150 ${
                          active
                            ? "bg-[var(--plane-elevated)] font-semibold text-[var(--plane-text)]"
                            : "font-medium text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        <span
                          className={
                            active
                              ? "text-[var(--plane-text)]"
                              : "text-[var(--plane-text-muted)] transition group-hover:text-[var(--plane-text)]"
                          }
                        >
                          <ProjectIcon
                            icon={project.icon}
                            className="h-[17px] w-[17px] shrink-0"
                          />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                          {project.name}
                        </span>
                        <ProjectProgressPie
                          percent={progressPct}
                          className={`h-4 w-4 shrink-0 transition ${
                            active
                              ? "text-[var(--plane-text-secondary)]"
                              : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text-secondary)]"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1 border-t border-[var(--plane-border)] pt-2.5">
              {projects.map((project) => {
                const active =
                  isInProjectView && activeProjectId === project.id;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    title={`${project.name} (${project.key})`}
                    aria-label={project.name}
                    className={`flex h-9 w-full items-center justify-center rounded-lg transition ${
                      active
                        ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                        : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <ProjectIcon icon={project.icon} className="h-4 w-4" />
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenCreateProject}
                title="Create project"
                aria-label="Create project"
                className="flex h-9 w-full items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </nav>

        {/* Bottom Dock: Invite people, Settings, Version Footer */}
        <div
          className={`shrink-0 pt-2 pb-4 ${
            collapsed ? "space-y-1 px-2.5" : "space-y-1 px-3"
          }`}
        >
          <button
            type="button"
            onClick={onOpenInvitePeople}
            title={collapsed ? "Invite people" : undefined}
            className={`group flex w-full items-center rounded-lg font-medium text-[var(--plane-text-secondary)] transition duration-150 hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] ${
              collapsed
                ? "h-9 justify-center px-0"
                : "h-9 gap-3 px-2.5 text-left"
            }`}
          >
            <UserPlusIcon className="h-[17px] w-[17px] shrink-0 text-[var(--plane-text-muted)] transition group-hover:text-[var(--plane-text)]" />
            {!collapsed && (
              <span className="truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                Invite people
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("settings")}
            title={collapsed ? "Settings" : undefined}
            className={`group flex w-full items-center rounded-lg transition duration-150 ${
              collapsed
                ? "h-9 justify-center px-0"
                : "h-9 gap-3 px-2.5 text-left"
            } ${
              activeSection === "settings"
                ? "bg-[var(--plane-elevated)] font-semibold text-[var(--plane-text)]"
                : "font-medium text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <SettingsIcon
              className={`h-[17px] w-[17px] shrink-0 transition ${
                activeSection === "settings"
                  ? "text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]"
              }`}
            />
            {!collapsed && (
              <span className="truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                Settings
              </span>
            )}
          </button>

          {!collapsed ? (
            <div className="flex items-center justify-center pt-3">
              <span
                title={`Nexus ${APP_VERSION} · API: ${API_BASE_URL} (${apiOnline ? "Online" : "Offline"})`}
                className="font-mono text-[12px] tracking-[0.01em] text-[var(--plane-text-muted)]"
              >
                {APP_VERSION}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleTheme}
              title={
                theme === "dark"
                  ? "Switch to Light mode"
                  : "Switch to Dark mode"
              }
              aria-label="Toggle color theme"
              className="flex h-9 w-full items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              {theme === "dark" ? (
                <SunIcon className="h-4 w-4" />
              ) : (
                <MoonIcon className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
