"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ShieldCheckIcon,
  SpinnerIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { ErrorBanner } from "@/components/ui/StateViews";
import {
  authApi,
  getErrorMessage,
  getFieldErrors,
  workspacesApi,
} from "@/lib/api";
import { usePlaneTheme } from "@/lib/use-plane-theme";

interface AuthScreenProps {
  initialMode: "login" | "register";
}

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/issues";
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/issues";
}

export function AuthScreen({ initialMode }: AuthScreenProps) {
  const router = useRouter();
  usePlaneTheme();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [checkingSession, setCheckingSession] = useState(true);

  const [name, setName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    message: string;
    details: string[];
  } | null>(null);

  // If already authenticated, go straight to the dashboard
  useEffect(() => {
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then(() => {
        router.replace(getSafeNextPath());
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCheckingSession(false);
        }
      });

    return () => controller.abort();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register" && password !== passwordConfirm) {
      setError({
        message: "Password confirmation does not match.",
        details: [],
      });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await authApi.login({
          email: email.trim(),
          password,
          session_name: "nexus-web",
        });
      } else {
        const trimmedName = name.trim();
        await authApi.register({
          name: trimmedName,
          email: email.trim(),
          password,
          password_confirmation: passwordConfirm,
          session_name: "nexus-web",
        });

        // Provision a starter workspace so newly registered accounts land on a ready dashboard
        const starterName =
          workspaceName.trim() || `${trimmedName.split(/\s+/)[0]}'s Workspace`;
        try {
          await workspacesApi.create({ name: starterName });
        } catch {
          // Non-blocking if workspace creation fails
        }
      }

      router.replace(getSafeNextPath());
    } catch (err) {
      setError({
        message: getErrorMessage(err),
        details: getFieldErrors(err),
      });
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--plane-canvas)] text-[var(--plane-text)]">
        <div className="flex items-center gap-2.5 text-sm text-[var(--plane-text-secondary)]">
          <SpinnerIcon className="h-4 w-4 text-[var(--plane-accent)]" />
          <span>Checking your session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="plane-hero-glow flex min-h-dvh flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Minimal Auth Top Bar */}
      <header className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between px-5 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--plane-text)] transition hover:opacity-85"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--plane-border-strong)] bg-[var(--plane-surface)]">
            <NexusLogo className="h-4.5 w-4.5 text-[var(--plane-text)]" />
          </span>
          <span>Nexus</span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" />
          Back to home
        </Link>
      </header>

      {/* Centered Auth Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="animate-fade-up w-full max-w-[420px] space-y-6">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-sm">
              <NexusLogo className="h-6 w-6 text-[var(--plane-accent)]" />
            </div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--plane-text)]">
              {mode === "login"
                ? "Sign in to Nexus"
                : "Create your Nexus account"}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[var(--plane-text-secondary)]">
              {mode === "login"
                ? "Sign in to access your workspace dashboard and projects."
                : "Set up your account to launch your Nexus workspace."}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-6 shadow-xl">
            {/* Mode Switcher */}
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition ${
                  mode === "login"
                    ? "bg-[var(--plane-accent)] text-white shadow-xs"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition ${
                  mode === "register"
                    ? "bg-[var(--plane-accent)] text-white shadow-xs"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                Create account
              </button>
            </div>

            {error && (
              <div className="mb-4">
                <ErrorBanner
                  compact
                  message={error.message}
                  details={error.details}
                  onDismiss={() => setError(null)}
                />
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                      Full name
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      autoFocus
                      placeholder="Ada Lovelace"
                      className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                      Workspace name{" "}
                      <span className="font-normal text-[var(--plane-text-muted)]">
                        (optional)
                      </span>
                    </span>
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Engineering"
                      className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                    />
                  </label>
                </>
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
                  autoFocus={mode === "login"}
                  placeholder="seavik@nexus.dev"
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                  Password
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                />
              </label>

              {mode === "register" && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
                    Confirm password
                  </span>
                  <input
                    type="password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    required
                    minLength={8}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-3 py-2 text-[13px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--plane-accent)] px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_2px_14px_rgba(63,118,255,0.38)] transition hover:bg-[var(--plane-accent-hover)] active:scale-[0.99] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <SpinnerIcon className="h-4 w-4" />
                    <span>
                      {mode === "login"
                        ? "Signing in..."
                        : "Creating your workspace..."}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === "login"
                        ? "Sign in to Dashboard"
                        : "Create account & continue"}
                    </span>
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </form>

            {mode === "login" && (
              <div className="mt-4 flex items-center justify-between border-t border-[var(--plane-border)] pt-4 text-xs">
                <span className="text-[var(--plane-text-muted)]">
                  Want to explore immediately?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("seavik@nexus.dev");
                    setPassword("password");
                    setError(null);
                  }}
                  className="font-medium text-[var(--plane-accent-text)] transition hover:underline"
                >
                  Use demo account
                </button>
              </div>
            )}
          </div>

          <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-[var(--plane-text-muted)]">
            <ShieldCheckIcon className="h-3.5 w-3.5 text-emerald-500" />
            <span>Protected dashboard · Sign in or create an account to enter</span>
          </p>
        </div>
      </main>
    </div>
  );
}
