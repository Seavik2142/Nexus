"use client";

import {
  CycleIcon,
  ModuleIcon,
  PriorityIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { getInitials } from "@/lib/issue-meta";
import type { IssueLabel, IssueSummary } from "@/types/issue";

interface CyclesViewProps {
  issues: IssueSummary[];
  onSelectIssue: (key: string) => void;
}

export function CyclesView({ issues, onSelectIssue }: CyclesViewProps) {
  const activeCycleIssues = issues.filter((i) => i.status !== "canceled");
  const total = activeCycleIssues.length;
  const done = activeCycleIssues.filter((i) => i.status === "done").length;
  const started = activeCycleIssues.filter(
    (i) => i.status === "in_progress" || i.status === "in_review",
  ).length;
  const unstarted = Math.max(0, total - done - started);
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3F76FF]/30 bg-[#3F76FF]/15 px-2.5 py-0.5 text-xs font-medium text-[#7CA4FF]">
            <CycleIcon className="h-3.5 w-3.5" />
            Active Sprint
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[#F4F6F9]">
            Cycle 14 — Core Collaboration &amp; Auth
          </h2>
          <p className="mt-1 text-xs text-[#8B94A5]">
            2-week iteration · Automatically tracks completed vs. remaining scope
          </p>
        </div>

        <div className="flex items-center gap-5 rounded-xl border border-white/[0.08] bg-[#16181D] px-5 py-3">
          <div>
            <p className="text-[11px] text-[#7A8496]">Progress</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#7CA4FF]">
              {pct}%
            </p>
          </div>
          <div className="h-8 w-px bg-white/[0.08]" />
          <div>
            <p className="text-[11px] text-[#7A8496]">Done</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-emerald-400">
              {done}
            </p>
          </div>
          <div className="h-8 w-px bg-white/[0.08]" />
          <div>
            <p className="text-[11px] text-[#7A8496]">Started</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-amber-300">
              {started}
            </p>
          </div>
          <div className="h-8 w-px bg-white/[0.08]" />
          <div>
            <p className="text-[11px] text-[#7A8496]">Unstarted</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#9AA3B2]">
              {unstarted}
            </p>
          </div>
        </div>
      </div>

      {/* Burn-up Progress Card */}
      <div className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#F4F6F9]">
            Cycle Progress &amp; Velocity
          </span>
          <span className="font-mono text-[#8B94A5]">
            {done} / {total} work items completed
          </span>
        </div>

        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="bg-emerald-400 transition-all duration-300"
            style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
          />
          <div
            className="bg-[#3F76FF] transition-all duration-300"
            style={{ width: `${total > 0 ? (started / total) * 100 : 0}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center gap-5 text-[11.5px] text-[#8B94A5]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Completed ({done})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#3F76FF]" />
            In Progress / Review ({started})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-white/20" />
            Remaining ({unstarted})
          </span>
        </div>
      </div>

      {/* Cycle Work Items */}
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#16181D]">
        <div className="border-b border-white/[0.07] px-4 py-3 text-xs font-semibold text-[#D5DCE6]">
          Cycle Work Items ({activeCycleIssues.length})
        </div>
        <div className="divide-y divide-white/[0.05]">
          {activeCycleIssues.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIssue(item.key)}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white/[0.04]"
            >
              <PriorityIcon priority={item.priority} className="h-4 w-4" />
              <span className="w-14 font-mono text-xs text-[#6C7585]">
                {item.key}
              </span>
              <StatusIcon status={item.status} className="h-4 w-4" />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#F4F6F9]">
                {item.title}
              </span>
              {item.assignee && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#3F76FF]/20 text-[10px] font-semibold text-[#9EC0FF]">
                  {getInitials(item.assignee.name)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface ModulesViewProps {
  issues: IssueSummary[];
  labels: IssueLabel[];
  onSelectIssue: (key: string) => void;
  onSelectLabel: (labelId: string) => void;
}

export function ModulesView({
  issues,
  labels,
  onSelectIssue,
  onSelectLabel,
}: ModulesViewProps) {
  const epicParents = issues.filter((i) => i.sub_issues_count > 0);

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px] space-y-6 p-5 sm:p-7">
      <div>
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F4F6F9]">
          Modules &amp; Feature Tracks
        </h2>
        <p className="mt-1 text-[13px] text-[#8B94A5]">
          Goal-based groupings across parent epics and project capability labels.
        </p>
      </div>

      {/* Epic Modules (Parent Work Items with Sub-issues) */}
      {epicParents.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#6C7585]">
            Active Epics ({epicParents.length})
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {epicParents.map((epic) => {
              const pct =
                epic.sub_issues_count > 0
                  ? Math.round(
                      (epic.completed_sub_issues_count /
                        epic.sub_issues_count) *
                        100,
                    )
                  : 0;
              return (
                <button
                  key={epic.id}
                  type="button"
                  onClick={() => onSelectIssue(epic.key)}
                  className="rounded-xl border border-white/[0.08] bg-[#16181D] p-5 text-left transition hover:border-[#3F76FF]/45 hover:bg-[#1A1D24]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#7CA4FF]">
                      <ModuleIcon className="h-4 w-4" />
                      {epic.key}
                    </span>
                    <StatusIcon status={epic.status} className="h-4 w-4" />
                  </div>
                  <h4 className="mt-2.5 text-[15px] font-semibold text-[#F4F6F9]">
                    {epic.title}
                  </h4>
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#8B94A5]">
                      <span className="inline-flex items-center gap-1">
                        <SubIssueIcon className="h-3.5 w-3.5" />
                        {epic.completed_sub_issues_count}/
                        {epic.sub_issues_count} sub-items completed
                      </span>
                      <span className="font-mono font-medium text-[#7CA4FF]">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#3F76FF]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Capability Modules from Workspace Labels */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#6C7585]">
          Functional Streams ({labels.length})
        </h3>
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {labels.map((label) => {
            const matching = issues.filter((i) =>
              i.labels.some((l) => l.id === label.id),
            );
            const doneCount = matching.filter((i) => i.status === "done").length;
            const pct =
              matching.length > 0
                ? Math.round((doneCount / matching.length) * 100)
                : 0;

            return (
              <button
                key={label.id}
                type="button"
                onClick={() => onSelectLabel(String(label.id))}
                className="rounded-xl border border-white/[0.08] bg-[#16181D] p-4 text-left transition hover:border-[#3F76FF]/45 hover:bg-[#1A1D24]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#F4F6F9]">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#7A8496]">
                    {matching.length} items
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs text-[#8B94A5]">
                  {label.description || "Grouped work items under this stream."}
                </p>
                <div className="mt-3.5 flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: label.color,
                      }}
                    />
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#9AA3B2]">
                    {pct}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
