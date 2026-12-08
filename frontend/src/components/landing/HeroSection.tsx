"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ChevronRightIcon,
  CommentIcon,
  PriorityIcon,
  SearchIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { useInViewport } from "@/components/landing/MotionPrimitives";
import type { IssuePriority, IssueStatus } from "@/types/issue";

interface PreviewIssue {
  key: string;
  title: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee: { name: string; initials: string };
  labels: Array<{ name: string; color: string }>;
  subProgress?: string;
  comments: number;
  summary: string;
  relation?: string;
  updated: string;
}

const PREVIEW_ISSUES: PreviewIssue[] = [
  {
    key: "NEX-1",
    title: "Ship interactive Issue Detail Panel and collaboration controls",
    status: "in_progress",
    priority: "urgent",
    assignee: { name: "Mao Seavik", initials: "MS" },
    labels: [
      { name: "Frontend", color: "#6366f1" },
      { name: "Core", color: "#ef4444" },
    ],
    subProgress: "1/3",
    comments: 3,
    summary:
      "Inline editable title, description, labels picker, bidirectional relations, and threaded comments with crisp loading, empty, and error recovery states.",
    relation: "Blocked by NEX-5",
    updated: "45m ago",
  },
  {
    key: "NEX-3",
    title: "Add loading skeletons, empty states, and retryable error banners",
    status: "in_review",
    priority: "high",
    assignee: { name: "Elena Vance", initials: "EV" },
    labels: [{ name: "UX Polish", color: "#ec4899" }],
    comments: 2,
    summary:
      "Ensure every collaboration panel gracefully handles slow networks, empty lists, and validation errors without losing user input.",
    updated: "2h ago",
  },
  {
    key: "NEX-4",
    title: "Support keyboard shortcut (Cmd/Ctrl+Enter) in comment composer",
    status: "todo",
    priority: "medium",
    assignee: { name: "Priya Patel", initials: "PP" },
    labels: [{ name: "Frontend", color: "#6366f1" }],
    comments: 1,
    summary:
      "Bind Meta+Enter on macOS and Ctrl+Enter on Windows/Linux inside the comment textarea with instant optimistic feedback.",
    updated: "3h ago",
  },
  {
    key: "NEX-6",
    title: "Optimize issue detail loading latency across linked sub-issues",
    status: "todo",
    priority: "medium",
    assignee: { name: "Marcus Chen", initials: "MC" },
    labels: [{ name: "Performance", color: "#10b981" }],
    comments: 0,
    summary:
      "Streamline relation, comment, and sub-issue queries so switching workspace views stays consistently under 50ms.",
    relation: "Relates to NEX-1",
    updated: "5h ago",
  },
  {
    key: "NEX-2",
    title: "Unify workspace permissions and session revocation flows",
    status: "done",
    priority: "high",
    assignee: { name: "Marcus Chen", initials: "MC" },
    labels: [{ name: "Security", color: "#06b6d4" }],
    comments: 2,
    summary:
      "Role-based workspace isolation with cycle prevention on parent/sub-issue hierarchies and instant active-session management.",
    updated: "Yesterday",
  },
];

export function HeroSection() {
  const { ref: heroRef, inViewport } = useInViewport("120px 0px");
  const [selectedKey, setSelectedKey] = useState<string>(PREVIEW_ISSUES[0].key);
  const [activeNav, setActiveNav] = useState<"all" | "active" | "done">("all");
  const [userInteracted, setUserInteracted] = useState(false);
  const [isHoveringStage, setIsHoveringStage] = useState(false);

  const visibleIssues = PREVIEW_ISSUES.filter((item) => {
    if (activeNav === "active") return item.status !== "done";
    if (activeNav === "done") return item.status === "done";
    return true;
  });

  const activeIssue =
    visibleIssues.find((item) => item.key === selectedKey) ??
    visibleIssues[0] ??
    PREVIEW_ISSUES[0];

  // Gentle auto-tour across hero preview rows; pauses off-screen, on hover, or once user clicks
  useEffect(() => {
    if (!inViewport || userInteracted || isHoveringStage) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setSelectedKey((prev) => {
        const idx = PREVIEW_ISSUES.findIndex((item) => item.key === prev);
        const next = PREVIEW_ISSUES[(idx + 1) % PREVIEW_ISSUES.length];
        return next ? next.key : PREVIEW_ISSUES[0].key;
      });
    }, 4200);

    return () => window.clearInterval(timer);
  }, [inViewport, userInteracted, isHoveringStage]);

  return (
    <section
      ref={heroRef}
      className="linear-hero-glow relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        {/* Beat 1: Announcement Pill */}
        <div
          className="nexus-hero-beat mb-7 flex justify-start"
          style={{ animationDelay: "0ms" }}
        >
          <Link
            href="/issues"
            className="group inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#D0D6E0] transition duration-150 hover:border-white/[0.2] hover:bg-white/[0.07]"
          >
            <span className="relative flex size-2 items-center justify-center">
              <span
                aria-hidden="true"
                data-paused={!inViewport}
                className="nexus-beacon absolute inline-flex size-full rounded-full bg-[#3F76FF]/60"
              />
              <span className="relative inline-flex size-1.5 rounded-full bg-[#3F76FF]" />
            </span>
            <span>Nexus 1.0 · Workspaces, Inbox &amp; Issue Collaboration</span>
            <ChevronRightIcon className="h-3.5 w-3.5 text-[#8A8F98] transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Beat 2 & 3: Editorial Copy + Primary Actions */}
        <div className="max-w-[780px]">
          <h1
            className="nexus-hero-beat linear-text-gradient text-balance text-4xl font-medium tracking-[-0.035em] leading-[1.06] sm:text-6xl lg:text-[64px]"
            style={{ animationDelay: "70ms" }}
          >
            Nexus is a purpose-built tool for planning and building products
          </h1>

          <p
            className="nexus-hero-beat mt-6 max-w-[560px] text-pretty text-base leading-7 text-[#9BA1AE] sm:text-[18px] sm:leading-[1.6]"
            style={{ animationDelay: "140ms" }}
          >
            Meet the system for modern software development. Streamline issues,
            sub-issues, triage inbox, and sprint cycles with keyboard-first
            clarity.
          </p>

          <div
            className="nexus-hero-beat mt-8 flex flex-wrap items-center gap-3.5"
            style={{ animationDelay: "190ms" }}
          >
            <Link
              href="/issues"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#3F76FF] px-5 text-sm font-medium text-white shadow-[0_2px_16px_rgba(63,118,255,0.4)] transition duration-150 hover:-translate-y-px hover:bg-[#3264E8] active:translate-y-0 active:scale-[0.98]"
            >
              Start building
            </Link>
            <Link
              href="/issues?section=home"
              className="group inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 text-sm font-medium text-[#D0D6E0] transition duration-150 hover:-translate-y-px hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-white active:translate-y-0 active:scale-[0.98]"
            >
              <span>Open Workspace Home</span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-[#8A8F98] transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Beat 4: Interactive App Showcase Frame */}
        <div
          className="nexus-hero-stage relative mt-14 sm:mt-18"
          onMouseEnter={() => setIsHoveringStage(true)}
          onMouseLeave={() => setIsHoveringStage(false)}
        >
          {/* Animated Top Rim Beam (compositor translate3d only, pauses off-screen) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-px right-6 left-6 h-px overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#3F76FF]/45 to-transparent" />
            <div
              data-paused={!inViewport}
              className="nexus-beam-sweep h-full w-1/3 bg-gradient-to-r from-transparent via-[#7CA4FF] to-transparent"
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-44 w-2/3 -translate-x-1/2 rounded-full bg-[#3F76FF]/12 blur-3xl"
          />

          <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#0B0C0E] shadow-[0_36px_120px_-24px_rgba(0,0,0,0.95)]">
            {/* Window Chrome */}
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0E0F12] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-white/[0.12]" />
                <span className="size-2.5 rounded-full bg-white/[0.12]" />
                <span className="size-2.5 rounded-full bg-white/[0.12]" />
                <span className="ml-2 font-mono text-[11px] text-[#62666D]">
                  nexus.app / engineering / issues
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#8A8F98] sm:inline-flex">
                  ⌘K Command Menu
                </span>
                <Link
                  href={`/issues?issue=${activeIssue.key}`}
                  className="rounded-md bg-[#3F76FF]/20 px-2.5 py-1 text-[11px] font-medium text-[#A5B8FF] transition duration-150 hover:bg-[#3F76FF]/30 hover:text-white"
                >
                  Launch full app ↗
                </Link>
              </div>
            </div>

            {/* Interactive 3-Column Workspace Preview */}
            <div className="grid min-h-[440px] grid-cols-1 divide-y divide-white/[0.06] lg:grid-cols-[210px_1fr_310px] lg:divide-x lg:divide-y-0">
              {/* Left App Rail */}
              <div className="hidden flex-col justify-between bg-[#0E0F12]/70 p-3 lg:flex">
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#F7F8F8]">
                      <NexusLogo className="size-4 text-[#3F76FF]" />
                      <span>Nexus Eng</span>
                    </div>
                    <span className="flex size-5 items-center justify-center rounded-full bg-[#3F76FF]/25 text-[10px] font-semibold text-[#B4C8FF]">
                      MS
                    </span>
                  </div>

                  <div className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-xs text-[#62666D]">
                    <SearchIcon className="h-3.5 w-3.5" />
                    <span className="flex-1">Search...</span>
                    <span className="font-mono text-[10px]">⌘K</span>
                  </div>

                  <div className="space-y-0.5">
                    <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#62666D]">
                      Views
                    </p>
                    {[
                      { id: "all" as const, label: "All Issues", count: 5 },
                      { id: "active" as const, label: "Active", count: 4 },
                      { id: "done" as const, label: "Completed", count: 1 },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setUserInteracted(true);
                          setActiveNav(tab.id);
                        }}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs transition duration-150 ${
                          activeNav === tab.id
                            ? "bg-white/[0.09] font-medium text-[#F7F8F8]"
                            : "text-[#8A8F98] hover:bg-white/[0.04] hover:text-[#D0D6E0]"
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#62666D]">
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#62666D]">
                      Teams
                    </p>
                    <div className="rounded-md px-2 py-1.5 text-xs text-[#D0D6E0]">
                      <span className="mr-2 inline-block size-2 rounded-sm bg-[#3F76FF]" />
                      NEX · Core Product
                    </div>
                    <div className="space-y-0.5 pl-5 text-xs text-[#8A8F98]">
                      <div className="py-1 text-[#F7F8F8]">Issues</div>
                      <div className="py-1">Cycle 14 · 72%</div>
                      <div className="py-1">Projects &amp; Views</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-[11px] text-[#8A8F98]">
                  <span className="relative flex size-2 items-center justify-center">
                    <span
                      aria-hidden="true"
                      data-paused={!inViewport}
                      className="nexus-beacon absolute inline-flex size-full rounded-full bg-emerald-400/50"
                    />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                  </span>
                  <span>Workspace synced</span>
                </div>
              </div>

              {/* Center Interactive Issue Rows */}
              <div className="flex flex-col bg-[#0B0C0E]">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F7F8F8]">
                    <span>NEX · Active Issues</span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#8A8F98]">
                      {visibleIssues.length}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#62666D]">
                    {userInteracted
                      ? "Interactive preview"
                      : "Live preview · Click any row"}
                  </span>
                </div>

                <div className="divide-y divide-white/[0.04]">
                  {visibleIssues.map((item) => {
                    const isSelected = activeIssue.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setUserInteracted(true);
                          setSelectedKey(item.key);
                        }}
                        className={`group relative flex w-full items-center gap-3 px-4 py-3 text-left transition duration-150 ${
                          isSelected
                            ? "bg-[#3F76FF]/[0.11]"
                            : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute inset-y-2 left-0 w-[2.5px] rounded-r-full bg-[#3F76FF] transition-transform duration-200 ${
                            isSelected ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
                          }`}
                        />
                        <PriorityIcon
                          priority={item.priority}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span className="w-12 shrink-0 font-mono text-xs text-[#62666D]">
                          {item.key}
                        </span>
                        <StatusIcon
                          status={item.status}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                        <span
                          className={`min-w-0 flex-1 truncate text-[13px] font-medium transition-colors duration-150 ${
                            isSelected
                              ? "text-white"
                              : "text-[#D4D8E0] group-hover:text-white"
                          }`}
                        >
                          {item.title}
                        </span>
                        <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                          {item.labels.slice(0, 1).map((label) => (
                            <span
                              key={label.name}
                              className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] text-[#9BA1A6]"
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: label.color }}
                              />
                              {label.name}
                            </span>
                          ))}
                          {item.subProgress && (
                            <span className="inline-flex items-center gap-0.5 font-mono text-[10px] tabular-nums text-[#62666D]">
                              <SubIssueIcon className="h-3 w-3" />
                              {item.subProgress}
                            </span>
                          )}
                          <span className="flex size-5 items-center justify-center rounded-full bg-white/[0.08] text-[9px] font-semibold text-[#D0D6E0]">
                            {item.assignee.initials}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Live Preview Inspector (smooth crossfade on selection) */}
              <div className="flex flex-col justify-between bg-[#0E0F12]/90 p-4">
                <div
                  key={activeIssue.key}
                  className="nexus-inspector-swap space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-[#8A8F98]">
                      {activeIssue.key}
                    </span>
                    <span className="text-[11px] text-[#62666D]">
                      Updated {activeIssue.updated}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-medium leading-snug text-[#F7F8F8]">
                      {activeIssue.title}
                    </h3>
                    <p className="mt-2 text-pretty text-xs leading-5 text-[#8A8F98]">
                      {activeIssue.summary}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-white/[0.06] pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#62666D]">Status</span>
                      <span className="inline-flex items-center gap-1.5 capitalize text-[#D0D6E0]">
                        <StatusIcon
                          status={activeIssue.status}
                          className="h-3.5 w-3.5"
                        />
                        {activeIssue.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#62666D]">Priority</span>
                      <span className="inline-flex items-center gap-1.5 capitalize text-[#D0D6E0]">
                        <PriorityIcon
                          priority={activeIssue.priority}
                          className="h-3.5 w-3.5"
                        />
                        {activeIssue.priority}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#62666D]">Assignee</span>
                      <span className="text-[#D0D6E0]">
                        {activeIssue.assignee.name}
                      </span>
                    </div>
                    {activeIssue.relation && (
                      <div className="flex items-center justify-between">
                        <span className="text-[#62666D]">Relation</span>
                        <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                          {activeIssue.relation}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[#62666D]">Activity</span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-[#9BA1A6]">
                        <CommentIcon className="h-3.5 w-3.5" />
                        {activeIssue.comments} comments
                      </span>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/issues?issue=${activeIssue.key}`}
                  className="group mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#F7F8F8] transition duration-150 hover:border-[#3F76FF]/60 hover:bg-[#3F76FF]/15 active:scale-[0.99]"
                >
                  <span>Open {activeIssue.key} in workspace</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
