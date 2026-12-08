"use client";

import {
  CheckCircleIcon,
  CustomizeIcon,
  XIcon,
} from "@/components/icons/IssueIcons";

/* ------------------------- SIDEBAR PREFERENCES TYPE ----------------------- */

export interface SidebarPreferences {
  showReviews: boolean;
  showDocuments: boolean;
  showAgent: boolean;
  showViews: boolean;
  showAutomations: boolean;
  showTeams: boolean;
}

export const DEFAULT_SIDEBAR_PREFS: SidebarPreferences = {
  showReviews: true,
  showDocuments: true,
  showAgent: true,
  showViews: true,
  showAutomations: true,
  showTeams: true,
};

/* ----------------------- 1. CUSTOMIZE SIDEBAR MODAL ----------------------- */

interface CustomizeSidebarModalProps {
  open: boolean;
  prefs: SidebarPreferences;
  onChange: (next: SidebarPreferences) => void;
  onClose: () => void;
}

export function CustomizeSidebarModal({
  open,
  prefs,
  onChange,
  onClose,
}: CustomizeSidebarModalProps) {
  if (!open) return null;

  const items: Array<{
    key: keyof SidebarPreferences;
    label: string;
    description: string;
  }> = [
    {
      key: "showReviews",
      label: "Reviews",
      description: "Show pending code and deliverable reviews in the top stack",
    },
    {
      key: "showDocuments",
      label: "Documents",
      description: "Quick access to workspace specs, PRDs, and checklists",
    },
    {
      key: "showAgent",
      label: "Agent",
      description: "Show Nexus Agent assistant in the primary sidebar",
    },
    {
      key: "showViews",
      label: "Views",
      description: "Show saved filtered views under Workspace",
    },
    {
      key: "showAutomations",
      label: "Automations",
      description: "Show workflow automation rules under Workspace",
    },
    {
      key: "showTeams",
      label: "Your teams",
      description: "Show expandable team navigation tree in the sidebar",
    },
  ];

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Customize sidebar"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-md overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--plane-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CustomizeIcon className="h-4 w-4 text-[var(--plane-accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--plane-text)]">
              Customize sidebar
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

        <div className="divide-y divide-[var(--plane-border)] px-5 py-2">
          {items.map((item) => {
            const enabled = prefs[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--plane-text)]">
                    {item.label}
                  </p>
                  <p className="text-[11.5px] text-[var(--plane-text-muted)]">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Show ${item.label}`}
                  onClick={() =>
                    onChange({ ...prefs, [item.key]: !prefs[item.key] })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                    enabled
                      ? "bg-[var(--plane-accent)]"
                      : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition ${
                      enabled ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-5 py-3">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_SIDEBAR_PREFS)}
            className="text-xs font-medium text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
          >
            Reset to defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--plane-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--plane-accent-hover)]"
          >
            <CheckCircleIcon className="h-3.5 w-3.5" />
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
