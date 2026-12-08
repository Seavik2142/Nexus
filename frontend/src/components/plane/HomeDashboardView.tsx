"use client";

import { useEffect, useMemo, useState } from "react";
import { HomeAnalyticsRow } from "@/components/home/HomeAnalyticsRow";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeKpiGrid } from "@/components/home/HomeKpiGrid";
import { HomeSupportScreen } from "@/components/home/HomeSupportScreen";
import { HomeWorkQueues } from "@/components/home/HomeWorkQueues";
import {
  ChevronRightIcon,
  HomeIcon,
  LifebuoyIcon,
  MinimizeScreenIcon,
} from "@/components/icons/IssueIcons";
import type { WorkspaceProject } from "@/components/plane/SidebarActionModals";
import { computeHomeSummary } from "@/lib/home-metrics";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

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
  onOpenAgent: () => void;
  onOpenMembers: () => void;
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
  onOpenAgent,
  onOpenMembers,
  onMutated,
}: HomeDashboardViewProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  const summary = useMemo(
    () => computeHomeSummary(issues, currentUserId),
    [issues, currentUserId],
  );

  // Esc closes Support screen first, then exits full-screen mode cleanly
  useEffect(() => {
    if (!supportOpen && !fullScreen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (supportOpen) {
        setSupportOpen(false);
      } else if (fullScreen) {
        setFullScreen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [supportOpen, fullScreen]);

  function exitAndRun(fn: () => void) {
    setFullScreen(false);
    fn();
  }

  const containerClass = fullScreen
    ? "fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[var(--plane-canvas)] text-[var(--plane-text)]"
    : "w-full";

  return (
    <div className={containerClass}>
      {/* Sticky Top Chrome Bar when in Full-Screen Mode */}
      {fullScreen && (
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <HomeIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
            <span className="truncate font-semibold text-[var(--plane-text)]">
              {workspaceName}
            </span>
            <span className="text-[var(--plane-text-muted)]">/</span>
            <span className="text-[var(--plane-text-secondary)]">
              Home Overview
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              <LifebuoyIcon className="size-3.5" />
              <span>Support</span>
            </button>
            <button
              type="button"
              onClick={() => setFullScreen(false)}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
            >
              <MinimizeScreenIcon className="size-3.5" />
              <span>Exit full screen</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Responsive Scroll Area */}
      <div
        className={
          fullScreen ? "min-h-0 flex-1 overflow-y-auto" : "w-full"
        }
      >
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
            onJumpToStatus={(status) => exitAndRun(() => onJumpToStatus(status))}
            onOpenMyTasks={() => exitAndRun(onOpenMyTasks)}
            onOpenInbox={() => exitAndRun(onOpenInbox)}
          />

          <HomeAnalyticsRow
            summary={summary}
            issues={issues}
            users={users}
            projects={projects}
            projectProgressMap={projectProgressMap}
            onJumpToStatus={(status) => exitAndRun(() => onJumpToStatus(status))}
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

          {/* Compact Workspace Support & Screen Footer Strip */}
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
                  View live system health, keyboard shortcuts, or log a support
                  request.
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
      </div>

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
