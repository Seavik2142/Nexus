"use client";

import { useMemo } from "react";
import { HomeAnalyticsRow } from "@/components/home/HomeAnalyticsRow";
import { HomeHeader } from "@/components/home/HomeHeader";
import { HomeKpiGrid } from "@/components/home/HomeKpiGrid";
import { HomeWorkQueues } from "@/components/home/HomeWorkQueues";
import type { WorkspaceProject } from "@/components/plane/SidebarActionModals";
import { computeHomeSummary } from "@/lib/home-metrics";
import type { IssueStatus, IssueSummary, TeamMember } from "@/types/issue";

interface HomeDashboardViewProps {
  userName: string | null;
  currentUserId: number | null;
  workspaceName: string;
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
  onOpenMembers: () => void;
}

export function HomeDashboardView({
  userName,
  currentUserId,
  workspaceName,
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
  onOpenMembers,
}: HomeDashboardViewProps) {
  const summary = useMemo(
    () => computeHomeSummary(issues, currentUserId),
    [issues, currentUserId],
  );

  return (
    <div className="animate-fade-up mx-auto max-w-[1320px] space-y-6 p-5 sm:p-7">
      <HomeHeader
        userName={userName}
        workspaceName={workspaceName}
        summary={summary}
        onOpenCreate={onOpenCreate}
        onOpenBoard={onOpenBoard}
        onOpenMyTasks={onOpenMyTasks}
      />

      <HomeKpiGrid
        summary={summary}
        onJumpToStatus={onJumpToStatus}
        onOpenMyTasks={onOpenMyTasks}
        onOpenInbox={onOpenInbox}
      />

      <HomeAnalyticsRow
        summary={summary}
        issues={issues}
        users={users}
        projects={projects}
        projectProgressMap={projectProgressMap}
        onJumpToStatus={onJumpToStatus}
        onSelectProject={onSelectProject}
        onOpenCreateProject={onOpenCreateProject}
        onOpenMembers={onOpenMembers}
      />

      <HomeWorkQueues
        summary={summary}
        onSelectIssue={onSelectIssue}
        onOpenWorkItems={onOpenWorkItems}
      />
    </div>
  );
}
