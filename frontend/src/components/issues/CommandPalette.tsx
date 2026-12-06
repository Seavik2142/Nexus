"use client";

import { useMemo, useState } from "react";
import {
  ChevronRightIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  StatusIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type { IssueStatus, IssueSummary } from "@/types/issue";

export type CommandViewMode =
  | "list"
  | "board"
  | "spreadsheet"
  | "calendar"
  | "timeline";

interface CommandItem {
  id: string;
  group: "Actions" | "Issues";
  label: string;
  subtitle?: string;
  shortcut?: string;
  issue?: IssueSummary;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  issues: IssueSummary[];
  theme: PlaneTheme;
  onClose: () => void;
  onSelectIssue: (key: string) => void;
  onOpenCreateIssue: () => void;
  onOpenCreateProject: () => void;
  onOpenInvitePeople: () => void;
  onSetViewMode: (mode: CommandViewMode) => void;
  onSetStatusFilter: (status: IssueStatus | "all") => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
  onOpenAuthModal: () => void;
  onNavigateHome: () => void;
}

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open) return null;
  return <CommandPaletteDialog {...props} />;
}

function CommandPaletteDialog({
  issues,
  theme,
  onClose,
  onSelectIssue,
  onOpenCreateIssue,
  onOpenCreateProject,
  onOpenInvitePeople,
  onSetViewMode,
  onSetStatusFilter,
  onOpenSettings,
  onToggleTheme,
  onOpenAuthModal,
  onNavigateHome,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: "action-create",
        group: "Actions",
        label: "Create new work item",
        shortcut: "C",
        onSelect: () => {
          onClose();
          onOpenCreateIssue();
        },
      },
      {
        id: "action-create-project",
        group: "Actions",
        label: "Create new project",
        onSelect: () => {
          onClose();
          onOpenCreateProject();
        },
      },
      {
        id: "action-invite",
        group: "Actions",
        label: "Invite people to workspace",
        onSelect: () => {
          onClose();
          onOpenInvitePeople();
        },
      },
      {
        id: "action-list",
        group: "Actions",
        label: "Switch to List view",
        shortcut: "V L",
        onSelect: () => {
          onSetViewMode("list");
          onClose();
        },
      },
      {
        id: "action-board",
        group: "Actions",
        label: "Switch to Drag-and-Drop Kanban Board",
        shortcut: "V B",
        onSelect: () => {
          onSetViewMode("board");
          onClose();
        },
      },
      {
        id: "action-spreadsheet",
        group: "Actions",
        label: "Switch to Spreadsheet Table view",
        shortcut: "V T",
        onSelect: () => {
          onSetViewMode("spreadsheet");
          onClose();
        },
      },
      {
        id: "action-calendar",
        group: "Actions",
        label: "Switch to Calendar view",
        shortcut: "V C",
        onSelect: () => {
          onSetViewMode("calendar");
          onClose();
        },
      },
      {
        id: "action-timeline",
        group: "Actions",
        label: "Switch to Gantt Timeline view",
        shortcut: "V G",
        onSelect: () => {
          onSetViewMode("timeline");
          onClose();
        },
      },
      {
        id: "action-theme",
        group: "Actions",
        label: `Switch to ${theme === "dark" ? "Light" : "Dark"} Theme`,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: "action-settings",
        group: "Actions",
        label: "Open Project & Workspace Settings",
        shortcut: "G S",
        onSelect: () => {
          onOpenSettings();
          onClose();
        },
      },
      {
        id: "action-filter-progress",
        group: "Actions",
        label: "Filter work items: In Progress",
        onSelect: () => {
          onSetStatusFilter("in_progress");
          onClose();
        },
      },
      {
        id: "action-filter-all",
        group: "Actions",
        label: "Show all work items (clear filters)",
        onSelect: () => {
          onSetStatusFilter("all");
          onClose();
        },
      },
      {
        id: "action-auth",
        group: "Actions",
        label: "Account, Workspaces & Active Sessions",
        shortcut: "G A",
        onSelect: () => {
          onClose();
          onOpenAuthModal();
        },
      },
      {
        id: "action-home",
        group: "Actions",
        label: "Go to Nexus Product Home (/)",
        onSelect: () => {
          onClose();
          onNavigateHome();
        },
      },
    ];

    const issueItems: CommandItem[] = issues.map((issue) => ({
      id: `issue-${issue.id}`,
      group: "Issues",
      label: issue.title,
      subtitle: issue.key,
      issue,
      onSelect: () => {
        onSelectIssue(issue.key);
        onClose();
      },
    }));

    const q = query.trim().toLowerCase();
    const combined = [...actions, ...issueItems];
    if (!q) return combined.slice(0, 16);

    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle ?? "").toLowerCase().includes(q),
      )
      .slice(0, 16);
  }, [
    issues,
    theme,
    query,
    onClose,
    onOpenCreateIssue,
    onOpenCreateProject,
    onOpenInvitePeople,
    onSetViewMode,
    onSetStatusFilter,
    onOpenSettings,
    onToggleTheme,
    onOpenAuthModal,
    onNavigateHome,
    onSelectIssue,
  ]);

  const safeIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[safeIndex]?.onSelect();
    }
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command menu"
    >
      <div
        className="animate-modal-in w-full max-w-xl overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--plane-border)] px-4 py-3">
          <SearchIcon className="h-4 w-4 shrink-0 text-[var(--plane-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, switch layout, or search work items..."
            autoFocus
            className="w-full bg-transparent text-sm text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command menu"
            className="rounded p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[var(--plane-text-muted)]">
              No matching commands or work items.
            </p>
          ) : (
            items.map((item, idx) => {
              const isActive = idx === safeIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroupHeader = item.group !== prevGroup;

              return (
                <div key={item.id}>
                  {showGroupHeader && (
                    <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--plane-text-muted)]">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      isActive
                        ? "bg-[var(--plane-accent-soft)] text-[var(--plane-text)]"
                        : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {item.issue ? (
                        <>
                          <StatusIcon
                            status={item.issue.status}
                            className="h-3.5 w-3.5"
                          />
                          <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                            {item.issue.key}
                          </span>
                          <span className="truncate font-medium text-[var(--plane-text)]">
                            {item.label}
                          </span>
                        </>
                      ) : (
                        <>
                          {item.id === "action-create" ? (
                            <PlusIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                          ) : (
                            <ChevronRightIcon className="h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
                          )}
                          <span className="truncate font-medium">
                            {item.label}
                          </span>
                        </>
                      )}
                    </span>

                    <span className="flex shrink-0 items-center gap-2">
                      {item.issue && (
                        <PriorityIcon
                          priority={item.issue.priority}
                          className="h-3.5 w-3.5"
                        />
                      )}
                      {item.shortcut && (
                        <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--plane-text-secondary)]">
                          {item.shortcut}
                        </kbd>
                      )}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2 text-[11px] text-[var(--plane-text-muted)]">
          <span>↑↓ Navigate · ↵ Select · Esc Close</span>
          <span className="font-mono">Nexus Command</span>
        </div>
      </div>
    </div>
  );
}
