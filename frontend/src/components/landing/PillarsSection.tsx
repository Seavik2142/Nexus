"use client";

import { useState } from "react";
import {
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { Reveal, useInViewOnce } from "@/components/landing/MotionPrimitives";

const SHORTCUT_DEMOS = [
  { key: "⌘K", label: "Command palette · Instant jump" },
  { key: "C", label: "Create issue · Keyboard modal" },
  { key: "⌘↵", label: "Submit comment · Zero mouse" },
  { key: "Esc", label: "Close panel · Return to list" },
];

export function PillarsSection() {
  const [activeShortcut, setActiveShortcut] = useState(0);
  const { ref: progressRef, visible: progressVisible } = useInViewOnce(0.25);

  const currentShortcut = SHORTCUT_DEMOS[activeShortcut] ?? SHORTCUT_DEMOS[0];

  return (
    <section id="features" className="py-24 sm:py-32">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <Reveal>
          <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-end">
            <h2 className="linear-text-gradient text-balance text-3xl font-medium tracking-[-0.03em] leading-[1.1] sm:text-5xl">
              Made for modern
              <br />
              product teams
            </h2>
            <p className="max-w-md text-pretty text-[15px] leading-7 text-[#8A8F98]">
              Nexus is shaped by the practices and principles that distinguish
              world-class product teams from the rest: relentless focus, fast
              execution, and a commitment to software craft.
            </p>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {/* Pillar 1: Issue Stack */}
          <Reveal delay={0} variant="scale" className="flex">
            <div className="linear-card linear-card-hover group flex w-full flex-col justify-between overflow-hidden rounded-2xl p-6">
              <div className="mb-8 flex h-44 flex-col justify-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
                {[
                  {
                    key: "NEX-1",
                    label: "Issue Detail Panel",
                    status: "in_progress" as const,
                    p: "urgent" as const,
                  },
                  {
                    key: "NEX-2",
                    label: "Workspace Permissions",
                    status: "done" as const,
                    p: "high" as const,
                  },
                  {
                    key: "NEX-3",
                    label: "Skeleton & Error UI",
                    status: "in_review" as const,
                    p: "high" as const,
                  },
                ].map((row, idx) => (
                  <div
                    key={row.key}
                    style={{
                      opacity: 1 - idx * 0.14,
                      transitionDelay: `${idx * 35}ms`,
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs transition duration-200 group-hover:border-white/[0.11] group-hover:bg-white/[0.04] hover:translate-x-1"
                  >
                    <PriorityIcon priority={row.p} className="h-3.5 w-3.5" />
                    <span className="font-mono text-[11px] text-[#62666D]">
                      {row.key}
                    </span>
                    <StatusIcon status={row.status} className="h-3.5 w-3.5" />
                    <span className="truncate text-[#D0D6E0]">{row.label}</span>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-[17px] font-medium tracking-tight text-[#F7F8F8]">
                  Purpose-built for product development
                </h3>
                <p className="mt-2 text-pretty text-sm leading-6 text-[#8A8F98]">
                  Opinionated workflows for issues, sub-issues, and relations —
                  without sprawling admin configuration screens.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Pillar 2: Tactile Keyboard Velocity */}
          <Reveal delay={85} variant="scale" className="flex">
            <div className="linear-card linear-card-hover group flex w-full flex-col justify-between overflow-hidden rounded-2xl p-6">
              <div className="mb-8 flex h-44 flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
                <div className="flex items-center gap-2">
                  {["⌘", "K"].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveShortcut(0)}
                      aria-label={`Trigger ${key} keycap preview`}
                      className="flex size-12 items-center justify-center rounded-xl border border-white/[0.14] bg-gradient-to-b from-white/[0.09] to-white/[0.02] font-mono text-lg font-medium text-[#F7F8F8] shadow-[0_6px_16px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.16)] transition duration-150 hover:border-[#3F76FF]/50 active:translate-y-[2px] active:shadow-[0_2px_6px_rgba(0,0,0,0.6)] group-hover:-translate-y-0.5"
                    >
                      {key}
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                  {SHORTCUT_DEMOS.map((item, idx) => {
                    const active = idx === activeShortcut;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onMouseEnter={() => setActiveShortcut(idx)}
                        onClick={() => setActiveShortcut(idx)}
                        className={`rounded px-1.5 py-0.5 font-mono transition duration-150 ${
                          active
                            ? "bg-[#3F76FF]/20 text-[#9DBAFF] ring-1 ring-[#3F76FF]/40"
                            : "bg-white/[0.05] text-[#8A8F98] hover:text-[#D0D6E0]"
                        }`}
                      >
                        {item.key}
                      </button>
                    );
                  })}
                </div>

                <p
                  key={currentShortcut.key}
                  className="nexus-inspector-swap mt-2.5 text-[11px] text-[#8A8F98]"
                >
                  {currentShortcut.label}
                </p>
              </div>
              <div>
                <h3 className="text-[17px] font-medium tracking-tight text-[#F7F8F8]">
                  Designed to move fast
                </h3>
                <p className="mt-2 text-pretty text-sm leading-6 text-[#8A8F98]">
                  Keyboard-first navigation, instant filtering, and sub-50ms
                  interactions keep your team in flow.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Pillar 3: GPU-Composited Progress Fill */}
          <Reveal delay={170} variant="scale" className="flex">
            <div
              ref={progressRef}
              className="linear-card linear-card-hover flex w-full flex-col justify-between overflow-hidden rounded-2xl p-6"
            >
              <div className="mb-8 flex h-44 flex-col justify-between rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#D0D6E0]">
                    <SubIssueIcon className="h-3.5 w-3.5 text-[#3F76FF]" />
                    Sub-issue Progress
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-emerald-400">
                    75%
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div className="h-full w-3/4">
                    <div
                      data-visible={progressVisible}
                      className="nexus-scale-x-fill h-full w-full rounded-full bg-gradient-to-r from-[#3F76FF] to-emerald-400"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: "Frontend", color: "#6366f1" },
                    { name: "API", color: "#06b6d4" },
                    { name: "UX Polish", color: "#ec4899" },
                  ].map((tag) => (
                    <span
                      key={tag.name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-[#D0D6E0] transition duration-150 hover:border-white/[0.18]"
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      {tag.name}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-[17px] font-medium tracking-tight text-[#F7F8F8]">
                  Crafted to perfection
                </h3>
                <p className="mt-2 text-pretty text-sm leading-6 text-[#8A8F98]">
                  Every surface ships with explicit loading skeletons, empty
                  states, and instant error recovery built for daily reliability.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
