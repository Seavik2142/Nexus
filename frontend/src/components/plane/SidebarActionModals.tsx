"use client";

import { useState } from "react";
import {
  BuildingIcon,
  CheckIcon,
  FolderIcon,
  LayersIcon,
  LinkIcon,
  PlusIcon,
  RocketIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  UserPlusIcon,
  VideoCameraIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, workspacesApi } from "@/lib/api";
import type { AuthMeResponse, WorkspaceRole } from "@/types/auth";
import type { IssueLabel } from "@/types/issue";

export type ProjectIconType =
  | "building"
  | "video"
  | "rocket"
  | "folder"
  | "layers";

export interface WorkspaceProject {
  id: string;
  name: string;
  key: string;
  icon: ProjectIconType;
  labelName?: string | null;
}

export const DEFAULT_PROJECTS: WorkspaceProject[] = [
  {
    id: "nexus-core",
    name: "Nexus Core",
    key: "NEX",
    icon: "building",
    labelName: null,
  },
  {
    id: "platform-launch",
    name: "Platform Launch",
    key: "PLT",
    icon: "video",
    labelName: "frontend",
  },
];

export function ProjectIcon({
  icon,
  className = "h-4 w-4 shrink-0",
}: {
  icon: ProjectIconType;
  className?: string;
}) {
  switch (icon) {
    case "building":
      return <BuildingIcon className={className} />;
    case "video":
      return <VideoCameraIcon className={className} />;
    case "rocket":
      return <RocketIcon className={className} />;
    case "folder":
      return <FolderIcon className={className} />;
    case "layers":
      return <LayersIcon className={className} />;
  }
}

/* ------------------------- 1. CREATE PROJECT MODAL ------------------------ */

interface CreateProjectModalProps {
  open: boolean;
  workspaceLabels: IssueLabel[];
  onClose: () => void;
  onCreateProject: (project: WorkspaceProject) => void;
}

const ICON_OPTIONS: Array<{ id: ProjectIconType; label: string }> = [
  { id: "building", label: "Core" },
  { id: "video", label: "Media" },
  { id: "rocket", label: "Launch" },
  { id: "folder", label: "Track" },
  { id: "layers", label: "Stack" },
];

export function CreateProjectModal(props: CreateProjectModalProps) {
  if (!props.open) return null;
  return <CreateProjectDialog {...props} />;
}

function CreateProjectDialog({
  workspaceLabels,
  onClose,
  onCreateProject,
}: CreateProjectModalProps) {
  const [name, setName] = useState("");
  const [keyPrefix, setKeyPrefix] = useState("");
  const [icon, setIcon] = useState<ProjectIconType>("rocket");
  const [labelName, setLabelName] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  function deriveKey(raw: string): string {
    const clean = raw
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, "");
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}${words[2]?.[0] ?? words[1][1] ?? "X"}`.slice(
        0,
        4,
      );
    }
    return (words[0] ?? "PRJ").slice(0, 3);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Project name is required.");
      return;
    }

    const finalKey = (keyPrefix.trim() || deriveKey(trimmed))
      .toUpperCase()
      .slice(0, 5);
    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    onCreateProject({
      id: `${slug || "project"}-${Date.now()}`,
      name: trimmed,
      key: finalKey || "PRJ",
      icon,
      labelName: labelName || null,
    });
    onClose();
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Create new project"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <PlusIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Create Project
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          <div className="grid grid-cols-[1fr_104px] gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                Project name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!keyPrefix) setError(null);
                }}
                placeholder="e.g. Mobile App v2"
                autoFocus
                className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                Key
              </span>
              <input
                type="text"
                value={keyPrefix}
                onChange={(e) =>
                  setKeyPrefix(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                  )
                }
                maxLength={5}
                placeholder={name ? deriveKey(name) : "MOB"}
                className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 font-mono text-xs uppercase text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
              Project icon
            </span>
            <div className="grid grid-cols-5 gap-2">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] transition ${
                    icon === opt.id
                      ? "border-[var(--plane-accent)] bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                      : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                  }`}
                >
                  <ProjectIcon icon={opt.id} className="h-4 w-4" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
              Filter scope (optional label stream)
            </span>
            <select
              value={labelName}
              onChange={(e) => setLabelName(e.target.value)}
              className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
            >
              <option value="">All workspace work items</option>
              {workspaceLabels.map((lbl) => (
                <option key={lbl.id} value={lbl.name.toLowerCase()}>
                  Label: {lbl.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs text-[var(--plane-text-secondary)] transition hover:text-[var(--plane-text)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Create Project
          </button>
        </div>
      </form>
    </div>
  );
}

/* ------------------------- 2. INVITE PEOPLE MODAL ------------------------- */

interface InvitePeopleModalProps {
  open: boolean;
  authState: AuthMeResponse | null;
  onClose: () => void;
  onOpenAuth: () => void;
}

const INVITE_ROLES: WorkspaceRole[] = ["member", "admin", "viewer", "owner"];

export function InvitePeopleModal(props: InvitePeopleModalProps) {
  if (!props.open) return null;
  return <InvitePeopleDialog {...props} />;
}

function InvitePeopleDialog({
  authState,
  onClose,
  onOpenAuth,
}: InvitePeopleModalProps) {
  const workspaces = authState?.workspaces ?? [];
  const [workspaceId, setWorkspaceId] = useState<number>(
    workspaces[0]?.id ?? 0,
  );
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("member");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedWorkspace =
    workspaces.find((w) => w.id === workspaceId) ?? workspaces[0] ?? null;

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWorkspace) return;
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter a teammate's email address.");
      return;
    }

    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await workspacesApi.addMember(selectedWorkspace.id, {
        email: trimmed,
        role,
      });
      setSuccess(
        `Added ${trimmed} to ${selectedWorkspace.name} as ${role}.`,
      );
      setEmail("");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyInviteLink() {
    const slug = selectedWorkspace?.slug ?? "nexus-engineering";
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/workspace?invite=${encodeURIComponent(slug)}`
        : `/workspace?invite=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Invite people to workspace"
    >
      <div
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <UserPlusIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Invite people
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {authState && selectedWorkspace ? (
            <form onSubmit={handleInvite} className="space-y-3">
              {workspaces.length > 1 && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                    Workspace
                  </span>
                  <select
                    value={selectedWorkspace.id}
                    onChange={(e) => setWorkspaceId(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name} ({ws.role})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Email address
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="teammate@nexus.dev"
                  autoFocus
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Workspace role
                </span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-xs capitalize text-[var(--plane-text)] focus:border-[var(--plane-accent)] focus:outline-none"
                >
                  {INVITE_ROLES.filter(
                    (r) =>
                      r !== "owner" || selectedWorkspace.role === "owner",
                  ).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <SpinnerIcon className="h-3.5 w-3.5" />
                ) : (
                  <UserPlusIcon className="h-3.5 w-3.5" />
                )}
                Send workspace invite
              </button>
            </form>
          ) : (
            <div className="space-y-3 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-4">
              <p className="text-xs leading-5 text-[var(--plane-text-secondary)]">
                Sign in with your Nexus workspace account (demo:{" "}
                <code className="rounded bg-[var(--plane-elevated)] px-1 py-0.5 font-mono text-[11px]">
                  seavik@nexus.dev
                </code>
                ) to invite teammates and assign workspace roles.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
              >
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                Sign in to invite members
              </button>
            </div>
          )}

          {/* Shareable Invite Link */}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-3.5">
            <span className="text-xs text-[var(--plane-text-muted)]">
              Or share a direct workspace link
            </span>
            <button
              type="button"
              onClick={() => void handleCopyInviteLink()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
            >
              {copiedLink ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
                  Copied!
                </>
              ) : (
                <>
                  <LinkIcon className="h-3.5 w-3.5" />
                  Copy invite link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
