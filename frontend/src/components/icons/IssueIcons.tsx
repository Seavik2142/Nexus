import { PRIORITY_MAP, STATUS_MAP } from "@/lib/issue-meta";
import type { IssuePriority, IssueStatus } from "@/types/issue";

interface IconProps {
  className?: string;
}

export function StatusIcon({
  status,
  className = "h-4 w-4 shrink-0",
}: {
  status: IssueStatus;
  className?: string;
}) {
  const color = STATUS_MAP[status]?.colorClass ?? "text-zinc-400";

  switch (status) {
    case "backlog":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="5.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="2.5 2.5"
          />
        </svg>
      );
    case "todo":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="5.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case "in_progress":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="5.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M8 4.25A3.75 3.75 0 0 1 8 11.75V4.25Z" fill="currentColor" />
        </svg>
      );
    case "in_review":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="5.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle cx="8" cy="8" r="2.75" fill="currentColor" />
        </svg>
      );
    case "done":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6.5" fill="currentColor" />
          <path
            d="M5.25 8.15 7.1 10l3.75-4"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "canceled":
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          className={`${className} ${color}`}
          aria-hidden="true"
        >
          <circle
            cx="8"
            cy="8"
            r="5.75"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M5.75 5.75 10.25 10.25M10.25 5.75 5.75 10.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function PriorityIcon({
  priority,
  className = "h-4 w-4 shrink-0",
}: {
  priority: IssuePriority;
  className?: string;
}) {
  const color = PRIORITY_MAP[priority]?.colorClass ?? "text-zinc-400";

  if (priority === "urgent") {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className={`${className} ${color}`}
        aria-hidden="true"
      >
        <rect x="2" y="2" width="12" height="12" rx="2.5" fill="currentColor" />
        <path
          d="M8 4.75v3.75M8 10.85h.01"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (priority === "none") {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className={`${className} ${color}`}
        aria-hidden="true"
      >
        <path
          d="M3.5 8h2M7 8h2M10.5 8h2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const filledBars = priority === "high" ? 3 : priority === "medium" ? 2 : 1;

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={`${className} ${color}`}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="9.5"
        width="2.5"
        height="4"
        rx="0.75"
        fill="currentColor"
        opacity={filledBars >= 1 ? 1 : 0.25}
      />
      <rect
        x="6.75"
        y="6.5"
        width="2.5"
        height="7"
        rx="0.75"
        fill="currentColor"
        opacity={filledBars >= 2 ? 1 : 0.25}
      />
      <rect
        x="11"
        y="3.5"
        width="2.5"
        height="10"
        rx="0.75"
        fill="currentColor"
        opacity={filledBars >= 3 ? 1 : 0.25}
      />
    </svg>
  );
}

export function SpinnerIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className} animate-spin`}
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.5"
        className="opacity-25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlusIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 3.25v9.5M3.25 8h9.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function XIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="7.25" cy="7.25" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m10.75 10.75 2.75 2.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RefreshIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 8a5 5 0 1 1-1.35-3.43M13 3.25V6h-2.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TagIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 8.2V3.5a1 1 0 0 1 1-1h4.7a1 1 0 0 1 .7.3l4.6 4.6a1 1 0 0 1 0 1.4l-4.7 4.7a1 1 0 0 1-1.4 0L2.8 8.9a1 1 0 0 1-.3-.7Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="5.75" cy="5.75" r="1" fill="currentColor" />
    </svg>
  );
}

export function SubIssueIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 3v6a2 2 0 0 0 2 2h6M9.5 8.5 12 11l-2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LinkIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.75 9.25 9.25 6.75M5.5 11.75l-1 1a2.12 2.12 0 0 1-3-3l1.75-1.75a2.12 2.12 0 0 1 3 0M10.5 4.25l1-1a2.12 2.12 0 0 1 3 3l-1.75 1.75a2.12 2.12 0 0 1-3 0"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CommentIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-2.75 2.25V11H4.5A1.5 1.5 0 0 1 3 9.5v-5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EditIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M11.2 2.8a1.4 1.4 0 0 1 2 2L5.6 12.4l-2.85.85.85-2.85 7.6-7.6Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrashIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 4.5h10M6 4.5V3.25A.75.75 0 0 1 6.75 2.5h2.5a.75.75 0 0 1 .75.75V4.5m1.5 0-.6 8.1a1 1 0 0 1-1 .9H6.1a1 1 0 0 1-1-.9L4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 5.25v3.25M8 10.85h.01"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChevronRightIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m6 3.75 4.25 4.25L6 12.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m3.5 8.25 3 3 6-6.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronDownIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m4.25 6.25 3.75 3.75 3.75-3.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronUpDownIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m5.25 6 2.75-2.75L10.75 6M5.25 10l2.75 2.75L10.75 10"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SidebarPanelIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="2.5"
        width="12"
        height="11"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M6 2.5v11" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function ComposeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.75 3H4.5A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13h7a1.5 1.5 0 0 0 1.5-1.5V7.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M11.6 2.4a1.3 1.3 0 0 1 1.85 1.85L8 9.7l-2.25.55.55-2.25 5.3-5.6Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LayersIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 2.5 2.5 5.5 8 8.5l5.5-3L8 2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 8.25 8 11.25l5.5-3M2.5 11 8 14l5.5-3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ListViewIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 4.5h10M3 8h10M3 11.5h10"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BoardViewIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.75"
        width="3.25"
        height="10.5"
        rx="0.9"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <rect
        x="6.5"
        y="2.75"
        width="3.25"
        height="7.5"
        rx="0.9"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <rect
        x="10.75"
        y="2.75"
        width="3"
        height="9"
        rx="0.9"
        stroke="currentColor"
        strokeWidth="1.35"
      />
    </svg>
  );
}

export function HomeIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 7.25 8 2.75l5.5 4.5V13a1 1 0 0 1-1 1H9.75v-3.5h-3.5V14H3.5a1 1 0 0 1-1-1V7.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShieldCheckIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 2.25 3.25 4.2v3.4c0 3.05 2.02 5.45 4.75 6.15 2.73-.7 4.75-3.1 4.75-6.15V4.2L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="m5.85 8.15 1.4 1.4 2.95-3.1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MenuIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SpreadsheetIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="2.5"
        width="12"
        height="11"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2 6.25h12M2 9.75h12M6.25 6.25v7.25"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}

export function CycleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 8a5 5 0 1 1-1.46-3.54"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M13 3.25V6h-2.75"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function ModuleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.25"
        width="4.75"
        height="4.75"
        rx="1.1"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="9"
        y="2.25"
        width="4.75"
        height="4.75"
        rx="1.1"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="2.25"
        y="9"
        width="4.75"
        height="4.75"
        rx="1.1"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="9"
        y="9"
        width="4.75"
        height="4.75"
        rx="1.1"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function IntakeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 9.25V4.5a1.5 1.5 0 0 1 1.5-1.5h8a1.5 1.5 0 0 1 1.5 1.5v4.75m-11 0v2.25A1.5 1.5 0 0 0 4 13h8a1.5 1.5 0 0 0 1.5-1.5V9.25m-11 0h3.1a1 1 0 0 1 .9.55l.45.9a1 1 0 0 0 .9.55h.3a1 1 0 0 0 .9-.55l.45-.9a1 1 0 0 1 .9-.55h3.1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AnalyticsIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 13V9.5M6.33 13V6.5M9.67 13V8M13 13V3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PageDocIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.25 2.5h5.25L12.75 5.75V12.5a1 1 0 0 1-1 1h-7.5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M9.25 2.5v3.5h3.5M5.5 8.5h5M5.5 11h3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FilterSlidersIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function UserCheckIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="6.5" cy="5.25" r="2.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M2.5 13c.45-2.1 2-3.25 4-3.25s3.55 1.15 4 3.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="m10.75 7.5 1.25 1.25 2.25-2.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CalendarIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="3.25"
        width="12"
        height="10.5"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M5.25 2v2.5M10.75 2v2.5M2 6.75h12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TimelineIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 4.25h6M5.5 8h7M3.5 11.75h5.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SettingsIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="2.25" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 2.25v1.3M8 12.45v1.3M2.25 8h1.3M12.45 8h1.3M3.93 3.93l.92.92M11.15 11.15l.92.92M12.07 3.93l-.92.92M4.85 11.15l-.92.92"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SunIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="2.75" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 2v1.25M8 12.75V14M2 8h1.25M12.75 8H14M3.75 3.75l.9.9M11.35 11.35l.9.9M12.25 3.75l-.9.9M4.65 11.35l-.9.9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MoonIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M12.9 9.75A5.25 5.25 0 0 1 6.25 3.1a5.25 5.25 0 1 0 6.65 6.65Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronLeftIcon({ className = "h-3.5 w-3.5" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 3.75 5.75 8 10 12.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckCircleIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="m5.5 8.15 1.7 1.75 3.45-3.65"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function UsersGroupIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="6" cy="5.25" r="2.25" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M2.25 13c.45-2 1.85-3.1 3.75-3.1s3.3 1.1 3.75 3.1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="11" cy="5.75" r="1.75" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M10.75 9.9c1.45.15 2.55 1.1 3 2.85"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function UserPlusIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="6.25" cy="5.25" r="2.25" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M2.25 13c.45-2 1.95-3.15 4-3.15 1.15 0 2.15.35 2.85 1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M12.25 7.25v4M10.25 9.25h4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BuildingIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 13.5V4.25a1 1 0 0 1 1-1h4.5a1 1 0 0 1 1 1V13.5M9.5 6.5h2.5a1 1 0 0 1 1 1v6M2 13.5h12"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.25 5.75h1.5M5.25 8.25h1.5M5.25 10.75h1.5M11 9h.75M11 11.25h.75"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function VideoCameraIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="4.25"
        width="8.25"
        height="7.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="m10.25 7 3.25-2v6l-3.25-2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RocketIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.5 6.5 6.5 9.5m4.8-6.8c.9 0 1.95.2 2.2.45.25.25.45 1.3.45 2.2 0 2.5-1.5 4.9-3.95 6.4L7.7 9.45 6.55 8.3 4.25 6c1.5-2.45 3.9-3.3 7.05-3.3Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.2 9.8 3 12l.75.75L6 10.55"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FolderIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.25 4.75a1.25 1.25 0 0 1 1.25-1.25h2.8l1.3 1.4h4.9a1.25 1.25 0 0 1 1.25 1.25v5.35a1.25 1.25 0 0 1-1.25 1.25h-9A1.25 1.25 0 0 1 2.25 11.5V4.75Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ProjectProgressPie({
  percent,
  className = "h-4 w-4 shrink-0",
}: {
  percent: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const pieRadius = 2.2;
  const circumference = 2 * Math.PI * pieRadius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="1.35"
        opacity="0.5"
      />
      {clamped > 0 && (
        <circle
          cx="8"
          cy="8"
          r={pieRadius}
          fill="none"
          stroke="currentColor"
          strokeWidth={pieRadius * 2}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 8 8)"
          opacity="0.72"
        />
      )}
    </svg>
  );
}

export function FocusTargetIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 5.25V3.5a1 1 0 0 1 1-1h1.75M10.75 2.5h1.75a1 1 0 0 1 1 1v1.75M13.5 10.75v1.75a1 1 0 0 1-1 1h-1.75M5.25 13.5H3.5a1 1 0 0 1-1-1v-1.75"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.75" fill="currentColor" />
    </svg>
  );
}

export function PullRequestIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="4.5" cy="4" r="1.5" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="4.5" cy="12" r="1.5" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="11.5" cy="12" r="1.5" stroke="currentColor" strokeWidth="1.35" />
      <path
        d="M4.5 5.5v5M7.5 4h2.5a1.5 1.5 0 0 1 1.5 1.5v5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AgentPlaneIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 3.25 13.5 7.5 8 9.25 6.25 13.5 2.5 3.25Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M8 9.25 13.5 7.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CubeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 2.25 13 5.1v5.8L8 13.75 3 10.9V5.1L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M3.2 5.2 8 8l4.8-2.8M8 8v5.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AutomationsIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="2.6"
        transform="rotate(45 8 8)"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <ellipse
        cx="8"
        cy="8"
        rx="6"
        ry="2.6"
        transform="rotate(-45 8 8)"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function MoreDotsIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="3.5" cy="8" r="1.15" fill="currentColor" />
      <circle cx="8" cy="8" r="1.15" fill="currentColor" />
      <circle cx="12.5" cy="8" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function TeamSquareIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.25"
        width="11.5"
        height="11.5"
        rx="2.25"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <circle cx="8" cy="6.25" r="1.65" fill="currentColor" />
      <path
        d="M5 11.4c.55-1.35 1.65-2.05 3-2.05s2.45.7 3 2.05"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IssuesStackIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.5"
        width="8.25"
        height="8.25"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M10.5 5.75h1.5a1.75 1.75 0 0 1 1.75 1.75v4.5a1.75 1.75 0 0 1-1.75 1.75h-4.5a1.75 1.75 0 0 1-1.75-1.75v-1.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CustomizeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2.25"
        y="2.75"
        width="11.5"
        height="10.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="m8.25 7.75 3.1-3.1m0 0h-2m2 0v2M5.25 10.25h5.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AtSignIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M10.5 8v.75a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.6 4.95"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StarIcon({
  className = "h-4 w-4",
  filled = false,
}: IconProps & { filled?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m8 2.25 1.78 3.6 3.97.58-2.88 2.8.68 3.96L8 11.32l-3.55 1.87.68-3.96-2.88-2.8 3.97-.58L8 2.25Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ClockSnoozeIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r="5.75"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M8 4.75V8l2.25 1.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArchiveBoxIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="2.5"
        width="12"
        height="3"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M3.25 5.5v6.75a1.25 1.25 0 0 0 1.25 1.25h7a1.25 1.25 0 0 0 1.25-1.25V5.5M6.5 8.5h3"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BellActivityIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 2.25a3.75 3.75 0 0 0-3.75 3.75c0 2.75-1.25 4-1.5 4.5h10.5c-.25-.5-1.5-1.75-1.5-4.5A3.75 3.75 0 0 0 8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 12.5a1.5 1.5 0 0 0 3 0"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ExpandScreenIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.75 2.5h3.75v3.75M6.25 13.5H2.5V9.75M13.5 2.5 9.25 6.75M2.5 13.5l4.25-4.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MinimizeScreenIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 6V2.5M10 6h3.5M10 6l3.5-3.5M6 10v3.5M6 10H2.5M6 10l-3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LifebuoyIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle
        cx="8"
        cy="8"
        r="5.75"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <circle
        cx="8"
        cy="8"
        r="2.45"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="m3.93 3.93 2.34 2.34m3.46 3.46 2.34 2.34m0-8.14-2.34 2.34m-3.46 3.46-2.34 2.34"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KeyboardIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="1.75"
        y="3.5"
        width="12.5"
        height="9"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M4.25 6.5h1M7.5 6.5h1M10.75 6.5h1M4.25 9.5h7.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BugIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect
        x="5"
        y="5.25"
        width="6"
        height="7.5"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M6.25 5.25V4.5a1.75 1.75 0 0 1 3.5 0v.75M2.25 8.5H5m6 0h2.75M2.75 5.5 5 6.75m8.25-1.25L11 6.75M2.75 11.75 5 10.5m8.25 1.25L11 10.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MegaphoneIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.25 6.25h2.25l6.75-3v9.5l-6.75-3H3.25a1.25 1.25 0 0 1-1.25-1.25v-1a1.25 1.25 0 0 1 1.25-1.25Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 9.75 6.4 13a.85.85 0 0 0 1.62-.1l.48-2.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PaperclipIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="m11.75 6.75-4.9 4.9a2.4 2.4 0 0 1-3.4-3.4l5.45-5.45a1.6 1.6 0 0 1 2.26 2.26L5.85 10.4a.8.8 0 0 1-1.13-1.13l4.6-4.6"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowUpIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 12.75V3.5m0 0L4.25 7.25M8 3.5l3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DisplaySlidersIcon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path
        d="M2.5 5h4.25m2.5 0h4.25M2.5 11h7.25m2.5 0h1.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <circle
        cx="8"
        cy="5"
        r="1.45"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <circle
        cx="11"
        cy="11"
        r="1.45"
        stroke="currentColor"
        strokeWidth="1.35"
      />
    </svg>
  );
}
