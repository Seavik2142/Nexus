import Link from "next/link";
import { NexusLogo } from "@/components/icons/NexusLogo";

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
      { label: "Auth & Sessions", href: "/issues?auth=login" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "GitHub Repository", href: "https://github.com/Seavik2142/Nexus" },
      { label: "Architecture Docs", href: "https://github.com/Seavik2142/Nexus/blob/main/docs/architecture.md" },
      { label: "Backend API Guide", href: "https://github.com/Seavik2142/Nexus/blob/main/docs/backend.md" },
      { label: "Frontend Guide", href: "https://github.com/Seavik2142/Nexus/blob/main/docs/frontend.md" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Discussions", href: "https://github.com/Seavik2142/Nexus/discussions" },
      { label: "Contributing", href: "https://github.com/Seavik2142/Nexus/blob/main/CONTRIBUTING.md" },
      { label: "Security Policy", href: "https://github.com/Seavik2142/Nexus/blob/main/SECURITY.md" },
      { label: "MIT License", href: "https://github.com/Seavik2142/Nexus/blob/main/LICENSE" },
    ],
  },
];

export function FinalCtaAndFooter() {
  return (
    <>
      <section className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#5E6AD2]/[0.08] to-transparent"
        />
        <div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-8 px-5 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="linear-text-gradient text-3xl font-medium tracking-[-0.03em] sm:text-4xl">
              Plan the present. Build the future.
            </h2>
            <p className="mt-2 text-sm text-[#8A8F98]">
              Jump straight into the live Next.js + Laravel issue workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/Seavik2142/Nexus"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 text-sm font-medium text-[#D0D6E0] transition hover:border-white/[0.2] hover:text-white"
            >
              View on GitHub
            </a>
            <Link
              href="/issues"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#F7F8F8] px-5 text-sm font-medium text-[#08090A] transition hover:bg-white"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] bg-[#08090A] py-14">
        <div className="mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-6 md:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F7F8F8]"
            >
              <NexusLogo className="h-4 w-4 text-[#F7F8F8]" />
              <span>Nexus</span>
            </Link>
            <p className="max-w-[220px] text-xs leading-5 text-[#62666D]">
              Full-stack issue tracking &amp; collaboration built with Next.js
              16, React 19, TypeScript, and Laravel 13.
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
                          className="text-xs text-[#62666D] transition hover:text-[#D0D6E0]"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-xs text-[#62666D] transition hover:text-[#D0D6E0]"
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
