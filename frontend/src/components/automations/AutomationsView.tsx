"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AgentPlaneIcon,
  ArrowUpIcon,
  AutomationsIcon,
  BellActivityIcon,
  BugIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  ClockSnoozeIcon,
  CommentIcon,
  CubeIcon,
  DisplaySlidersIcon,
  EditIcon,
  FilterSlidersIcon,
  FocusTargetIcon,
  IntakeIcon,
  IssuesStackIcon,
  MegaphoneIcon,
  PageDocIcon,
  PaperclipIcon,
  PlusIcon,
  PriorityIcon,
  SearchIcon,
  ShieldCheckIcon,
  SpinnerIcon,
  StatusIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import { isOverdueDate } from "@/lib/home-metrics";
import type { IssueLabel, IssueSummary } from "@/types/issue";

type TopTab = "mine" | "all";
type TemplateCategory =
  | "Featured"
  | "Engineering"
  | "Triage"
  | "Reporting"
  | "Security"
  | "Support";

type AutomationIconKind =
  | "bug"
  | "chat"
  | "calendar"
  | "doc"
  | "megaphone"
  | "cube"
  | "shield"
  | "reply"
  | "bolt";

type AutomationTriggerKind =
  | "Triage"
  | "Hourly"
  | "Daily"
  | "Weekly"
  | "Issue updated"
  | "Issue created";

type AutomationActionEngine =
  | "claim_urgent"
  | "promote_scheduled"
  | "close_completed_epics"
  | "raise_overdue_priority"
  | "weekly_wrap_report"
  | "feature_request_report"
  | "project_hygiene_audit"
  | "security_alerts_scan"
  | "autofix_bug_triage"
  | "customer_followup_draft";

export interface AutomationRule {
  id: string;
  title: string;
  description: string;
  icon: AutomationIconKind;
  category: Exclude<TemplateCategory, "Featured">;
  triggerLabel: AutomationTriggerKind;
  actionLabel: string;
  engine: AutomationActionEngine;
  scope: "mine" | "workspace";
  enabled: boolean;
  lastRunSummary?: string | null;
}

interface AutomationTemplate {
  id: string;
  title: string;
  description: string;
  icon: AutomationIconKind;
  categories: TemplateCategory[];
  triggerLabel: AutomationTriggerKind;
  actionLabel: string;
  engine: AutomationActionEngine;
}

interface RunResultSnapshot {
  ruleId: string;
  title: string;
  summary: string;
  matchedIssues: IssueSummary[];
}

const STORAGE_KEY = "nexus-automations-v2";

const CATEGORIES: TemplateCategory[] = [
  "Featured",
  "Engineering",
  "Triage",
  "Reporting",
  "Security",
  "Support",
];

const TRIGGER_OPTIONS: AutomationTriggerKind[] = [
  "Triage",
  "Hourly",
  "Daily",
  "Weekly",
  "Issue updated",
  "Issue created",
];

const ENGINE_OPTIONS: Array<{
  id: AutomationActionEngine;
  label: string;
  actionLabel: string;
}> = [
  {
    id: "claim_urgent",
    label: "Assign urgent unassigned issues to me",
    actionLabel: "Auto-claim urgent",
  },
  {
    id: "promote_scheduled",
    label: "Move scheduled Backlog items to Todo",
    actionLabel: "Promote to Todo",
  },
  {
    id: "close_completed_epics",
    label: "Mark parents Done when all sub-issues finish",
    actionLabel: "Complete parent",
  },
  {
    id: "raise_overdue_priority",
    label: "Raise priority on overdue or high-demand issues",
    actionLabel: "Raise priority",
  },
  {
    id: "autofix_bug_triage",
    label: "Triage bug reports & queue for engineering",
    actionLabel: "Start coding session",
  },
  {
    id: "weekly_wrap_report",
    label: "Summarize shipped accomplishments & highlights",
    actionLabel: "Share highlights",
  },
  {
    id: "feature_request_report",
    label: "Group feature requests into an impact report",
    actionLabel: "Share report",
  },
  {
    id: "project_hygiene_audit",
    label: "Flag stale, unassigned, and overdue work",
    actionLabel: "Notify project leads",
  },
  {
    id: "security_alerts_scan",
    label: "Audit urgent & security-tagged issues",
    actionLabel: "Alert channel",
  },
  {
    id: "customer_followup_draft",
    label: "Draft resolution updates from completed work",
    actionLabel: "Draft customer reply",
  },
];

const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  {
    id: "tpl-autofix-bugs",
    title: "Autofix bugs",
    description:
      "Investigates new bug reports and starts a coding session when it finds a clear fix",
    icon: "bug",
    categories: ["Featured", "Engineering", "Triage"],
    triggerLabel: "Triage",
    actionLabel: "Start coding session",
    engine: "autofix_bug_triage",
  },
  {
    id: "tpl-slack-qa",
    title: "Team Q&A assistant",
    description:
      "Answers product questions from the team in a selected workspace channel.",
    icon: "chat",
    categories: ["Featured", "Support"],
    triggerLabel: "Hourly",
    actionLabel: "Reply in thread",
    engine: "customer_followup_draft",
  },
  {
    id: "tpl-weekly-wrap",
    title: "Weekly wrap",
    description:
      "Summarizes the week's accomplishments for a person or team and shares the highlights.",
    icon: "calendar",
    categories: ["Featured", "Reporting"],
    triggerLabel: "Weekly",
    actionLabel: "Share highlights",
    engine: "weekly_wrap_report",
  },
  {
    id: "tpl-feature-report",
    title: "Feature request report",
    description:
      "Groups recent feature requests into a weekly report with themes and customer impact.",
    icon: "doc",
    categories: ["Featured", "Reporting"],
    triggerLabel: "Weekly",
    actionLabel: "Share report",
    engine: "feature_request_report",
  },
  {
    id: "tpl-priority-demand",
    title: "Update issue priority based on demand",
    description:
      "Raises issue priority when duplicate reports or customer requests reach a chosen threshold.",
    icon: "megaphone",
    categories: ["Featured", "Triage"],
    triggerLabel: "Daily",
    actionLabel: "Raise priority",
    engine: "raise_overdue_priority",
  },
  {
    id: "tpl-project-hygiene",
    title: "Project hygiene",
    description:
      "Reviews active projects for stale updates, missing details, and overdue work.",
    icon: "cube",
    categories: ["Featured", "Engineering", "Triage"],
    triggerLabel: "Weekly",
    actionLabel: "Notify project leads",
    engine: "project_hygiene_audit",
  },
  {
    id: "tpl-security-alerts",
    title: "Security alerts",
    description:
      "Alerts a team channel and sets an SLA whenever a security issue is reported.",
    icon: "shield",
    categories: ["Featured", "Security"],
    triggerLabel: "Issue updated",
    actionLabel: "Alert channel",
    engine: "security_alerts_scan",
  },
  {
    id: "tpl-customer-followups",
    title: "Draft customer follow-ups",
    description:
      "Creates a customer-friendly resolution update using linked pull request context when available.",
    icon: "reply",
    categories: ["Featured", "Support"],
    triggerLabel: "Issue updated",
    actionLabel: "Draft customer reply",
    engine: "customer_followup_draft",
  },
  {
    id: "tpl-claim-urgent",
    title: "Auto-claim urgent unassigned issues",
    description:
      "Immediately assigns open Urgent or High priority unassigned issues directly to you.",
    icon: "bolt",
    categories: ["Engineering", "Triage"],
    triggerLabel: "Triage",
    actionLabel: "Auto-claim urgent",
    engine: "claim_urgent",
  },
  {
    id: "tpl-promote-scheduled",
    title: "Promote scheduled backlog items",
    description:
      "Automatically moves Backlog issues to Todo as soon as a target due date is scheduled.",
    icon: "calendar",
    categories: ["Engineering", "Triage"],
    triggerLabel: "Issue updated",
    actionLabel: "Promote to Todo",
    engine: "promote_scheduled",
  },
];

const DEFAULT_WORKSPACE_RULES: AutomationRule[] = [
  {
    id: "auto-claim-urgent",
    title: "Auto-claim urgent unassigned issues",
    description:
      "When an Urgent or High priority issue has no assignee, assign it directly to you.",
    icon: "bolt",
    category: "Triage",
    triggerLabel: "Triage",
    actionLabel: "Auto-claim urgent",
    engine: "claim_urgent",
    scope: "workspace",
    enabled: true,
  },
  {
    id: "auto-promote-scheduled",
    title: "Promote scheduled backlog items to Todo",
    description:
      "When a Backlog issue receives a target due date, move its status automatically to Todo.",
    icon: "calendar",
    category: "Engineering",
    triggerLabel: "Issue updated",
    actionLabel: "Promote to Todo",
    engine: "promote_scheduled",
    scope: "workspace",
    enabled: true,
  },
  {
    id: "auto-close-parents",
    title: "Complete parent issues when sub-issues finish",
    description:
      "When every sub-issue under a parent is marked Done, mark the parent issue as Done.",
    icon: "cube",
    category: "Engineering",
    triggerLabel: "Issue updated",
    actionLabel: "Complete parent",
    engine: "close_completed_epics",
    scope: "workspace",
    enabled: false,
  },
];

let automationSeq = 0;

function createAutomationId(title: string): string {
  automationSeq += 1;
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `auto-${slug || "rule"}-${Date.now()}-${automationSeq}`;
}

function AutomationGlyph({
  icon,
  className = "size-4",
}: {
  icon: AutomationIconKind;
  className?: string;
}) {
  switch (icon) {
    case "bug":
      return <BugIcon className={`${className} text-cyan-400`} />;
    case "chat":
      return <CommentIcon className={`${className} text-indigo-400`} />;
    case "calendar":
      return (
        <CalendarIcon
          className={`${className} text-[var(--plane-text-secondary)]`}
        />
      );
    case "doc":
      return <PageDocIcon className={`${className} text-sky-400`} />;
    case "megaphone":
      return <MegaphoneIcon className={`${className} text-orange-400`} />;
    case "cube":
      return <CubeIcon className={`${className} text-emerald-400`} />;
    case "shield":
      return <ShieldCheckIcon className={`${className} text-rose-400`} />;
    case "reply":
      return <CommentIcon className={`${className} text-violet-400`} />;
    case "bolt":
      return (
        <AutomationsIcon
          className={`${className} text-[var(--plane-accent-text)]`}
        />
      );
  }
}

function TriggerGlyph({ trigger }: { trigger: AutomationTriggerKind }) {
  switch (trigger) {
    case "Triage":
      return <FocusTargetIcon className="size-3.5 shrink-0" />;
    case "Hourly":
      return <ClockSnoozeIcon className="size-3.5 shrink-0" />;
    case "Daily":
    case "Weekly":
      return <CalendarIcon className="size-3.5 shrink-0" />;
    case "Issue updated":
    case "Issue created":
      return <IssuesStackIcon className="size-3.5 shrink-0" />;
  }
}

function ActionGlyph({ engine }: { engine: AutomationActionEngine }) {
  switch (engine) {
    case "autofix_bug_triage":
      return <AgentPlaneIcon className="size-3.5 shrink-0" />;
    case "raise_overdue_priority":
      return <PriorityIcon priority="high" className="size-3.5 shrink-0" />;
    case "project_hygiene_audit":
      return <IntakeIcon className="size-3.5 shrink-0" />;
    case "security_alerts_scan":
      return <BellActivityIcon className="size-3.5 shrink-0 text-rose-400" />;
    case "customer_followup_draft":
      return <CommentIcon className="size-3.5 shrink-0" />;
    case "weekly_wrap_report":
    case "feature_request_report":
      return <PageDocIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />;
    default:
      return <AutomationsIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />;
  }
}

function inferAutomationFromPrompt(
  rawPrompt: string,
  attachedLabel: string | null,
): Omit<AutomationRule, "id"> {
  const lower = rawPrompt.toLowerCase();
  const suffix = attachedLabel ? ` (#${attachedLabel})` : "";

  if (lower.includes("bug") || lower.includes("fix")) {
    return {
      title: `Autofix bug triage${suffix}`,
      description: rawPrompt,
      icon: "bug",
      category: "Engineering",
      triggerLabel: "Triage",
      actionLabel: "Start coding session",
      engine: "autofix_bug_triage",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("security") || lower.includes("sla") || lower.includes("alert")) {
    return {
      title: `Security alert monitor${suffix}`,
      description: rawPrompt,
      icon: "shield",
      category: "Security",
      triggerLabel: "Issue updated",
      actionLabel: "Alert channel",
      engine: "security_alerts_scan",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("weekly") || lower.includes("wrap") || lower.includes("summary")) {
    return {
      title: `Weekly team summary${suffix}`,
      description: rawPrompt,
      icon: "calendar",
      category: "Reporting",
      triggerLabel: "Weekly",
      actionLabel: "Share highlights",
      engine: "weekly_wrap_report",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("priority") || lower.includes("overdue") || lower.includes("demand")) {
    return {
      title: `Escalate issue priority${suffix}`,
      description: rawPrompt,
      icon: "megaphone",
      category: "Triage",
      triggerLabel: "Daily",
      actionLabel: "Raise priority",
      engine: "raise_overdue_priority",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("backlog") || lower.includes("todo") || lower.includes("due")) {
    return {
      title: `Promote scheduled backlog${suffix}`,
      description: rawPrompt,
      icon: "calendar",
      category: "Engineering",
      triggerLabel: "Issue updated",
      actionLabel: "Promote to Todo",
      engine: "promote_scheduled",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("hygiene") || lower.includes("stale")) {
    return {
      title: `Workspace hygiene check${suffix}`,
      description: rawPrompt,
      icon: "cube",
      category: "Engineering",
      triggerLabel: "Weekly",
      actionLabel: "Notify project leads",
      engine: "project_hygiene_audit",
      scope: "mine",
      enabled: true,
    };
  }
  if (lower.includes("customer") || lower.includes("support") || lower.includes("follow")) {
    return {
      title: `Customer follow-up draft${suffix}`,
      description: rawPrompt,
      icon: "reply",
      category: "Support",
      triggerLabel: "Issue updated",
      actionLabel: "Draft customer reply",
      engine: "customer_followup_draft",
      scope: "mine",
      enabled: true,
    };
  }

  const concise =
    rawPrompt.length > 46 ? `${rawPrompt.slice(0, 46).trim()}...` : rawPrompt;
  return {
    title: `${concise}${suffix}`,
    description: rawPrompt,
    icon: "bolt",
    category: "Triage",
    triggerLabel: "Triage",
    actionLabel: "Auto-claim urgent",
    engine: "claim_urgent",
    scope: "mine",
    enabled: true,
  };
}

/* --------------------- START FRESH / CONFIGURE MODAL ---------------------- */

interface AutomationBuilderModalProps {
  open: boolean;
  workspaceName: string;
  initialRule: AutomationRule | null;
  initialTemplate: AutomationTemplate | null;
  onClose: () => void;
  onSave: (rule: AutomationRule) => void;
}

function AutomationBuilderModal(props: AutomationBuilderModalProps) {
  if (!props.open) return null;
  return (
    <AutomationBuilderDialog
      key={props.initialRule?.id ?? props.initialTemplate?.id ?? "start-fresh"}
      {...props}
    />
  );
}

function AutomationBuilderDialog({
  workspaceName,
  initialRule,
  initialTemplate,
  onClose,
  onSave,
}: AutomationBuilderModalProps) {
  const isEditing = Boolean(initialRule);

  const [title, setTitle] = useState(
    initialRule?.title ?? initialTemplate?.title ?? "",
  );
  const [description, setDescription] = useState(
    initialRule?.description ?? initialTemplate?.description ?? "",
  );
  const [icon, setIcon] = useState<AutomationIconKind>(
    initialRule?.icon ?? initialTemplate?.icon ?? "bolt",
  );
  const [category, setCategory] = useState<Exclude<TemplateCategory, "Featured">>(
    initialRule?.category ??
      ((initialTemplate?.categories.find((c) => c !== "Featured") as Exclude<
        TemplateCategory,
        "Featured"
      >) ??
        "Engineering"),
  );
  const [triggerLabel, setTriggerLabel] = useState<AutomationTriggerKind>(
    initialRule?.triggerLabel ?? initialTemplate?.triggerLabel ?? "Triage",
  );
  const [engine, setEngine] = useState<AutomationActionEngine>(
    initialRule?.engine ?? initialTemplate?.engine ?? "claim_urgent",
  );
  const [scope, setScope] = useState<"mine" | "workspace">(
    initialRule?.scope ?? "mine",
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const selectedEngine =
    ENGINE_OPTIONS.find((opt) => opt.id === engine) ?? ENGINE_OPTIONS[0];

  function submitRule() {
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Automation name is required.");
      return;
    }

    onSave({
      id: initialRule?.id ?? createAutomationId(trimmed),
      title: trimmed,
      description:
        description.trim() ||
        `Runs on ${triggerLabel.toLowerCase()} trigger to ${selectedEngine.label.toLowerCase()}.`,
      icon,
      category,
      triggerLabel,
      actionLabel: selectedEngine.actionLabel,
      engine,
      scope,
      enabled: initialRule?.enabled ?? true,
      lastRunSummary: initialRule?.lastRunSummary ?? null,
    });
    onClose();
  }

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit automation" : "Create automation"}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitRule();
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submitRule();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] shadow-2xl"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="truncate text-[var(--plane-text-muted)]">
              {workspaceName}
            </span>
            <span className="text-[var(--plane-text-muted)]">›</span>
            <span className="font-medium text-[var(--plane-text)]">
              {isEditing
                ? "Edit automation"
                : initialTemplate
                  ? "Configure template"
                  : "New automation"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Title & Description */}
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
              <AutomationGlyph icon={icon} className="size-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Automation name"
                aria-label="Automation name"
                autoFocus
                className="w-full bg-transparent text-base font-semibold text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what this automation handles..."
                aria-label="Automation description"
                className="w-full bg-transparent text-[13px] text-[var(--plane-text-secondary)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />
            </div>
          </div>

          {/* Icon & Category */}
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--plane-border)] pt-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                Trigger schedule / event
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TRIGGER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setTriggerLabel(opt)}
                    className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-medium transition ${
                      triggerLabel === opt
                        ? "border-[var(--plane-accent)]/45 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <TriggerGlyph trigger={opt} />
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                Category &amp; visibility
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    "Engineering",
                    "Triage",
                    "Reporting",
                    "Security",
                    "Support",
                  ] as Array<Exclude<TemplateCategory, "Featured">>
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      if (cat === "Security") setIcon("shield");
                      else if (cat === "Support") setIcon("chat");
                      else if (cat === "Reporting") setIcon("doc");
                      else if (cat === "Triage") setIcon("megaphone");
                      else setIcon("bug");
                    }}
                    className={`h-7 rounded-md border px-2 text-[11.5px] font-medium transition ${
                      category === cat
                        ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Selection */}
          <div className="space-y-2 border-t border-[var(--plane-border)] pt-3.5">
            <span className="text-[11px] font-medium text-[var(--plane-text-muted)]">
              Workflow action
            </span>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {ENGINE_OPTIONS.map((opt) => {
                const active = engine === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEngine(opt.id)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? "border-[var(--plane-accent)]/50 bg-[var(--plane-accent-soft)] text-[var(--plane-text)]"
                        : "border-[var(--plane-border)] bg-[var(--plane-canvas)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    <span className="min-w-0 truncate font-medium">
                      {opt.label}
                    </span>
                    {active && (
                      <CheckIcon className="size-3.5 shrink-0 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope Switcher */}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--plane-border)] pt-3.5">
            <span className="text-xs font-medium text-[var(--plane-text-secondary)]">
              Save under
            </span>
            <div className="inline-flex rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setScope("mine")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  scope === "mine"
                    ? "bg-[var(--plane-surface)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                My automations
              </button>
              <button
                type="button"
                onClick={() => setScope("workspace")}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  scope === "workspace"
                    ? "bg-[var(--plane-surface)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border)]"
                    : "text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                }`}
              >
                All workspace
              </button>
            </div>
          </div>
        </div>

        <div className="flex h-12 shrink-0 items-center justify-between border-t border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4">
          <div className="hidden items-center gap-1.5 text-[11px] text-[var(--plane-text-muted)] sm:flex">
            <TriggerGlyph trigger={triggerLabel} />
            <span>{triggerLabel}</span>
            <span>→</span>
            <span>{selectedEngine.actionLabel}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-3 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[var(--plane-accent)] px-3 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)] disabled:opacity-45"
            >
              <span>{isEditing ? "Save changes" : "Enable automation"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ------------------------- MAIN AUTOMATIONS VIEW -------------------------- */

interface AutomationsViewProps {
  workspaceName: string;
  issues: IssueSummary[];
  workspaceLabels: IssueLabel[];
  currentUserId: number | null;
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

export function AutomationsView({
  workspaceName,
  issues,
  workspaceLabels,
  currentUserId,
  onSelectIssue,
  onMutated,
}: AutomationsViewProps) {
  const [topTab, setTopTab] = useState<TopTab>("mine");
  const [activeCategory, setActiveCategory] =
    useState<TemplateCategory>("Featured");
  const [rules, setRules] = useState<AutomationRule[]>(DEFAULT_WORKSPACE_RULES);

  // Prompt Composer State
  const [prompt, setPrompt] = useState("");
  const [attachedLabel, setAttachedLabel] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);

  // Top-right filter & display controls
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [displayOpen, setDisplayOpen] = useState(false);
  const [onlyEnabled, setOnlyEnabled] = useState(false);

  // Builder modal & execution state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [selectedTemplate, setSelectedTemplate] =
    useState<AutomationTemplate | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<RunResultSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const attachRef = useRef<HTMLDivElement | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);

  // Hydrate persisted automations safely
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as AutomationRule[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRules(parsed);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Dismiss popovers on outside click / Esc
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        attachOpen &&
        attachRef.current &&
        !attachRef.current.contains(target)
      ) {
        setAttachOpen(false);
      }
      if (
        displayOpen &&
        displayRef.current &&
        !displayRef.current.contains(target)
      ) {
        setDisplayOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAttachOpen(false);
        setDisplayOpen(false);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [attachOpen, displayOpen]);

  const persistRules = useCallback((next: AutomationRule[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const myRules = useMemo(
    () => rules.filter((r) => r.scope === "mine"),
    [rules],
  );

  const visibleActiveRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rules.filter((r) => {
      if (topTab === "mine" && r.scope !== "mine") return false;
      if (onlyEnabled && !r.enabled) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [rules, topTab, onlyEnabled, searchQuery]);

  const visibleTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AUTOMATION_TEMPLATES.filter((tpl) => {
      if (!tpl.categories.includes(activeCategory)) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.triggerLabel.toLowerCase().includes(q) ||
        tpl.actionLabel.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchQuery]);

  function handleSaveRule(saved: AutomationRule) {
    const exists = rules.some((r) => r.id === saved.id);
    const next = exists
      ? rules.map((r) => (r.id === saved.id ? saved : r))
      : [saved, ...rules];
    setRules(next);
    persistRules(next);
  }

  function handleToggleRule(id: string) {
    const next = rules.map((r) =>
      r.id === id ? { ...r, enabled: !r.enabled } : r,
    );
    setRules(next);
    persistRules(next);
  }

  function handleDeleteRule(id: string) {
    const next = rules.filter((r) => r.id !== id);
    setRules(next);
    persistRules(next);
    setConfirmDeleteId(null);
    if (runResult?.ruleId === id) setRunResult(null);
  }

  function handleBuildFromPrompt(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;

    const draft = inferAutomationFromPrompt(trimmed, attachedLabel);
    const created: AutomationRule = {
      id: createAutomationId(draft.title),
      ...draft,
    };
    const next = [created, ...rules];
    setRules(next);
    persistRules(next);
    setPrompt("");
    setAttachedLabel(null);
    setRunResult({
      ruleId: created.id,
      title: created.title,
      summary: `Created "${created.title}" (${created.triggerLabel} → ${created.actionLabel}). Click "Run now" anytime to execute against live workspace issues.`,
      matchedIssues: [],
    });
  }

  async function handleRunRule(rule: AutomationRule) {
    setError(null);
    setRunningId(rule.id);

    try {
      let targets: IssueSummary[] = [];
      let summary = "";

      if (rule.engine === "claim_urgent") {
        if (currentUserId === null) {
          summary = "Sign in to automatically assign urgent issues to yourself.";
        } else {
          targets = issues.filter(
            (i) =>
              i.assignee_id === null &&
              i.status !== "done" &&
              i.status !== "canceled" &&
              (i.priority === "urgent" || i.priority === "high"),
          );
          for (const item of targets) {
            await issuesApi.update(item.id, { assignee_id: currentUserId });
          }
          if (targets.length > 0) await onMutated();
          summary =
            targets.length > 0
              ? `Assigned ${targets.length} urgent/high unassigned ${targets.length === 1 ? "issue" : "issues"} directly to you.`
              : "All urgent and high-priority issues already have an owner.";
        }
      } else if (rule.engine === "promote_scheduled") {
        targets = issues.filter(
          (i) => i.status === "backlog" && Boolean(i.due_date),
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { status: "todo" });
        }
        if (targets.length > 0) await onMutated();
        summary =
          targets.length > 0
            ? `Promoted ${targets.length} scheduled backlog ${targets.length === 1 ? "issue" : "issues"} to Todo.`
            : "Checked backlog — 0 scheduled items needed promotion.";
      } else if (rule.engine === "close_completed_epics") {
        targets = issues.filter(
          (i) =>
            i.status !== "done" &&
            i.sub_issues_count > 0 &&
            i.completed_sub_issues_count === i.sub_issues_count,
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { status: "done" });
        }
        if (targets.length > 0) await onMutated();
        summary =
          targets.length > 0
            ? `Marked ${targets.length} parent ${targets.length === 1 ? "issue" : "issues"} as Done.`
            : "No parent issues had all sub-issues completed.";
      } else if (rule.engine === "raise_overdue_priority") {
        targets = issues.filter(
          (i) =>
            i.status !== "done" &&
            i.status !== "canceled" &&
            isOverdueDate(i.due_date) &&
            i.priority !== "urgent" &&
            i.priority !== "high",
        );
        for (const item of targets) {
          await issuesApi.update(item.id, { priority: "high" });
        }
        if (targets.length > 0) await onMutated();
        summary =
          targets.length > 0
            ? `Raised priority to High on ${targets.length} overdue ${targets.length === 1 ? "issue" : "issues"}.`
            : "No overdue lower-priority issues required escalation.";
      } else if (rule.engine === "weekly_wrap_report") {
        const done = issues.filter((i) => i.status === "done");
        const inRev = issues.filter((i) => i.status === "in_review");
        targets = done.slice(0, 5);
        summary = `Weekly wrap ready: ${done.length} shipped, ${inRev.length} in review across ${issues.length} total workspace issues.`;
      } else if (rule.engine === "feature_request_report") {
        targets = issues
          .filter(
            (i) =>
              i.labels.some((l) =>
                l.name.toLowerCase().includes("feature") ||
                l.name.toLowerCase().includes("enhancement"),
              ) || i.status === "backlog",
          )
          .slice(0, 5);
        summary = `Grouped ${targets.length} candidate feature & backlog items for weekly impact review.`;
      } else if (rule.engine === "project_hygiene_audit") {
        targets = issues
          .filter(
            (i) =>
              i.status !== "done" &&
              i.status !== "canceled" &&
              (i.assignee_id === null || isOverdueDate(i.due_date)),
          )
          .slice(0, 6);
        summary =
          targets.length > 0
            ? `Hygiene audit flagged ${targets.length} open issues missing an assignee or past due date.`
            : "Workspace hygiene is clean — no unassigned or overdue open issues.";
      } else if (rule.engine === "security_alerts_scan") {
        targets = issues
          .filter(
            (i) =>
              i.status !== "done" &&
              i.status !== "canceled" &&
              (i.priority === "urgent" ||
                i.title.toLowerCase().includes("auth") ||
                i.title.toLowerCase().includes("security") ||
                i.labels.some((l) =>
                  l.name.toLowerCase().includes("security"),
                )),
          )
          .slice(0, 5);
        summary =
          targets.length > 0
            ? `Security monitor surfaced ${targets.length} high-sensitivity or urgent issues for SLA tracking.`
            : "Security queue clear — 0 active security or urgent alerts.";
      } else if (rule.engine === "autofix_bug_triage") {
        targets = issues
          .filter(
            (i) =>
              i.status !== "done" &&
              i.status !== "canceled" &&
              (i.title.toLowerCase().includes("fix") ||
                i.title.toLowerCase().includes("bug") ||
                i.labels.some((l) => l.name.toLowerCase().includes("bug"))),
          )
          .slice(0, 5);
        summary =
          targets.length > 0
            ? `Identified ${targets.length} bug ${targets.length === 1 ? "report" : "reports"} ready for investigation.`
            : "No open bug reports waiting in triage.";
      } else {
        targets = issues
          .filter((i) => i.status === "done" || i.status === "in_review")
          .slice(0, 5);
        summary = `Prepared follow-up context from ${targets.length} recently resolved or review-ready issues.`;
      }

      const nextRules = rules.map((r) =>
        r.id === rule.id ? { ...r, lastRunSummary: summary } : r,
      );
      setRules(nextRules);
      persistRules(nextRules);
      setRunResult({
        ruleId: rule.id,
        title: rule.title,
        summary,
        matchedIssues: targets,
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRunningId(null);
    }
  }

  return (
    <div className="animate-fade-up flex h-full min-h-0 flex-col bg-[var(--plane-canvas)] text-[var(--plane-text)]">
      {/* Row 1: Linear Top Title Strip (h-10) */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--plane-border)] px-4 sm:px-5">
        <h1 className="text-[13px] font-medium text-[var(--plane-text)]">
          Automations
        </h1>
        <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
          {rules.filter((r) => r.enabled).length} active
        </span>
      </div>

      {/* Row 2: Pill Tabs (My automations | All) + Right Filter & Display Icons */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] px-4 sm:px-5">
        <div
          role="tablist"
          aria-label="Automation scope"
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={topTab === "mine"}
            onClick={() => setTopTab("mine")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
              topTab === "mine"
                ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <span>My automations</span>
            {myRules.length > 0 && (
              <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
                {myRules.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={topTab === "all"}
            onClick={() => setTopTab("all")}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
              topTab === "all"
                ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            }`}
          >
            <span>All</span>
            <span className="font-mono text-[10.5px] tabular-nums text-[var(--plane-text-muted)]">
              {rules.length}
            </span>
          </button>
        </div>

        {/* Right Filter & Display Controls */}
        <div className="flex items-center gap-1.5">
          {searchOpen && (
            <div className="relative w-44 sm:w-56">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--plane-text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter automations..."
                aria-label="Filter automations"
                autoFocus
                className="h-7 w-full rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] pr-7 pl-8 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear filter"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3" />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Filter automations"
            aria-pressed={searchOpen}
            className={`flex size-7 items-center justify-center rounded-full border transition ${
              searchOpen || searchQuery
                ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
            }`}
          >
            <FilterSlidersIcon className="size-3.5" />
          </button>

          <div ref={displayRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayOpen((prev) => !prev)}
              aria-label="Automation display options"
              aria-expanded={displayOpen}
              className={`flex size-7 items-center justify-center rounded-full border transition ${
                displayOpen || onlyEnabled
                  ? "border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] text-[var(--plane-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <DisplaySlidersIcon className="size-3.5" />
            </button>

            {displayOpen && (
              <div className="animate-modal-in absolute top-9 right-0 z-40 w-52 space-y-2.5 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-3 shadow-xl">
                <p className="text-[11px] font-medium text-[var(--plane-text-muted)]">
                  Display options
                </p>
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--plane-text-secondary)]">
                  <span>Active rules only</span>
                  <input
                    type="checkbox"
                    checked={onlyEnabled}
                    onChange={(e) => setOnlyEnabled(e.target.checked)}
                    className="accent-[var(--plane-accent)]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDisplayOpen(false);
                    setEditingRule(null);
                    setSelectedTemplate(null);
                    setBuilderOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)] py-1.5 text-xs font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)]"
                >
                  <PlusIcon className="size-3.5" />
                  <span>New custom rule</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[780px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
          {error && (
            <ErrorBanner
              compact
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {/* Live Execution Result Banner */}
          {runResult && (
            <div className="rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                    <CheckIcon className="size-3" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--plane-text)]">
                      {runResult.title}
                    </p>
                    <p className="mt-0.5 text-pretty text-xs text-[var(--plane-text-secondary)]">
                      {runResult.summary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRunResult(null)}
                  aria-label="Dismiss execution result"
                  className="rounded p-1 text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>

              {runResult.matchedIssues.length > 0 && (
                <div className="mt-3 divide-y divide-[var(--plane-border)] overflow-hidden rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
                  {runResult.matchedIssues.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectIssue(item.key)}
                      className="group flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-[var(--plane-hover)]"
                    >
                      <StatusIcon
                        status={item.status}
                        className="size-3.5 shrink-0"
                      />
                      <span className="shrink-0 font-mono text-[11px] text-[var(--plane-text-muted)]">
                        {item.key}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-[var(--plane-text)] group-hover:text-[var(--plane-accent-text)]">
                        {item.title}
                      </span>
                      <ChevronRightIcon className="size-3 shrink-0 text-[var(--plane-text-muted)]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Rules Section (shown on "All" tab or when "My automations" has custom rules) */}
          {visibleActiveRules.length > 0 && (
            <section aria-label="Active automations" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase text-[var(--plane-text-muted)]">
                  {topTab === "mine"
                    ? "Your active automations"
                    : "Workspace automations"}
                </h2>
                <span className="font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)]">
                  {visibleActiveRules.filter((r) => r.enabled).length}/
                  {visibleActiveRules.length} enabled
                </span>
              </div>

              <div className="divide-y divide-[var(--plane-border)] overflow-hidden rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)]">
                {visibleActiveRules.map((rule) => {
                  const isRunning = runningId === rule.id;
                  const confirmingDelete = confirmDeleteId === rule.id;

                  return (
                    <div
                      key={rule.id}
                      className="group flex flex-col gap-3 px-4 py-3.5 transition hover:bg-[var(--plane-hover)]/60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--plane-border)] bg-[var(--plane-canvas)]">
                          <AutomationGlyph icon={rule.icon} className="size-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[13.5px] font-medium text-[var(--plane-text)]">
                              {rule.title}
                            </p>
                            <span className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1.5 py-px text-[10px] font-medium text-[var(--plane-text-muted)]">
                              {rule.category}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--plane-text-secondary)]">
                            {rule.description}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--plane-text-muted)]">
                            <TriggerGlyph trigger={rule.triggerLabel} />
                            <span>{rule.triggerLabel}</span>
                            <span>→</span>
                            <ActionGlyph engine={rule.engine} />
                            <span>{rule.actionLabel}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 pl-10 sm:pl-0">
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => void handleRunRule(rule)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-2.5 text-[11.5px] font-medium text-[var(--plane-text)] transition hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-elevated)] disabled:opacity-50"
                        >
                          {isRunning && <SpinnerIcon className="size-3" />}
                          <span>Run now</span>
                        </button>

                        {confirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-500"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-[var(--plane-border)] px-1.5 py-1 text-[11px] text-[var(--plane-text-secondary)]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRule(rule);
                                setSelectedTemplate(null);
                                setBuilderOpen(true);
                              }}
                              aria-label={`Edit ${rule.title}`}
                              className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-elevated)] hover:text-[var(--plane-text)]"
                            >
                              <EditIcon className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rule.id)}
                              aria-label={`Delete ${rule.title}`}
                              className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                            >
                              <TrashIcon className="size-3.5" />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          role="switch"
                          aria-checked={rule.enabled}
                          aria-label={`Toggle ${rule.title}`}
                          onClick={() => handleToggleRule(rule.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                            rule.enabled
                              ? "bg-[var(--plane-accent)]"
                              : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                          }`}
                        >
                          <span
                            className={`inline-block size-3.5 transform rounded-full bg-white shadow-xs transition ${
                              rule.enabled ? "translate-x-4.5" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Create a New Automation Hero + Prompt Composer (matches Linear reference) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-balance text-[16px] font-semibold text-[var(--plane-text)]">
                  Create a new automation
                </h2>
                <p className="mt-0.5 text-pretty text-[13px] text-[var(--plane-text-secondary)]">
                  Automate manual work for your team and keep your process
                  moving
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingRule(null);
                  setSelectedTemplate(null);
                  setBuilderOpen(true);
                }}
                className="inline-flex h-8 shrink-0 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 text-xs font-medium text-[var(--plane-text)] transition hover:bg-[var(--plane-elevated)]"
              >
                Start fresh
              </button>
            </div>

            {/* Linear AI Automation Prompt Box */}
            <form
              onSubmit={handleBuildFromPrompt}
              className="relative flex min-h-[116px] flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-3.5 transition focus-within:border-[var(--plane-border-strong)]"
            >
              {attachedLabel && (
                <div className="mb-2 flex items-center">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--plane-accent)]/35 bg-[var(--plane-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--plane-accent-text)]">
                    <span>Scope: #{attachedLabel}</span>
                    <button
                      type="button"
                      onClick={() => setAttachedLabel(null)}
                      aria-label="Remove attached label"
                      className="rounded p-0.5 hover:bg-black/10"
                    >
                      <XIcon className="size-2.5" />
                    </button>
                  </span>
                </div>
              )}

              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    !e.nativeEvent.isComposing &&
                    (e.metaKey || e.ctrlKey || !e.shiftKey) &&
                    e.key === "Enter"
                  ) {
                    e.preventDefault();
                    handleBuildFromPrompt();
                  }
                }}
                placeholder="Ask Nexus to build the automation for you"
                aria-label="Ask Nexus to build the automation for you"
                className="w-full resize-none bg-transparent text-[13.5px] text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none"
              />

              <div className="mt-2 flex items-center justify-end gap-2">
                <div ref={attachRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAttachOpen((prev) => !prev)}
                    aria-label="Attach label context"
                    aria-expanded={attachOpen}
                    className="flex size-7 items-center justify-center rounded-full text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                  >
                    <PaperclipIcon className="size-3.5" />
                  </button>

                  {attachOpen && (
                    <div
                      role="menu"
                      className="animate-modal-in absolute right-0 bottom-9 z-40 max-h-52 w-48 overflow-y-auto rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                    >
                      <p className="px-2 py-1 text-[10.5px] font-medium text-[var(--plane-text-muted)]">
                        Attach label context
                      </p>
                      {workspaceLabels.length === 0 ? (
                        <p className="px-2 py-1.5 text-xs text-[var(--plane-text-muted)]">
                          No labels yet
                        </p>
                      ) : (
                        workspaceLabels.map((lbl) => (
                          <button
                            key={lbl.id}
                            type="button"
                            onClick={() => {
                              setAttachedLabel(lbl.name);
                              setAttachOpen(false);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[var(--plane-text)] hover:bg-[var(--plane-hover)]"
                          >
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: lbl.color }}
                            />
                            <span className="truncate">#{lbl.name}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!prompt.trim()}
                  aria-label="Build automation"
                  className={`flex size-7 items-center justify-center rounded-full transition ${
                    prompt.trim()
                      ? "bg-[var(--plane-accent)] text-white hover:bg-[var(--plane-accent-hover)]"
                      : "bg-[var(--plane-elevated)] text-[var(--plane-text-muted)]"
                  }`}
                >
                  <ArrowUpIcon className="size-3.5" />
                </button>
              </div>
            </form>
          </section>

          {/* Category Pills + 2-Column Template Cards Grid */}
          <section aria-label="Automation templates" className="space-y-4 pt-1">
            <div
              role="tablist"
              aria-label="Template categories"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {CATEGORIES.map((category) => {
                const active = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(category)}
                    className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-xs font-medium transition ${
                      active
                        ? "bg-[var(--plane-elevated)] text-[var(--plane-text)] ring-1 ring-[var(--plane-border-strong)]/60"
                        : "text-[var(--plane-text-secondary)] hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {visibleTemplates.length === 0 ? (
              <div className="rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[var(--plane-text)]">
                  No matching templates
                </p>
                <p className="mt-1 text-xs text-[var(--plane-text-muted)]">
                  Try clearing your search or click &ldquo;Start fresh&rdquo; to
                  build a custom automation.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {visibleTemplates.map((tpl) => (
                  <article
                    key={tpl.id}
                    onClick={() => {
                      setEditingRule(null);
                      setSelectedTemplate(tpl);
                      setBuilderOpen(true);
                    }}
                    className="group relative flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 transition duration-150 hover:border-[var(--plane-border-strong)] hover:bg-[var(--plane-elevated)]/45"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <AutomationGlyph icon={tpl.icon} className="size-4" />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingRule(null);
                            setSelectedTemplate(tpl);
                            setBuilderOpen(true);
                          }}
                          className="inline-flex h-6 items-center rounded-full border border-[var(--plane-border-strong)] bg-[var(--plane-elevated)] px-2.5 text-[11px] font-medium text-[var(--plane-text)] opacity-0 transition group-hover:opacity-100 focus:opacity-100"
                        >
                          Use
                        </button>
                      </div>

                      <h3 className="mt-3 text-[13.5px] font-semibold text-[var(--plane-text)]">
                        {tpl.title}
                      </h3>
                      <p className="mt-1 text-pretty text-xs leading-relaxed text-[var(--plane-text-secondary)]">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--plane-text-muted)]">
                      <TriggerGlyph trigger={tpl.triggerLabel} />
                      <span>{tpl.triggerLabel}</span>
                      <span aria-hidden="true">→</span>
                      <ActionGlyph engine={tpl.engine} />
                      <span>{tpl.actionLabel}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <AutomationBuilderModal
        open={builderOpen}
        workspaceName={workspaceName}
        initialRule={editingRule}
        initialTemplate={selectedTemplate}
        onClose={() => {
          setBuilderOpen(false);
          setEditingRule(null);
          setSelectedTemplate(null);
        }}
        onSave={handleSaveRule}
      />
    </div>
  );
}
