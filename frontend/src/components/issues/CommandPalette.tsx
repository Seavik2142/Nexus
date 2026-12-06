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
import type { IssueStatus, IssueSummary } from "@/types/issue";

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
  onClose: () => void;
  onSelectIssue: (key: string) => void;
  onOpenCreateIssue: () => void;
  onSetViewMode: (mode: "list" | "board" | "spreadsheet") => void;
  onSetStatusFilter: (status: IssueStatus | "all") => void;
  onOpenAuthModal: () => void;
  onNavigateHome: () => void;
}

export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open) return null;
  return <CommandPaletteDialog {...props} />;
}

function CommandPaletteDialog({
  issues,
  onClose,
  onSelectIssue,
  onOpenCreateIssue,
  onSetViewMode,
  onSetStatusFilter,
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
        label: "Create new issue",
        shortcut: "C",
        onSelect: () => {
          onClose();
          onOpenCreateIssue();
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
        label: "Switch to Kanban Board view",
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
        id: "action-filter-progress",
        group: "Actions",
        label: "Filter issues: In Progress",
        onSelect: () => {
          onSetStatusFilter("in_progress");
          onClose();
        },
      },
      {
        id: "action-filter-all",
        group: "Actions",
        label: "Show all issues (clear filters)",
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
    if (!q) return combined.slice(0, 14);

    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle ?? "").toLowerCase().includes(q),
      )
      .slice(0, 14);
  }, [
    issues,
    query,
    onClose,
    onOpenCreateIssue,
    onSetViewMode,
    onSetStatusFilter,
    onOpenAuthModal,
    onNavigateHome,
    onSelectIssue,
  ]);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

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
      className="animate-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command menu"
    >
      <div
        className="animate-modal-in w-full max-w-xl overflow-hidden rounded-xl border border-white/[0.12] bg-[#121316] shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
          <SearchIcon className="h-4 w-4 shrink-0 text-[#62666D]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or search issues..."
            autoFocus
            className="w-full bg-transparent text-sm text-[#F7F8F8] placeholder:text-[#62666D] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command menu"
            className="rounded p-1 text-[#62666D] transition hover:bg-white/[0.06] hover:text-[#D0D6E0]"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-[#62666D]">
              No matching commands or issues.
            </p>
          ) : (
            items.map((item, idx) => {
              const isActive = idx === safeIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showGroupHeader = item.group !== prevGroup;

              return (
                <div key={item.id}>
                  {showGroupHeader && (
                    <p className="px-2.5 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#62666D]">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      isActive
                        ? "bg-[#3F76FF]/20 text-[#F4F6F9]"
                        : "text-[#9BA1A6] hover:bg-white/[0.04]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {item.issue ? (
                        <>
                          <StatusIcon
                            status={item.issue.status}
                            className="h-3.5 w-3.5"
                          />
                          <span className="shrink-0 font-mono text-[11px] text-[#62666D]">
                            {item.issue.key}
                          </span>
                          <span className="truncate font-medium text-[#E5E7EB]">
                            {item.label}
                          </span>
                        </>
                      ) : (
                        <>
                          {item.id === "action-create" ? (
                            <PlusIcon className="h-3.5 w-3.5 text-[#5C8DFF]" />
                          ) : (
                            <ChevronRightIcon className="h-3.5 w-3.5 text-[#62666D]" />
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
                        <kbd className="rounded border border-white/[0.1] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8F98]">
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

        <div className="flex items-center justify-between border-t border-white/[0.06] bg-[#0E0F12] px-4 py-2 text-[11px] text-[#62666D]">
          <span>↑↓ Navigate · ↵ Select · Esc Close</span>
          <span className="font-mono">Nexus Command</span>
        </div>
      </div>
    </div>
  );
}
