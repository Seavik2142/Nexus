"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HomeAnalyticsRow } from "@/components/home/HomeAnalyticsRow";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeKpiGrid } from "@/components/home/HomeKpiGrid";
import { HomeSupportScreen } from "@/components/home/HomeSupportScreen";
import { HomeWorkQueues } from "@/components/home/HomeWorkQueues";
import {
  AgentPlaneIcon,
  BuildingIcon,
  CheckIcon,
  ChevronRightIcon,
  CubeIcon,
  ExpandScreenIcon,
  FocusTargetIcon,
  LifebuoyIcon,
  LinkIcon,
  MinimizeScreenIcon,
  MoreDotsIcon,
  PageDocIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import type { WorkspaceProject } from "@/components/plane/SidebarActionModals";
import { computeHomeSummary } from "@/lib/home-metrics";
import { formatCompactRelative } from "@/lib/inbox-utils";
import { getInitials } from "@/lib/issue-meta";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

type HomeWorkspaceTab = "overview" | "documents" | "dashboard";

interface PinnedResource {
  id: string;
  label: string;
  url: string;
}

interface StoredWorkspaceOverview {
  description: string;
  resources: PinnedResource[];
}

interface StoredDocumentPreview {
  id: string;
  title: string;
  category?: string;
  pinned?: boolean;
  authorName?: string;
  updatedAt?: string;
}

const OVERVIEW_STORAGE_KEY = "nexus-workspace-overview-v1";
const DOCS_STORAGE_KEY = "nexus-documents-v1";

let resourceSeq = 0;

function createResourceId(): string {
  resourceSeq += 1;
  return `res-${Date.now()}-${resourceSeq}`;
}

/**
 * Crafted 3-card fanned document stack illustration matching Linear's
 * Workspace Overview spotlight stage (compositor-only hover motion).
 */
function WorkspaceDocumentsFanIllustration() {
  return (
    <div
      aria-hidden="true"
      className="group/fan relative flex h-32 items-center justify-center select-none"
    >
      {/* Left tilted card — Security policy */}
      <div className="w-32 -mr-5 translate-y-2.5 -rotate-6 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 text-left shadow-md transition-transform duration-200 ease-out group-hover/fan:-translate-x-2 group-hover/fan:-rotate-9 sm:w-36">
        <ShieldCheckIcon className="size-3.5 text-[var(--plane-text-muted)]" />
        <p className="mt-2 truncate text-[11px] font-medium text-[var(--plane-text)]">
          Security policy
        </p>
        <p className="mt-0.5 text-[9px] text-[var(--plane-text-muted)]">
          Last updated 2mo ago
        </p>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-4/5 rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-3/5 rounded-full bg-[var(--plane-elevated)]" />
        </div>
      </div>

      {/* Center elevated card — Company handbook */}
      <div className="nexus-icon-float relative z-10 w-36 -translate-y-1.5 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3.5 text-left shadow-xl sm:w-40">
        <BuildingIcon className="size-3.5 text-[var(--plane-text-secondary)]" />
        <p className="mt-2 text-[11.5px] font-semibold leading-snug text-[var(--plane-text)]">
          Company handbook
        </p>
        <p className="mt-0.5 text-[9.5px] text-[var(--plane-text-muted)]">
          Last updated 5d ago
        </p>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1 w-full rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-5/6 rounded-full bg-[var(--plane-elevated)]" />
          <div className="h-1 w-2/3 rounded-full bg-[var(--plane-elevated)]" />
        </div>
      </div>

      {/* Right tilted card — Mission and values */}
      <div className="w-32 -ml-5 translate-y-2.5 rotate-6 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3 text-left shadow-md transition-transform duration-200 ease-out group-hover/fan:translate-x-2 group-hover/fan:rotate-9 sm:w-36">
        <FocusTargetIcon className="size-3.5 text-[var(--plane-text-muted)]" />
        <p className="mt-2 truncate text-[11px] font-medium text-[var(--plane-text)]">
          Mission and values
        </p>
        <p className="mt-0.5 text-[9px] text-[var(--plane-text-muted)]">
          Last updated 1y ago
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

interface HomeDashboardViewProps {
  userName: string | null;
  currentUserId: number | null;
  workspaceName: string;
  apiOnline: boolean;
  issues: IssueSummary[];
  users: TeamMember[];
  projects: WorkspaceProject[];
  projectProgressMap: Record<string, number>;
  onSelectIssue: (key: string) => void;
  onSelectProject: (projectId: string) => void;
  onOpenCreate: () => void;
  onOpenCreateProject: () => void;
  onJumpToStatus: (status: IssueStatus) => void;
  onOpenWorkItems: () => void;
  onOpenBoard: () => void;
  onOpenMyTasks: () => void;
  onOpenInbox: () => void;
  onOpenReviews: () => void;
  onOpenDocuments: () => void;
  onOpenAgent: () => void;
  onOpenMembers: () => void;
  onOpenSettings: () => void;
  onMutated: () => Promise<void>;
}

export function HomeDashboardView({
  userName,
  currentUserId,
  workspaceName,
  apiOnline,
  issues,
  users,
  projects,
  projectProgressMap,
  onSelectIssue,
  onSelectProject,
  onOpenCreate,
  onOpenCreateProject,
  onJumpToStatus,
  onOpenWorkItems,
  onOpenBoard,
  onOpenMyTasks,
  onOpenInbox,
  onOpenReviews,
  onOpenDocuments,
  onOpenAgent,
  onOpenMembers,
  onOpenSettings,
  onMutated,
}: HomeDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<HomeWorkspaceTab>("overview");
  const [fullScreen, setFullScreen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // Persisted Overview description & pinned resources
  const [description, setDescription] = useState("");
  const [resources, setResources] = useState<PinnedResource[]>([]);
  const [docs, setDocs] = useState<StoredDocumentPreview[]>([]);
  const [docSearch, setDocSearch] = useState("");

  // Popovers & Resource Modal
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [resLabel, setResLabel] = useState("");
  const [resUrl, setResUrl] = useState("");

  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const addMenuRef = useRef<HTMLDivElement | null>(null);

  const summary = useMemo(
    () => computeHomeSummary(issues, currentUserId),
    [issues, currentUserId],
  );

  const workspaceInitials = getInitials(workspaceName);

  // Hydrate persisted Overview description, pinned resources, and Documents list
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedOverview = window.localStorage.getItem(OVERVIEW_STORAGE_KEY);
        if (savedOverview) {
          const parsed = JSON.parse(savedOverview) as Partial<StoredWorkspaceOverview>;
          if (typeof parsed.description === "string") {
            setDescription(parsed.description);
          }
          if (Array.isArray(parsed.resources)) {
            setResources(parsed.resources);
          }
        }
        const savedDocs = window.localStorage.getItem(DOCS_STORAGE_KEY);
        if (savedDocs) {
          const parsedDocs = JSON.parse(savedDocs) as StoredDocumentPreview[];
          if (Array.isArray(parsedDocs)) {
            setDocs(parsedDocs);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const persistOverview = useCallback(
    (nextDesc: string, nextResources: PinnedResource[]) => {
      try {
        const payload: StoredWorkspaceOverview = {
          description: nextDesc,
          resources: nextResources,
        };
        window.localStorage.setItem(
          OVERVIEW_STORAGE_KEY,
          JSON.stringify(payload),
        );
      } catch {
        // Ignore storage errors
      }
    },
    [],
  );

  // Dismiss popovers, modals, Support screen, or full-screen cleanly on Esc / outside click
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
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (moreMenuOpen || addMenuOpen) {
        setMoreMenuOpen(false);
        setAddMenuOpen(false);
      } else if (resourceModalOpen) {
        setResourceModalOpen(false);
      } else if (supportOpen) {
        setSupportOpen(false);
      } else if (fullScreen) {
        setFullScreen(false);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreMenuOpen, addMenuOpen, resourceModalOpen, supportOpen, fullScreen]);

  function exitAndRun(fn: () => void) {
    setFullScreen(false);
    fn();
  }

  async function handleCopyWorkspaceLink() {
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

  function handleDescriptionChange(nextValue: string) {
    setDescription(nextValue);
    persistOverview(nextValue, resources);
  }

  function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    const label = resLabel.trim();
    const rawUrl = resUrl.trim();
    if (!label || !rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : `https://${rawUrl}`;
    const next: PinnedResource[] = [
      ...resources,
      { id: createResourceId(), label, url: normalizedUrl },
    ];
    setResources(next);
    persistOverview(description, next);
    setResLabel("");
    setResUrl("");
    setResourceModalOpen(false);
  }

  function handleRemoveResource(id: string) {
    const next = resources.filter((r) => r.id !== id);
    setResources(next);
    persistOverview(description, next);
  }

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((doc) => doc.title.toLowerCase().includes(q));
  }, [docs, docSearch]);

  const containerClass = fullScreen
    ? "fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]"
    : "flex h-full min-h-0 w-full flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]";

  return (
    <div className={containerClass}>
      {/* Row 1: Linear Workspace Chrome Header (h-10) */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-sky-500 text-[9.5px] font-semibold text-white">
            {workspaceInitials}
          </span>
          <span className="truncate text-[13px] font-medium text-[var(--plane-text)]">
            {workspaceName}
          </span>

          {/* ••• Workspace Actions Menu */}
          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-label="Workspace actions"
              aria-expanded={moreMenuOpen}
              className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <MoreDotsIcon className="size-3.5" />
            </button>

            {moreMenuOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-8 left-0 z-50 w-52 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setFullScreen((prev) => !prev);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  {fullScreen ? (
                    <MinimizeScreenIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  ) : (
                    <ExpandScreenIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  )}
                  <span>{fullScreen ? "Exit full screen" : "Full screen"}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setSupportOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <LifebuoyIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Support &amp; diagnostics</span>
                </button>

                <div className="my-1 border-t border-[var(--plane-border)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    exitAndRun(onOpenSettings);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <SettingsIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                  <span>Workspace settings</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Copy Workspace Link + Exit Full Screen when expanded */}
        <div className="flex shrink-0 items-center gap-1.5">
          {fullScreen && (
            <button
              type="button"
              onClick={() => setFullScreen(false)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
            >
              <MinimizeScreenIcon className="size-3.5" />
              <span>Exit full screen</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyWorkspaceLink()}
            title="Copy workspace link"
            aria-label="Copy workspace link"
            className="inline-flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            {copiedLink ? (
              <CheckIcon className="size-3.5 text-emerald-500" />
            ) : (
              <LinkIcon className="size-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Row 2: Pill Tab Strip (Overview | Documents | Dashboard) + "+ Add" Pill */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="Home workspace sections"
          className="flex items-center gap-1.5 overflow-x-auto"
        >
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "documents", label: "Documents" },
              { id: "dashboard", label: "Dashboard" },
            ] as Array<{ id: HomeWorkspaceTab; label: string }>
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
                {tab.id === "documents" && docs.length > 0 && (
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                    {docs.length}
                  </span>
                )}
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
                  exitAndRun(onOpenDocuments);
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
                  exitAndRun(onOpenAgent);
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
                  onOpenCreate();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <PlusIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>New issue</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  onOpenCreateProject();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
              >
                <CubeIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                <span>New project</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Scrollable Content Area */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {activeTab === "overview" ? (
          /* ===================== 1. LINEAR OVERVIEW TAB ===================== */
          <div className="animate-fade-up mx-auto w-full max-w-[1040px] space-y-6 px-5 py-8 sm:px-10 sm:py-10">
            {/* Workspace Identity Block */}
            <div className="space-y-2.5">
              <span className="flex size-7 items-center justify-center rounded-md bg-sky-500 text-xs font-semibold text-white">
                {workspaceInitials}
              </span>

              <div className="space-y-1">
                <h1 className="text-balance text-2xl font-semibold text-[var(--plane-text)] sm:text-[26px]">
                  {workspaceName}
                </h1>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  placeholder="Add a description..."
                  aria-label="Workspace description"
                  className="w-full bg-transparent text-[14px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
                />
              </div>
            </div>

            {/* Pinned External Links (only visible once added via "+ Add") */}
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

            {/* Signature Dashed Document Import Spotlight Stage */}
            <section
              aria-label="Workspace documents spotlight"
              className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--plane-border-strong)]/65 bg-[var(--plane-surface)]/30 px-6 py-14 text-center sm:py-20"
            >
              <WorkspaceDocumentsFanIllustration />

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
                  onClick={() => exitAndRun(onOpenAgent)}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.98]"
                >
                  <AgentPlaneIcon className="size-3.5" />
                  <span>Import with Agent</span>
                </button>

                <button
                  type="button"
                  onClick={() => exitAndRun(onOpenDocuments)}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span>Create document</span>
                </button>
              </div>
            </section>
          </div>
        ) : activeTab === "documents" ? (
          /* ===================== 2. DOCUMENTS TAB ===================== */
          <div className="animate-fade-up mx-auto w-full max-w-[1040px] space-y-4 px-5 py-6 sm:px-10 sm:py-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--plane-text)]">
                  Workspace Documents
                </h2>
                <p className="mt-0.5 text-xs text-[var(--plane-text-muted)]">
                  Specs, handbooks, RFCs, and runbooks linked to {workspaceName}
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
                    aria-label="Find documents"
                    className="h-8 w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] pr-3 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => exitAndRun(onOpenDocuments)}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>New document</span>
                </button>
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--plane-border-strong)]/65 bg-[var(--plane-surface)]/30 px-6 py-16 text-center">
                <WorkspaceDocumentsFanIllustration />
                <p className="mt-6 text-sm font-semibold text-[var(--plane-text)]">
                  {docSearch
                    ? "No matching documents"
                    : "No workspace documents yet"}
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--plane-text-secondary)]">
                  Create a product spec, company handbook, or engineering RFC in
                  Nexus Documents.
                </p>
                <button
                  type="button"
                  onClick={() => exitAndRun(onOpenDocuments)}
                  className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>Open Documents</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                {filteredDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => exitAndRun(onOpenDocuments)}
                    className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[var(--plane-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PageDocIcon className="size-4 shrink-0 text-[var(--plane-text-muted)] group-hover:text-[var(--plane-accent-text)]" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                          {doc.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--plane-text-muted)]">
                          {doc.authorName ?? workspaceName}
                          {doc.updatedAt
                            ? ` · Updated ${formatCompactRelative(doc.updatedAt)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {doc.category && (
                        <span className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-0.5 text-[10.5px] font-medium capitalize text-[var(--plane-text-secondary)]">
                          {doc.category}
                        </span>
                      )}
                      <ChevronRightIcon className="size-3.5 text-[var(--plane-text-muted)]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ===================== 3. EXECUTIVE DASHBOARD TAB ===================== */
          <div
            className={`animate-fade-up mx-auto space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8 ${
              fullScreen ? "max-w-[1520px]" : "max-w-[1360px]"
            }`}
          >
            <HomeHeader
              userName={userName}
              workspaceName={workspaceName}
              apiOnline={apiOnline}
              fullScreen={fullScreen}
              summary={summary}
              onToggleFullScreen={() => setFullScreen((prev) => !prev)}
              onOpenSupport={() => setSupportOpen(true)}
              onOpenCreate={onOpenCreate}
              onOpenBoard={() => exitAndRun(onOpenBoard)}
              onOpenMyTasks={() => exitAndRun(onOpenMyTasks)}
            />

            <HomeKpiGrid
              summary={summary}
              onJumpToStatus={(status) =>
                exitAndRun(() => onJumpToStatus(status))
              }
              onOpenMyTasks={() => exitAndRun(onOpenMyTasks)}
              onOpenInbox={() => exitAndRun(onOpenInbox)}
            />

            <HomeAnalyticsRow
              summary={summary}
              issues={issues}
              users={users}
              projects={projects}
              projectProgressMap={projectProgressMap}
              onJumpToStatus={(status) =>
                exitAndRun(() => onJumpToStatus(status))
              }
              onSelectProject={(projectId) =>
                exitAndRun(() => onSelectProject(projectId))
              }
              onOpenCreateProject={onOpenCreateProject}
              onOpenMembers={() => exitAndRun(onOpenMembers)}
            />

            <HomeWorkQueues
              summary={summary}
              onSelectIssue={(key) => exitAndRun(() => onSelectIssue(key))}
              onOpenWorkItems={() => exitAndRun(onOpenWorkItems)}
              onOpenCreate={onOpenCreate}
            />

            <footer className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-accent-text)]">
                  <LifebuoyIcon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--plane-text)]">
                    Workspace Support &amp; Shortcuts
                  </p>
                  <p className="truncate text-xs text-[var(--plane-text-muted)]">
                    View live system health, keyboard shortcuts, or log a
                    support request.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
              >
                <span>Open Support Center</span>
                <ChevronRightIcon className="size-3.5" />
              </button>
            </footer>
          </div>
        )}
      </div>

      {/* Add Pinned Resource Link Modal */}
      {resourceModalOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setResourceModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add workspace resource link"
        >
          <form
            onSubmit={handleAddResource}
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
          >
            <div className="flex h-11 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
              <span className="text-xs font-semibold text-[var(--plane-text)]">
                Add resource link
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
                  placeholder="e.g. Architecture Spec, Figma Kit"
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

      <HomeSupportScreen
        open={supportOpen}
        workspaceName={workspaceName}
        userName={userName}
        currentUserId={currentUserId}
        apiOnline={apiOnline}
        summary={summary}
        projectCount={projects.length}
        memberCount={users.length}
        onClose={() => setSupportOpen(false)}
        onSelectIssue={(key) => exitAndRun(() => onSelectIssue(key))}
        onOpenInbox={() => exitAndRun(onOpenInbox)}
        onOpenMyTasks={() => exitAndRun(onOpenMyTasks)}
        onOpenReviews={() => exitAndRun(onOpenReviews)}
        onOpenAgent={() => exitAndRun(onOpenAgent)}
        onOpenMembers={() => exitAndRun(onOpenMembers)}
        onMutated={onMutated}
      />
    </div>
  );
}
