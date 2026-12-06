"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckIcon,
  PlusIcon,
  RefreshIcon,
  SpinnerIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import {
  authApi,
  getErrorMessage,
  getFieldErrors,
  workspacesApi,
} from "@/lib/api";
import { formatRelativeTime, getInitials } from "@/lib/issue-meta";
import type {
  AuthMeResponse,
  UserSessionInfo,
  WorkspaceSummary,
} from "@/types/auth";

interface AuthSessionModalProps {
  open: boolean;
  authState: AuthMeResponse | null;
  onClose: () => void;
  onAuthChanged: (next: AuthMeResponse | null) => void;
}

export function AuthSessionModal(props: AuthSessionModalProps) {
  if (!props.open) return null;
  return <AuthSessionDialog {...props} />;
}

function AuthSessionDialog({
  authState,
  onClose,
  onAuthChanged,
}: AuthSessionModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    message: string;
    details: string[];
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Authenticated management state
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(Boolean(authState));
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const list = await authApi.listSessions(false);
      setSessions(list);
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authState) return;
    const controller = new AbortController();
    authApi
      .listSessions(false, controller.signal)
      .then((list) => setSessions(list))
      .catch(() => {
        // Handled when user interacts
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSessionsLoading(false);
        }
      });
    return () => controller.abort();
  }, [authState]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await authApi.login({
          email: email.trim(),
          password,
          session_name: "nexus-web",
        });
      } else {
        await authApi.register({
          name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirm,
          session_name: "nexus-web",
        });
      }
      const me = await authApi.me();
      onAuthChanged(me);
      setNotice("Signed in with an active session.");
      await loadSessions();
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefreshSession() {
    setError(null);
    setNotice(null);
    setBusyAction("refresh");
    try {
      await authApi.refresh();
      const me = await authApi.me();
      onAuthChanged(me);
      await loadSessions();
      setNotice("Session token rotated; previous token was revoked immediately.");
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevokeSession(sessionId: number, isCurrent: boolean) {
    setError(null);
    setNotice(null);
    setBusyAction(`revoke-${sessionId}`);
    try {
      await authApi.revokeSession(sessionId);
      if (isCurrent) {
        onAuthChanged(null);
        setNotice("Current session revoked.");
      } else {
        await loadSessions();
        setNotice("Device session revoked.");
      }
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLogout(allDevices: boolean) {
    setError(null);
    setNotice(null);
    setBusyAction(allDevices ? "logout-all" : "logout");
    try {
      if (allDevices) {
        await authApi.logoutAll();
      } else {
        await authApi.logout();
      }
      onAuthChanged(null);
      setSessions([]);
      setNotice(
        allDevices ? "All active sessions revoked." : "Signed out cleanly.",
      );
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newWorkspaceName.trim();
    if (!trimmed) return;
    setError(null);
    setCreatingWorkspace(true);
    try {
      const created: WorkspaceSummary = await workspacesApi.create({
        name: trimmed,
      });
      const me = await authApi.me();
      onAuthChanged(me);
      setNewWorkspaceName("");
      setNotice(`Workspace "${created.name}" created (role: owner).`);
    } catch (err) {
      setError({ message: getErrorMessage(err), details: getFieldErrors(err) });
    } finally {
      setCreatingWorkspace(false);
    }
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Account and Workspace Sessions"
    >
      <div
        className="animate-modal-in w-full max-w-lg overflow-hidden rounded-xl border border-white/[0.12] bg-[#111215] shadow-[0_28px_100px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-medium text-[#F7F8F8]">
              {authState ? "Account, Workspaces & Sessions" : "Sign in to Nexus"}
            </h2>
            <p className="text-[11px] text-[#62666D]">
              Powered by Laravel `/api/v1/auth` &amp; `/api/v1/workspaces`
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[#62666D] transition hover:bg-white/[0.06] hover:text-white"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {error && (
            <ErrorBanner
              compact
              message={error.message}
              details={error.details}
              onDismiss={() => setError(null)}
            />
          )}

          {notice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {!authState ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition ${
                    mode === "login"
                      ? "bg-white/[0.1] text-[#F7F8F8]"
                      : "text-[#8A8F98] hover:text-white"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition ${
                    mode === "register"
                      ? "bg-white/[0.1] text-[#F7F8F8]"
                      : "text-[#8A8F98] hover:text-white"
                  }`}
                >
                  Create account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {mode === "register" && (
                  <label className="block space-y-1">
                    <span className="text-xs text-[#8A8F98]">Full name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Ada Lovelace"
                      className="w-full rounded-lg border border-white/[0.1] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-xs text-[#8A8F98]">Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="seavik@nexus.dev"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#8A8F98]">Password</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={mode === "register" ? 8 : 1}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
                  />
                </label>

                {mode === "register" && (
                  <label className="block space-y-1">
                    <span className="text-xs text-[#8A8F98]">
                      Confirm password
                    </span>
                    <input
                      type="password"
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      required
                      minLength={8}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-white/[0.1] bg-[#0B0C0E] px-3 py-2 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
                    />
                  </label>
                )}

                <div className="flex items-center justify-between pt-1">
                  {mode === "login" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEmail("seavik@nexus.dev");
                        setPassword("password");
                      }}
                      className="text-[11px] text-[#8E9BFF] transition hover:text-white"
                    >
                      Fill seeded demo account
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#62666D]">
                      Min 8 characters
                    </span>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#6E7BF2] disabled:opacity-60"
                  >
                    {submitting && <SpinnerIcon className="h-3.5 w-3.5" />}
                    {mode === "login" ? "Sign in" : "Create account"}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Signed-in Identity Card */}
              <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B0C0E] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#5E6AD2]/25 text-xs font-semibold text-[#B4BDFF]">
                    {getInitials(authState.user.name)}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#F7F8F8]">
                      {authState.user.name}
                    </p>
                    <p className="text-xs text-[#8A8F98]">
                      {authState.user.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleLogout(false)}
                    className="rounded-md border border-white/[0.1] px-2.5 py-1 text-xs text-[#D0D6E0] transition hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    Sign out
                  </button>
                </div>
              </div>

              {/* Workspaces */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#62666D]">
                  Your Workspaces ({authState.workspaces.length})
                </h3>
                {authState.workspaces.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-white/[0.08] px-3 py-3 text-center text-xs text-[#62666D]">
                    No workspaces yet. Create one below.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {authState.workspaces.map((ws) => (
                      <div
                        key={ws.id}
                        className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#0B0C0E] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#F7F8F8]">
                            {ws.name}
                          </span>
                          <span className="ml-2 font-mono text-[10px] text-[#62666D]">
                            /{ws.slug}
                          </span>
                        </div>
                        <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] capitalize text-[#9BA1A6]">
                          {ws.role ?? "member"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleCreateWorkspace} className="flex gap-2">
                  <input
                    type="text"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    placeholder="New workspace name..."
                    className="flex-1 rounded-lg border border-white/[0.1] bg-[#0B0C0E] px-3 py-1.5 text-xs text-[#F7F8F8] placeholder:text-[#62666D] focus:border-[#5E6AD2] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creatingWorkspace || !newWorkspaceName.trim()}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-[#F7F8F8] transition hover:bg-white/[0.14] disabled:opacity-50"
                  >
                    {creatingWorkspace ? (
                      <SpinnerIcon className="h-3.5 w-3.5" />
                    ) : (
                      <PlusIcon className="h-3.5 w-3.5" />
                    )}
                    Create
                  </button>
                </form>
              </div>

              {/* Active Sessions */}
              <div className="space-y-2.5 border-t border-white/[0.06] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-[#62666D]">
                    Active Sessions
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleRefreshSession()}
                      className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] px-2 py-1 text-[11px] text-[#D0D6E0] transition hover:bg-white/[0.06] disabled:opacity-50"
                    >
                      <RefreshIcon
                        className={`h-3 w-3 ${busyAction === "refresh" ? "animate-spin" : ""}`}
                      />
                      Rotate token
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleLogout(true)}
                      className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      Revoke all
                    </button>
                  </div>
                </div>

                {sessionsLoading ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-[#62666D]">
                    <SpinnerIcon className="h-3.5 w-3.5" />
                    Loading active sessions...
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#0B0C0E] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[#E5E7EB]">
                              {session.name}
                            </span>
                            {session.is_current && (
                              <span className="rounded-full bg-[#5E6AD2]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#9AA5FF]">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#62666D]">
                            Last used {formatRelativeTime(session.last_used_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            void handleRevokeSession(
                              session.id,
                              session.is_current,
                            )
                          }
                          className="rounded-md px-2 py-1 text-[11px] text-[#8A8F98] transition hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-50"
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
