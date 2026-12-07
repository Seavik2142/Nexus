"use client";

import {
  CheckCircleIcon,
  IntakeIcon,
  PlusIcon,
} from "@/components/icons/IssueIcons";

interface InboxZeroStateProps {
  onOpenWorkItems: () => void;
  onOpenCreate: () => void;
}

export function InboxZeroState({
  onOpenWorkItems,
  onOpenCreate,
}: InboxZeroStateProps) {
  return (
    <div className="animate-fade-up flex h-full items-center justify-center bg-[var(--plane-canvas)] p-6">
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-[var(--plane-accent-soft)] blur-md"
          />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] shadow-sm">
            <IntakeIcon className="h-6 w-6" />
            <span className="absolute -right-1.5 -bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--plane-canvas)] bg-emerald-500 text-white">
              <CheckCircleIcon className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>

        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--plane-text)]">
          All caught up
        </h2>
        <p className="mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
          Every incoming item has been triaged, prioritized, and assigned to an
          owner.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onOpenWorkItems}
            className="inline-flex h-8 items-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-hover)]"
          >
            Browse all issues
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 text-xs font-medium text-white shadow-[0_1px_10px_rgba(63,118,255,0.3)] transition hover:bg-[var(--plane-accent-hover)]"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            New issue
          </button>
        </div>
      </div>
    </div>
  );
}
