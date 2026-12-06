import type { ReactNode } from "react";
import { AlertCircleIcon, RefreshIcon, XIcon } from "@/components/icons/IssueIcons";

export function ErrorBanner({
  title = "Something went wrong",
  message,
  details = [],
  onRetry,
  onDismiss,
  compact = false,
}: {
  title?: string;
  message: string;
  details?: string[];
  onRetry?: () => void;
  onDismiss?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={`rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:bg-rose-950/35 dark:text-rose-200 ${
        compact ? "px-3 py-2 text-xs" : "p-3.5 text-sm"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
        <div className="min-w-0 flex-1">
          {!compact && (
            <p className="font-medium leading-5 text-rose-800 dark:text-rose-100">
              {title}
            </p>
          )}
          <p
            className={
              compact
                ? "leading-4"
                : "mt-0.5 text-xs text-rose-700/90 dark:text-rose-200/85"
            }
          >
            {message}
          </p>
          {details.length > 1 && (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-rose-700 dark:text-rose-300">
              {details.map((item, idx) => (
                <li key={`${item}-${idx}`}>{item}</li>
              ))}
            </ul>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-500/25 dark:bg-rose-950/70 dark:text-rose-100 dark:hover:bg-rose-900/60"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              Try again
            </button>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="rounded p-0.5 text-rose-500 transition hover:bg-rose-500/15 dark:text-rose-400 dark:hover:bg-rose-900/60 dark:hover:text-rose-100"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-center ${
        compact ? "px-4 py-5" : "px-6 py-10"
      }`}
    >
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--plane-border)] bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)]">
        {icon}
      </div>
      <p className="text-sm font-medium text-[var(--plane-text)]">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-[var(--plane-text-muted)]">
        {description}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function IssueListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-1.5 p-3" aria-label="Loading issues" role="status">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 py-2.5"
        >
          <div className="linear-shimmer h-3.5 w-3.5 rounded" />
          <div className="linear-shimmer h-3 w-12 rounded" />
          <div className="linear-shimmer h-3.5 w-3.5 rounded-full" />
          <div className="linear-shimmer h-3.5 flex-1 rounded" />
          <div className="linear-shimmer h-4 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function IssueDetailSkeleton() {
  return (
    <div
      className="flex h-full flex-col bg-[var(--plane-canvas)]"
      aria-label="Loading issue details"
      role="status"
    >
      <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-6 py-3.5">
        <div className="flex items-center gap-2">
          <div className="linear-shimmer h-4 w-14 rounded" />
          <div className="linear-shimmer h-4 w-4 rounded" />
          <div className="linear-shimmer h-4 w-24 rounded" />
        </div>
        <div className="linear-shimmer h-7 w-20 rounded-md" />
      </div>
      <div className="grid flex-1 grid-cols-1 divide-y divide-[var(--plane-border)] overflow-hidden xl:grid-cols-[1fr_280px] xl:divide-x xl:divide-y-0">
        <div className="space-y-6 p-6">
          <div className="space-y-2.5">
            <div className="linear-shimmer h-7 w-3/4 rounded" />
            <div className="linear-shimmer h-4 w-full rounded" />
            <div className="linear-shimmer h-4 w-5/6 rounded" />
          </div>
          <div className="space-y-2 border-t border-[var(--plane-border)] pt-5">
            <div className="linear-shimmer h-4 w-28 rounded" />
            <div className="linear-shimmer h-10 w-full rounded-lg" />
            <div className="linear-shimmer h-10 w-full rounded-lg" />
          </div>
        </div>
        <div className="space-y-4 p-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="linear-shimmer h-3 w-16 rounded" />
              <div className="linear-shimmer h-8 w-full rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-2" role="status" aria-label="Loading section">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="linear-shimmer h-10 w-full rounded-lg" />
      ))}
    </div>
  );
}
