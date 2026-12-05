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
      className={`rounded-lg border border-rose-200 bg-rose-50/90 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200 ${
        compact ? "px-3 py-2 text-xs" : "p-3.5 text-sm"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
        <div className="min-w-0 flex-1">
          {!compact && <p className="font-medium leading-5">{title}</p>}
          <p className={compact ? "leading-4" : "mt-0.5 text-xs text-rose-800/90 dark:text-rose-200/85"}>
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
              className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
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
            className="rounded p-0.5 text-rose-500 transition hover:bg-rose-200/60 hover:text-rose-800 dark:hover:bg-rose-900/60 dark:hover:text-rose-100"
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
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-200 bg-zinc-50/60 text-center dark:border-zinc-800 dark:bg-zinc-900/40 ${
        compact ? "px-4 py-5" : "px-6 py-10"
      }`}
    >
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
        {icon}
      </div>
      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
        {title}
      </p>
      <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
        {description}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function IssueListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-1.5 p-2" aria-label="Loading issues" role="status">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-lg border border-transparent px-3 py-2.5"
        >
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 rounded-full bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-12 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3.5 flex-1 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="mt-2 flex items-center gap-2 pl-6">
            <div className="h-4 w-14 rounded-full bg-zinc-100 dark:bg-zinc-800/70" />
            <div className="h-4 w-16 rounded-full bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function IssueDetailSkeleton() {
  return (
    <div
      className="flex h-full flex-col animate-pulse"
      aria-label="Loading issue details"
      role="status"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-3.5 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="h-4 w-14 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-4 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-7 w-20 rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="grid flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-hidden dark:divide-zinc-800 xl:grid-cols-[1fr_296px] xl:divide-x xl:divide-y-0">
        <div className="space-y-6 p-6">
          <div className="space-y-2.5">
            <div className="h-7 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-full rounded bg-zinc-100 dark:bg-zinc-800/80" />
            <div className="h-4 w-5/6 rounded bg-zinc-100 dark:bg-zinc-800/80" />
            <div className="h-4 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800/80" />
          </div>
          <div className="space-y-2 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div className="h-4 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-10 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
            <div className="h-10 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
          <div className="space-y-2 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div className="h-4 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-20 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
        </div>
        <div className="space-y-4 p-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-8 w-full rounded-md bg-zinc-100 dark:bg-zinc-800/80" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-2 animate-pulse" role="status" aria-label="Loading section">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full rounded-lg bg-zinc-100 dark:bg-zinc-800/70"
        />
      ))}
    </div>
  );
}
