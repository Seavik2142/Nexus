"use client";

import { useEffect, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  AutomationsIcon,
  CheckIcon,
  ChevronDownIcon,
  CubeIcon,
  FocusTargetIcon,
  HomeIcon,
  IntakeIcon,
  LayersIcon,
  PageDocIcon,
  PullRequestIcon,
  TeamSquareIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";

/* ------------------------- SIDEBAR PREFERENCES TYPE ----------------------- */

export type SidebarBadgeStyle = "count" | "dot" | "none";
export type SidebarItemVisibility = "always" | "badged" | "hidden";

export type PersonalSidebarItemId =
  | "inbox"
  | "my_tasks"
  | "reviews"
  | "pages"
  | "agent";

export type WorkspaceSidebarItemId =
  | "home"
  | "projects"
  | "views"
  | "automations"
  | "members"
  | "teams";

export interface SidebarPreferences {
  badgeStyle: SidebarBadgeStyle;
  personalOrder: PersonalSidebarItemId[];
  workspaceOrder: WorkspaceSidebarItemId[];
  visibility: Record<
    PersonalSidebarItemId | WorkspaceSidebarItemId,
    SidebarItemVisibility
  >;
  showTeamsTree: boolean;
}

export const DEFAULT_PERSONAL_ORDER: PersonalSidebarItemId[] = [
  "inbox",
  "my_tasks",
  "reviews",
  "pages",
  "agent",
];

export const DEFAULT_WORKSPACE_ORDER: WorkspaceSidebarItemId[] = [
  "home",
  "projects",
  "views",
  "automations",
  "members",
  "teams",
];

export const DEFAULT_SIDEBAR_PREFS: SidebarPreferences = {
  badgeStyle: "count",
  personalOrder: DEFAULT_PERSONAL_ORDER,
  workspaceOrder: DEFAULT_WORKSPACE_ORDER,
  visibility: {
    inbox: "always",
    my_tasks: "always",
    reviews: "always",
    pages: "always",
    agent: "always",
    home: "always",
    projects: "always",
    views: "always",
    automations: "always",
    members: "hidden",
    teams: "hidden",
  },
  showTeamsTree: true,
};

interface LegacySidebarPrefs {
  showReviews?: boolean;
  showDocuments?: boolean;
  showAgent?: boolean;
  showViews?: boolean;
  showAutomations?: boolean;
  showTeams?: boolean;
}

function mergeOrder<T extends string>(
  saved: unknown,
  defaults: readonly T[],
): T[] {
  if (!Array.isArray(saved)) return [...defaults];
  const validSet = new Set<string>(defaults);
  const unique = saved.filter(
    (item): item is T => typeof item === "string" && validSet.has(item),
  );
  const seen = new Set<string>(unique);
  for (const fallback of defaults) {
    if (!seen.has(fallback)) unique.push(fallback);
  }
  return unique;
}

export function normalizeSidebarPrefs(raw: unknown): SidebarPreferences {
  if (!raw || typeof raw !== "object") return DEFAULT_SIDEBAR_PREFS;
  const obj = raw as Partial<SidebarPreferences> & LegacySidebarPrefs;

  const badgeStyle: SidebarBadgeStyle =
    obj.badgeStyle === "count" ||
    obj.badgeStyle === "dot" ||
    obj.badgeStyle === "none"
      ? obj.badgeStyle
      : DEFAULT_SIDEBAR_PREFS.badgeStyle;

  const visibility = { ...DEFAULT_SIDEBAR_PREFS.visibility };

  // Migrate legacy boolean keys gracefully if present
  if (typeof obj.showReviews === "boolean") {
    visibility.reviews = obj.showReviews ? "always" : "hidden";
  }
  if (typeof obj.showDocuments === "boolean") {
    visibility.pages = obj.showDocuments ? "always" : "hidden";
  }
  if (typeof obj.showAgent === "boolean") {
    visibility.agent = obj.showAgent ? "always" : "hidden";
  }
  if (typeof obj.showViews === "boolean") {
    visibility.views = obj.showViews ? "always" : "hidden";
  }
  if (typeof obj.showAutomations === "boolean") {
    visibility.automations = obj.showAutomations ? "always" : "hidden";
  }

  // Apply structured visibility values if present
  if (obj.visibility && typeof obj.visibility === "object") {
    for (const key of Object.keys(visibility) as Array<
      PersonalSidebarItemId | WorkspaceSidebarItemId
    >) {
      const val = obj.visibility[key];
      if (val === "always" || val === "badged" || val === "hidden") {
        visibility[key] = val;
      }
    }
  }

  return {
    badgeStyle,
    personalOrder: mergeOrder(obj.personalOrder, DEFAULT_PERSONAL_ORDER),
    workspaceOrder: mergeOrder(obj.workspaceOrder, DEFAULT_WORKSPACE_ORDER),
    visibility,
    showTeamsTree:
      typeof obj.showTeamsTree === "boolean"
        ? obj.showTeamsTree
        : typeof obj.showTeams === "boolean"
          ? obj.showTeams
          : DEFAULT_SIDEBAR_PREFS.showTeamsTree,
  };
}

/* -------------------------- DRAG GRIP MICRO-ICON -------------------------- */

function GripDotsIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 14" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="3.5" cy="3" r="1" />
      <circle cx="8.5" cy="3" r="1" />
      <circle cx="3.5" cy="7" r="1" />
      <circle cx="8.5" cy="7" r="1" />
      <circle cx="3.5" cy="11" r="1" />
      <circle cx="8.5" cy="11" r="1" />
    </svg>
  );
}

/* ----------------------- 1. CUSTOMIZE SIDEBAR MODAL ----------------------- */

interface SidebarItemMeta {
  id: PersonalSidebarItemId | WorkspaceSidebarItemId;
  label: string;
  supportsBadged: boolean;
  icon: React.ReactNode;
}

const PERSONAL_META: Record<PersonalSidebarItemId, SidebarItemMeta> = {
  inbox: {
    id: "inbox",
    label: "Inbox",
    supportsBadged: true,
    icon: <IntakeIcon className="size-4 shrink-0" />,
  },
  my_tasks: {
    id: "my_tasks",
    label: "My issues",
    supportsBadged: true,
    icon: <FocusTargetIcon className="size-4 shrink-0" />,
  },
  reviews: {
    id: "reviews",
    label: "Reviews",
    supportsBadged: true,
    icon: <PullRequestIcon className="size-4 shrink-0" />,
  },
  pages: {
    id: "pages",
    label: "Documents",
    supportsBadged: false,
    icon: <PageDocIcon className="size-4 shrink-0" />,
  },
  agent: {
    id: "agent",
    label: "Agent",
    supportsBadged: false,
    icon: <AgentPlaneIcon className="size-4 shrink-0" />,
  },
};

const WORKSPACE_META: Record<WorkspaceSidebarItemId, SidebarItemMeta> = {
  home: {
    id: "home",
    label: "Home",
    supportsBadged: false,
    icon: <HomeIcon className="size-4 shrink-0" />,
  },
  projects: {
    id: "projects",
    label: "Projects",
    supportsBadged: false,
    icon: <CubeIcon className="size-4 shrink-0" />,
  },
  views: {
    id: "views",
    label: "Views",
    supportsBadged: false,
    icon: <LayersIcon className="size-4 shrink-0" />,
  },
  automations: {
    id: "automations",
    label: "Automations",
    supportsBadged: false,
    icon: <AutomationsIcon className="size-4 shrink-0" />,
  },
  members: {
    id: "members",
    label: "Members",
    supportsBadged: false,
    icon: <UsersGroupIcon className="size-4 shrink-0" />,
  },
  teams: {
    id: "teams",
    label: "Teams",
    supportsBadged: false,
    icon: <TeamSquareIcon className="size-4 shrink-0" />,
  },
};

const VISIBILITY_LABELS: Record<SidebarItemVisibility, string> = {
  always: "Always show",
  badged: "Show when badged",
  hidden: "Don't show",
};

const BADGE_STYLE_OPTIONS: Array<{
  id: SidebarBadgeStyle;
  label: string;
}> = [
  { id: "count", label: "Count" },
  { id: "dot", label: "Dot" },
  { id: "none", label: "None" },
];

interface CustomizeSidebarModalProps {
  open: boolean;
  prefs: SidebarPreferences;
  onChange: (next: SidebarPreferences) => void;
  onClose: () => void;
}

export function CustomizeSidebarModal(props: CustomizeSidebarModalProps) {
  if (!props.open) return null;
  return <CustomizeSidebarDialog {...props} />;
}

function CustomizeSidebarDialog({
  prefs,
  onChange,
  onClose,
}: CustomizeSidebarModalProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [dragging, setDragging] = useState<{
    group: "personal" | "workspace";
    id: string;
  } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const modalBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (!openMenu) return;
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-sidebar-menu-root]")) {
        setOpenMenu(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (openMenu) {
        e.stopPropagation();
        setOpenMenu(null);
      } else {
        onClose();
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [openMenu, onClose]);

  const isModified =
    JSON.stringify(prefs) !== JSON.stringify(DEFAULT_SIDEBAR_PREFS);

  function setItemVisibility(
    id: PersonalSidebarItemId | WorkspaceSidebarItemId,
    nextVal: SidebarItemVisibility,
  ) {
    onChange({
      ...prefs,
      visibility: {
        ...prefs.visibility,
        [id]: nextVal,
      },
    });
    setOpenMenu(null);
  }

  function handleDrop(
    group: "personal" | "workspace",
    targetId: string,
  ) {
    if (!dragging || dragging.group !== group || dragging.id === targetId) {
      setDragging(null);
      setDragOverId(null);
      return;
    }

    if (group === "personal") {
      const next = [...prefs.personalOrder];
      const fromIdx = next.indexOf(dragging.id as PersonalSidebarItemId);
      const toIdx = next.indexOf(targetId as PersonalSidebarItemId);
      if (fromIdx !== -1 && toIdx !== -1) {
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        onChange({ ...prefs, personalOrder: next });
      }
    } else {
      const next = [...prefs.workspaceOrder];
      const fromIdx = next.indexOf(dragging.id as WorkspaceSidebarItemId);
      const toIdx = next.indexOf(targetId as WorkspaceSidebarItemId);
      if (fromIdx !== -1 && toIdx !== -1) {
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        onChange({ ...prefs, workspaceOrder: next });
      }
    }

    setDragging(null);
    setDragOverId(null);
  }

  function renderSectionRows(
    group: "personal" | "workspace",
    items: SidebarItemMeta[],
  ) {
    return (
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-canvas)]/55 py-1">
        {items.map((item, idx) => {
          const val = prefs.visibility[item.id];
          const isHidden = val === "hidden";
          const menuId = `item:${item.id}`;
          const menuOpen = openMenu === menuId;
          const openUpward =
            group === "workspace" && idx >= items.length - 2;
          const isDropTarget =
            dragOverId === item.id &&
            dragging?.group === group &&
            dragging.id !== item.id;

          const options: SidebarItemVisibility[] = item.supportsBadged
            ? ["always", "badged", "hidden"]
            : ["always", "hidden"];

          return (
            <div
              key={item.id}
              draggable
              onDragStart={() => {
                setOpenMenu(null);
                setDragging({ group, id: item.id });
              }}
              onDragOver={(e) => {
                if (dragging?.group !== group) return;
                e.preventDefault();
                setDragOverId(item.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(group, item.id);
              }}
              onDragEnd={() => {
                setDragging(null);
                setDragOverId(null);
              }}
              className={`group relative flex h-10 items-center justify-between gap-3 px-3 transition ${
                isDropTarget
                  ? "border-t-2 border-t-[var(--plane-accent)] bg-[var(--plane-hover)]"
                  : "hover:bg-[var(--plane-hover)]/60"
              }`}
            >
              {/* Left: Grip Handle + Icon + Name */}
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  title="Drag to reorder"
                  className="cursor-grab text-[var(--plane-text-muted)]/55 transition group-hover:text-[var(--plane-text-muted)] active:cursor-grabbing"
                >
                  <GripDotsIcon className="size-3" />
                </span>
                <span
                  className={`transition ${
                    isHidden
                      ? "text-[var(--plane-text-muted)]/50"
                      : "text-[var(--plane-text-secondary)]"
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`truncate text-[13.5px] font-medium transition ${
                    isHidden
                      ? "text-[var(--plane-text-muted)]/60"
                      : "text-[var(--plane-text)]"
                  }`}
                >
                  {item.label}
                </span>
              </div>

              {/* Right: Visibility Dropdown */}
              <div data-sidebar-menu-root className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenMenu(menuOpen ? null : menuId)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] font-normal text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                >
                  <span>{VISIBILITY_LABELS[val]}</span>
                  <ChevronDownIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className={`animate-modal-in absolute right-0 z-50 w-44 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl ${
                      openUpward ? "bottom-8" : "top-8"
                    }`}
                  >
                    {options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        role="menuitemradio"
                        aria-checked={val === opt}
                        onClick={() => setItemVisibility(item.id, opt)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                      >
                        <span>{VISIBILITY_LABELS[opt]}</span>
                        {val === opt && (
                          <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const orderedPersonal = prefs.personalOrder.map((id) => PERSONAL_META[id]);
  const orderedWorkspace = prefs.workspaceOrder.map((id) => WORKSPACE_META[id]);

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Customize sidebar"
    >
      <div
        ref={modalBodyRef}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-2xl"
      >
        {/* Minimal Linear Header */}
        <div className="flex shrink-0 items-center justify-between px-5 pt-5 pb-3.5">
          <h2 className="text-[15px] font-semibold text-[var(--plane-text)]">
            Customize sidebar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize sidebar"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-5">
          {/* Default Badge Style Control */}
          <div className="flex h-12 items-center justify-between gap-3 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-canvas)]/55 px-4">
            <span className="text-[13.5px] font-medium text-[var(--plane-text)]">
              Default badge style
            </span>

            <div data-sidebar-menu-root className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu(openMenu === "badge" ? null : "badge")
                }
                aria-expanded={openMenu === "badge"}
                aria-haspopup="menu"
                className="inline-flex h-7 items-center gap-2 rounded-md px-2 text-[13px] text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
              >
                {prefs.badgeStyle === "count" && (
                  <span className="font-mono text-xs tabular-nums text-[var(--plane-text-muted)]">
                    1
                  </span>
                )}
                {prefs.badgeStyle === "dot" && (
                  <span className="size-1.5 rounded-full bg-[var(--plane-accent)]" />
                )}
                <span className="text-[var(--plane-text)]">
                  {BADGE_STYLE_OPTIONS.find((b) => b.id === prefs.badgeStyle)
                    ?.label ?? "Count"}
                </span>
                <ChevronDownIcon className="size-3.5 text-[var(--plane-text-muted)]" />
              </button>

              {openMenu === "badge" && (
                <div
                  role="menu"
                  className="animate-modal-in absolute top-8 right-0 z-50 w-40 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                >
                  {BADGE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={prefs.badgeStyle === opt.id}
                      onClick={() => {
                        onChange({ ...prefs, badgeStyle: opt.id });
                        setOpenMenu(null);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        {opt.id === "count" ? (
                          <span className="w-3 text-center font-mono text-[11px] text-[var(--plane-text-muted)]">
                            1
                          </span>
                        ) : opt.id === "dot" ? (
                          <span className="flex w-3 justify-center">
                            <span className="size-1.5 rounded-full bg-[var(--plane-accent)]" />
                          </span>
                        ) : (
                          <span className="w-3 text-center text-[11px] text-[var(--plane-text-muted)]">
                            —
                          </span>
                        )}
                        <span>{opt.label}</span>
                      </span>
                      {prefs.badgeStyle === opt.id && (
                        <CheckIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Personal Group */}
          <section className="space-y-2">
            <h3 className="px-0.5 text-xs font-medium text-[var(--plane-text-secondary)]">
              Personal
            </h3>
            {renderSectionRows("personal", orderedPersonal)}
          </section>

          {/* Workspace Group */}
          <section className="space-y-2">
            <h3 className="px-0.5 text-xs font-medium text-[var(--plane-text-secondary)]">
              Workspace
            </h3>
            {renderSectionRows("workspace", orderedWorkspace)}
          </section>

          {/* Quiet Reset Link when customized */}
          {isModified && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onChange(DEFAULT_SIDEBAR_PREFS)}
                className="text-xs font-medium text-[var(--plane-text-muted)] transition hover:text-[var(--plane-text)]"
              >
                Reset to defaults
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
