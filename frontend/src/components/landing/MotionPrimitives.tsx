"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * Triggers once when an element enters ~18% of the viewport.
 * Never polls scroll events; disconnects observer immediately after reveal.
 */
export function useInViewOnce(threshold = 0.18) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin: "0px 0px -48px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

/**
 * Tracks whether a section is currently in the viewport so ambient animations
 * (marquee, pulse beacons, light sweeps) pause cleanly when off-screen.
 */
export function useInViewport(rootMargin = "120px 0px") {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0, rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin]);

  return { ref, inViewport };
}

type RevealVariant = "rise" | "scale" | "slide-right";

interface RevealProps {
  children: ReactNode;
  delay?: number;
  variant?: RevealVariant;
  className?: string;
}

/**
 * Compositor-only (transform + opacity) viewport reveal wrapper.
 * Automatically honors prefers-reduced-motion via CSS.
 */
export function Reveal({
  children,
  delay = 0,
  variant = "rise",
  className = "",
}: RevealProps) {
  const { ref, visible } = useInViewOnce(0.16);

  return (
    <div
      ref={ref}
      data-visible={visible}
      data-variant={variant}
      style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
      className={`nexus-reveal ${className}`}
    >
      {children}
    </div>
  );
}
