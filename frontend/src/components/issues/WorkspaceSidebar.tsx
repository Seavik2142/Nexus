"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AnalyticsIcon,
  ChevronDownIcon,
  ChevronUpDownIcon,
  ComposeIcon,
  CycleIcon,
  FilterSlidersIcon,
  HomeIcon,
  IntakeIcon,
  LayersIcon,
  ModuleIcon,
  MoonIcon,
  PageDocIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SidebarPanelIcon,
  SunIcon,
  TagIcon,
  UserCheckIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { API_BASE_URL } from "@/lib/api";
import { getInitials } from "@/lib/issue-meta";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type { AuthMeResponse } from "@/types/auth";
import type { IssueLabel } from "@/types/issue";

export type PlaneSection =
  | "home"
  | "your_work"
  | "analytics"
  | "work_items"
  | "cycles"
  | "modules"
  | "views"
  | "pages"
  | "intake"
  | "settings";

interface WorkspaceSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeSection: PlaneSection;
  labelFilter: string;
  workspaceLabels: IssueLabel[];
  authState: AuthMeResponse | null;
  apiOnline: boolean;
  theme: PlaneTheme;
  counts: {
    all: number;
    intake: number;
    modules: number;
    yourWork: number;
  };
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onCloseMobile: () => void;
  onSelectSection: (section: PlaneSection) => void;
  onSelectLabelFilter: (labelId: string) => void;
  onOpenCreate: () => void;
  onOpenCommand: () => void;
  onOpenAuth: () => void;
}

const WORKSPACE_ITEMS: Array<{
  id: PlaneSection;
  label: string;
  icon: "home" | "your_work" | "analytics";
}> = [
  { id: "home", label: "Home", icon: "home" },
  { id: "your_work", label: "Your Work", icon: "your_work" },
  { id: "analytics", label: "Analytics", icon: "analytics" },
];

const PROJECT_ITEMS: Array<{
  id: PlaneSection;
  label: string;
  icon:
    | "work_items"
    | "cycles"
    | "modules"
    | "views"
    | "pages"
    | "intake"
    | "settings";
}> = [
  { id: "work_items", label: "Work Items", icon: "work_items" },
  { id: "cycles", label: "Cycles", icon: "cycles" },
  { id: "modules", label: "Modules", icon: "modules" },
  { id: "views", label: "Views", icon: "views" },
  { id: "pages", label: "Pages", icon: "pages" },
  { id: "intake", label: "Intake", icon: "intake" },
  { id: "settings", label: "Settings", icon: "settings" },
];

function renderNavIcon(name: string, active: boolean) {
  const cls = `h-4 w-4 shrink-0 transition ${
    active
      ? "text-[var(--plane-accent-text)]"
      : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]"
  }`;
  switch (name) {
    case "home":
      return <HomeIcon className={cls} />;
    case "your_work":
      return <UserCheckIcon className={cls} />;
    case "analytics":
      return <AnalyticsIcon className={cls} />;
    case "work_items":
      return <LayersIcon className={cls} />;
    case "cycles":
      return <CycleIcon className={cls} />;
    case "modules":
      return <ModuleIcon className={cls} />;
    case "views":
      return <FilterSlidersIcon className={cls} />;
    case "pages":
      return <PageDocIcon className={cls} />;
    case "intake":
      return <IntakeIcon className={cls} />;
    case "settings":
      return <SettingsIcon className={cls} />;
    default:
      return <LayersIcon className={cls} />;
  }
}

export function WorkspaceSidebar({
  collapsed,
  mobileOpen,
  activeSection,
  labelFilter,
  workspaceLabels,
  authState,
  apiOnline,
  theme,
  counts,
  onToggleCollapse,
  onToggleTheme,
  onCloseMobile,
  onSelectSection,
  onSelectLabelFilter,
  onOpenCreate,
  onOpenCommand,
  onOpenAuth,
}: WorkspaceSidebarProps) {
  const [projectOpen, setProjectOpen] = useState(true);
  const [labelsOpen, setLabelsOpen] = useState(true);

  const workspaceName = authState?.workspaces[0]?.name ?? "Nexus Engineering";
  const workspaceRole = authState?.workspaces[0]?.role ?? "workspace";

  function getBadgeCount(id: PlaneSection): number | null {
    if (id === "work_items") return counts.all;
    if (id === "intake") return counts.intake;
    if (id === "modules") return counts.modules;
    if (id === "your_work") return counts.yourWork;
    return null;
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-30 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        aria-label="Plane workspace sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-[var(--plane-border)] bg-[var(--plane-sidebar)] transition-[width,transform] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-[264px] lg:w-[68px]" : "w-[264px]"}`}
      >
        {/* Top Workspace Switcher (52px aligned with main header) */}
        <div
          className={`flex h-[52px] shrink-0 items-center border-b border-[var(--plane-border)] ${
            collapsed ? "justify-center px-2.5" : "justify-between px-3"
          }`}
        >
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition hover:bg-[var(--plane-hover)] active:scale-[0.99]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--plane-accent)] text-[13px] font-bold text-white shadow-[0_2px_10px_rgba(63,118,255,0.4)]">
                  {getInitials(workspaceName).slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold leading-tight tracking-[-0.012em] text-[var(--plane-text)]">
                    {workspaceName}
                  </p>
                  <p className="truncate text-[11px] capitalize leading-tight text-[var(--plane-text-muted)]">
                    {workspaceRole}
                  </p>
                </div>
                <ChevronUpDownIcon className="h-4 w-4 shrink-0 text-[var(--plane-text-muted)] transition group-hover:text-[var(--plane-text)]" />
              </button>

              <button
                type="button"
                onClick={onToggleCollapse}
                title="Collapse sidebar ([)"
                aria-label="Collapse sidebar"
                className="ml-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:inline-flex"
              >
                <SidebarPanelIcon className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="ml-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:hidden"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar ([)"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--plane-accent)] text-[14px] font-bold text-white shadow-[0_2px_10px_rgba(63,118,255,0.35)] transition hover:bg-[var(--plane-accent-hover)]"
            >
              {getInitials(workspaceName).slice(0, 1)}
            </button>
          )}
        </div>

        {/* Quick Actions: New Work Item + Command Search */}
        <div
          className={`flex shrink-0 gap-2 border-b border-[var(--plane-border)] py-3 ${
            collapsed ? "flex-col items-center px-2.5" : "items-center px-3"
          }`}
        >
          <button
            type="button"
            onClick={onOpenCreate}
            title="New work item (C)"
            aria-label="New work item"
            className={`group flex items-center justify-center gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-elevated)] text-[13.5px] font-medium tracking-[-0.008em] text-[var(--plane-text)] transition duration-150 hover:border-[var(--plane-accent)]/50 active:scale-[0.98] ${
              collapsed ? "h-9 w-9 p-0" : "h-9 flex-1 px-3"
            }`}
          >
            <ComposeIcon className="h-4 w-4 shrink-0 text-[var(--plane-accent-text)]" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">New work item</span>
                <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[11px] leading-none text-[var(--plane-text-secondary)]">
                  C
                </kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCommand}
            title="Search & commands (⌘K)"
            aria-label="Open command palette"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)] transition duration-150 hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] active:scale-[0.97]"
          >
            <SearchIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <nav
          aria-label="Workspace and project navigation"
          className={`min-h-0 flex-1 overflow-y-auto py-3.5 ${
            collapsed ? "space-y-2.5 px-2.5" : "space-y-5 px-3"
          }`}
        >
          {/* Global Workspace Level */}
          <div className="space-y-1">
            {WORKSPACE_ITEMS.map((item) => {
              const active = activeSection === item.id && !labelFilter;
              const badge = getBadgeCount(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectLabelFilter("");
                    onSelectSection(item.id);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`group relative flex w-full items-center rounded-lg transition duration-150 ${
                    collapsed
                      ? "h-9 justify-center px-0"
                      : "h-9 gap-2.5 px-2.5 text-left"
                  } ${
                    active
                      ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                      : "font-normal text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[var(--plane-accent)]"
                    />
                  )}
                  {renderNavIcon(item.icon, active)}
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate text-[13.5px] leading-5 tracking-[-0.006em]">
                        {item.label}
                      </span>
                      {badge !== null && (
                        <span className="font-mono text-[12px] tabular-nums text-[var(--plane-text-muted)]">
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Your Projects (Plane Project Hierarchy) */}
          {!collapsed ? (
            <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-4">
              <div className="flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
                  Your Projects
                </span>
                <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                  1
                </span>
              </div>

              <button
                type="button"
                onClick={() => setProjectOpen((prev) => !prev)}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left transition hover:bg-[var(--plane-hover)]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/20 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                  N
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold tracking-[-0.008em] text-[var(--plane-text)]">
                  Nexus Core
                </span>
                <span className="font-mono text-[11px] text-[var(--plane-text-muted)]">
                  NEX
                </span>
                <ChevronDownIcon
                  className={`h-3.5 w-3.5 text-[var(--plane-text-muted)] transition-transform duration-200 ${
                    projectOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              <div className="collapsible-grid" data-open={projectOpen}>
                <div className="collapsible-inner space-y-0.5 pl-2 pt-0.5">
                  {PROJECT_ITEMS.map((item) => {
                    const active = activeSection === item.id && !labelFilter;
                    const badge = getBadgeCount(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectLabelFilter("");
                          onSelectSection(item.id);
                        }}
                        className={`group relative flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition duration-150 ${
                          active
                            ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                            : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                        }`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--plane-accent)]"
                          />
                        )}
                        {renderNavIcon(item.icon, active)}
                        <span className="min-w-0 flex-1 truncate text-[13px] tracking-[-0.005em]">
                          {item.label}
                        </span>
                        {badge !== null && (
                          <span
                            className={`font-mono text-[12px] tabular-nums ${
                              item.id === "intake" && badge > 0
                                ? "rounded-full bg-[var(--plane-accent-soft)] px-1.5 py-0.2 text-[11px] text-[var(--plane-accent-text)]"
                                : "text-[var(--plane-text-muted)]"
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1 border-t border-[var(--plane-border)] pt-2.5">
              {PROJECT_ITEMS.map((item) => {
                const active = activeSection === item.id && !labelFilter;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectLabelFilter("");
                      onSelectSection(item.id);
                    }}
                    title={item.label}
                    aria-label={item.label}
                    className={`group flex h-9 w-full items-center justify-center rounded-lg transition ${
                      active
                        ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {renderNavIcon(item.icon, active)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Labels Filter Accordion */}
          {!collapsed && (
            <div className="space-y-1.5 border-t border-[var(--plane-border)] pt-4">
              <div className="flex items-center justify-between pr-1">
                <button
                  type="button"
                  onClick={() => setLabelsOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
                >
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      labelsOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                  <span>Labels</span>
                </button>
                {labelFilter && (
                  <button
                    type="button"
                    onClick={() => onSelectLabelFilter("")}
                    className="rounded px-1.5 py-0.5 text-[11.5px] font-medium text-[var(--plane-accent-text)] transition hover:bg-[var(--plane-accent-soft)]"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="collapsible-grid" data-open={labelsOpen}>
                <div className="collapsible-inner space-y-0.5 pt-0.5">
                  {workspaceLabels.length === 0 ? (
                    <p className="flex items-center gap-2 px-2.5 py-1.5 text-[13px] text-[var(--plane-text-muted)]">
                      <TagIcon className="h-4 w-4" />
                      No labels yet
                    </p>
                  ) : (
                    workspaceLabels.map((label) => {
                      const isSelected = labelFilter === String(label.id);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          onClick={() => {
                            onSelectSection("work_items");
                            onSelectLabelFilter(
                              isSelected ? "" : String(label.id),
                            );
                          }}
                          className={`group flex h-8 w-full items-center justify-between gap-2.5 rounded-lg px-2.5 text-[13px] transition duration-150 ${
                            isSelected
                              ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                              : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-[var(--plane-border)]"
                              style={{ backgroundColor: label.color }}
                            />
                            <span className="truncate">{label.name}</span>
                          </span>
                          {typeof label.issues_count === "number" && (
                            <span className="font-mono text-[12px] tabular-nums text-[var(--plane-text-muted)]">
                              {label.issues_count}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </nav>

        {/* Bottom Account, Theme Toggle & System Dock */}
        <div
          className={`shrink-0 border-t border-[var(--plane-border)] bg-[var(--plane-canvas)] ${
            collapsed ? "space-y-2 p-2.5" : "space-y-2.5 p-3"
          }`}
        >
          <button
            type="button"
            onClick={onOpenAuth}
            title={
              authState
                ? `${authState.user.name} · Manage sessions`
                : "Sign in & manage sessions"
            }
            className={`group flex w-full items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] transition duration-150 hover:border-[var(--plane-accent)]/45 ${
              collapsed
                ? "h-10 justify-center p-0"
                : "gap-2.5 px-2.5 py-2 text-left"
            }`}
          >
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-[11.5px] font-semibold text-[var(--plane-accent-text)] ring-1 ring-[var(--plane-accent)]/30">
              {authState ? getInitials(authState.user.name) : "?"}
              <span
                className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--plane-canvas)] ${
                  authState ? "bg-emerald-400" : "bg-[var(--plane-text-muted)]"
                }`}
              />
            </span>

            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium leading-tight text-[var(--plane-text)]">
                    {authState ? authState.user.name : "Sign in"}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] leading-tight text-[var(--plane-text-muted)]">
                    {authState ? "Active session" : "Workspaces & sessions"}
                  </p>
                </div>
                <ShieldCheckIcon
                  className={`h-4 w-4 shrink-0 transition ${
                    authState
                      ? "text-emerald-500"
                      : "text-[var(--plane-text-muted)] group-hover:text-[var(--plane-text)]"
                  }`}
                />
              </>
            )}
          </button>

          {!collapsed ? (
            <div className="flex items-center justify-between gap-2 px-1 text-[12px] text-[var(--plane-text-secondary)]">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 transition hover:text-[var(--plane-text)]"
              >
                <HomeIcon className="h-4 w-4" />
                <span>Home</span>
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  title={
                    theme === "dark"
                      ? "Switch to Light mode"
                      : "Switch to Dark mode"
                  }
                  aria-label={
                    theme === "dark"
                      ? "Switch to Light mode"
                      : "Switch to Dark mode"
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                >
                  {theme === "dark" ? (
                    <SunIcon className="h-3.5 w-3.5" />
                  ) : (
                    <MoonIcon className="h-3.5 w-3.5" />
                  )}
                </button>

                <span
                  title={`API: ${API_BASE_URL}`}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px]"
                >
                  <span className="relative flex h-2 w-2">
                    {apiOnline && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                    )}
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${
                        apiOnline ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                  </span>
                  <span
                    className={
                      apiOnline
                        ? "text-[var(--plane-text-secondary)]"
                        : "text-rose-500"
                    }
                  >
                    {apiOnline ? "Live" : "Offline"}
                  </span>
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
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
              <Link
                href="/"
                title="Back to Product Home"
                aria-label="Back to Product Home"
                className="flex h-9 w-full items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <HomeIcon className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
