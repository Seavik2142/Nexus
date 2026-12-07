"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BoardViewIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CycleIcon,
  MenuIcon,
  PageDocIcon,
  XIcon,
} from "@/components/icons/IssueIcons";
import { NexusLogo } from "@/components/icons/NexusLogo";

const NAV_LINKS = [
  { label: "Roadmap", href: "#roadmap" },
  { label: "Cycles", href: "#cycles" },
  { label: "Method", href: "#method" },
  { label: "Workspace", href: "/issues" },
];

const PRODUCT_ITEMS = [
  {
    title: "Work Items & Kanban",
    description: "Grouped lists, drag-and-drop boards, and inline tables.",
    href: "/issues",
    icon: <BoardViewIcon className="h-4 w-4 text-[#7CA4FF]" />,
  },
  {
    title: "Cycles & Velocity",
    description: "Sprint burn-up tracking and automated scope progress.",
    href: "/issues?section=cycles",
    icon: <CycleIcon className="h-4 w-4 text-emerald-400" />,
  },
  {
    title: "Calendar & Gantt",
    description: "Drag-to-reschedule due dates and horizontal timelines.",
    href: "#roadmap",
    icon: <CalendarIcon className="h-4 w-4 text-amber-400" />,
  },
  {
    title: "Pages & Specs",
    description: "Interactive PRDs with live checklists and markdown preview.",
    href: "/issues?section=pages",
    icon: <PageDocIcon className="h-4 w-4 text-sky-400" />,
  },
];

export function LandingNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 12);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!productOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setProductOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setProductOpen(false);
    }
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [productOpen]);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-200 ${
        scrolled
          ? "border-white/[0.09] bg-[#111317]/90 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl"
          : "border-white/[0.05] bg-[#111317]/70 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-[60px] max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-6">
        {/* Brand Lockup */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-[14.5px] font-semibold tracking-[-0.02em] text-[#F4F6F9] transition"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-gradient-to-b from-white/[0.08] to-white/[0.02] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition group-hover:border-[#3F76FF]/50 group-hover:shadow-[0_0_18px_rgba(63,118,255,0.3)]">
            <NexusLogo className="h-4.5 w-4.5 text-[#F4F6F9]" />
          </span>
          <span>Nexus</span>
          <span className="hidden rounded-full border border-[#3F76FF]/30 bg-[#3F76FF]/12 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#7CA4FF] sm:inline-block">
            v0.1
          </span>
        </Link>

        {/* Centered Pill Navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.025] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] md:flex"
        >
          {/* Product Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setProductOpen((prev) => !prev)}
              aria-expanded={productOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                productOpen
                  ? "bg-white/[0.09] text-white"
                  : "text-[#9AA3B2] hover:bg-white/[0.05] hover:text-[#F4F6F9]"
              }`}
            >
              <span>Product</span>
              <ChevronDownIcon
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  productOpen ? "rotate-180" : "rotate-0"
                }`}
              />
            </button>

            {productOpen && (
              <div
                role="menu"
                className="animate-modal-in absolute top-[44px] left-0 z-50 w-[440px] overflow-hidden rounded-2xl border border-white/[0.11] bg-[#14171D]/98 p-2 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-xl"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  {PRODUCT_ITEMS.map((item) => (
                    <Link
                      key={item.title}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setProductOpen(false)}
                      className="group rounded-xl border border-transparent p-3 transition hover:border-white/[0.08] hover:bg-white/[0.04]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                          {item.icon}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[#F4F6F9] group-hover:text-[#7CA4FF]">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#8B94A5]">
                        {item.description}
                      </p>
                    </Link>
                  ))}
                </div>
                <div className="mt-1.5 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11.5px]">
                  <span className="text-[#8B94A5]">
                    Plan, track, and ship products in one workspace
                  </span>
                  <Link
                    href="/issues"
                    onClick={() => setProductOpen(false)}
                    className="inline-flex items-center gap-1 font-medium text-[#7CA4FF] hover:text-white"
                  >
                    Explore live
                    <ChevronRightIcon className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[#9AA3B2] transition hover:bg-white/[0.05] hover:text-[#F4F6F9]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Action Buttons */}
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href="/issues?auth=login"
            className="rounded-lg px-3.5 py-1.5 text-[13px] font-medium text-[#9AA3B2] transition hover:bg-white/[0.05] hover:text-[#F4F6F9]"
          >
            Log in
          </Link>
          <Link
            href="/issues"
            className="group inline-flex items-center gap-1.5 rounded-lg bg-[#3F76FF] px-3.5 py-1.5 text-[13px] font-medium text-white shadow-[0_1px_14px_rgba(63,118,255,0.4),inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:bg-[#3264E8] active:scale-[0.98]"
          >
            <span>Open App</span>
            <ChevronRightIcon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[#9AA3B2] transition hover:border-white/[0.18] hover:text-white md:hidden"
        >
          {mobileMenuOpen ? (
            <XIcon className="h-4 w-4" />
          ) : (
            <MenuIcon className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="animate-fade-up border-t border-white/[0.07] bg-[#111317]/98 px-5 py-4 backdrop-blur-xl md:hidden">
          <div className="mb-3 grid grid-cols-2 gap-2">
            {PRODUCT_ITEMS.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-xs font-medium text-[#E5E7EB] transition hover:border-[#3F76FF]/40"
              >
                {item.icon}
                <span className="truncate">{item.title}</span>
              </Link>
            ))}
          </div>

          <nav className="flex flex-col space-y-1 border-t border-white/[0.06] pt-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2.5 py-2 text-sm font-medium text-[#9AA3B2] transition hover:bg-white/[0.05] hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex items-center gap-2.5 border-t border-white/[0.06] pt-4">
            <Link
              href="/issues?auth=login"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-center text-xs font-medium text-[#D5DCE6] transition hover:bg-white/[0.06]"
            >
              Log in
            </Link>
            <Link
              href="/issues"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 rounded-lg bg-[#3F76FF] px-3 py-2 text-center text-xs font-medium text-white shadow-[0_2px_12px_rgba(63,118,255,0.35)]"
            >
              Open App
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
