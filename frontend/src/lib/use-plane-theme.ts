"use client";

import { useCallback, useEffect, useState } from "react";

export type PlaneTheme = "dark" | "light";

const STORAGE_KEY = "nexus-plane-theme";

function applyThemeToDocument(theme: PlaneTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
  }
}

export function usePlaneTheme() {
  const [theme, setThemeState] = useState<PlaneTheme>("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        applyThemeToDocument(saved);
        if (saved === "light") {
          setTimeout(() => setThemeState("light"), 0);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setTheme = useCallback((next: PlaneTheme) => {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: PlaneTheme = current === "dark" ? "light" : "dark";
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
