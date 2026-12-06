import type { Metadata } from "next";
import { IssueWorkspace } from "@/components/issues/IssueWorkspace";

export const metadata: Metadata = {
  title: "Nexus Workspace — Issues & Collaboration",
  description:
    "Keyboard-first issue tracking, detail panel, comments, labels, relations, and sub-issues.",
};

export default function IssuesPage() {
  return <IssueWorkspace />;
}
