import {
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";

export function PillarsSection() {
  return (
    <section id="features" className="py-24 sm:py-32">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-end">
          <h2 className="linear-text-gradient text-3xl font-medium tracking-[-0.03em] leading-[1.1] sm:text-5xl">
            Made for modern
            <br />
            product teams
          </h2>
          <p className="max-w-md text-[15px] leading-7 text-[#8A8F98]">
            Nexus is shaped by the practices and principles that distinguish
            world-class product teams from the rest: relentless focus, fast
            execution, and a commitment to software craft.
          </p>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {/* Pillar 1 */}
          <div className="linear-card linear-card-hover flex flex-col justify-between overflow-hidden rounded-2xl p-6">
            <div className="mb-8 flex h-44 flex-col justify-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
              {[
                { key: "NEX-1", label: "Issue Detail Panel", status: "in_progress" as const, p: "urgent" as const },
                { key: "NEX-2", label: "Versioned /api/v1", status: "done" as const, p: "high" as const },
                { key: "NEX-3", label: "Skeleton & Error UI", status: "in_review" as const, p: "high" as const },
              ].map((row, idx) => (
                <div
                  key={row.key}
                  style={{ opacity: 1 - idx * 0.14 }}
                  className="flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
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
              <p className="mt-2 text-sm leading-6 text-[#8A8F98]">
                Opinionated workflows for issues, sub-issues, and relations —
                without sprawling admin configuration screens.
              </p>
            </div>
          </div>

          {/* Pillar 2 */}
          <div className="linear-card linear-card-hover flex flex-col justify-between overflow-hidden rounded-2xl p-6">
            <div className="mb-8 flex h-44 flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
              <div className="flex items-center gap-2">
                {["⌘", "K"].map((key) => (
                  <kbd
                    key={key}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.14] bg-gradient-to-b from-white/[0.09] to-white/[0.02] font-mono text-lg font-medium text-[#F7F8F8] shadow-[0_6px_16px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.16)]"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-[11px] text-[#8A8F98]">
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[#D0D6E0]">
                  C
                </span>
                <span>Create</span>
                <span className="text-white/20">·</span>
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[#D0D6E0]">
                  ⌘↵
                </span>
                <span>Comment</span>
                <span className="text-white/20">·</span>
                <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[#D0D6E0]">
                  Esc
                </span>
                <span>Close</span>
              </div>
            </div>
            <div>
              <h3 className="text-[17px] font-medium tracking-tight text-[#F7F8F8]">
                Designed to move fast
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#8A8F98]">
                Keyboard-first navigation, instant filtering, and sub-50ms
                interactions keep your team in flow.
              </p>
            </div>
          </div>

          {/* Pillar 3 */}
          <div className="linear-card linear-card-hover flex flex-col justify-between overflow-hidden rounded-2xl p-6">
            <div className="mb-8 flex h-44 flex-col justify-between rounded-xl border border-white/[0.06] bg-[#090A0C] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#D0D6E0]">
                  <SubIssueIcon className="h-3.5 w-3.5 text-[#5E6AD2]" />
                  Sub-issue Progress
                </span>
                <span className="font-mono text-[11px] text-emerald-400">
                  75%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#5E6AD2] to-emerald-400" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { name: "Frontend", color: "#6366f1" },
                  { name: "API", color: "#06b6d4" },
                  { name: "UX Polish", color: "#ec4899" },
                ].map((tag) => (
                  <span
                    key={tag.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-[#D0D6E0]"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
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
              <p className="mt-2 text-sm leading-6 text-[#8A8F98]">
                Every surface ships with explicit loading skeletons, empty
                states, and error recovery built on stable APIs.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
