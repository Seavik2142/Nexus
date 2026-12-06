"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BoardViewIcon,
  ChevronDownIcon,
  ChevronUpDownIcon,
  ComposeIcon,
  HomeIcon,
  LayersIcon,
  ListViewIcon,
  SearchIcon,
  ShieldCheckIcon,
  SidebarPanelIcon,
  StatusIcon,
  TagIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { API_BASE_URL } from "@/lib/api";
import { getInitials } from "@/lib/issue-meta";
import type { AuthMeResponse } from "@/types/auth";
import type { IssueLabel, IssueStatus } from "@/types/issue";

export type NavPreset = "all" | "active" | "backlog" | "in_review" | "done";

interface WorkspaceSidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  navPreset: NavPreset;
  viewMode: "list" | "board";
  labelFilter: string;
  workspaceLabels: IssueLabel[];
  authState: AuthMeResponse | null;
  apiOnline: boolean;
  counts: {
    all: number;
    active: number;
    in_review: number;
    backlog: number;
    done: number;
  };
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectPreset: (preset: NavPreset) => void;
  onSelectLabelFilter: (labelId: string) => void;
  onSelectViewMode: (mode: "list" | "board") => void;
  onOpenCreate: () => void;
  onOpenCommand: () => void;
  onOpenAuth: () => void;
}

const PRIMARY_VIEWS: Array<{
  id: NavPreset;
  label: string;
  status?: IssueStatus;
}> = [
  { id: "all", label: "All Issues" },
  { id: "active", label: "Active", status: "in_progress" },
  { id: "in_review", label: "In Review", status: "in_review" },
  { id: "backlog", label: "Backlog", status: "backlog" },
  { id: "done", label: "Completed", status: "done" },
];

export function WorkspaceSidebar({
  collapsed,
  mobileOpen,
  navPreset,
  viewMode,
  labelFilter,
  workspaceLabels,
  authState,
  apiOnline,
  counts,
  onToggleCollapse,
  onCloseMobile,
  onSelectPreset,
  onSelectLabelFilter,
  onSelectViewMode,
  onOpenCreate,
  onOpenCommand,
  onOpenAuth,
}: WorkspaceSidebarProps) {
  const [teamsOpen, setTeamsOpen] = useState(true);
  const [labelsOpen, setLabelsOpen] = useState(true);

  const workspaceName = authState?.workspaces[0]?.name ?? "Nexus Eng";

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
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-white/[0.075] bg-[#0C0D10] transition-[width,transform] duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "w-[252px] lg:w-[62px]" : "w-[252px]"}`}
      >
        {/* Top Workspace Header */}
        <div
          className={`flex h-12 shrink-0 items-center border-b border-white/[0.06] ${
            collapsed ? "justify-center px-2 lg:px-2" : "justify-between px-3"
          }`}
        >
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition hover:bg-white/[0.05] active:scale-[0.99]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.1] bg-gradient-to-b from-white/[0.1] to-white/[0.03] text-[#F5F6F7] shadow-2xs">
                  <NexusLogo className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium tracking-[-0.01em] text-[#F5F6F7]">
                  {workspaceName}
                </span>
                <ChevronUpDownIcon className="h-3.5 w-3.5 shrink-0 text-[#686E79] transition group-hover:text-[#9BA1AE]" />
              </button>

              <button
                type="button"
                onClick={onToggleCollapse}
                title="Collapse sidebar ([)"
                aria-label="Collapse sidebar"
                className="ml-1 hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#686E79] transition hover:bg-white/[0.06] hover:text-[#F5F6F7] lg:inline-flex"
              >
                <SidebarPanelIcon className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#686E79] transition hover:bg-white/[0.06] hover:text-white lg:hidden"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar ([)"
              aria-label="Expand sidebar"
              className="group flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[#F5F6F7] transition hover:border-white/[0.18] hover:bg-white/[0.07]"
            >
              <NexusLogo className="h-4 w-4 transition-transform duration-200 group-hover:scale-105" />
            </button>
          )}
        </div>

        {/* Quick Actions: New Issue + Command Palette */}
        <div
          className={`flex shrink-0 gap-1.5 border-b border-white/[0.05] py-2.5 ${
            collapsed ? "flex-col items-center px-2" : "items-center px-3"
          }`}
        >
          <button
            type="button"
            onClick={onOpenCreate}
            title="New issue (C)"
            aria-label="Create new issue"
            className={`group flex items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-gradient-to-b from-white/[0.065] to-white/[0.025] text-[13px] font-medium tracking-[-0.006em] text-[#F5F6F7] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition duration-150 hover:border-white/[0.18] hover:from-white/[0.09] hover:to-white/[0.04] active:scale-[0.98] ${
              collapsed ? "h-8 w-8 p-0" : "h-8 flex-1 px-2.5"
            }`}
          >
            <ComposeIcon className="h-3.5 w-3.5 shrink-0 text-[#8E9BFF] transition-transform duration-150 group-hover:scale-105" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">New issue</span>
                <kbd className="rounded border border-white/[0.1] bg-black/30 px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#8A8F98]">
                  C
                </kbd>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCommand}
            title="Search & commands (⌘K)"
            aria-label="Open command menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#9BA1AE] transition duration-150 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-[#F5F6F7] active:scale-[0.97]"
          >
            <SearchIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <nav
          aria-label="Issue views and filters"
          className={`min-h-0 flex-1 overflow-y-auto py-3 ${
            collapsed ? "space-y-2 px-2" : "space-y-5 px-2.5"
          }`}
        >
          {/* Primary Views */}
          <div className="space-y-0.5">
            {!collapsed && (
              <p className="px-2 pb-1.5 text-[11px] font-medium tracking-[0.03em] text-[#686E79]">
                Workspace
              </p>
            )}
            {PRIMARY_VIEWS.map((item) => {
              const active = navPreset === item.id && !labelFilter;
              const count = counts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectLabelFilter("");
                    onSelectPreset(item.id);
                  }}
                  title={collapsed ? `${item.label} (${count})` : undefined}
                  className={`group relative flex w-full items-center rounded-lg transition duration-150 ${
                    collapsed
                      ? "h-8 justify-center px-0"
                      : "h-8 gap-2.5 px-2.5 text-left"
                  } ${
                    active
                      ? "bg-white/[0.075] font-medium text-[#F5F6F7] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "font-normal text-[#9BA1AE] hover:bg-white/[0.04] hover:text-[#F5F6F7]"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[#5E6AD2]"
                    />
                  )}
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {item.status ? (
                      <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                    ) : (
                      <LayersIcon
                        className={`h-3.5 w-3.5 transition ${
                          active
                            ? "text-[#8E9BFF]"
                            : "text-[#686E79] group-hover:text-[#9BA1AE]"
                        }`}
                      />
                    )}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1 truncate text-[13px] leading-5 tracking-[-0.006em]">
                        {item.label}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? "text-[#9BA1AE]" : "text-[#585E68]"
                        }`}
                      >
                        {count}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Collapsible Team & Layout Section */}
          {!collapsed ? (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setTeamsOpen((prev) => !prev)}
                className="group flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium tracking-[0.03em] text-[#686E79] transition hover:text-[#9BA1AE]"
              >
                <ChevronDownIcon
                  className={`h-3 w-3 transition-transform duration-200 ${
                    teamsOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
                <span>Your Teams</span>
              </button>

              <div className="collapsible-grid" data-open={teamsOpen}>
                <div className="collapsible-inner space-y-0.5 pt-0.5">
                  <div className="flex items-center gap-2 px-2.5 py-1.5">
                    <span className="flex h-4 w-4 items-center justify-center rounded bg-[#5E6AD2]/20 font-mono text-[9px] font-semibold text-[#9AA5FF]">
                      N
                    </span>
                    <span className="truncate text-[13px] font-medium tracking-[-0.006em] text-[#E4E7EC]">
                      Engineering
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-[#585E68]">
                      NEX
                    </span>
                  </div>

                  <div className="space-y-0.5 pl-3">
                    <button
                      type="button"
                      onClick={() => onSelectViewMode("list")}
                      className={`flex h-7 w-full items-center gap-2 rounded-md px-2.5 text-[12.5px] transition duration-150 ${
                        viewMode === "list"
                          ? "bg-white/[0.06] font-medium text-[#F5F6F7]"
                          : "text-[#9BA1AE] hover:bg-white/[0.04] hover:text-[#F5F6F7]"
                      }`}
                    >
                      <ListViewIcon className="h-3.5 w-3.5 text-[#686E79]" />
                      <span>Issues List</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectViewMode("board")}
                      className={`flex h-7 w-full items-center gap-2 rounded-md px-2.5 text-[12.5px] transition duration-150 ${
                        viewMode === "board"
                          ? "bg-white/[0.06] font-medium text-[#F5F6F7]"
                          : "text-[#9BA1AE] hover:bg-white/[0.04] hover:text-[#F5F6F7]"
                      }`}
                    >
                      <BoardViewIcon className="h-3.5 w-3.5 text-[#686E79]" />
                      <span>Kanban Board</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1 border-t border-white/[0.06] pt-2">
              <button
                type="button"
                onClick={() => onSelectViewMode("list")}
                title="List view"
                aria-label="Switch to List view"
                className={`flex h-8 w-full items-center justify-center rounded-lg transition ${
                  viewMode === "list"
                    ? "bg-white/[0.08] text-[#F5F6F7]"
                    : "text-[#686E79] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <ListViewIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSelectViewMode("board")}
                title="Board view"
                aria-label="Switch to Board view"
                className={`flex h-8 w-full items-center justify-center rounded-lg transition ${
                  viewMode === "board"
                    ? "bg-white/[0.08] text-[#F5F6F7]"
                    : "text-[#686E79] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <BoardViewIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Collapsible Labels Section */}
          {!collapsed && (
            <div className="space-y-1">
              <div className="flex items-center justify-between pr-1">
                <button
                  type="button"
                  onClick={() => setLabelsOpen((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium tracking-[0.03em] text-[#686E79] transition hover:text-[#9BA1AE]"
                >
                  <ChevronDownIcon
                    className={`h-3 w-3 transition-transform duration-200 ${
                      labelsOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                  <span>Labels</span>
                </button>
                {labelFilter && (
                  <button
                    type="button"
                    onClick={() => onSelectLabelFilter("")}
                    className="rounded px-1.5 py-0.5 text-[11px] font-medium text-[#8E9BFF] transition hover:bg-[#5E6AD2]/15 hover:text-white"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="collapsible-grid" data-open={labelsOpen}>
                <div className="collapsible-inner space-y-0.5 pt-0.5">
                  {workspaceLabels.length === 0 ? (
                    <p className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#585E68]">
                      <TagIcon className="h-3 w-3" />
                      No labels yet
                    </p>
                  ) : (
                    workspaceLabels.map((label) => {
                      const isSelected = labelFilter === String(label.id);
                      return (
                        <button
                          key={label.id}
                          type="button"
                          onClick={() =>
                            onSelectLabelFilter(
                              isSelected ? "" : String(label.id),
                            )
                          }
                          className={`group relative flex h-7 w-full items-center justify-between gap-2 rounded-md px-2.5 text-[12.5px] transition duration-150 ${
                            isSelected
                              ? "bg-[#5E6AD2]/18 font-medium text-[#F5F6F7]"
                              : "text-[#9BA1AE] hover:bg-white/[0.04] hover:text-[#F5F6F7]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full ring-2 ring-white/[0.06]"
                              style={{ backgroundColor: label.color }}
                            />
                            <span className="truncate tracking-[-0.005em]">
                              {label.name}
                            </span>
                          </span>
                          {typeof label.issues_count === "number" && (
                            <span className="font-mono text-[10.5px] tabular-nums text-[#585E68]">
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

        {/* Bottom Account & System Dock */}
        <div
          className={`shrink-0 border-t border-white/[0.06] bg-[#0A0B0D] ${
            collapsed ? "space-y-2 p-2" : "space-y-2 p-2.5"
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
            className={`group flex w-full items-center rounded-lg border border-white/[0.07] bg-white/[0.02] transition duration-150 hover:border-white/[0.14] hover:bg-white/[0.05] ${
              collapsed ? "h-9 justify-center p-0" : "gap-2.5 px-2.5 py-2 text-left"
            }`}
          >
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5E6AD2]/40 to-[#5E6AD2]/15 text-[10px] font-semibold text-[#C7CEFF] ring-1 ring-white/[0.1]">
              {authState ? getInitials(authState.user.name) : "?"}
              <span
                className={`absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full ring-2 ring-[#0A0B0D] ${
                  authState ? "bg-emerald-400" : "bg-[#585E68]"
                }`}
              />
            </span>

            {!collapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[#F5F6F7]">
                    {authState ? authState.user.name : "Sign in"}
                  </p>
                  <p className="truncate text-[10.5px] text-[#686E79]">
                    {authState ? "Active session" : "Workspaces & sessions"}
                  </p>
                </div>
                <ShieldCheckIcon
                  className={`h-3.5 w-3.5 shrink-0 transition ${
                    authState
                      ? "text-emerald-400"
                      : "text-[#585E68] group-hover:text-[#9BA1AE]"
                  }`}
                />
              </>
            )}
          </button>

          {!collapsed ? (
            <div className="flex items-center justify-between px-1.5 pt-0.5 text-[11px] text-[#686E79]">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 transition hover:text-[#D0D6E0]"
              >
                <HomeIcon className="h-3.5 w-3.5" />
                <span>Product Home</span>
              </Link>

              <span
                title={`API: ${API_BASE_URL}`}
                className="inline-flex items-center gap-1.5 font-mono text-[10px]"
              >
                <span className="relative flex h-2 w-2">
                  {apiOnline && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      apiOnline ? "bg-emerald-400" : "bg-rose-500"
                    }`}
                  />
                </span>
                <span className={apiOnline ? "text-[#8A8F98]" : "text-rose-400"}>
                  {apiOnline ? "Live" : "Offline"}
                </span>
              </span>
            </div>
          ) : (
            <Link
              href="/"
              title="Back to Product Home"
              aria-label="Back to Product Home"
              className="flex h-8 w-full items-center justify-center rounded-lg text-[#686E79] transition hover:bg-white/[0.05] hover:text-[#F5F6F7]"
            >
              <HomeIcon className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}
