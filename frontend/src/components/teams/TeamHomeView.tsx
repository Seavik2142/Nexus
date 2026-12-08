"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  AutomationsIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CubeIcon,
  IssuesStackIcon,
  LinkIcon,
  MoreDotsIcon,
  PageDocIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TeamSquareIcon,
  TrashIcon,
  UsersGroupIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { formatCompactRelative } from "@/lib/inbox-utils";
import { getInitials } from "@/lib/issue-meta";
import type { TeamMember } from "@/types/issue";

type TeamHomeTab = "overview" | "documents" | "automations";

interface TeamPinnedResource {
  id: string;
  label: string;
  url: string;
}

interface StoredTeamHome {
  description: string;
  favorite: boolean;
  resources: TeamPinnedResource[];
}

interface StoredDocPreview {
  id: string;
  title: string;
  category?: string;
  authorName?: string;
  updatedAt?: string;
}

interface StoredAutomationPreview {
  id: string;
  title: string;
  description?: string;
  triggerLabel?: string;
  actionLabel?: string;
  enabled: boolean;
}

const TEAM_HOME_STORAGE_KEY = "nexus-team-home-v1";
const DOCS_STORAGE_KEY = "nexus-documents-v1";
const AUTOMATIONS_STORAGE_KEY = "nexus-automations-v2";

let teamResSeq = 0;

function createTeamResourceId(): string {
  teamResSeq += 1;
  return `tres-${Date.now()}-${teamResSeq}`;
}

/**
 * Crafted 3-card fanned team document stack matching Linear's Your Teams → Home
 * spotlight stage (Meeting notes, Team onboarding, Decision log).
 * Strictly GPU-composited hover/float motion with reduced-motion fallback.
 */
function TeamDocumentsFanIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group/fan relative flex h-32 items-center justify-center select-none"
    >
      {/* Left tilted card — Meeting notes */}
      <div className="w-32 -mr-5 translate-y-2.5 -rotate-6 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 text-left shadow-md transition-transform duration-200 ease-out group-hover/fan:-translate-x-2 group-hover/fan:-rotate-9 sm:w-36">
        <CalendarIcon className="size-3.5 text-[var(--plane-text-muted)]" />
        <p className="mt-2 truncate text-[11px] font-medium text-[var(--plane-text)]">
          Meeting notes
        </p>
        <p className="mt-0.5 text-[9px] text-[var(--plane-text-muted)]">
          Last updated 2h ago
        </p>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-4/5 rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-3/5 rounded-full bg-[var(--plane-elevated)]" />
        </div>
      </div>

      {/* Center elevated card — Team onboarding */}
      <div className="nexus-icon-float relative z-10 w-36 -translate-y-1.5 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3.5 text-left shadow-xl sm:w-40">
        <TeamSquareIcon className="size-3.5 text-[var(--plane-text-secondary)]" />
        <p className="mt-2 text-[11.5px] font-semibold leading-snug text-[var(--plane-text)]">
          Team onboarding
        </p>
        <p className="mt-0.5 text-[9.5px] text-[var(--plane-text-muted)]">
          Last updated 3w ago
        </p>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-5/6 rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-2/3 rounded-full bg-[var(--plane-elevated)]" />
        </div>
      </div>

      {/* Right tilted card — Decision log */}
      <div className="w-32 -ml-5 translate-y-2.5 rotate-6 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 text-left shadow-md transition-transform duration-200 ease-out group-hover/fan:translate-x-2 group-hover/fan:rotate-9 sm:w-36">
        <PageDocIcon className="size-3.5 text-[var(--plane-text-muted)]" />
        <p className="mt-2 truncate text-[11px] font-medium text-[var(--plane-text)]">
          Decision log
        </p>
        <p className="mt-0.5 text-[9px] text-[var(--plane-text-muted)]">
          Last updated 4d ago
        </p>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-4/5 rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-3/4 rounded-full bg-[var(--plane-elevated)]" />
        </div>
      </div>
    </div>
  );
}

interface TeamHomeViewProps {
  teamName: string;
  users: TeamMember[];
  onOpenDocuments: () => void;
  onOpenAutomations: () => void;
  onOpenAgent: () => void;
  onOpenIssues: () => void;
  onOpenProjects: () => void;
  onOpenMembers: () => void;
  onOpenTeams: () => void;
  onOpenCreateIssue: () => void;
}

export function TeamHomeView({
  teamName,
  users,
  onOpenDocuments,
  onOpenAutomations,
  onOpenAgent,
  onOpenIssues,
  onOpenProjects,
  onOpenMembers,
  onOpenTeams,
  onOpenCreateIssue,
}: TeamHomeViewProps) {
  const [activeTab, setActiveTab] = useState<TeamHomeTab>("overview");
  const [description, setDescription] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [resources, setResources] = useState<TeamPinnedResource[]>([]);

  const [docs, setDocs] = useState<StoredDocPreview[]>([]);
  const [docSearch, setDocSearch] = useState("");
  const [automations, setAutomations] = useState<StoredAutomationPreview[]>([]);

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [membersPopoverOpen, setMembersPopoverOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [resLabel, setResLabel] = useState("");
  const [resUrl, setResUrl] = useState("");

  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const addMenuRef = useRef<HTMLDivElement | null>(null);
  const membersPopoverRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted team home state, documents, and automations safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedTeam = window.localStorage.getItem(TEAM_HOME_STORAGE_KEY);
        if (savedTeam) {
          const parsed = JSON.parse(savedTeam) as Partial<StoredTeamHome>;
          if (typeof parsed.description === "string") {
            setDescription(parsed.description);
          }
          if (typeof parsed.favorite === "boolean") {
            setFavorite(parsed.favorite);
          }
          if (Array.isArray(parsed.resources)) {
            setResources(parsed.resources);
          }
        }
        const savedDocs = window.localStorage.getItem(DOCS_STORAGE_KEY);
        if (savedDocs) {
          const parsedDocs = JSON.parse(savedDocs) as StoredDocPreview[];
          if (Array.isArray(parsedDocs)) setDocs(parsedDocs);
        }
        const savedAutos = window.localStorage.getItem(AUTOMATIONS_STORAGE_KEY);
        if (savedAutos) {
          const parsedAutos = JSON.parse(
            savedAutos,
          ) as StoredAutomationPreview[];
          if (Array.isArray(parsedAutos)) setAutomations(parsedAutos);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const persistTeamHome = useCallback(
    (
      nextDescription: string,
      nextFavorite: boolean,
      nextResources: TeamPinnedResource[],
    ) => {
      try {
        const payload: StoredTeamHome = {
          description: nextDescription,
          favorite: nextFavorite,
          resources: nextResources,
        };
        window.localStorage.setItem(
          TEAM_HOME_STORAGE_KEY,
          JSON.stringify(payload),
        );
      } catch {
        // Ignore storage errors
      }
    },
    [],
  );

  // Dismiss popovers & modal on outside click / Esc
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        moreMenuOpen &&
        moreMenuRef.current &&
        !moreMenuRef.current.contains(target)
      ) {
        setMoreMenuOpen(false);
      }
      if (
        addMenuOpen &&
        addMenuRef.current &&
        !addMenuRef.current.contains(target)
      ) {
        setAddMenuOpen(false);
      }
      if (
        membersPopoverOpen &&
        membersPopoverRef.current &&
        !membersPopoverRef.current.contains(target)
      ) {
        setMembersPopoverOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (moreMenuOpen || addMenuOpen || membersPopoverOpen) {
        setMoreMenuOpen(false);
        setAddMenuOpen(false);
        setMembersPopoverOpen(false);
      } else if (resourceModalOpen) {
        setResourceModalOpen(false);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [moreMenuOpen, addMenuOpen, membersPopoverOpen, resourceModalOpen]);

  async function handleCopyTeamLink() {
    try {
      const url =
        typeof window !== "undefined" ? window.location.href : "/issues";
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  function handleDescriptionChange(val: string) {
    setDescription(val);
    persistTeamHome(val, favorite, resources);
  }

  function handleToggleFavorite() {
    const next = !favorite;
    setFavorite(next);
    persistTeamHome(description, next, resources);
  }

  function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    const label = resLabel.trim();
    const rawUrl = resUrl.trim();
    if (!label || !rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const next = [
      ...resources,
      { id: createTeamResourceId(), label, url: normalized },
    ];
    setResources(next);
    persistTeamHome(description, favorite, next);
    setResLabel("");
    setResUrl("");
    setResourceModalOpen(false);
  }

  function handleRemoveResource(id: string) {
    const next = resources.filter((r) => r.id !== id);
    setResources(next);
    persistTeamHome(description, favorite, next);
  }

  function handleToggleAutomation(id: string) {
    const next = automations.map((a) =>
      a.id === id ? { ...a, enabled: !a.enabled } : a,
    );
    setAutomations(next);
    try {
      const raw = window.localStorage.getItem(AUTOMATIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<{ id: string; enabled: boolean }>;
        if (Array.isArray(parsed)) {
          const synced = parsed.map((item) =>
            item.id === id ? { ...item, enabled: !item.enabled } : item,
          );
          window.localStorage.setItem(
            AUTOMATIONS_STORAGE_KEY,
            JSON.stringify(synced),
          );
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) => d.title.toLowerCase().includes(q));
  }, [docs, docSearch]);

  const memberCount = Math.max(1, users.length);

  return (
    <div className="animate-fade-up flex h-full min-h-0 w-full flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Linear Team Chrome Header (h-10) */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/35">
            <TeamSquareIcon className="size-3.5" />
          </span>

          <span className="truncate text-[13px] font-medium text-[var(--plane-text)]">
            {teamName}
          </span>

          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-label={favorite ? "Remove team from favorites" : "Favorite team"}
            aria-pressed={favorite}
            className={`flex size-6 shrink-0 items-center justify-center rounded-md transition hover:bg-[var(--plane-hover)] ${
              favorite
                ? "text-amber-500"
                : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
            }`}
          >
            <StarIcon filled={favorite} className="size-3.5" />
          </button>

          {/* ••• Team Actions Menu */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-label="Team actions"
              aria-expanded={moreMenuOpen}
              className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <MoreDotsIcon className="size-3.5" />
            </button>

            {moreMenuOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-8 left-0 z-50 w-48 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenIssues();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <IssuesStackIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Team issues</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenProjects();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <CubeIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Team projects</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenMembers();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <UsersGroupIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Manage members</span>
                </button>
                <div className="my-1 border-t border-[var(--plane-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenTeams();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <TeamSquareIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>All teams</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Copy Team Link */}
        <button
          type="button"
          onClick={() => void handleCopyTeamLink()}
          title="Copy team link"
          aria-label="Copy team link"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          {copiedLink ? (
            <CheckIcon className="size-3.5 text-emerald-500" />
          ) : (
            <LinkIcon className="size-3.5" />
          )}
        </button>
      </header>

      {/* Row 2: Pill Tab Strip (Overview | Documents | Automations) + "+ Add" */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="Team home sections"
          className="flex items-center gap-1.5 overflow-x-auto"
        >
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "documents", label: "Documents" },
              { id: "automations", label: "Automations" },
            ] as Array<{ id: TeamHomeTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                  active
                    ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                    : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: + Add Pill Popover */}
        <div ref={addMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setAddMenuOpen((prev) => !prev)}
            aria-expanded={addMenuOpen}
            aria-haspopup="menu"
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
          >
            <PlusIcon className="size-3.5" />
            <span>Add</span>
          </button>

          {addMenuOpen && (
            <div
              role="menu"
              className="animate-modal-in absolute top-9 right-0 z-50 w-52 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onOpenDocuments();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <PageDocIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>Create document</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onOpenAutomations();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <AutomationsIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>Create automation</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onOpenAgent();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <AgentPlaneIcon className="size-3.5 text-[var(--plane-accent-text)]" />
                <span>Import with Agent</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  setResourceModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <LinkIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>Add resource link</span>
              </button>

              <div className="my-1 border-t border-[var(--plane-border)]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onOpenCreateIssue();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <PlusIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>New team issue</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {activeTab === "overview" ? (
          /* ===================== 1. TEAM OVERVIEW TAB ===================== */
          <div className="animate-fade-up mx-auto w-full max-w-[1040px] space-y-6 px-5 py-8 sm:px-10 sm:py-10">
            {/* Team Identity Header */}
            <div className="space-y-2.5">
              <span className="flex size-7 items-center justify-center rounded-md bg-rose-500/15 text-rose-500 ring-1 ring-rose-500/35">
                <TeamSquareIcon className="size-4" />
              </span>

              <div className="space-y-1">
                <h1 className="text-balance text-2xl font-semibold text-[var(--plane-text)] sm:text-[26px]">
                  {teamName}
                </h1>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  placeholder="Add a description..."
                  aria-label="Team description"
                  className="w-full bg-transparent text-[14px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                />
              </div>

              {/* Member Count Pill + Quick Roster Popover (matches screenshot) */}
              <div ref={membersPopoverRef} className="relative pt-1">
                <button
                  type="button"
                  onClick={() => setMembersPopoverOpen((prev) => !prev)}
                  aria-expanded={membersPopoverOpen}
                  className="inline-flex items-center gap-2 rounded-md py-1 pr-2 text-xs text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
                >
                  <span className="flex -space-x-1.5">
                    {users.length > 0 ? (
                      users.slice(0, 3).map((u) => (
                        <span
                          key={u.id}
                          className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text)] ring-2 ring-[var(--plane-canvas)]"
                        >
                          {getInitials(u.name)}
                        </span>
                      ))
                    ) : (
                      <span className="flex size-5 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text)] ring-2 ring-[var(--plane-canvas)]">
                        {getInitials(teamName)}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums">
                    {memberCount} {memberCount === 1 ? "member" : "members"}
                  </span>
                </button>

                {membersPopoverOpen && (
                  <div className="animate-modal-in absolute top-9 left-0 z-40 w-64 overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-xl">
                    <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-3 py-2">
                      <span className="text-[11px] font-semibold text-[var(--plane-text-muted)]">
                        Team members ({memberCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setMembersPopoverOpen(false);
                          onOpenMembers();
                        }}
                        className="text-[11px] font-medium text-[var(--plane-accent-text)] hover:underline"
                      >
                        Manage
                      </button>
                    </div>
                    <div className="max-h-52 divide-y divide-[var(--plane-border)]/60 overflow-y-auto">
                      {users.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs"
                        >
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9.5px] font-semibold text-[var(--plane-text)]">
                            {getInitials(u.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--plane-text)]">
                              {u.name}
                            </p>
                            <p className="truncate text-[10.5px] text-[var(--plane-text-muted)]">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Pinned Team Resources (only when added) */}
            {resources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {resources.map((res) => (
                  <div
                    key={res.id}
                    className="group inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] py-1 pl-2.5 pr-1.5 text-xs"
                  >
                    <LinkIcon className="size-3 text-[var(--plane-text-muted)]" />
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[var(--plane-text)] hover:text-[var(--plane-accent-text)]"
                    >
                      {res.label}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveResource(res.id)}
                      aria-label={`Remove ${res.label}`}
                      className="rounded p-0.5 text-[var(--plane-text-muted)] opacity-0 transition hover:text-rose-500 group-hover:opacity-100 focus:opacity-100"
                    >
                      <TrashIcon className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Signature Dashed Team Document Import Spotlight Stage */}
            <section
              aria-label="Team documents spotlight"
              className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--plane-border-strong)]/65 bg-[var(--plane-surface)]/30 px-6 py-14 text-center sm:py-20"
            >
              <TeamDocumentsFanIllustration />

              <h2 className="mt-7 text-balance text-[14.5px] font-semibold text-[var(--plane-text)]">
                Import your existing documents
              </h2>
              <p className="mt-1.5 max-w-md text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
                Nexus Agent brings over your documents from the tools you
                already use
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAgent}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
                >
                  <AgentPlaneIcon className="size-3.5" />
                  <span>Import with Agent</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span>Create document</span>
                </button>
              </div>
            </section>
          </div>
        ) : activeTab === "documents" ? (
          /* ===================== 2. TEAM DOCUMENTS TAB ===================== */
          <div className="animate-fade-up mx-auto w-full max-w-[1040px] space-y-4 px-5 py-6 sm:px-10 sm:py-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--plane-text)]">
                  Team Documents
                </h2>
                <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                  Meeting notes, onboarding guides, and decision logs for{" "}
                  {teamName}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-48 sm:w-56">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
                  <input
                    type="text"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Find documents..."
                    aria-label="Find team documents"
                    className="h-8 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] pr-3 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>New document</span>
                </button>
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--plane-border-strong)]/65 bg-[var(--plane-surface)]/30 px-6 py-16 text-center">
                <TeamDocumentsFanIllustration />
                <p className="mt-6 text-sm font-semibold text-[var(--plane-text)]">
                  {docSearch ? "No matching documents" : "No team documents yet"}
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--plane-text-secondary)]">
                  Start capturing meeting notes, team onboarding playbooks, or
                  architecture decision logs.
                </p>
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Create document</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                {filteredDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={onOpenDocuments}
                    className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--plane-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PageDocIcon className="size-4 shrink-0 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-accent-text)]" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                          {doc.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--plane-text-muted)]">
                          {doc.authorName ?? teamName}
                          {doc.updatedAt
                            ? ` · Updated ${formatCompactRelative(doc.updatedAt)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <ChevronRightIcon className="size-3.5 shrink-0 text-[var(--plane-text-muted)]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ===================== 3. TEAM AUTOMATIONS TAB ===================== */
          <div className="animate-fade-up mx-auto w-full max-w-[1040px] space-y-4 px-5 py-6 sm:px-10 sm:py-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--plane-text)]">
                  Team Automations
                </h2>
                <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                  Workflow rules and scheduled summaries active for {teamName}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAutomations}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <PlusIcon className="size-3.5" />
                <span>Open Automations</span>
              </button>
            </div>

            {automations.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--plane-border-strong)]/65 bg-[var(--plane-surface)]/30 px-6 py-16 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-accent-text)]">
                  <AutomationsIcon className="size-5" />
                </span>
                <p className="mt-4 text-sm font-semibold text-[var(--plane-text)]">
                  Automate repetitive team work
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--plane-text-secondary)]">
                  Create custom trigger-and-action workflows or pick a Linear
                  template in Automations.
                </p>
                <button
                  type="button"
                  onClick={onOpenAutomations}
                  className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <span>Browse templates</span>
                  <ChevronRightIcon className="size-3.5" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                {automations.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                        {rule.title}
                      </p>
                      {rule.description && (
                        <p className="mt-0.5 truncate text-xs text-[var(--plane-text-secondary)]">
                          {rule.description}
                        </p>
                      )}
                      {(rule.triggerLabel || rule.actionLabel) && (
                        <p className="mt-1 text-[11px] text-[var(--plane-text-muted)]">
                          {rule.triggerLabel ?? "Trigger"} →{" "}
                          {rule.actionLabel ?? "Action"}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={onOpenAutomations}
                        className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                      >
                        Configure
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`Toggle ${rule.title}`}
                        onClick={() => handleToggleAutomation(rule.id)}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                          rule.enabled
                            ? "bg-[var(--plane-accent)]"
                            : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                        }`}
                      >
                        <span
                          className={`inline-block size-3.5 transform rounded-full bg-white shadow-xs transition ${
                            rule.enabled ? "translate-x-4.5" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Resource Link Modal */}
      {resourceModalOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setResourceModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add team resource link"
        >
          <form
            onSubmit={handleAddResource}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
          >
            <div className="flex h-11 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
              <span className="text-xs font-semibold text-[var(--plane-text)]">
                Add team resource link
              </span>
              <button
                type="button"
                onClick={() => setResourceModalOpen(false)}
                aria-label="Close modal"
                className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Title
                </span>
                <input
                  type="text"
                  value={resLabel}
                  onChange={(e) => setResLabel(e.target.value)}
                  placeholder="e.g. Onboarding Playbook, Team Repo"
                  autoFocus
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  URL
                </span>
                <input
                  type="text"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 py-2.5">
              <button
                type="button"
                onClick={() => setResourceModalOpen(false)}
                className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!resLabel.trim() || !resUrl.trim()}
                className="inline-flex h-7 items-center rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
              >
                Add link
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
