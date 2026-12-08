"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  EditIcon,
  FilterSlidersIcon,
  PageDocIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { formatCompactRelative } from "@/lib/inbox-utils";
import { getInitials } from "@/lib/issue-meta";
import type { IssueSummary } from "@/types/issue";

type DocCategory = "spec" | "rfc" | "note" | "runbook";
type DocsTab = "all" | "pinned" | "specs" | "notes";
type DocsSort = "recent" | "title" | "pinned";

interface WorkspaceDocument {
  id: string;
  title: string;
  category: DocCategory;
  pinned: boolean;
  authorName: string;
  updatedAt: string;
  content: string;
}

interface DocTemplate {
  id: string;
  label: string;
  description: string;
  category: DocCategory;
  title: string;
  content: string;
}

const STORAGE_KEY = "nexus-documents-v1";

const CATEGORY_META: Record<
  DocCategory,
  { label: string; pillClass: string }
> = {
  spec: {
    label: "Spec",
    pillClass:
      "border-indigo-500/30 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300",
  },
  rfc: {
    label: "RFC",
    pillClass:
      "border-sky-500/30 bg-sky-500/12 text-sky-600 dark:text-sky-300",
  },
  note: {
    label: "Note",
    pillClass:
      "border-[var(--plane-border)] bg-[var(--plane-elevated)] text-[var(--plane-text-secondary)]",
  },
  runbook: {
    label: "Runbook",
    pillClass:
      "border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
  },
};

const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: "blank",
    label: "Blank document",
    description: "Start fresh with a clean editorial page",
    category: "note",
    title: "Untitled document",
    content: "# Untitled document\n\nStart writing notes, decisions, or specifications...\n",
  },
  {
    id: "prd",
    label: "Product Spec (PRD)",
    description: "Problem, user goals, scope, and launch checklist",
    category: "spec",
    title: "Product Specification",
    content: `# Overview
Summarize the problem we are solving and the measurable user outcome.

## Goals & Non-Goals
- Deliver fast, keyboard-accessible collaboration workflows
- Keep layout hierarchy calm and consistent across viewports

## Launch Checklist
- [ ] Review user flows and edge cases
- [ ] Validate loading, empty, and error states
- [ ] Complete QA sign-off and release notes
`,
  },
  {
    id: "rfc",
    label: "Architecture RFC",
    description: "Proposal, tradeoffs, and rollout strategy",
    category: "rfc",
    title: "Technical RFC",
    content: `# Context
Explain the architectural challenge and constraints driving this proposal.

## Proposed Design
Describe the data model, permissions, and key interaction boundaries.

> Keep interfaces modular so future capabilities can ship without regressions.

## Rollout Plan
- [ ] Ship schema and service layer with full test coverage
- [ ] Verify latency and error handling in staging
- [ ] Roll out incrementally to workspace teams
`,
  },
  {
    id: "runbook",
    label: "Release Runbook",
    description: "Pre-flight verification steps and rollback plan",
    category: "runbook",
    title: "Release Checklist",
    content: `# Release Readiness
Pre-flight verification steps before shipping to production.

## Verification Gates
- [ ] Automated test suites passing with zero regressions
- [ ] Responsive layout checked across desktop and mobile
- [ ] Session security and role permissions verified

## Post-Deploy Checks
- Monitor error rates and response latency for 15 minutes after rollout.
`,
  },
];

function createSeedDocuments(authorName: string): WorkspaceDocument[] {
  const now = Date.now();
  return [
    {
      id: "doc-platform-spec",
      title: "Nexus Workspace Product Architecture",
      category: "spec",
      pinned: true,
      authorName,
      updatedAt: new Date(now - 35 * 60 * 1000).toISOString(),
      content: `# Workspace Design Principles
Nexus brings issues, notifications, reviews, and documentation into one cohesive operating environment.

## Core Workflows
- **Inbox**: Real-time mentions, comments, assignments, and project updates with snooze and archive controls
- **My issues**: Focused personal execution queue with inline status and priority updates
- **Reviews**: Structured peer sign-off tied directly to deliverables like NEX-1 and NEX-3

> Every surface prioritizes keyboard speed, clear hierarchy, and explicit loading, empty, and error recovery states.

## Milestone Checklist
- [x] Unified sidebar navigation and customizable sections
- [x] Full-stack Inbox notification streams with @mentions
- [x] Responsive full-screen issue detail canvas
- [ ] Automated release snapshots and changelog digest`,
    },
    {
      id: "doc-cycle-runbook",
      title: "Cycle 14 Release Readiness Checklist",
      category: "runbook",
      pinned: false,
      authorName: "Elena Vance",
      updatedAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      content: `# Pre-Flight Quality Gates
Verify every deliverable linked to NEX-1, NEX-3, and NEX-4 before cutting the release.

## Sign-off Checklist
- [x] Review open pull requests and resolve requested changes
- [x] Confirm workspace permissions for Owner, Admin, Member, and Viewer roles
- [x] Verify keyboard shortcuts across Inbox, My issues, and Reviews
- [ ] Publish updated release summary for stakeholders

## Rollback Notes
Keep migrations backwards-compatible so any release can be reverted cleanly without downtime.`,
    },
    {
      id: "doc-sync-notes",
      title: "Weekly Product Craft Sync",
      category: "note",
      pinned: false,
      authorName: "Marcus Chen",
      updatedAt: new Date(now - 26 * 60 * 60 * 1000).toISOString(),
      content: `# Decisions & Follow-ups
Quick summary from this week's engineering and design review.

## Key Takeaways
- Keep empty states informative with one unmistakable primary action
- Prefer compositor-only motion (` + "`transform`" + ` and ` + "`opacity`" + `) with full reduced-motion fallbacks
- Follow up on NEX-6 performance benchmarks and NEX-7 realtime roadmap

## Action Items
- [x] Polish responsive breakpoints on Issue Detail inspector
- [ ] Audit remaining secondary views for typography consistency`,
    },
  ];
}

interface DocumentsViewProps {
  userName: string | null;
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

/**
 * Animated Linear-style Documents Empty State Illustration.
 * GPU-composited (transform + opacity only) with full prefers-reduced-motion support.
 */
function DocumentsEmptyIllustration({ tab }: { tab: DocsTab }) {
  const isPinned = tab === "pinned";

  return (
    <div
      aria-hidden="true"
      className="group relative mb-5 flex size-24 items-center justify-center"
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        className="size-24 text-[var(--plane-text-muted)] transition-transform duration-200 ease-out group-hover:scale-[1.04]"
      >
        {/* Outer orbiting dashed focus ring */}
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.25"
          strokeDasharray="3.5 4.5"
          className="nexus-orbit-slow"
        />

        {/* Sweeping precision accent arc */}
        <circle
          cx="44"
          cy="44"
          r="38"
          stroke={isPinned ? "#f59e0b" : "var(--plane-accent)"}
          strokeOpacity="0.6"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeDasharray="34 207"
          className="nexus-orbit-arc"
        />

        {/* Breathing inner reticle ring + cardinal ticks */}
        <g className="nexus-reticle-breathe">
          <circle
            cx="44"
            cy="44"
            r="27"
            stroke="currentColor"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <path
            d="M44 10v5M44 73v5M10 44h5M73 44h5"
            stroke="currentColor"
            strokeOpacity="0.38"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>

        {/* Weightlessly floating minimalist document glyph with animated writing lines */}
        <g className="nexus-icon-float">
          <path
            d="M31 24.5h17.5L57 33v28.5a2.5 2.5 0 0 1-2.5 2.5h-23a2.5 2.5 0 0 1-2.5-2.5v-34.5a2.5 2.5 0 0 1 2.5-2.5Z"
            fill="var(--plane-surface)"
            stroke="currentColor"
            strokeOpacity="0.36"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Folded page corner */}
          <path
            d="M48.5 24.5V31a2 2 0 0 0 2 2H57"
            stroke="currentColor"
            strokeOpacity="0.36"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Animated staggered document lines */}
          <line
            x1="34.5"
            y1="40.5"
            x2="51.5"
            y2="40.5"
            stroke={isPinned ? "#f59e0b" : "var(--plane-accent)"}
            strokeWidth="1.7"
            strokeLinecap="round"
            className="nexus-doc-line-1"
          />
          <line
            x1="34.5"
            y1="47.5"
            x2="50"
            y2="47.5"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="nexus-doc-line-2"
          />
          <line
            x1="34.5"
            y1="54.5"
            x2="45.5"
            y2="54.5"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeLinecap="round"
            className="nexus-doc-line-3"
          />
        </g>
      </svg>

      {isPinned && (
        <span className="absolute right-2.5 bottom-2.5 flex size-6 items-center justify-center rounded-full border-2 border-[var(--plane-canvas)] bg-[var(--plane-surface)] text-amber-400">
          <StarIcon className="h-3.5 w-3.5" filled />
        </span>
      )}
    </div>
  );
}

/** Render inline markdown (`code`, **bold**, and clickable NEX-123 issue keys) */
function renderInlineTokens(
  text: string,
  issueKeys: ReadonlySet<string>,
  onSelectIssue: (key: string) => void,
) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\b[A-Z]{2,5}-\d+\b)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--plane-border)] bg-[var(--plane-elevated)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--plane-text)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--plane-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^[A-Z]{2,5}-\d+$/.test(part) && issueKeys.has(part)) {
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onSelectIssue(part)}
          className="inline-flex items-center rounded border border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-[var(--plane-accent-text)] transition hover:brightness-110"
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function DocumentsView({
  userName,
  issues,
  onSelectIssue,
}: DocumentsViewProps) {
  const authorFallback = userName ?? "Mao Seavik";

  const [docs, setDocs] = useState<WorkspaceDocument[]>(() =>
    createSeedDocuments(authorFallback),
  );
  const [activeId, setActiveId] = useState<string | null>("doc-platform-spec");
  const [tab, setTab] = useState<DocsTab>("all");
  const [sortBy, setSortBy] = useState<DocsSort>("recent");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mode, setMode] = useState<"read" | "write">("read");
  const [showOutline, setShowOutline] = useState(true);

  const [displayOpen, setDisplayOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const categoryMenuRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  // Hydrate persisted documents safely from localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as WorkspaceDocument[];
          if (Array.isArray(parsed)) {
            setDocs(parsed);
            setActiveId(parsed[0]?.id ?? null);
          }
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-dismiss transient toast
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Outside click / Escape dismissal for popovers
  useEffect(() => {
    if (!displayOpen && !templateMenuOpen && !categoryMenuOpen) return;
    function onOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        displayOpen &&
        displayMenuRef.current &&
        !displayMenuRef.current.contains(target)
      ) {
        setDisplayOpen(false);
      }
      if (
        templateMenuOpen &&
        templateMenuRef.current &&
        !templateMenuRef.current.contains(target)
      ) {
        setTemplateMenuOpen(false);
      }
      if (
        categoryMenuOpen &&
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(target)
      ) {
        setCategoryMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDisplayOpen(false);
        setTemplateMenuOpen(false);
        setCategoryMenuOpen(false);
      }
    }
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [displayOpen, templateMenuOpen, categoryMenuOpen]);

  const persistDocs = useCallback((next: WorkspaceDocument[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateDocs = useCallback(
    (updater: (prev: WorkspaceDocument[]) => WorkspaceDocument[]) => {
      setDocs((prev) => {
        const next = updater(prev);
        persistDocs(next);
        return next;
      });
    },
    [persistDocs],
  );

  const issueKeys = useMemo(
    () => new Set(issues.map((item) => item.key)),
    [issues],
  );

  const counts = useMemo(
    () => ({
      all: docs.length,
      pinned: docs.filter((d) => d.pinned).length,
      specs: docs.filter((d) => d.category === "spec" || d.category === "rfc")
        .length,
      notes: docs.filter(
        (d) => d.category === "note" || d.category === "runbook",
      ).length,
    }),
    [docs],
  );

  const visibleDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = docs.filter((doc) => {
      if (tab === "pinned" && !doc.pinned) return false;
      if (tab === "specs" && doc.category !== "spec" && doc.category !== "rfc")
        return false;
      if (
        tab === "notes" &&
        doc.category !== "note" &&
        doc.category !== "runbook"
      )
        return false;
      if (q) {
        const matchTitle = doc.title.toLowerCase().includes(q);
        const matchContent = doc.content.toLowerCase().includes(q);
        const matchAuthor = doc.authorName.toLowerCase().includes(q);
        if (!matchTitle && !matchContent && !matchAuthor) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "pinned") {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      }
      if (sortBy === "title") {
        return a.title.localeCompare(b.title);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [docs, tab, search, sortBy]);

  const activeDoc = useMemo(
    () => visibleDocs.find((d) => d.id === activeId) ?? visibleDocs[0] ?? null,
    [visibleDocs, activeId],
  );

  const handleCreateFromTemplate = useCallback(
    (template: DocTemplate) => {
      const id = `doc-${Date.now()}`;
      const created: WorkspaceDocument = {
        id,
        title: template.title,
        category: template.category,
        pinned: tab === "pinned",
        authorName: authorFallback,
        updatedAt: new Date().toISOString(),
        content: template.content,
      };
      updateDocs((prev) => [created, ...prev]);
      setActiveId(id);
      setMode("write");
      setTemplateMenuOpen(false);
      setConfirmDeleteId(null);
      if (
        (tab === "specs" &&
          template.category !== "spec" &&
          template.category !== "rfc") ||
        (tab === "notes" &&
          template.category !== "note" &&
          template.category !== "runbook")
      ) {
        setTab("all");
      }
      setFeedback(`Created "${template.title}".`);
    },
    [authorFallback, tab, updateDocs],
  );

  const handleDuplicateDoc = useCallback(
    (doc: WorkspaceDocument) => {
      const id = `doc-${Date.now()}`;
      const copy: WorkspaceDocument = {
        ...doc,
        id,
        title: `${doc.title} (Copy)`,
        pinned: false,
        updatedAt: new Date().toISOString(),
      };
      updateDocs((prev) => [copy, ...prev]);
      setActiveId(id);
      setFeedback(`Duplicated "${doc.title}".`);
    },
    [updateDocs],
  );

  const handleDeleteDoc = useCallback(
    (doc: WorkspaceDocument) => {
      updateDocs((prev) => prev.filter((item) => item.id !== doc.id));
      setConfirmDeleteId(null);
      setFeedback(`Deleted "${doc.title}".`);
    },
    [updateDocs],
  );

  const patchDoc = useCallback(
    (docId: string, patch: Partial<WorkspaceDocument>) => {
      updateDocs((prev) =>
        prev.map((doc) =>
          doc.id === docId
            ? { ...doc, ...patch, updatedAt: new Date().toISOString() }
            : doc,
        ),
      );
    },
    [updateDocs],
  );

  function toggleChecklistLine(lineIndex: number) {
    if (!activeDoc) return;
    const lines = activeDoc.content.split("\n");
    const target = lines[lineIndex];
    if (target === undefined) return;
    if (target.startsWith("- [ ] ")) {
      lines[lineIndex] = target.replace("- [ ] ", "- [x] ");
    } else if (target.startsWith("- [x] ") || target.startsWith("- [X] ")) {
      lines[lineIndex] = target.replace(/^- \[[xX]\] /, "- [ ] ");
    }
    patchDoc(activeDoc.id, { content: lines.join("\n") });
  }

  function insertMarkdownBlock(snippet: string) {
    if (!activeDoc) return;
    const textarea = editorRef.current;
    if (!textarea) {
      patchDoc(activeDoc.id, {
        content: `${activeDoc.content.trimEnd()}\n${snippet}`,
      });
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = activeDoc.content.slice(0, start);
    const after = activeDoc.content.slice(end);
    const needsLeadingNewline = before.length > 0 && !before.endsWith("\n");
    const inserted = `${needsLeadingNewline ? "\n" : ""}${snippet}`;
    const nextContent = `${before}${inserted}${after}`;
    patchDoc(activeDoc.id, { content: nextContent });
    window.setTimeout(() => {
      textarea.focus();
      const cursor = before.length + inserted.length;
      textarea.setSelectionRange(cursor, cursor);
    }, 0);
  }

  async function handleCopyMarkdown() {
    if (!activeDoc) return;
    const markdown = `# ${activeDoc.title}\n\n${activeDoc.content}`;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedDoc(true);
      setFeedback("Markdown copied to clipboard.");
      window.setTimeout(() => setCopiedDoc(false), 1800);
    } catch {
      setFeedback("Unable to access clipboard.");
    }
  }

  function handleExportMarkdown() {
    if (!activeDoc) return;
    const markdown = `# ${activeDoc.title}\n\n${activeDoc.content}\n`;
    const slug =
      activeDoc.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "document";
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.md`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported ${slug}.md.`);
  }

  // Keyboard shortcuts: J/K navigate docs, E toggle Read/Write, P pin, N new blank doc
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        handleCreateFromTemplate(DOC_TEMPLATES[0]);
        return;
      }

      if (visibleDocs.length === 0) return;

      const idx = activeDoc
        ? visibleDocs.findIndex((d) => d.id === activeDoc.id)
        : -1;

      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = visibleDocs[idx < visibleDocs.length - 1 ? idx + 1 : 0];
        if (next) setActiveId(next.id);
      } else if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const prev = visibleDocs[idx > 0 ? idx - 1 : visibleDocs.length - 1];
        if (prev) setActiveId(prev.id);
      } else if (key === "e" && activeDoc) {
        e.preventDefault();
        setMode((m) => (m === "read" ? "write" : "read"));
      } else if (key === "p" && activeDoc) {
        e.preventDefault();
        patchDoc(activeDoc.id, { pinned: !activeDoc.pinned });
        setFeedback(
          activeDoc.pinned ? "Removed from Pinned." : "Pinned to Documents.",
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visibleDocs, activeDoc, handleCreateFromTemplate, patchDoc]);

  const docStats = useMemo(() => {
    if (!activeDoc) {
      return {
        words: 0,
        readMinutes: 1,
        headings: [] as Array<{ level: number; text: string; line: number }>,
        checklistTotal: 0,
        checklistDone: 0,
      };
    }
    const words = activeDoc.content.trim().split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(1, Math.ceil(words / 200));
    const lines = activeDoc.content.split("\n");
    const headings: Array<{ level: number; text: string; line: number }> = [];
    let checklistTotal = 0;
    let checklistDone = 0;

    lines.forEach((line, index) => {
      if (line.startsWith("# ")) {
        headings.push({ level: 1, text: line.slice(2).trim(), line: index });
      } else if (line.startsWith("## ")) {
        headings.push({ level: 2, text: line.slice(3).trim(), line: index });
      } else if (line.startsWith("- [ ] ")) {
        checklistTotal += 1;
      } else if (line.startsWith("- [x] ") || line.startsWith("- [X] ")) {
        checklistTotal += 1;
        checklistDone += 1;
      }
    });

    return { words, readMinutes, headings, checklistTotal, checklistDone };
  }, [activeDoc]);

  const tabs: Array<{ id: DocsTab; label: string; count: number }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "pinned", label: "Pinned", count: counts.pinned },
    { id: "specs", label: "Specs & RFCs", count: counts.specs },
    { id: "notes", label: "Notes & Runbooks", count: counts.notes },
  ];

  const hasSearch = search.trim().length > 0;
  const showSearchInput = searchOpen || search.length > 0;

  const emptyStateCopy = useMemo(() => {
    if (hasSearch) {
      return {
        title: "No matching documents",
        description:
          "Try a different keyword or clear your search filter to view all documents.",
        ctaLabel: "Clear search",
        isReset: true,
      };
    }
    switch (tab) {
      case "pinned":
        return {
          title: "No pinned documents",
          description:
            "Pin your most important specs or runbooks to keep them one click away.",
          ctaLabel: "Create new document",
          isReset: false,
        };
      case "specs":
        return {
          title: "No specs or RFCs yet",
          description:
            "Draft product specifications and technical proposals linked directly to workspace issues.",
          ctaLabel: "Create Product Spec",
          isReset: false,
        };
      case "notes":
        return {
          title: "No notes or runbooks yet",
          description:
            "Capture meeting notes, release checklists, and operational runbooks for your team.",
          ctaLabel: "Create new document",
          isReset: false,
        };
      default:
        return {
          title: "No documents yet",
          description:
            "Capture product specs, architecture decisions, and team runbooks in one calm workspace.",
          ctaLabel: "Create new document",
          isReset: false,
        };
    }
  }, [tab, hasSearch]);

  return (
    <div className="animate-fade-up relative flex h-full flex-col overflow-hidden bg-[var(--plane-canvas)]">
      {/* Top Linear Tabs & Controls Header */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] px-4 sm:px-6">
        <div
          role="tablist"
          aria-label="Document categories"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setConfirmDeleteId(null);
                }}
                className={`relative inline-flex shrink-0 items-center gap-1.5 px-2.5 py-3 text-[12.5px] font-medium transition ${
                  active
                    ? "text-[var(--plane-text)]"
                    : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text-secondary)]"
                }`}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? "text-[var(--plane-text-secondary)]"
                        : "text-[var(--plane-text-muted)]"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[var(--plane-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {showSearchInput ? (
            <div className="relative flex items-center">
              <SearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--plane-text-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents..."
                aria-label="Search documents"
                className="h-7 w-36 rounded-md border border-[var(--plane-border)] bg-[var(--plane-canvas)] pl-7 pr-6 text-xs text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none sm:w-52"
              />
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSearchOpen(false);
                }}
                aria-label="Clear search"
                className="absolute right-1.5 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                window.setTimeout(() => searchInputRef.current?.focus(), 0);
              }}
              title="Search documents"
              aria-label="Search documents"
              className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
            >
              <SearchIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Display & Ordering Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayOpen((prev) => !prev)}
              aria-expanded={displayOpen}
              aria-haspopup="menu"
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition ${
                displayOpen
                  ? "border-[var(--plane-accent)]/40 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                  : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-secondary)] hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
              }`}
            >
              <FilterSlidersIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Display</span>
            </button>

            {displayOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-56 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Ordering
                </p>
                {[
                  { id: "recent" as const, label: "Recently updated" },
                  { id: "pinned" as const, label: "Pinned first" },
                  { id: "title" as const, label: "Alphabetical (A–Z)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={sortBy === opt.id}
                    onClick={() => {
                      setSortBy(opt.id);
                      setDisplayOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.id && (
                      <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                    )}
                  </button>
                ))}

                <div className="my-1.5 border-t border-[var(--plane-border)]" />

                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showOutline}
                  onClick={() => setShowOutline((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                >
                  <span>Document outline</span>
                  <span
                    className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                      showOutline
                        ? "bg-[var(--plane-accent)]"
                        : "bg-[var(--plane-elevated)] ring-1 ring-[var(--plane-border-strong)]"
                    }`}
                  >
                    <span
                      className={`size-3 rounded-full bg-white transition ${
                        showOutline ? "translate-x-3" : "translate-x-0"
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* New Document + Template Popover */}
          <div ref={templateMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((prev) => !prev)}
              aria-expanded={templateMenuOpen}
              aria-haspopup="menu"
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--plane-accent)] px-2.5 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New document</span>
              <ChevronDownIcon className="h-3 w-3 opacity-80" />
            </button>

            {templateMenuOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-9 right-0 z-40 w-64 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                  Start from template
                </p>
                <div className="space-y-0.5">
                  {DOC_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleCreateFromTemplate(tpl)}
                      className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition hover:bg-[var(--plane-hover)]"
                    >
                      <span className="text-xs font-medium text-[var(--plane-text)]">
                        {tpl.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[var(--plane-text-muted)]">
                        {tpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: Animated Empty State OR Split-Pane Editorial Workspace */}
      {visibleDocs.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-6 sm:p-8">
          <div className="flex w-full max-w-sm flex-col items-center text-center">
            <DocumentsEmptyIllustration tab={tab} />

            <h2 className="text-balance text-[16px] font-semibold text-[var(--plane-text)]">
              {emptyStateCopy.title}
            </h2>
            <p className="mt-1.5 max-w-[300px] text-pretty text-[13px] leading-relaxed text-[var(--plane-text-secondary)]">
              {emptyStateCopy.description}
            </p>

            <div className="mt-6 flex flex-col items-center gap-3">
              {emptyStateCopy.isReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSearchOpen(false);
                  }}
                  className="inline-flex h-9 items-center rounded-lg bg-[var(--plane-accent)] px-4 text-xs font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                >
                  {emptyStateCopy.ctaLabel}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleCreateFromTemplate(
                        tab === "specs" ? DOC_TEMPLATES[1] : DOC_TEMPLATES[0],
                      )
                    }
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--plane-accent)] px-4 text-[13px] font-medium text-white transition hover:bg-[var(--plane-accent-hover)]"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    <span>{emptyStateCopy.ctaLabel}</span>
                    <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/90 sm:inline">
                      N
                    </kbd>
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {DOC_TEMPLATES.slice(1).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleCreateFromTemplate(tpl)}
                        className="rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)]"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[300px_1fr] xl:grid-cols-[320px_1fr]">
          {/* Left Document Index Pane */}
          <aside
            aria-label="Documents list"
            className="flex min-h-0 flex-col border-b border-[var(--plane-border)] bg-[var(--plane-sidebar)] lg:border-r lg:border-b-0"
          >
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              <div className="space-y-0.5">
                {visibleDocs.map((doc) => {
                  const isSelected = activeDoc?.id === doc.id;
                  const meta = CATEGORY_META[doc.category];

                  return (
                    <div
                      key={doc.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setActiveId(doc.id);
                        setConfirmDeleteId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveId(doc.id);
                          setConfirmDeleteId(null);
                        }
                      }}
                      className={`group relative flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--plane-accent)] ${
                        isSelected
                          ? "bg-[var(--plane-elevated)]"
                          : "hover:bg-[var(--plane-hover)]"
                      }`}
                    >
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-2 left-0 w-[2.5px] rounded-r-full bg-[var(--plane-accent)]"
                        />
                      )}

                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg border ${
                          isSelected
                            ? "border-[var(--plane-accent)]/30 bg-[var(--plane-accent-soft)] text-[var(--plane-accent-text)]"
                            : "border-[var(--plane-border)] bg-[var(--plane-surface)] text-[var(--plane-text-muted)]"
                        }`}
                      >
                        <PageDocIcon className="h-3.5 w-3.5" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-[var(--plane-text)]">
                            {doc.title || "Untitled document"}
                          </p>
                          {doc.pinned && (
                            <StarIcon
                              className="h-3 w-3 shrink-0 text-amber-400"
                              filled
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--plane-text-muted)]">
                          <span>{meta.label}</span>
                          <span className="opacity-50">·</span>
                          <span className="truncate">{doc.authorName}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center">
                        <span className="w-7 text-right font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] group-hover:hidden">
                          {formatCompactRelative(doc.updatedAt)}
                        </span>
                        <div className="hidden items-center gap-0.5 group-hover:flex">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              patchDoc(doc.id, { pinned: !doc.pinned });
                            }}
                            title={doc.pinned ? "Unpin (P)" : "Pin (P)"}
                            aria-label={
                              doc.pinned ? "Unpin document" : "Pin document"
                            }
                            className={`flex size-6 items-center justify-center rounded-md transition hover:bg-[var(--plane-surface)] ${
                              doc.pinned
                                ? "text-amber-400"
                                : "text-[var(--plane-text-muted)] hover:text-amber-400"
                            }`}
                          >
                            <StarIcon
                              className="h-3.5 w-3.5"
                              filled={doc.pinned}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateDoc(doc);
                            }}
                            title="Duplicate"
                            aria-label={`Duplicate ${doc.title}`}
                            className="flex size-6 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-[var(--plane-surface)] hover:text-[var(--plane-text)]"
                          >
                            <PlusIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subtle Keyboard Legend */}
            <div className="hidden h-8 shrink-0 items-center justify-between border-t border-[var(--plane-border)] px-3.5 text-[11px] text-[var(--plane-text-muted)] sm:flex">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    E
                  </kbd>
                  <span>Edit</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    P
                  </kbd>
                  <span>Pin</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                    N
                  </kbd>
                  <span>New</span>
                </span>
              </div>
              <span className="font-mono tabular-nums">
                {visibleDocs.length}
              </span>
            </div>
          </aside>

          {/* Right Editorial Document Canvas + Optional Outline */}
          {activeDoc && (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--plane-canvas)]">
              {/* Document Action Toolbar */}
              <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--plane-border)] px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  {/* Category Picker */}
                  <div ref={categoryMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setCategoryMenuOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${CATEGORY_META[activeDoc.category].pillClass}`}
                    >
                      <span>{CATEGORY_META[activeDoc.category].label}</span>
                      <ChevronDownIcon className="h-3 w-3 opacity-70" />
                    </button>

                    {categoryMenuOpen && (
                      <div
                        role="menu"
                        className="animate-modal-in absolute top-7 left-0 z-40 w-36 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] p-1 shadow-xl"
                      >
                        {(Object.keys(CATEGORY_META) as DocCategory[]).map(
                          (cat) => (
                            <button
                              key={cat}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                patchDoc(activeDoc.id, { category: cat });
                                setCategoryMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[var(--plane-text)] transition hover:bg-[var(--plane-hover)]"
                            >
                              <span>{CATEGORY_META[cat].label}</span>
                              {activeDoc.category === cat && (
                                <CheckIcon className="h-3.5 w-3.5 text-[var(--plane-accent-text)]" />
                              )}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>

                  <span className="hidden items-center gap-1 text-[11px] text-emerald-500 sm:inline-flex">
                    <CheckCircleIcon className="h-3 w-3" />
                    Saved
                  </span>

                  <span className="hidden text-[var(--plane-text-muted)] opacity-45 md:inline">
                    ·
                  </span>
                  <span className="hidden font-mono text-[11px] tabular-nums text-[var(--plane-text-muted)] md:inline">
                    {docStats.words} words · {docStats.readMinutes} min read
                  </span>
                </div>

                {/* Right Toolbar Actions */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <div
                    role="tablist"
                    aria-label="Editor mode"
                    className="inline-flex rounded-lg border border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "read"}
                      onClick={() => setMode("read")}
                      className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium transition ${
                        mode === "read"
                          ? "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs"
                          : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "write"}
                      onClick={() => setMode("write")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition ${
                        mode === "write"
                          ? "bg-[var(--plane-surface)] text-[var(--plane-text)] shadow-xs"
                          : "text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
                      }`}
                    >
                      <EditIcon className="h-3 w-3" />
                      Write
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      patchDoc(activeDoc.id, { pinned: !activeDoc.pinned })
                    }
                    title={activeDoc.pinned ? "Unpin (P)" : "Pin document (P)"}
                    aria-label={
                      activeDoc.pinned ? "Unpin document" : "Pin document"
                    }
                    className={`flex size-7 items-center justify-center rounded-md transition ${
                      activeDoc.pinned
                        ? "bg-amber-500/15 text-amber-500"
                        : "text-[var(--plane-text-muted)] hover:bg-[var(--plane-hover)] hover:text-amber-500"
                    }`}
                  >
                    <StarIcon
                      className="h-3.5 w-3.5"
                      filled={activeDoc.pinned}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="hidden h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] sm:inline-flex"
                  >
                    {copiedDoc ? "Copied" : "Copy MD"}
                  </button>

                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="hidden h-7 items-center rounded-md border border-[var(--plane-border)] bg-[var(--plane-surface)] px-2 text-xs font-medium text-[var(--plane-text-secondary)] transition hover:border-[var(--plane-border-strong)] hover:text-[var(--plane-text)] md:inline-flex"
                  >
                    Export
                  </button>

                  {confirmDeleteId === activeDoc.id ? (
                    <div className="flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[11px]">
                      <span className="font-medium text-rose-500">Delete?</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(activeDoc)}
                        className="rounded bg-rose-600 px-1.5 py-0.5 font-medium text-white hover:bg-rose-500"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1 text-[var(--plane-text-secondary)] hover:text-[var(--plane-text)]"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeDoc.id)}
                      title="Delete document"
                      aria-label="Delete current document"
                      className="flex size-7 items-center justify-center rounded-md text-[var(--plane-text-muted)] transition hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Body + Optional Outline Rail */}
              <div className="flex min-h-0 flex-1 overflow-hidden">
                <div className="min-w-0 flex-1 overflow-y-auto">
                  <div className="mx-auto w-full max-w-3xl space-y-5 px-5 py-6 sm:px-9 sm:py-8">
                    {/* Editorial Title & Author Meta */}
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={activeDoc.title}
                        onChange={(e) =>
                          patchDoc(activeDoc.id, { title: e.target.value })
                        }
                        placeholder="Untitled document"
                        aria-label="Document title"
                        className="w-full bg-transparent text-2xl font-semibold leading-tight text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:outline-none sm:text-[26px]"
                      />
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--plane-text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="flex size-4 items-center justify-center rounded-full bg-[var(--plane-elevated)] text-[9px] font-semibold text-[var(--plane-text-secondary)]">
                            {getInitials(activeDoc.authorName)}
                          </span>
                          <span className="text-[var(--plane-text-secondary)]">
                            {activeDoc.authorName}
                          </span>
                        </span>
                        <span>
                          Updated {formatCompactRelative(activeDoc.updatedAt)}{" "}
                          ago
                        </span>
                        {docStats.checklistTotal > 0 && (
                          <span className="font-mono text-[11px] tabular-nums text-emerald-500">
                            {docStats.checklistDone}/{docStats.checklistTotal}{" "}
                            tasks done
                          </span>
                        )}
                      </div>
                    </div>

                    {mode === "write" ? (
                      <div className="space-y-2.5">
                        {/* Markdown Formatting Toolbar */}
                        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-1">
                          {[
                            { label: "H1", snippet: "# Heading\n" },
                            { label: "H2", snippet: "## Section\n" },
                            { label: "Checklist", snippet: "- [ ] Task item\n" },
                            { label: "Bullet", snippet: "- Bullet point\n" },
                            { label: "Quote", snippet: "> Key decision\n" },
                            { label: "Code", snippet: "`inline_code`" },
                            { label: "Divider", snippet: "---\n" },
                          ].map((tool) => (
                            <button
                              key={tool.label}
                              type="button"
                              onClick={() => insertMarkdownBlock(tool.snippet)}
                              className="rounded-md px-2 py-1 font-mono text-[11px] font-medium text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)]"
                            >
                              {tool.label}
                            </button>
                          ))}
                          <span className="ml-auto hidden pr-2 text-[11px] text-[var(--plane-text-muted)] sm:inline">
                            <kbd className="rounded border border-[var(--plane-border)] bg-[var(--plane-canvas)] px-1 font-mono text-[10px]">
                              ⌘↵
                            </kbd>{" "}
                            Preview
                          </span>
                        </div>

                        <textarea
                          ref={editorRef}
                          value={activeDoc.content}
                          onChange={(e) =>
                            patchDoc(activeDoc.id, { content: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                              e.preventDefault();
                              setMode("read");
                            }
                          }}
                          rows={18}
                          aria-label="Document markdown editor"
                          placeholder="Write with Markdown: # Headings, - bullets, - [ ] interactive checklists, > quotes, or NEX-1 issue links..."
                          className="w-full resize-y rounded-xl border border-[var(--plane-border)] bg-[var(--plane-surface)] p-4 font-mono text-[13px] leading-7 text-[var(--plane-text)] placeholder:text-[var(--plane-text-muted)] focus:border-[var(--plane-accent)] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <article className="space-y-3 border-t border-[var(--plane-border)] pt-5">
                        {activeDoc.content.split("\n").map((line, idx) => {
                          if (line.startsWith("# ")) {
                            return (
                              <h2
                                key={idx}
                                id={`doc-h-${idx}`}
                                className="pt-2 text-balance text-[18px] font-semibold text-[var(--plane-text)]"
                              >
                                {line.slice(2)}
                              </h2>
                            );
                          }
                          if (line.startsWith("## ")) {
                            return (
                              <h3
                                key={idx}
                                id={`doc-h-${idx}`}
                                className="pt-3 text-balance text-[15px] font-semibold text-[var(--plane-text)]"
                              >
                                {line.slice(3)}
                              </h3>
                            );
                          }
                          if (line.startsWith("### ")) {
                            return (
                              <h4
                                key={idx}
                                className="pt-2 text-[13.5px] font-semibold text-[var(--plane-text)]"
                              >
                                {line.slice(4)}
                              </h4>
                            );
                          }
                          if (line.trim() === "---") {
                            return (
                              <hr
                                key={idx}
                                className="my-4 border-[var(--plane-border)]"
                              />
                            );
                          }
                          if (line.startsWith("> ")) {
                            return (
                              <blockquote
                                key={idx}
                                className="rounded-r-lg border-l-2 border-[var(--plane-accent)] bg-[var(--plane-surface)] py-2.5 pr-4 pl-4 text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]"
                              >
                                {renderInlineTokens(
                                  line.slice(2),
                                  issueKeys,
                                  onSelectIssue,
                                )}
                              </blockquote>
                            );
                          }
                          if (
                            line.startsWith("- [ ] ") ||
                            line.startsWith("- [x] ") ||
                            line.startsWith("- [X] ")
                          ) {
                            const checked = !line.startsWith("- [ ] ");
                            const text = line.slice(6);
                            return (
                              <label
                                key={idx}
                                className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1 text-[13.5px] transition hover:bg-[var(--plane-hover)]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleChecklistLine(idx)}
                                  className="mt-1 size-4 rounded accent-[var(--plane-accent)]"
                                />
                                <span
                                  className={
                                    checked
                                      ? "text-[var(--plane-text-muted)] line-through"
                                      : "text-[var(--plane-text)]"
                                  }
                                >
                                  {renderInlineTokens(
                                    text,
                                    issueKeys,
                                    onSelectIssue,
                                  )}
                                </span>
                              </label>
                            );
                          }
                          if (line.startsWith("- ")) {
                            return (
                              <div
                                key={idx}
                                className="flex items-start gap-2.5 pl-1 text-pretty text-[13.5px] leading-6 text-[var(--plane-text-secondary)]"
                              >
                                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[var(--plane-text-muted)]" />
                                <span>
                                  {renderInlineTokens(
                                    line.slice(2),
                                    issueKeys,
                                    onSelectIssue,
                                  )}
                                </span>
                              </div>
                            );
                          }
                          if (!line.trim()) {
                            return <div key={idx} className="h-1" />;
                          }
                          return (
                            <p
                              key={idx}
                              className="text-pretty text-[13.5px] leading-relaxed text-[var(--plane-text-secondary)]"
                            >
                              {renderInlineTokens(
                                line,
                                issueKeys,
                                onSelectIssue,
                              )}
                            </p>
                          );
                        })}
                      </article>
                    )}
                  </div>
                </div>

                {/* Optional Document Outline Rail (xl+) */}
                {showOutline && docStats.headings.length > 0 && (
                  <aside
                    aria-label="Document outline"
                    className="hidden w-52 shrink-0 overflow-y-auto border-l border-[var(--plane-border)] bg-[var(--plane-sidebar)] p-4 xl:block"
                  >
                    <p className="mb-2.5 text-[10.5px] font-semibold uppercase text-[var(--plane-text-muted)]">
                      On this page
                    </p>
                    <nav className="space-y-1">
                      {docStats.headings.map((h) => (
                        <a
                          key={h.line}
                          href={`#doc-h-${h.line}`}
                          onClick={(e) => {
                            e.preventDefault();
                            setMode("read");
                            window.setTimeout(() => {
                              document
                                .getElementById(`doc-h-${h.line}`)
                                ?.scrollIntoView({ behavior: "smooth" });
                            }, 0);
                          }}
                          className={`block truncate rounded-md py-1 text-xs text-[var(--plane-text-secondary)] transition hover:bg-[var(--plane-hover)] hover:text-[var(--plane-text)] ${
                            h.level === 2 ? "pl-4 pr-2" : "px-2 font-medium"
                          }`}
                        >
                          {h.text}
                        </a>
                      ))}
                    </nav>

                    {docStats.checklistTotal > 0 && (
                      <div className="mt-5 border-t border-[var(--plane-border)] pt-4">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[var(--plane-text-muted)]">
                            Checklist
                          </span>
                          <span className="font-mono tabular-nums text-[var(--plane-text)]">
                            {docStats.checklistDone}/{docStats.checklistTotal}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--plane-elevated)]">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{
                              width: `${Math.round((docStats.checklistDone / docStats.checklistTotal) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </aside>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Feedback Toast */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up pointer-events-auto fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--plane-border-strong)] bg-[var(--plane-surface)] px-3.5 py-2 text-xs font-medium text-[var(--plane-text)] shadow-xl"
        >
          <span className="flex size-4 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <CheckIcon className="h-3 w-3" />
          </span>
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-[var(--plane-text-muted)] hover:text-[var(--plane-text)]"
          >
            <XIcon className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
