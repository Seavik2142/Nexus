"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  AutomationsIcon,
  ChevronDownIcon,
  ComposeIcon,
  CubeIcon,
  CustomizeIcon,
  FocusTargetIcon,
  HomeIcon,
  IntakeIcon,
  IssuesStackIcon,
  LayersIcon,
  MoonIcon,
  MoreDotsIcon,
  PageDocIcon,
  PullRequestIcon,
  SearchIcon,
  SettingsIcon,
  SidebarPanelIcon,
  SunIcon,
  TeamSquareIcon,
  UserPlusIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import type {
  PersonalSidebarItemId,
  SidebarPreferences,
  WorkspaceSidebarItemId,
} from "@/components/workspace/SidebarFeatureViews";
import { getInitials } from "@/lib/issue-meta";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type { AuthMeResponse } from "@/types/auth";

export type PlaneSection =
  | "home"
  | "team_home"
  | "inbox"
  | "my_tasks"
  | "reviews"
  | "pages"
  | "agent"
  | "projects"
  | "team_projects"
  | "work_items"
  | "cycles"
  | "modules"
  | "views"
  | "team_views"
  | "automations"
  | "analytics"
  | "members"
  | "teams"
  | "settings";

export const APP_VERSION = "v0.1.0";

interface WorkspaceSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeSection: PlaneSection;
  prefs: SidebarPreferences;
  authState: AuthMeResponse | null;
  apiOnline: boolean;
  theme: PlaneTheme;
  counts: {
    inbox: number;
    myTasks: number;
    reviews: number;
    members: number;
  };
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onCloseMobile: () => void;
  onSelectSection: (section: PlaneSection) => void;
  onOpenCreateWorkItem: () => void;
  onOpenInvitePeople: () => void;
  onOpenCustomizeSidebar: () => void;
  onOpenCommand: () => void;
  onOpenAuth: () => void;
}

export function WorkspaceSidebar({
  collapsed,
  mobileOpen,
  activeSection,
  prefs,
  authState,
  apiOnline,
  theme,
  counts,
  onToggleCollapse,
  onToggleTheme,
  onCloseMobile,
  onSelectSection,
  onOpenCreateWorkItem,
  onOpenInvitePeople,
  onOpenCustomizeSidebar,
  onOpenCommand,
  onOpenAuth,
}: WorkspaceSidebarProps) {
  const [workspaceGroupOpen, setWorkspaceGroupOpen] = useState(true);
  const [teamsGroupOpen, setTeamsGroupOpen] = useState(true);
  const [primaryTeamOpen, setPrimaryTeamOpen] = useState(true);
  const [activeNavScope, setActiveNavScope] = useState<"workspace" | "team">(
    "workspace",
  );
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const workspaceName = authState?.workspaces[0]?.name ?? "Nexus Engineering";
  const workspaceRole = authState?.workspaces[0]?.role ?? null;
  const userName = authState?.user.name ?? "Mao Seavik";
  const userInitials = getInitials(userName);

  useEffect(() => {
    if (!workspaceMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setWorkspaceMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setWorkspaceMenuOpen(false);
    }
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [workspaceMenuOpen]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMoreMenuOpen(false);
    }
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [moreMenuOpen]);

  type SidebarNavItem = {
    id: PlaneSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    visible: boolean;
  };

  const personalMetaMap: Record<
    PersonalSidebarItemId,
    Omit<SidebarNavItem, "visible">
  > = {
    inbox: {
      id: "inbox",
      label: "Inbox",
      icon: <IntakeIcon className="h-[16px] w-[16px] shrink-0" />,
      badge: counts.inbox,
    },
    my_tasks: {
      id: "my_tasks",
      label: "My issues",
      icon: <FocusTargetIcon className="h-[16px] w-[16px] shrink-0" />,
      badge: counts.myTasks,
    },
    reviews: {
      id: "reviews",
      label: "Reviews",
      icon: <PullRequestIcon className="h-[16px] w-[16px] shrink-0" />,
      badge: counts.reviews,
    },
    pages: {
      id: "pages",
      label: "Documents",
      icon: <PageDocIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    agent: {
      id: "agent",
      label: "Agent",
      icon: <AgentPlaneIcon className="h-[16px] w-[16px] shrink-0" />,
    },
  };

  const personalItems: SidebarNavItem[] = prefs.personalOrder
    .map((id) => {
      const base = personalMetaMap[id];
      const rule = prefs.visibility[id];
      const hasBadge = typeof base.badge === "number" && base.badge > 0;
      const visible =
        rule === "always" || (rule === "badged" && hasBadge);
      return { ...base, visible };
    })
    .filter((item) => item.visible);

  const workspaceMetaMap: Record<
    WorkspaceSidebarItemId,
    Omit<SidebarNavItem, "visible">
  > = {
    home: {
      id: "home",
      label: "Home",
      icon: <HomeIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    projects: {
      id: "projects",
      label: "Projects",
      icon: <CubeIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    views: {
      id: "views",
      label: "Views",
      icon: <LayersIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    automations: {
      id: "automations",
      label: "Automations",
      icon: <AutomationsIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    members: {
      id: "members",
      label: "Members",
      icon: <UsersGroupIcon className="h-[16px] w-[16px] shrink-0" />,
    },
    teams: {
      id: "teams",
      label: "Teams",
      icon: <TeamSquareIcon className="h-[16px] w-[16px] shrink-0" />,
    },
  };

  const allWorkspaceOrdered: SidebarNavItem[] = prefs.workspaceOrder.map(
    (id) => ({
      ...workspaceMetaMap[id],
      visible: prefs.visibility[id] !== "hidden",
    }),
  );
  const workspaceItems = allWorkspaceOrdered.filter((item) => item.visible);
  const overflowWorkspaceItems = allWorkspaceOrdered.filter(
    (item) => !item.visible,
  );

  const teamItems: Array<{
    id: PlaneSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "team_home",
      label: "Home",
      icon: <HomeIcon className="h-[15px] w-[15px] shrink-0" />,
    },
    {
      id: "work_items",
      label: "Issues",
      icon: <IssuesStackIcon className="h-[15px] w-[15px] shrink-0" />,
    },
    {
      id: "team_projects",
      label: "Projects",
      icon: <CubeIcon className="h-[15px] w-[15px] shrink-0" />,
    },
    {
      id: "team_views",
      label: "Views",
      icon: <LayersIcon className="h-[15px] w-[15px] shrink-0" />,
    },
  ];

  const isMoreActive =
    moreMenuOpen ||
    overflowWorkspaceItems.some((item) => activeSection === item.id);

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
        } ${collapsed ? "w-[256px] lg:w-[64px]" : "w-[256px]"}`}
      >
        {/* Top Row: Workspace Switcher (left) + Search & User Avatar (right) */}
        <div
          ref={menuRef}
          className={`relative flex h-[54px] shrink-0 items-center ${
            collapsed ? "justify-center px-2" : "justify-between gap-2 px-3"
          }`}
        >
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={() => setWorkspaceMenuOpen((prev) => !prev)}
                aria-expanded={workspaceMenuOpen}
                aria-haspopup="menu"
                className={`group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                  workspaceMenuOpen
                    ? "bg-[var(--plane-elevated)]"
                    : "hover:bg-[var(--plane-hover)]"
                }`}
              >
                <span className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
                  {workspaceName}
                </span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--plane-text-muted)] transition-transform duration-150 group-hover:text-[var(--plane-text)] ${
                    workspaceMenuOpen
                      ? "rotate-180 text-[var(--plane-text)]"
                      : "rotate-0"
                  }`}
                />
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenCommand}
                  title="Search & commands (⌘K)"
                  aria-label="Search workspace"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <SearchIcon className="h-[16px] w-[16px]" />
                </button>

                <button
                  type="button"
                  onClick={onOpenAuth}
                  title={`${userName} · Account & sessions`}
                  aria-label="Account and sessions"
                  className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[11px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border)] transition hover:ring-[var(--plane-border-strong)]"
                >
                  {userInitials}
                  {authState && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[var(--plane-sidebar)]"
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
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[11.5px] font-semibold text-[var(--plane-text)] ring-1 ring-[var(--plane-border)] transition hover:ring-[var(--plane-accent)]"
            >
              {userInitials}
            </button>
          )}

          {/* Workspace Switcher Dropdown Popover */}
          {workspaceMenuOpen && !collapsed && (
            <div
              role="menu"
              className="animate-modal-in absolute top-[52px] left-2.5 z-50 w-[240px] overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#3F76FF] to-[#2758D8] text-[12px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                  {getInitials(workspaceName).slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold leading-tight text-[var(--plane-text)]">
                    {workspaceName}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] leading-tight text-[var(--plane-text-muted)]">
                    {apiOnline ? (
                      <>
                        <span className="capitalize">
                          {workspaceRole ?? "Workspace"}
                        </span>
                        <span>·</span>
                        <span>
                          {counts.members}{" "}
                          {counts.members === 1 ? "member" : "members"}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        <span className="text-amber-500">Reconnecting...</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="my-1 border-t border-[var(--plane-border)]" />

              <div className="space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onSelectSection("settings");
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <SettingsIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                  <span>Workspace settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onOpenInvitePeople();
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <UserPlusIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                  <span>Invite &amp; manage people</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <UsersGroupIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                  <span>Switch workspace &amp; account</span>
                </button>
              </div>

              <div className="my-1 border-t border-[var(--plane-border)]" />

              <div className="space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onOpenCreateWorkItem();
                  }}
                  className="group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <ComposeIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                    <span>New work item</span>
                  </span>
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--plane-text-muted)]">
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
                  className="group flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {theme === "dark" ? (
                      <SunIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                    ) : (
                      <MoonIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                    )}
                    <span>Appearance</span>
                  </span>
                  <span className="rounded-md bg-[var(--plane-elevated)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--plane-text-muted)]">
                    {theme === "dark" ? "Dark" : "Light"}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onToggleCollapse();
                  }}
                  className="group hidden w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:flex"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <SidebarPanelIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                    <span>Collapse sidebar</span>
                  </span>
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--plane-text-muted)]">
                    [
                  </kbd>
                </button>
              </div>

              <div className="my-1 border-t border-[var(--plane-border)]" />

              <Link
                href="/"
                role="menuitem"
                onClick={() => setWorkspaceMenuOpen(false)}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <HomeIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                <span>Product Home</span>
              </Link>
            </div>
          )}
        </div>

        {/* Main Scrollable Navigation */}
        <nav
          aria-label="Primary sidebar navigation"
          className={`min-h-0 flex-1 overflow-y-auto pt-1 pb-4 ${
            collapsed ? "space-y-3 px-2" : "space-y-5 px-2.5"
          }`}
        >
          {/* Section 1: Personal Stack (Inbox, My issues, Reviews, Documents, Agent) */}
          <div className="space-y-0.5">
            {personalItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex w-full items-center rounded-lg transition duration-150 ${
                    collapsed
                      ? "h-8 justify-center px-0"
                      : "h-[34px] gap-2.5 px-2.5 text-left"
                  } ${
                    active
                      ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                      : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                      {prefs.badgeStyle !== "none" &&
                        typeof item.badge === "number" &&
                        item.badge > 0 &&
                        (prefs.badgeStyle === "dot" ? (
                          <span
                            aria-label={`${item.badge} unread`}
                            className="mr-1 size-1.5 shrink-0 rounded-full bg-[var(--plane-accent)]"
                          />
                        ) : (
                          <span className="pr-0.5 font-mono text-[12px] font-normal tabular-nums text-[var(--plane-text-muted)]">
                            {item.badge}
                          </span>
                        ))}
                    </>
                  )}

                  {collapsed &&
                    prefs.badgeStyle !== "none" &&
                    typeof item.badge === "number" &&
                    item.badge > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-[var(--plane-accent)]"
                      />
                    )}
                </button>
              );
            })}
          </div>

          {/* Section 2: Workspace Group (Home, Projects, Views, Automations, ••• More) */}
          {!collapsed ? (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setWorkspaceGroupOpen((prev) => !prev)}
                className="group flex w-full items-center gap-1 rounded-md px-2.5 py-1 text-left text-[12px] font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text-secondary)]"
              >
                <span>Workspace</span>
                <ChevronDownIcon
                  className={`h-3 w-3 transition-transform duration-150 ${
                    workspaceGroupOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              {workspaceGroupOpen && (
                <div className="space-y-0.5">
                  {workspaceItems.map((item) => {
                    const active =
                      activeSection === item.id &&
                      activeNavScope === "workspace";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveNavScope("workspace");
                          onSelectSection(item.id);
                        }}
                        className={`group flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition duration-150 ${
                          active
                            ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                            : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                        <span className="min-w-0 flex-1 truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}

                  {/* ••• More Button + Floating Popover (Members, Teams, Customize sidebar...) */}
                  <div ref={moreRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen((prev) => !prev)}
                      aria-expanded={moreMenuOpen}
                      aria-haspopup="menu"
                      className={`group flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition duration-150 ${
                        isMoreActive
                          ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                          : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      <MoreDotsIcon
                        className={`h-[16px] w-[16px] shrink-0 transition ${
                          isMoreActive
                            ? "text-[var(--plane-text)]"
                            : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]"
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[13.5px] leading-5 tracking-[-0.008em]">
                        More
                      </span>
                    </button>

                    {moreMenuOpen && (
                      <div
                        role="menu"
                        className="animate-modal-in absolute top-[38px] left-0 z-50 w-[212px] overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
                      >
                        {overflowWorkspaceItems.length > 0 && (
                          <>
                            <div className="space-y-0.5">
                              {overflowWorkspaceItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMoreMenuOpen(false);
                                    onSelectSection(item.id);
                                  }}
                                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                                    activeSection === item.id
                                      ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                                      : "text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                                  }`}
                                >
                                  <span className="text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]">
                                    {item.icon}
                                  </span>
                                  <span>{item.label}</span>
                                </button>
                              ))}
                            </div>
                            <div className="my-1.5 border-t border-[var(--plane-border)]" />
                          </>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            onOpenCustomizeSidebar();
                          }}
                          className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                        >
                          <CustomizeIcon className="h-4 w-4 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]" />
                          <span>Customize sidebar...</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-0.5 border-t border-[var(--plane-border)] pt-2.5">
              {workspaceItems.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    className={`flex h-8 w-full items-center justify-center rounded-lg transition ${
                      active
                        ? "bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                        : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {item.icon}
                  </button>
                );
              })}
            </div>
          )}

          {/* Section 3: Your teams Tree */}
          {prefs.showTeamsTree && !collapsed && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setTeamsGroupOpen((prev) => !prev)}
                className="group flex w-full items-center gap-1 rounded-md px-2.5 py-1 text-left text-[12px] font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text-secondary)]"
              >
                <span>Your teams</span>
                <ChevronDownIcon
                  className={`h-3 w-3 transition-transform duration-150 ${
                    teamsGroupOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              {teamsGroupOpen && (
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => setPrimaryTeamOpen((prev) => !prev)}
                    className="group flex h-[34px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition hover:bg-[var(--plane-hover)]"
                  >
                    <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/35">
                      <TeamSquareIcon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 truncate text-[13.5px] font-medium text-[var(--plane-text)]">
                      {userName}
                    </span>
                    <ChevronDownIcon
                      className={`h-3 w-3 shrink-0 text-[var(--plane-text-muted)] transition-transform duration-150 ${
                        primaryTeamOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </button>

                  <div className="collapsible-grid" data-open={primaryTeamOpen}>
                    <div className="collapsible-inner space-y-0.5 pl-4 pt-0.5">
                      {teamItems.map((item) => {
                        const active =
                          item.id === "work_items" ||
                          item.id === "team_home" ||
                          item.id === "team_projects" ||
                          item.id === "team_views"
                            ? activeSection === item.id
                            : activeSection === item.id &&
                              activeNavScope === "team";
                        return (
                          <button
                            key={`team-${item.id}`}
                            type="button"
                            onClick={() => {
                              setActiveNavScope("team");
                              onSelectSection(item.id);
                            }}
                            className={`group flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition duration-150 ${
                              active
                                ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                                : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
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
                            <span className="min-w-0 flex-1 truncate text-[13px] leading-5 tracking-[-0.006em]">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Compact Bottom Dock: Invite people & Settings */}
        <div
          className={`shrink-0 border-t border-[var(--plane-border)] py-2 ${
            collapsed ? "space-y-1 px-2" : "space-y-0.5 px-2.5"
          }`}
        >
          <button
            type="button"
            onClick={onOpenInvitePeople}
            title={collapsed ? "Invite people" : undefined}
            className={`group flex w-full items-center rounded-lg font-normal text-[var(--plane-text-secondary)] transition duration-150 hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] ${
              collapsed
                ? "h-8 justify-center px-0"
                : "h-[32px] gap-2.5 px-2.5 text-left"
            }`}
          >
            <UserPlusIcon className="h-[15px] w-[15px] shrink-0 text-[var(--plane-text-muted)] transition group-hover:text-[var(--plane-text)]" />
            {!collapsed && (
              <span className="truncate text-[13px]">Invite people</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("settings")}
            title={collapsed ? "Settings" : undefined}
            className={`group flex w-full items-center rounded-lg transition duration-150 ${
              collapsed
                ? "h-8 justify-center px-0"
                : "h-[32px] gap-2.5 px-2.5 text-left"
            } ${
              activeSection === "settings"
                ? "bg-[var(--plane-elevated)] font-medium text-[var(--plane-text)]"
                : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <SettingsIcon
              className={`h-[15px] w-[15px] shrink-0 transition ${
                activeSection === "settings"
                  ? "text-[var(--plane-text)]"
                  : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]"
              }`}
            />
            {!collapsed && (
              <span className="truncate text-[13px]">Settings</span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
