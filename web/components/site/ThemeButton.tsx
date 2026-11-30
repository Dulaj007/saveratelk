"use client";

import { usePathname } from "next/navigation";
import { type MouseEvent, useEffect, useSyncExternalStore } from "react";
import { chooseTheme, currentTheme, themeColors, watchTheme } from "@/lib/theme";

/** Switches between light and dark. */
export function ThemeButton() {
  const theme = useSyncExternalStore(watchTheme, currentTheme, () => "light" as const);
  const other = theme === "dark" ? "light" : "dark";
  const path = usePathname();

  // The tags know the theme of the browser, but not the choice of the visitor
  useEffect(() => {
    document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]").forEach((tag) => (tag.content = themeColors[theme]));
  }, [theme, path]);

  function change({ currentTarget }: MouseEvent<HTMLButtonElement>) {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !document.startViewTransition) return chooseTheme(other);
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty("--from", `${left + width / 2}px ${top + height / 2}px`);
    document.startViewTransition(() => chooseTheme(other));
  }

  return (
    <button
      type="button"
      onClick={change}
      aria-label="Dark mode"
      aria-pressed={theme === "dark"}
      title={`Switch to the ${other} theme`}
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-rule bg-sheet text-ink transition-colors hover:border-ink md:-ml-5 noscript:hidden"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {/* The style sheet picks the moon or the sun, so it is right before the script of the page has loaded */}
        <path className="dark:hidden" d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7Z" />
        <path
          className="hidden dark:block"
          d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
        />
      </svg>
    </button>
  );
}
