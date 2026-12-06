"use client";

import { useEffect, useState } from "react";
import {
  CheckIcon,
  MoonIcon,
  PlusIcon,
  RefreshIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  SunIcon,
  TagIcon,
  TrashIcon,
  UserCheckIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import {
  API_BASE_URL,
  authApi,
  getErrorMessage,
  getFieldErrors,
  labelsApi,
  workspacesApi,
} from "@/lib/api";
import {
  formatRelativeTime,
  getInitials,
  LABEL_COLOR_PRESETS,
} from "@/lib/issue-meta";
import type { PlaneTheme } from "@/lib/use-plane-theme";
import type {
  AuthMeResponse,
  UserSessionInfo,
  WorkspaceMemberInfo,
  WorkspaceRole,
  WorkspaceSummary,
} from "@/types/auth";
import type { IssueLabel, TeamMember } from "@/types/issue";

export type SettingsTab = "general" | "members" | "labels" | "security";

interface ProjectSettingsViewProps {
  defaultTab?: SettingsTab;
  theme: PlaneTheme;
  onSetTheme: (theme: PlaneTheme) => void;
  authState: AuthMeResponse | null;
  users: TeamMember[];
  workspaceLabels: IssueLabel[];
  onLabelsChanged: () => Promise<void>;
  onAuthChanged: (next: AuthMeResponse | null) => void;
  onOpenAuth: () => void;
}

const ROLES: WorkspaceRole[] = ["owner", "admin", "member", "viewer"];

export function ProjectSettingsView({
  defaultTab = "general",
  theme,
  onSetTheme,
  authState,
  users,
  workspaceLabels,
  onLabelsChanged,
  onAuthChanged,
  onOpenAuth,
}: ProjectSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(defaultTab);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(
    null,
  );

  const workspaces = authState?.workspaces ?? [];
  const activeWorkspace: WorkspaceSummary | null =
    workspaces.find((w) => w.id === selectedWorkspaceId) ??
    workspaces[0] ??
    null;

  const tabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "general",
      label: "General",
      icon: <SettingsIcon className="h-4 w-4" />,
    },
    {
      id: "members",
      label: "Members & RBAC",
      icon: <UserCheckIcon className="h-4 w-4" />,
    },
    {
      id: "labels",
      label: `Labels (${workspaceLabels.length})`,
      icon: <TagIcon className="h-4 w-4" />,
    },
    {
      id: "security",
      label: "Sessions & Security",
      icon: <ShieldCheckIcon className="h-4 w-4" />,
    },
  ];

  return (
    <div className="animate-fade-up mx-auto max-w-[1120px] space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
            Project &amp; Workspace Settings
          </h2>
          <p className="mt-1 text-[13px] text-[var(--plane-text-secondary)]">
            Configure theme appearance, workspace members and RBAC roles,
            labels, and active sessions.
          </p>
        </div>
        <span className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1.5 font-mono text-xs text-[var(--plane-text-secondary)]">
          NEX · Nexus Core
        </span>
      </div>

      {/* Horizontal Settings Sub-nav */}
      <div
        role="tablist"
        aria-label="Project settings sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-[var(--plane-border)] pb-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                isActive
                  ? "bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                  : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "general" && (
        <GeneralSettingsTab
          theme={theme}
          onSetTheme={onSetTheme}
          workspaceName={activeWorkspace?.name ?? "Nexus Engineering"}
        />
      )}

      {activeTab === "members" && (
        <div className="space-y-5">
          {authState && activeWorkspace ? (
            <>
              {workspaces.length > 1 && (
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="settings-workspace-select"
                    className="text-xs font-medium text-[var(--plane-text-secondary)]"
                  >
                    Active workspace:
                  </label>
                  <select
                    id="settings-workspace-select"
                    value={activeWorkspace.id}
                    onChange={(e) =>
                      setSelectedWorkspaceId(Number(e.target.value))
                    }
                    className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name} ({ws.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <WorkspaceMembersCard
                key={activeWorkspace.id}
                workspace={activeWorkspace}
                currentUserId={authState.user.id}
              />
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
              <div>
                <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
                  Sign in to manage Workspace RBAC
                </h3>
                <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
                  Authenticate with your Nexus session (demo:{" "}
                  <code className="rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[11px]">
                    seavik@nexus.dev
                  </code>
                  ) to invite members, change roles, or manage workspace access.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <ShieldCheckIcon className="h-4 w-4" />
                Sign in / Switch account
              </button>
            </div>
          )}

          {/* Team Directory (always available via /api/v1/users) */}
          <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
                Team Directory
              </h3>
              <span className="font-mono text-xs text-[var(--plane-text-muted)]">
                {users.length} users
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {users.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-3 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-xs font-semibold text-[var(--plane-accent-text)]">
                    {getInitials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                      {member.name}
                    </p>
                    <p className="truncate text-[11.5px] text-[var(--plane-text-muted)]">
                      {member.email}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "labels" && (
        <LabelsManagerTab
          labels={workspaceLabels}
          onLabelsChanged={onLabelsChanged}
        />
      )}

      {activeTab === "security" && (
        <SessionsSecurityTab
          key={authState?.session.id ?? "anon"}
          authState={authState}
          onAuthChanged={onAuthChanged}
          onOpenAuth={onOpenAuth}
        />
      )}
    </div>
  );
}

/* ----------------------------- 1. GENERAL TAB ----------------------------- */

function GeneralSettingsTab({
  theme,
  onSetTheme,
  workspaceName,
}: {
  theme: PlaneTheme;
  onSetTheme: (theme: PlaneTheme) => void;
  workspaceName: string;
}) {
  return (
    <div className="space-y-5">
      {/* Appearance / Theme Switcher */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
          Appearance &amp; Theme
        </h3>
        <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
          Switch seamlessly between Plane Dark and crisp Light mode across all
          views. Saved automatically in your browser.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSetTheme("dark")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
              theme === "dark"
                ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] ring-1 ring-[var(--plane-accent)]"
                : "border-[var(--plane-border)] bg-[var(--plane-canvas)] hover:border-[var(--plane-border-strong)]"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#14161B] text-[#7CA4FF] ring-1 ring-white/10">
              <MoonIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-[var(--plane-text)]">
                  Dark Mode
                </span>
                {theme === "dark" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--plane-accent)] px-2 py-0.5 text-[10.5px] font-medium text-white">
                    <CheckIcon className="h-3 w-3" /> Active
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
                High-contrast slate surfaces with cobalt highlights for long
                engineering sessions.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSetTheme("light")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
              theme === "light"
                ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] ring-1 ring-[var(--plane-accent)]"
                : "border-[var(--plane-border)] bg-[var(--plane-canvas)] hover:border-[var(--plane-border-strong)]"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#2758D8] ring-1 ring-slate-200">
              <SunIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-[var(--plane-text)]">
                  Light Mode
                </span>
                {theme === "light" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--plane-accent)] px-2 py-0.5 text-[10.5px] font-medium text-white">
                    <CheckIcon className="h-3 w-3" /> Active
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
                Clean daylight canvas with crisp borders and balanced contrast.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Project Identity & API Info */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Project Identity
          </h3>
          <dl className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] pb-2">
              <dt className="text-[var(--plane-text-muted)]">Workspace</dt>
              <dd className="font-medium text-[var(--plane-text)]">
                {workspaceName}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] pb-2">
              <dt className="text-[var(--plane-text-muted)]">Project Name</dt>
              <dd className="font-medium text-[var(--plane-text)]">
                Nexus Core
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-[var(--plane-border)] pb-2">
              <dt className="text-[var(--plane-text-muted)]">Identifier</dt>
              <dd className="font-mono text-[var(--plane-accent-text)]">NEX</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--plane-text-muted)]">Backend API</dt>
              <dd className="truncate font-mono text-[11px] text-[var(--plane-text-secondary)]">
                {API_BASE_URL}
              </dd>
            </div>
          </dl>
        </div>

        {/* Keyboard Shortcuts */}
        <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Keyboard Shortcuts
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {[
              { label: "Open Command Palette", keys: "⌘ K" },
              { label: "Create New Work Item", keys: "C" },
              { label: "Collapse / Expand Sidebar", keys: "[" },
              { label: "Close Active Panel or Modal", keys: "Esc" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-[var(--plane-border)] pb-2 last:border-b-0 last:pb-0"
              >
                <span className="text-[var(--plane-text-secondary)]">
                  {item.label}
                </span>
                <kbd className="rounded border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--plane-text)]">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- 2. WORKSPACE MEMBERS CARD ---------------------- */

function WorkspaceMembersCard({
  workspace,
  currentUserId,
}: {
  workspace: WorkspaceSummary;
  currentUserId: number;
}) {
  const [members, setMembers] = useState<WorkspaceMemberInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("member");
  const [inviting, setInviting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null);

  const canManage = workspace.role === "owner" || workspace.role === "admin";

  useEffect(() => {
    const controller = new AbortController();
    workspacesApi
      .listMembers(workspace.id, controller.signal)
      .then((list) => {
        setMembers(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [workspace.id]);

  async function refreshMembers() {
    setLoading(true);
    setError(null);
    try {
      const list = await workspacesApi.listMembers(workspace.id);
      setMembers(list);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email) {
      setError("Enter an email address to invite.");
      return;
    }
    setError(null);
    setFeedback(null);
    setInviting(true);
    try {
      const created = await workspacesApi.addMember(workspace.id, {
        email,
        role: inviteRole,
      });
      setMembers((prev) => [...prev, created]);
      setInviteEmail("");
      setFeedback(`Added ${email} as ${inviteRole}.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberId: number, role: WorkspaceRole) {
    setError(null);
    setFeedback(null);
    setBusyMemberId(memberId);
    try {
      const updated = await workspacesApi.updateMemberRole(
        workspace.id,
        memberId,
        role,
      );
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? updated : m)),
      );
      setFeedback(`Updated role to ${role}.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemove(member: WorkspaceMemberInfo) {
    setError(null);
    setFeedback(null);
    setBusyMemberId(member.id);
    try {
      await workspacesApi.removeMember(workspace.id, member.id);
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setFeedback(`Removed ${member.user?.name ?? "member"} from workspace.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
            {workspace.name} Members
          </h3>
          <p className="text-xs text-[var(--plane-text-secondary)]">
            Your role:{" "}
            <span className="font-mono capitalize text-[var(--plane-accent-text)]">
              {workspace.role ?? "member"}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshMembers()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
          <CheckIcon className="h-3.5 w-3.5" />
          {feedback}
        </div>
      )}

      {/* Invite Member Form */}
      {canManage && (
        <form
          onSubmit={handleInvite}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-3"
        >
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Existing user email (e.g. alex@nexus.dev)"
            className="min-w-[200px] flex-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 py-1.5 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
            aria-label="Member role"
            className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1.5 text-xs capitalize text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
          >
            {ROLES.filter(
              (r) => r !== "owner" || workspace.role === "owner",
            ).map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={inviting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
          >
            {inviting ? (
              <SpinnerIcon className="h-3.5 w-3.5" />
            ) : (
              <PlusIcon className="h-3.5 w-3.5" />
            )}
            Add Member
          </button>
        </form>
      )}

      {/* Member Rows */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--plane-text-muted)]">
          <SpinnerIcon className="h-4 w-4 text-[var(--plane-accent)]" />
          Loading workspace members...
        </div>
      ) : (
        <div className="divide-y divide-[var(--plane-border)] rounded-lg border border-[var(--plane-border)]">
          {members.map((member) => {
            const isSelf = member.user_id === currentUserId;
            const isBusy = busyMemberId === member.id;
            return (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--plane-accent-soft)] text-xs font-semibold text-[var(--plane-accent-text)]">
                    {getInitials(member.user?.name ?? "?")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--plane-text)]">
                      {member.user?.name ?? `User #${member.user_id}`}
                      {isSelf && (
                        <span className="ml-2 rounded bg-[var(--plane-elevated)] px-1.5 py-0.5 text-[10px] font-normal text-[var(--plane-text-muted)]">
                          You
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11.5px] text-[var(--plane-text-muted)]">
                      {member.user?.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canManage && !isSelf ? (
                    <>
                      <select
                        value={member.role}
                        disabled={isBusy}
                        aria-label={`Role for ${member.user?.name ?? member.id}`}
                        onChange={(e) =>
                          void handleRoleChange(
                            member.id,
                            e.target.value as WorkspaceRole,
                          )
                        }
                        className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2 py-1 text-xs capitalize text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none disabled:opacity-50"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRemove(member)}
                        aria-label={`Remove ${member.user?.name ?? member.id}`}
                        className="rounded-md p-1.5 text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <SpinnerIcon className="h-3.5 w-3.5" />
                        ) : (
                          <TrashIcon className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  ) : (
                    <span className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-2.5 py-1 font-mono text-[11px] capitalize text-[var(--plane-text-secondary)]">
                      {member.role}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------- 3. LABELS MANAGER TAB ------------------------- */

function LabelsManagerTab({
  labels,
  onLabelsChanged,
}: {
  labels: IssueLabel[];
  onLabelsChanged: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(LABEL_COLOR_PRESETS[0]);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  async function handleCreateLabel(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError({ message: "Label name is required.", details: [] });
      return;
    }
    setError(null);
    setCreating(true);
    try {
      await labelsApi.create({
        name: trimmed,
        color,
        description: description.trim() || null,
      });
      setName("");
      setDescription("");
      await onLabelsChanged();
    } catch (err) {
      setError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(labelId: number) {
    setError(null);
    setDeletingId(labelId);
    try {
      await labelsApi.remove(labelId);
      setConfirmDeleteId(null);
      await onLabelsChanged();
    } catch (err) {
      setError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <ErrorBanner
          compact
          message={error.message}
          details={error.details}
          onDismiss={() => setError(null)}
        />
      )}

      {/* Create New Label Form */}
      <form
        onSubmit={handleCreateLabel}
        className="space-y-3 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5"
      >
        <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
          Create Workspace Label
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Label name (e.g. Performance, UX, API)"
            className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            className="rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--plane-text-muted)]">
              Color:
            </span>
            {LABEL_COLOR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                aria-label={`Select color ${preset}`}
                className={`h-5 w-5 rounded-full transition ${
                  color === preset
                    ? "scale-110 ring-2 ring-[var(--plane-accent)] ring-offset-2 ring-offset-[var(--plane-surface)]"
                    : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: preset }}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-50"
          >
            {creating ? (
              <SpinnerIcon className="h-3.5 w-3.5" />
            ) : (
              <PlusIcon className="h-3.5 w-3.5" />
            )}
            Create Label
          </button>
        </div>
      </form>

      {/* Existing Labels List */}
      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Active Labels
          </h3>
          <span className="font-mono text-xs text-[var(--plane-text-muted)]">
            {labels.length} total
          </span>
        </div>

        {labels.length === 0 ? (
          <p className="p-6 text-center text-xs text-[var(--plane-text-muted)]">
            No workspace labels created yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--plane-border)]">
            {labels.map((label) => {
              const isDeleting = deletingId === label.id;
              const confirming = confirmDeleteId === label.id;
              return (
                <div
                  key={label.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--plane-text)]">
                        {label.name}
                      </p>
                      {label.description && (
                        <p className="truncate text-xs text-[var(--plane-text-muted)]">
                          {label.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {typeof label.issues_count === "number" && (
                      <span className="rounded bg-[var(--plane-elevated)] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[var(--plane-text-secondary)]">
                        {label.issues_count} items
                      </span>
                    )}

                    {confirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDelete(label.id)}
                          className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          {isDeleting ? "Deleting..." : "Confirm"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md px-2 py-1 text-[11px] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(label.id)}
                        aria-label={`Delete label ${label.name}`}
                        className="rounded-md p-1.5 text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------- 4. SESSIONS & SECURITY TAB --------------------- */

function SessionsSecurityTab({
  authState,
  onAuthChanged,
  onOpenAuth,
}: {
  authState: AuthMeResponse | null;
  onAuthChanged: (next: AuthMeResponse | null) => void;
  onOpenAuth: () => void;
}) {
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [loading, setLoading] = useState(Boolean(authState));
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!authState) return;
    const controller = new AbortController();
    authApi
      .listSessions(false, controller.signal)
      .then((list) => {
        setSessions(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [authState]);

  if (!authState) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-6">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
            No active authenticated session
          </h3>
          <p className="mt-1 text-xs text-[var(--plane-text-secondary)]">
            Sign in to view active SHA-256 session tokens, rotate credentials,
            or revoke devices remotely.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
        >
          <ShieldCheckIcon className="h-4 w-4" />
          Sign in
        </button>
      </div>
    );
  }

  async function handleRotate() {
    setError(null);
    setFeedback(null);
    setBusyAction("rotate");
    try {
      await authApi.refresh();
      const me = await authApi.me();
      onAuthChanged(me);
      const nextSessions = await authApi.listSessions();
      setSessions(nextSessions);
      setFeedback("Session token rotated cleanly.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevoke(sessionId: number) {
    setError(null);
    setFeedback(null);
    setBusyAction(`revoke-${sessionId}`);
    try {
      await authApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setFeedback("Session revoked.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLogoutAll() {
    setError(null);
    setBusyAction("logout-all");
    try {
      await authApi.logoutAll();
      onAuthChanged(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-300">
          <CheckIcon className="h-3.5 w-3.5" />
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[var(--plane-text)]">
            Signed in as {authState.user.name}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--plane-text-secondary)]">
            {authState.user.email} · Active SHA-256 cookie + bearer session
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleRotate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-accent)] disabled:opacity-50"
          >
            {busyAction === "rotate" ? (
              <SpinnerIcon className="h-3.5 w-3.5" />
            ) : (
              <RefreshIcon className="h-3.5 w-3.5" />
            )}
            Rotate Token
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleLogoutAll()}
            className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            Revoke All Devices
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3">
          <h3 className="text-[14px] font-semibold text-[var(--plane-text)]">
            Active Sessions
          </h3>
          <span className="font-mono text-xs text-[var(--plane-text-muted)]">
            {sessions.length} active
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--plane-text-muted)]">
            <SpinnerIcon className="h-4 w-4 text-[var(--plane-accent)]" />
            Loading sessions...
          </div>
        ) : (
          <div className="divide-y divide-[var(--plane-border)]">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--plane-text)]">
                    <span>{session.name}</span>
                    {session.is_current && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-300">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[var(--plane-text-muted)]">
                    IP: {session.ip_address ?? "local"} · Last used{" "}
                    {formatRelativeTime(
                      session.last_used_at ?? session.created_at,
                    )}
                  </p>
                </div>

                {!session.is_current && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRevoke(session.id)}
                    className="rounded-md border border-[var(--plane-border)] px-2.5 py-1 text-xs text-[var(--plane-text-secondary)] transition hover:border-rose-500/40 hover:text-rose-500 disabled:opacity-50"
                  >
                    {busyAction === `revoke-${session.id}`
                      ? "Revoking..."
                      : "Revoke"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
