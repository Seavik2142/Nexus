"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckIcon,
  ChevronRightIcon,
  CommentIcon,
  LinkIcon,
  SearchIcon,
  StatusIcon,
  SubIssueIcon,
  TagIcon,
} from "@/components/icons/IssueIcons";
import {
  Reveal,
  useInViewOnce,
  useInViewport,
} from "@/components/landing/MotionPrimitives";

interface CycleData {
  id: string;
  label: string;
  pct: number;
  scope: number;
  completed: number;
  scopePath: string;
  donePath: string;
  endY: number;
}

const CYCLES: CycleData[] = [
  {
    id: "13",
    label: "Cycle 13",
    pct: 94,
    scope: 34,
    completed: 32,
    scopePath: "M 0 105 C 60 100, 120 92, 180 86 C 240 82, 300 78, 360 74",
    donePath: "M 0 140 C 70 124, 140 102, 220 88 C 280 80, 320 77, 360 76",
    endY: 76,
  },
  {
    id: "14",
    label: "Cycle 14 · Active",
    pct: 72,
    scope: 29,
    completed: 21,
    scopePath: "M 0 112 C 70 104, 150 96, 220 90 C 280 88, 320 84, 360 80",
    donePath: "M 0 146 C 80 135, 160 118, 240 102 C 295 95, 330 92, 360 88",
    endY: 88,
  },
  {
    id: "15",
    label: "Cycle 15 · Upcoming",
    pct: 18,
    scope: 22,
    completed: 4,
    scopePath: "M 0 116 C 80 112, 180 108, 260 104 C 310 102, 340 100, 360 98",
    donePath: "M 0 150 C 90 148, 180 142, 260 136 C 310 132, 340 130, 360 128",
    endY: 128,
  },
];

const INITIAL_TRIAGE = [
  {
    key: "NEX-11",
    title: "Enforce rate limiting on authentication sign-in attempts",
    source: "Security Audit",
  },
  {
    key: "NEX-12",
    title: "Preserve scroll position when switching between sub-issues",
    source: "Customer Report",
  },
  {
    key: "NEX-13",
    title: "Export workspace audit log for revoked sessions as CSV",
    source: "Enterprise Request",
  },
];

const COMMAND_PREVIEW_ITEMS = [
  { label: "Open Issue Detail Workspace", shortcut: "G I", href: "/issues" },
  { label: "Create new issue", shortcut: "C", href: "/issues" },
  { label: "Sign in & manage active sessions", shortcut: "G A", href: "/login" },
  {
    label: "Inspect NEX-1 collaboration thread",
    shortcut: "↵",
    href: "/issues?issue=NEX-1",
  },
];

const ROADMAP_BARS = [
  {
    title: "Auth & Session Revocation",
    milestone: "Shipped · Verified",
    offset: "0%",
    width: "44%",
    accent: "from-emerald-500/25 to-emerald-500/10 border-emerald-500/35",
    dot: "bg-emerald-400",
  },
  {
    title: "Issue Detail, Labels, Relations & Sub-issues",
    milestone: "Live in Workspace",
    offset: "20%",
    width: "52%",
    accent: "from-[#3F76FF]/30 to-[#3F76FF]/10 border-[#3F76FF]/45",
    dot: "bg-[#7CA4FF]",
  },
  {
    title: "Workspace RBAC & Multi-Tenant Isolation",
    milestone: "Owner / Admin / Member / Viewer",
    offset: "38%",
    width: "46%",
    accent: "from-amber-500/25 to-amber-500/10 border-amber-500/35",
    dot: "bg-amber-400",
  },
  {
    title: "Realtime Presence & Live Sync",
    milestone: "Planned · NEX-7",
    offset: "58%",
    width: "38%",
    accent: "from-white/[0.08] to-white/[0.02] border-white/[0.14]",
    dot: "bg-[#8A8F98]",
  },
];

export function ProductShowcaseSections() {
  const { ref: roadmapViewportRef, inViewport: roadmapInViewport } =
    useInViewport("100px 0px");
  const { ref: cycleChartRef, visible: cycleChartVisible } =
    useInViewOnce(0.22);

  const [hoveredRoadmapIdx, setHoveredRoadmapIdx] = useState<number | null>(
    null,
  );
  const [selectedCycleId, setSelectedCycleId] = useState("14");
  const [triageQueue, setTriageQueue] = useState(INITIAL_TRIAGE);
  const [exitingKey, setExitingKey] = useState<string | null>(null);
  const [lastTriageAction, setLastTriageAction] = useState<string | null>(null);
  const [cmdFilter, setCmdFilter] = useState("");
  const [activeCmdIdx, setActiveCmdIdx] = useState(0);

  const activeCycle =
    CYCLES.find((c) => c.id === selectedCycleId) ?? CYCLES[1];

  const filteredCommands = COMMAND_PREVIEW_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(cmdFilter.trim().toLowerCase()),
  );

  function handleTriage(key: string, action: string) {
    if (exitingKey) return;
    setExitingKey(key);
    window.setTimeout(() => {
      setTriageQueue((prev) => prev.filter((item) => item.key !== key));
      setExitingKey(null);
      setLastTriageAction(`${key} marked as ${action}`);
    }, 180);
  }

  return (
    <>
      {/* Section 1: Product Direction & Roadmaps */}
      <section
        id="roadmap"
        ref={roadmapViewportRef}
        className="border-t border-white/[0.06] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
          <Reveal>
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Project and long-term planning
              </div>
              <h2 className="linear-text-gradient mt-3 text-balance text-3xl font-medium tracking-[-0.03em] leading-[1.1] sm:text-5xl">
                Set the product direction
              </h2>
              <p className="mt-4 text-pretty text-[15px] leading-7 text-[#8A8F98]">
                Align your team around a unified product timeline. Plan, manage,
                and track milestones from initial architecture to production
                launch.
              </p>
            </div>
          </Reveal>

          {/* Roadmap Timeline Canvas */}
          <Reveal delay={90} variant="scale">
            <div className="linear-card linear-grid-bg relative mt-12 overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4 text-xs text-[#8A8F98]">
                <div className="flex items-center gap-6 font-mono">
                  <span>Q1 · Foundation</span>
                  <span className="text-[#F7F8F8]">Q2 · Collaboration</span>
                  <span>Q3 · Scale</span>
                  <span className="hidden sm:inline">Q4 · Automation</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="relative flex size-2 items-center justify-center">
                    <span
                      aria-hidden="true"
                      data-paused={!roadmapInViewport}
                      className="nexus-beacon absolute inline-flex size-full rounded-full bg-emerald-400/50"
                    />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                  </span>
                  On track
                </span>
              </div>

              <div
                className="relative mt-6 space-y-4"
                onMouseLeave={() => setHoveredRoadmapIdx(null)}
              >
                {/* Vertical "Now" marker */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-[46%] hidden w-px bg-gradient-to-b from-[#3F76FF] via-[#3F76FF]/45 to-transparent sm:block"
                >
                  <span className="absolute -top-5 -translate-x-1/2 rounded bg-[#3F76FF] px-1.5 py-0.5 font-mono text-[9px] font-medium text-white shadow-[0_0_12px_rgba(63,118,255,0.45)]">
                    NOW
                  </span>
                </div>

                {ROADMAP_BARS.map((bar, idx) => {
                  const dimmed =
                    hoveredRoadmapIdx !== null && hoveredRoadmapIdx !== idx;
                  return (
                    <Reveal
                      key={bar.title}
                      delay={110 + idx * 75}
                      variant="slide-right"
                    >
                      <div
                        className="relative py-1"
                        onMouseEnter={() => setHoveredRoadmapIdx(idx)}
                      >
                        <div
                          style={{ marginLeft: bar.offset, width: bar.width }}
                          className={`min-w-[230px] max-w-full cursor-default rounded-lg border bg-gradient-to-r px-3.5 py-2.5 transition duration-200 hover:-translate-y-0.5 ${bar.accent} ${
                            dimmed ? "opacity-55" : "opacity-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-xs font-medium text-[#F7F8F8]">
                              <span
                                className={`size-2 rotate-45 rounded-[1px] ${bar.dot}`}
                              />
                              <span className="truncate">{bar.title}</span>
                            </span>
                            <span className="hidden shrink-0 font-mono text-[10px] text-[#9BA1A6] md:inline">
                              {bar.milestone}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Section 2: Issue Tracking, Cycles & Triage */}
      <section
        id="cycles"
        className="border-t border-white/[0.06] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
          <Reveal>
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8EB0FF]">
                <span className="size-1.5 rounded-full bg-[#3F76FF]" />
                Task tracking and sprint planning
              </div>
              <h2 className="linear-text-gradient mt-3 text-balance text-3xl font-medium tracking-[-0.03em] leading-[1.1] sm:text-5xl">
                Issue tracking you&apos;ll enjoy using
              </h2>
              <p className="mt-4 text-pretty text-[15px] leading-7 text-[#8A8F98]">
                Optimized for speed and clarity. Manage cycles, triage incoming
                requests, and collaborate on deeply linked issues without
                leaving your keyboard.
              </p>
            </div>
          </Reveal>

          {/* 2-Column Bento: Cycles Velocity + Interactive Triage */}
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            {/* Cycles Card with SVG Line-Draw Motion */}
            <Reveal variant="scale" delay={40} className="flex">
              <div
                ref={cycleChartRef}
                className="linear-card flex w-full flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-medium text-[#F7F8F8]">
                        Build momentum with Cycles
                      </h3>
                      <p className="mt-1 text-xs text-[#8A8F98]">
                        Track scope and velocity automatically across every
                        sprint.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#090A0C] p-1">
                      {CYCLES.map((cycle) => (
                        <button
                          key={cycle.id}
                          type="button"
                          onClick={() => setSelectedCycleId(cycle.id)}
                          className={`rounded-md px-2 py-1 font-mono text-[11px] transition duration-150 ${
                            selectedCycleId === cycle.id
                              ? "bg-[#3F76FF]/20 text-white ring-1 ring-[#3F76FF]/40"
                              : "text-[#62666D] hover:text-[#D0D6E0]"
                          }`}
                        >
                          C{cycle.id}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
                    <div
                      key={activeCycle.id}
                      className="nexus-inspector-swap flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-[#D0D6E0]">
                        {activeCycle.label}
                      </span>
                      <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
                        <span className="text-[#8A8F98]">
                          Scope {activeCycle.scope}
                        </span>
                        <span className="text-[#8EB0FF]">
                          Done {activeCycle.completed} ({activeCycle.pct}%)
                        </span>
                      </div>
                    </div>

                    <svg
                      viewBox="0 0 360 160"
                      className="mt-3 h-40 w-full overflow-visible"
                      aria-label="Cycle velocity chart"
                    >
                      <defs>
                        <linearGradient
                          id="cycleFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#3F76FF"
                            stopOpacity="0.32"
                          />
                          <stop
                            offset="100%"
                            stopColor="#3F76FF"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      {[35, 75, 115, 150].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          x2="360"
                          y1={y}
                          y2={y}
                          stroke="rgba(255,255,255,0.05)"
                        />
                      ))}
                      <path
                        d={activeCycle.scopePath}
                        fill="none"
                        stroke="rgba(255,255,255,0.28)"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                      <g
                        key={`curve-${activeCycle.id}-${cycleChartVisible ? "on" : "off"}`}
                      >
                        <path
                          d={`${activeCycle.donePath} L 360 160 L 0 160 Z`}
                          fill="url(#cycleFill)"
                          className="nexus-inspector-swap"
                        />
                        <path
                          d={activeCycle.donePath}
                          fill="none"
                          stroke="#7CA4FF"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          data-visible={cycleChartVisible}
                          className="nexus-line-draw"
                        />
                        <circle
                          cx="360"
                          cy={activeCycle.endY}
                          r="4"
                          fill="#7CA4FF"
                          className="nexus-inspector-swap"
                        />
                      </g>
                    </svg>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Interactive Triage Card with Smooth Exit Transitions */}
            <Reveal variant="scale" delay={110} className="flex">
              <div className="linear-card flex w-full flex-col justify-between rounded-2xl p-6">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-medium text-[#F7F8F8]">
                        Manage incoming work with Triage
                      </h3>
                      <p className="mt-1 text-xs text-[#8A8F98]">
                        Review and route bug reports before they clutter your
                        backlog.
                      </p>
                    </div>
                    {triageQueue.length < INITIAL_TRIAGE.length && (
                      <button
                        type="button"
                        onClick={() => {
                          setTriageQueue(INITIAL_TRIAGE);
                          setLastTriageAction(null);
                        }}
                        className="rounded-md border border-white/[0.08] px-2 py-1 text-[11px] text-[#8A8F98] transition duration-150 hover:border-white/[0.16] hover:text-white"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {lastTriageAction && (
                    <div
                      key={lastTriageAction}
                      className="nexus-inspector-swap mt-3 flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      {lastTriageAction}
                    </div>
                  )}

                  <div className="mt-4 space-y-2.5">
                    {triageQueue.length === 0 ? (
                      <div className="nexus-inspector-swap flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] bg-[#090A0C] text-center">
                        <StatusIcon status="done" className="h-5 w-5" />
                        <p className="mt-2 text-sm font-medium text-[#F7F8F8]">
                          Inbox zero achieved
                        </p>
                        <p className="mt-1 text-xs text-[#62666D]">
                          All incoming items have been triaged.
                        </p>
                      </div>
                    ) : (
                      triageQueue.map((item) => {
                        const isExiting = exitingKey === item.key;
                        return (
                          <div
                            key={item.key}
                            className={`rounded-xl border border-white/[0.07] bg-[#090A0C] p-3.5 transition duration-200 hover:border-white/[0.13] ${
                              isExiting
                                ? "translate-x-4 opacity-0"
                                : "translate-x-0 opacity-100"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 font-mono text-[11px] text-[#62666D]">
                                  <span>{item.key}</span>
                                  <span>·</span>
                                  <span className="font-sans text-[#8A8F98]">
                                    {item.source}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs font-medium text-[#E5E7EB]">
                                  {item.title}
                                </p>
                              </div>
                            </div>
                            <div className="mt-3 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleTriage(item.key, "Accepted")
                                }
                                className="rounded-md bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-[#F7F8F8] transition duration-150 hover:bg-[#3F76FF] hover:text-white active:scale-[0.97]"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleTriage(item.key, "Duplicate")
                                }
                                className="rounded-md border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#8A8F98] transition duration-150 hover:bg-white/[0.05] hover:text-white active:scale-[0.97]"
                              >
                                Duplicate
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleTriage(item.key, "Declined")
                                }
                                className="rounded-md border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#8A8F98] transition duration-150 hover:border-rose-500/30 hover:text-rose-300 active:scale-[0.97]"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* 4-Column Feature Row with Staggered Reveal */}
          <div className="mt-12 grid gap-6 border-t border-white/[0.06] pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <SubIssueIcon className="h-4 w-4 text-[#7CA4FF]" />,
                title: "Sub-issues",
                body: "Break complex epics into trackable tasks with automatic completion progress and cycle protection.",
              },
              {
                icon: <LinkIcon className="h-4 w-4 text-[#7CA4FF]" />,
                title: "Bidirectional relations",
                body: "Link blockers, duplicates, and related work with automatic inverse visibility on both issues.",
              },
              {
                icon: <TagIcon className="h-4 w-4 text-[#7CA4FF]" />,
                title: "Workspace labels",
                body: "Filter issues across teams or create custom color-coded labels on the fly without leaving context.",
              },
              {
                icon: <CommentIcon className="h-4 w-4 text-[#7CA4FF]" />,
                title: "Threaded comments",
                body: "Collaborate with inline edit history, Cmd/Ctrl+Enter submission, and safe error recovery.",
              },
            ].map((feature, idx) => (
              <Reveal key={feature.title} delay={idx * 65}>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F7F8F8]">
                    {feature.icon}
                    <span>{feature.title}</span>
                  </div>
                  <p className="text-pretty text-xs leading-5 text-[#8A8F98]">
                    {feature.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Keyboard-First Command Menu */}
      <section
        id="method"
        className="border-t border-white/[0.06] py-24 sm:py-32"
      >
        <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
            <Reveal>
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-300">
                  <span className="size-1.5 rounded-full bg-amber-400" />
                  Built for speed &amp; security
                </div>
                <h2 className="linear-text-gradient mt-3 text-balance text-3xl font-medium tracking-[-0.03em] leading-[1.1] sm:text-4xl">
                  Command your entire workflow from the keyboard
                </h2>
                <p className="mt-4 text-pretty text-[15px] leading-7 text-[#8A8F98]">
                  Hit{" "}
                  <kbd className="rounded border border-white/[0.14] bg-white/[0.06] px-1.5 py-0.5 font-mono text-xs text-[#F7F8F8]">
                    ⌘K
                  </kbd>{" "}
                  anywhere in Nexus to jump to issues, toggle views, switch
                  workspaces, or revoke sessions — protected by encrypted
                  session authentication and role-based workspace permissions.
                </p>

                <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-6">
                  <div>
                    <dt className="font-mono text-xs text-[#62666D]">
                      AUTH SECURITY
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#F7F8F8]">
                      SHA-256 sessions + instant revocation
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-xs text-[#62666D]">
                      WORKSPACE RBAC
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-[#F7F8F8]">
                      Owner, Admin, Member &amp; Viewer
                    </dd>
                  </div>
                </dl>
              </div>
            </Reveal>

            {/* Interactive Command Palette Card */}
            <Reveal delay={100} variant="scale">
              <div className="linear-card overflow-hidden rounded-2xl shadow-[0_24px_80px_-20px_rgba(0,0,0,0.85)]">
                <div className="flex items-center gap-2.5 border-b border-white/[0.08] bg-[#0B0C0E] px-4 py-3">
                  <SearchIcon className="h-4 w-4 text-[#62666D]" />
                  <input
                    type="text"
                    value={cmdFilter}
                    onChange={(e) => {
                      setCmdFilter(e.target.value);
                      setActiveCmdIdx(0);
                    }}
                    placeholder="Type a command or search..."
                    aria-label="Filter preview commands"
                    className="w-full bg-transparent text-sm text-[#F7F8F8] placeholder:text-[#62666D] focus:outline-none"
                  />
                  <span className="rounded border border-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-[#62666D]">
                    ESC
                  </span>
                </div>
                <div className="divide-y divide-white/[0.04] bg-[#0E0F12]/90 p-2">
                  {filteredCommands.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-[#62666D]">
                      No commands match &ldquo;{cmdFilter}&rdquo;
                    </p>
                  ) : (
                    filteredCommands.map((cmd, idx) => {
                      const active = idx === activeCmdIdx;
                      return (
                        <Link
                          key={cmd.label}
                          href={cmd.href}
                          onMouseEnter={() => setActiveCmdIdx(idx)}
                          className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-xs transition duration-150 ${
                            active
                              ? "bg-[#3F76FF]/15 text-[#F7F8F8]"
                              : "text-[#9BA1A6] hover:bg-white/[0.05] hover:text-[#F7F8F8]"
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            <ChevronRightIcon
                              className={`h-3.5 w-3.5 text-[#7CA4FF] transition-transform duration-150 ${
                                active ? "translate-x-0.5" : "translate-x-0"
                              }`}
                            />
                            {cmd.label}
                          </span>
                          <kbd className="rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8F98]">
                            {cmd.shortcut}
                          </kbd>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
