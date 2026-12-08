"use client";

import Link from "next/link";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { Reveal } from "@/components/landing/MotionPrimitives";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Roadmap", href: "#roadmap" },
      { label: "Cycles", href: "#cycles" },
      { label: "Live Workspace", href: "/issues" },
    ],
  },
  {
    title: "Capabilities",
    links: [
      { label: "Issue Detail Panel", href: "/issues?issue=NEX-1" },
      { label: "Sub-issues & Progress", href: "/issues?issue=NEX-1" },
      { label: "Labels & Relations", href: "/issues?issue=NEX-1" },
      { label: "Sign in", href: "/login" },
    ],
  },
  {
    title: "Developers",
    links: [
      {
        label: "GitHub Repository",
        href: "https://github.com/Seavik2142/Nexus",
      },
      {
        label: "Architecture Docs",
        href: "https://github.com/Seavik2142/Nexus/blob/main/docs/architecture.md",
      },
      {
        label: "Backend API Guide",
        href: "https://github.com/Seavik2142/Nexus/blob/main/docs/backend.md",
      },
      {
        label: "Frontend Guide",
        href: "https://github.com/Seavik2142/Nexus/blob/main/docs/frontend.md",
      },
    ],
  },
  {
    title: "Community",
    links: [
      {
        label: "Discussions",
        href: "https://github.com/Seavik2142/Nexus/discussions",
      },
      {
        label: "Contributing",
        href: "https://github.com/Seavik2142/Nexus/blob/main/CONTRIBUTING.md",
      },
      {
        label: "Security Policy",
        href: "https://github.com/Seavik2142/Nexus/blob/main/SECURITY.md",
      },
      {
        label: "MIT License",
        href: "https://github.com/Seavik2142/Nexus/blob/main/LICENSE",
      },
    ],
  },
];

export function FinalCtaAndFooter() {
  return (
    <>
      <section className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#3F76FF]/[0.09] to-transparent"
        />
        <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
          <Reveal>
            <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div>
                <h2 className="linear-text-gradient text-balance text-3xl font-medium tracking-[-0.03em] sm:text-4xl">
                  Plan the present. Build the future.
                </h2>
                <p className="mt-2 text-pretty text-sm text-[#8A8F98]">
                  Jump straight into the Nexus workspace and ship with clarity.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://github.com/Seavik2142/Nexus"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 text-sm font-medium text-[#D0D6E0] transition duration-150 hover:-translate-y-px hover:border-white/[0.2] hover:text-white active:translate-y-0 active:scale-[0.98]"
                >
                  View on GitHub
                </a>
                <Link
                  href="/issues"
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[#F7F8F8] px-5 text-sm font-medium text-[#08090A] transition duration-150 hover:-translate-y-px hover:bg-white active:translate-y-0 active:scale-[0.98]"
                >
                  Open Workspace
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] bg-[#08090A] py-14">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-6 md:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F7F8F8]"
            >
              <NexusLogo className="size-4 text-[#F7F8F8]" />
              <span>Nexus</span>
            </Link>
            <p className="max-w-[220px] text-pretty text-xs leading-5 text-[#62666D]">
              Purpose-built issue tracking, triage inbox, and sprint planning
              for modern product teams.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="space-y-3">
              <p className="text-xs font-medium text-[#D0D6E0]">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((link) => {
                  const external = link.href.startsWith("http");
                  return (
                    <li key={link.label}>
                      {external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#62666D] transition duration-150 hover:text-[#D0D6E0]"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-xs text-[#62666D] transition duration-150 hover:text-[#D0D6E0]"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </footer>
    </>
  );
}
