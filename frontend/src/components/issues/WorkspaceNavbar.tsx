"use client";

import { useEffect, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  AnalyticsIcon,
  AutomationsIcon,
  BoardViewIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CubeIcon,
  CycleIcon,
  FilterSlidersIcon,
  FocusTargetIcon,
  HomeIcon,
  IntakeIcon,
  LayersIcon,
  ListViewIcon,
  MenuIcon,
  ModuleIcon,
  MoonIcon,
  PageDocIcon,
  PlusIcon,
  PullRequestIcon,
  RefreshIcon,
  SearchIcon,
  SettingsIcon,
  SidebarPanelIcon,
  SpreadsheetIcon,
  StatusIcon,
  SunIcon,
  TagIcon,
  TeamSquareIcon,
  TimelineIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import type { CommandViewMode } from "@/components/issues/CommandPalette";
import type { PlaneSection } from "@/components/issues/WorkspaceSidebar";
import {
  ProjectIcon,
  type WorkspaceProject,
} from "@/components/plane/SidebarActionModals";
import { ISSUE_STATUSES, STATUS_MAP } from "@/lib/issue-meta";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type { IssueLabel, IssueStatus } from "@/types/issue";

export const PROJECT_SUB_TABS: Array<{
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

export const PROJECT_SECTION_SET = new Set<PlaneSection>(
  PROJECT_SUB_TABS.map((t) => t.id).filter((id) => id !== "views"),
);

export const SECTION_TITLES: Record<PlaneSection, string> = {
  home: "Home",
  team_home: "Team Home",
  inbox: "Inbox",
  my_tasks: "My issues",
  reviews: "Reviews",
  pages: "Documents",
  agent: "Agent",
  projects: "Projects",
  team_projects: "Projects",
  work_items: "Issues",
  cycles: "Cycles",
  modules: "Modules",
  views: "Views",
  team_views: "Views",
  automations: "Automations",
  analytics: "Analytics",
  members: "Members",
  teams: "Teams",
  settings: "Settings",
};

const LAYOUT_OPTIONS: Array<{
  id: CommandViewMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "list", label: "List", icon: <ListViewIcon className="h-3.5 w-3.5" /> },
  {
    id: "board",
    label: "Board",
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
];

function renderSectionIcon(section: PlaneSection) {
  const cls = "h-4 w-4 shrink-0 text-[var(--plane-text-secondary)]";
  switch (section) {
    case "home":
      return <HomeIcon className={cls} />;
    case "team_home":
      return <TeamSquareIcon className={cls} />;
    case "inbox":
      return <IntakeIcon className={cls} />;
    case "my_tasks":
      return <FocusTargetIcon className={cls} />;
    case "reviews":
      return <PullRequestIcon className={cls} />;
    case "agent":
      return <AgentPlaneIcon className={cls} />;
    case "projects":
    case "team_projects":
      return <CubeIcon className={cls} />;
    case "views":
    case "team_views":
      return <LayersIcon className={cls} />;
    case "automations":
      return <AutomationsIcon className={cls} />;
    case "members":
      return <UsersGroupIcon className={cls} />;
    case "teams":
      return <TeamSquareIcon className={cls} />;
    case "settings":
      return <SettingsIcon className={cls} />;
    default:
      return <LayersIcon className={cls} />;
  }
}

interface WorkspaceNavbarProps {
  activeSection: PlaneSection;
  activeProject: WorkspaceProject;
  isInProjectView: boolean;
  showWorkItemControls: boolean;
  filteredCount: number;
  searchQuery: string;
  statusFilter: IssueStatus | "all";
  labelFilter: string;
  workspaceLabels: IssueLabel[];
  layoutMode: CommandViewMode;
  theme: PlaneTheme;
  refreshing: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onSelectSection: (section: PlaneSection) => void;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (status: IssueStatus | "all") => void;
  onLabelFilterChange: (labelId: string) => void;
  onLayoutModeChange: (mode: CommandViewMode) => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenCommand: () => void;
  onOpenCreate: () => void;
}

export function WorkspaceNavbar({
  activeSection,
  activeProject,
  isInProjectView,
  showWorkItemControls,
  filteredCount,
  searchQuery,
  statusFilter,
  labelFilter,
  workspaceLabels,
  layoutMode,
  theme,
  refreshing,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
  onSelectSection,
  onSearchChange,
  onStatusFilterChange,
  onLabelFilterChange,
  onLayoutModeChange,
  onToggleTheme,
  onRefresh,
  onOpenCommand,
  onOpenCreate,
}: WorkspaceNavbarProps) {
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setFilterMenuOpen(false);
    }
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [filterMenuOpen]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) + (labelFilter ? 1 : 0);
  const activeLabel = workspaceLabels.find(
    (l) => String(l.id) === labelFilter,
  );
  const showSecondaryBar = isInProjectView || activeSection === "my_tasks";

  return (
    <div className="shrink-0 bg-[var(--plane-sidebar)]">
      {/* Tier 1: Primary Workspace Header (54px aligned with sidebar header) */}
      <header className="flex h-[54px] items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4">
        {/* Left: Sidebar toggle + Breadcrumb Trail + Active Filter Chips */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open workspace navigation"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] lg:hidden"
          >
            <MenuIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            title={
              sidebarCollapsed ? "Expand sidebar ([)" : "Collapse sidebar ([)"
            }
            aria-label={
              sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] lg:inline-flex"
          >
            <SidebarPanelIcon className="h-4 w-4" />
          </button>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px shrink-0 bg-[var(--plane-border)] lg:block"
          />

          {/* Structured Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5"
          >
            {isInProjectView ? (
              <>
                <button
                  type="button"
                  onClick={() => onSelectSection("work_items")}
                  className="hidden min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] sm:inline-flex"
                >
                  <ProjectIcon
                    icon={activeProject.icon}
                    className="h-3.5 w-3.5 shrink-0 text-[var(--plane-text-muted)]"
                  />
                  <span className="truncate">{activeProject.name}</span>
                  <span className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--plane-text-muted)]">
                    {activeProject.key}
                  </span>
                </button>
                <ChevronRightIcon className="hidden h-3.5 w-3.5 shrink-0 text-[var(--plane-text-muted)] sm:block" />
              </>
            ) : (
              <span className="hidden sm:inline-flex">
                {renderSectionIcon(activeSection)}
              </span>
            )}

            <h1 className="truncate text-[14px] font-semibold tracking-[-0.015em] text-[var(--plane-text)]">
              {SECTION_TITLES[activeSection]}
            </h1>
          </nav>

          {showWorkItemControls && (
            <span className="rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--plane-text-secondary)]">
              {filteredCount}
            </span>
          )}

          {/* Active State Filter Chip */}
          {showWorkItemControls && statusFilter !== "all" && (
            <span className="hidden items-center gap-1.5 rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--plane-text)] xl:inline-flex">
              <StatusIcon status={statusFilter} className="h-3 w-3" />
              <span>{STATUS_MAP[statusFilter].label}</span>
              <button
                type="button"
                onClick={() => onStatusFilterChange("all")}
                aria-label="Clear state filter"
                className="text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </span>
          )}

          {/* Active Label Filter Chip */}
          {activeLabel && (
            <span className="hidden items-center gap-1.5 rounded-full border border-[var(--plane-accent)]/35 bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--plane-accent-text)] xl:inline-flex">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: activeLabel.color }}
              />
              <span>{activeLabel.name}</span>
              <button
                type="button"
                onClick={() => onLabelFilterChange("")}
                aria-label="Clear label filter"
                className="hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        {/* Right: Search/Command + Filter Popover + Theme + Refresh + Primary CTA */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {showWorkItemControls ? (
            <>
              {/* Inline Filter Input with embedded ⌘K trigger */}
              <div className="relative hidden w-44 md:block lg:w-56">
                <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter items..."
                  aria-label="Filter work items"
                  className="h-8 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-8 pr-12 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] transition focus:border-[var(--plane-accent)] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenCommand}
                    title="Open Command Palette (⌘K)"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--plane-text-muted)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  >
                    ⌘K
                  </button>
                )}
              </div>

              {/* Filter Popover (State + Label) */}
              <div ref={filterRef} className="relative">
                <button
                  type="button"
                  onClick={() => setFilterMenuOpen((prev) => !prev)}
                  aria-expanded={filterMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                    activeFilterCount > 0 || filterMenuOpen
                      ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <FilterSlidersIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--plane-accent)] px-1 font-mono text-[10px] font-semibold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {filterMenuOpen && (
                  <div
                    role="menu"
                    className="animate-modal-in absolute right-0 top-[40px] z-50 w-64 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-2 shadow-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-2 pb-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--plane-text-muted)]">
                        Filter Work Items
                      </span>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onStatusFilterChange("all");
                            onLabelFilterChange("");
                          }}
                          className="text-[11px] font-medium text-[var(--plane-accent-text)] hover:underline"
                        >
                          Reset all
                        </button>
                      )}
                    </div>

                    {/* State Filter List */}
                    <div className="py-2">
                      <p className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--plane-text-muted)]">
                        State
                      </p>
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => onStatusFilterChange("all")}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition ${
                            statusFilter === "all"
                              ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                              : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                          }`}
                        >
                          <span>All states</span>
                          {statusFilter === "all" && (
                            <CheckIcon className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {ISSUE_STATUSES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => onStatusFilterChange(s.value)}
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition ${
                              statusFilter === s.value
                                ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                                : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              <StatusIcon
                                status={s.value}
                                className="h-3.5 w-3.5"
                              />
                              {s.label}
                            </span>
                            {statusFilter === s.value && (
                              <CheckIcon className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Label Filter List */}
                    <div className="border-t border-[var(--plane-border)] pt-2">
                      <p className="flex items-center gap-1.5 px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--plane-text-muted)]">
                        <TagIcon className="h-3 w-3" />
                        Labels
                      </p>
                      {workspaceLabels.length === 0 ? (
                        <p className="px-2 py-1.5 text-xs text-[var(--plane-text-muted)]">
                          No labels created yet
                        </p>
                      ) : (
                        <div className="max-h-36 space-y-0.5 overflow-y-auto">
                          {workspaceLabels.map((lbl) => {
                            const selected = labelFilter === String(lbl.id);
                            return (
                              <button
                                key={lbl.id}
                                type="button"
                                onClick={() =>
                                  onLabelFilterChange(
                                    selected ? "" : String(lbl.id),
                                  )
                                }
                                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition ${
                                  selected
                                    ? "bg-[var(--plane-accent-soft)] font-medium text-[var(--plane-accent-text)]"
                                    : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: lbl.color }}
                                  />
                                  <span className="truncate">{lbl.name}</span>
                                </span>
                                {selected && (
                                  <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenCommand}
              className="hidden h-8 items-center gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-xs text-[var(--plane-text-muted)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] sm:inline-flex"
            >
              <SearchIcon className="h-3.5 w-3.5" />
              <span>Search workspace...</span>
              <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>
          )}

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-[var(--plane-border)] sm:block"
          />

          {/* Quick Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode"
            }
            aria-label={
              theme === "dark" ? "Switch to Light mode" : "Switch to Dark mode"
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            {theme === "dark" ? (
              <SunIcon className="h-4 w-4" />
            ) : (
              <MoonIcon className="h-4 w-4" />
            )}
          </button>

          {/* Refresh Data */}
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh workspace data"
            aria-label="Refresh workspace data"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin text-[var(--plane-accent)]" : ""}`}
            />
          </button>

          {/* Primary Create Work Item CTA */}
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white shadow-[0_1px_12px_rgba(63,118,255,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New item</span>
            <kbd className="hidden rounded bg-white/15 px-1 py-0.5 font-mono text-[10px] leading-none text-white/90 xl:inline">
              C
            </kbd>
          </button>
        </div>
      </header>

      {/* Tier 2: Underline Project Sub-Navigation + Labeled 5-Way Layout Switcher */}
      {showSecondaryBar && (
        <div className="flex h-[42px] items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          {isInProjectView ? (
            <div
              role="tablist"
              aria-label={`${activeProject.name} views`}
              className="flex h-full items-center gap-1 overflow-x-auto"
            >
              {PROJECT_SUB_TABS.map((tab) => {
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectSection(tab.id)}
                    className={`relative inline-flex h-full shrink-0 items-center gap-1.5 px-2.5 text-[12.5px] font-medium transition ${
                      active
                        ? "text-[var(--plane-text)] after:absolute after:inset-x-1 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[var(--plane-accent)]"
                        : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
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
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[var(--plane-text-secondary)]">
              <span className="font-medium text-[var(--plane-text)]">
                Assigned to you
              </span>
              <span className="hidden text-[var(--plane-text-muted)] sm:inline">
                · Switch layout to inspect your schedule or board
              </span>
            </div>
          )}

          {/* Labeled 5-Way View Layout Switcher */}
          {showWorkItemControls && (
            <div
              role="tablist"
              aria-label="Work items layout"
              className="flex shrink-0 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-[11.5px]"
            >
              {LAYOUT_OPTIONS.map((tab) => {
                const active = layoutMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    title={tab.label}
                    onClick={() => onLayoutModeChange(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium transition duration-150 ${
                      active
                        ? "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs ring-1 ring-[var(--plane-border)]"
                        : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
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
                    <span className="hidden md:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
