"use client";

import { useState } from "react";
import {
  PriorityIcon,
  SpinnerIcon,
  StatusIcon,
  SubIssueIcon,
} from "@/components/icons/IssueIcons";
import { ErrorBanner } from "@/components/ui/StateViews";
import { getErrorMessage, issuesApi } from "@/lib/api";
import {
  formatShortDate,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from "@/lib/issue-meta";
import type {
  IssuePriority,
  IssueStatus,
  IssueSummary,
  TeamMember,
  UpdateIssuePayload,
} from "@/types/issue";

interface SpreadsheetViewProps {
  issues: IssueSummary[];
  users: TeamMember[];
  selectedKey: string | null;
  onSelectIssue: (key: string) => void;
  onMutated: () => Promise<void>;
}

export function SpreadsheetView({
  issues,
  users,
  selectedKey,
  onSelectIssue,
  onMutated,
}: SpreadsheetViewProps) {
  const [busyRowId, setBusyRowId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function patchCell(issueId: number, payload: UpdateIssuePayload) {
    setError(null);
    setBusyRowId(issueId);
    try {
      await issuesApi.update(issueId, payload);
      await onMutated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyRowId(null);
    }
  }

  return (
    <div className="animate-fade-up flex h-full flex-col">
      {error && (
        <div className="border-b border-white/[0.07] p-3">
          <ErrorBanner compact message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-white/[0.08] bg-[#14161B] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A8496]">
            <tr>
              <th className="w-24 px-4 py-2.5">ID</th>
              <th className="px-4 py-2.5">Work Item</th>
              <th className="w-40 px-3 py-2.5">State</th>
              <th className="w-36 px-3 py-2.5">Priority</th>
              <th className="w-40 px-3 py-2.5">Assignee</th>
              <th className="w-44 px-3 py-2.5">Labels</th>
              <th className="w-24 px-3 py-2.5">Sub-items</th>
              <th className="w-28 px-3 py-2.5">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[13px]">
            {issues.map((item) => {
              const isSelected = selectedKey === item.key;
              const isBusy = busyRowId === item.id;
              return (
                <tr
                  key={item.id}
                  className={`transition ${
                    isSelected
                      ? "bg-[#3F76FF]/[0.12]"
                      : "hover:bg-white/[0.025]"
                  }`}
                >
                  <td className="px-4 py-2.5 font-mono text-xs text-[#7A8496]">
                    <div className="flex items-center gap-1.5">
                      {isBusy && (
                        <SpinnerIcon className="h-3 w-3 text-[#5C8DFF]" />
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectIssue(item.key)}
                        className="hover:text-[#7CA4FF]"
                      >
                        {item.key}
                      </button>
                    </div>
                  </td>

                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectIssue(item.key)}
                      className="line-clamp-1 text-left font-medium text-[#F4F6F9] transition hover:text-[#7CA4FF]"
                    >
                      {item.title}
                    </button>
                  </td>

                  <td className="px-3 py-2">
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-2">
                        <StatusIcon status={item.status} className="h-3.5 w-3.5" />
                      </span>
                      <select
                        value={item.status}
                        disabled={isBusy}
                        aria-label={`State for ${item.key}`}
                        onChange={(e) =>
                          void patchCell(item.id, {
                            status: e.target.value as IssueStatus,
                          })
                        }
                        className="w-full appearance-none rounded-md border border-white/[0.08] bg-[#181B21] py-1 pl-7 pr-2 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none disabled:opacity-50"
                      >
                        {ISSUE_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  <td className="px-3 py-2">
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-2">
                        <PriorityIcon
                          priority={item.priority}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <select
                        value={item.priority}
                        disabled={isBusy}
                        aria-label={`Priority for ${item.key}`}
                        onChange={(e) =>
                          void patchCell(item.id, {
                            priority: e.target.value as IssuePriority,
                          })
                        }
                        className="w-full appearance-none rounded-md border border-white/[0.08] bg-[#181B21] py-1 pl-7 pr-2 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none disabled:opacity-50"
                      >
                        {ISSUE_PRIORITIES.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  <td className="px-3 py-2">
                    <select
                      value={item.assignee_id ? String(item.assignee_id) : ""}
                      disabled={isBusy}
                      aria-label={`Assignee for ${item.key}`}
                      onChange={(e) =>
                        void patchCell(item.id, {
                          assignee_id: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      className="w-full rounded-md border border-white/[0.08] bg-[#181B21] px-2 py-1 text-xs text-[#E4E8F0] focus:border-[#3F76FF] focus:outline-none disabled:opacity-50"
                    >
                      <option value="">Unassigned</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {item.labels.slice(0, 2).map((label) => (
                        <span
                          key={label.id}
                          className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] text-[#B8C0CE]"
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: label.color }}
                          />
                          {label.name}
                        </span>
                      ))}
                      {item.labels.length === 0 && (
                        <span className="text-xs text-[#5A6270]">—</span>
                      )}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#8B94A5]">
                    {item.sub_issues_count > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        <SubIssueIcon className="h-3.5 w-3.5" />
                        {item.completed_sub_issues_count}/
                        {item.sub_issues_count}
                      </span>
                    ) : (
                      <span className="text-[#5A6270]">—</span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#8B94A5]">
                    {item.due_date ? formatShortDate(item.due_date) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
