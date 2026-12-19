"use client";

import { useSyncExternalStore } from "react";
import { IconMoon, IconSun } from "@/components/Icons";

type Theme = "light" | "dark";

const STORAGE_KEY = "reaksi_theme";
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    if (e.newValue === "dark" || e.newValue === "light") {
      document.documentElement.classList.toggle("dark", e.newValue === "dark");
    }
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

function toggleTheme() {
  const next: Theme = getSnapshot() === "dark" ? "light" : "dark";
  document.documentElement.classList.toggle("dark", next === "dark");
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
  notify();
}

interface ThemeToggleProps {
  variant?: "sidebar" | "surface" | "compact";
  className?: string;
}

export function ThemeToggle({
  variant = "surface",
  className = "",
}: ThemeToggleProps) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isDark = theme === "dark";
  const label = isDark ? "Mode Terang" : "Mode Gelap";
  const ariaLabel = isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={ariaLabel}
        title={label}
        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition hover:bg-white/15 ${className}`}
      >
        {isDark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
      </button>
    );
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={ariaLabel}
        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-white/90 transition hover:bg-white/10 ${className}`}
      >
        {isDark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium text-ink shadow-xs transition hover:bg-surface ${className}`}
    >
      {isDark ? <IconSun className="h-4 w-4 text-brand" /> : <IconMoon className="h-4 w-4 text-g1" />}
      <span>{label}</span>
    </button>
  );
}
