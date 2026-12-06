"use client";

import Link from "next/link";
import { useState } from "react";
import { NexusLogo } from "@/components/icons/NexusLogo";
import { XIcon } from "@/components/icons/IssueIcons";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "Roadmap", href: "#roadmap" },
  { label: "Cycles", href: "#cycles" },
  { label: "Method", href: "#method" },
  { label: "Workspace", href: "/issues" },
];

export function LandingNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#08090A]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between px-5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-medium tracking-tight text-[#F7F8F8] transition hover:opacity-90"
        >
          <NexusLogo className="h-5 w-5 text-[#F7F8F8]" />
          <span>Nexus</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-[13px] font-normal text-[#8A8F98] transition hover:text-[#F7F8F8]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/issues?auth=login"
            className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#8A8F98] transition hover:text-[#F7F8F8]"
          >
            Log in
          </Link>
          <Link
            href="/issues"
            className="rounded-lg bg-[#F7F8F8] px-3.5 py-1.5 text-[13px] font-medium text-[#08090A] shadow-[0_1px_2px_rgba(0,0,0,0.3)] transition hover:bg-white"
          >
            Open App
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] text-[#8A8F98] transition hover:text-white md:hidden"
        >
          {mobileMenuOpen ? (
            <XIcon className="h-4 w-4" />
          ) : (
            <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4">
              <path
                d="M2.5 5h11M2.5 11h11"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-white/[0.06] bg-[#0B0C0E] px-5 py-4 md:hidden">
          <nav className="flex flex-col space-y-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm text-[#8A8F98] transition hover:bg-white/[0.04] hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4">
            <Link
              href="/issues?auth=login"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 rounded-lg border border-white/[0.1] px-3 py-2 text-center text-xs font-medium text-[#D0D6E0]"
            >
              Log in
            </Link>
            <Link
              href="/issues"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 rounded-lg bg-[#F7F8F8] px-3 py-2 text-center text-xs font-medium text-[#08090A]"
            >
              Open App
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
