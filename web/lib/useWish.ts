"use client";

import { useCallback, useSyncExternalStore } from "react";

type Values = Record<string, string | number | boolean>;

/** What the visitor has entered on a page. The address of the page keeps it, so it can be shared. */
let values: Values | null = null;
let pathname = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function read<T extends Values>(defaults: T): T {
  const search = new URLSearchParams(location.search);
  const result: Values = { ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    const text = search.get(key);
    if (text === null) continue;
    if (typeof fallback === "number") {
      const value = Number(text);
      if (Number.isFinite(value) && value > 0) result[key] = value;
    } else result[key] = typeof fallback === "boolean" ? text === "yes" : text;
  }
  return result as T;
}

function write(defaults: Values): void {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== defaults[key]) search.set(key, value === true ? "yes" : value === false ? "no" : String(value));
  }
  const query = search.toString();
  history.replaceState(history.state, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
}

function subscribe(listener: () => void): () => void {
  const onBack = () => {
    values = null;
    listener();
  };
  listeners.add(listener);
  addEventListener("popstate", onBack);
  return () => {
    listeners.delete(listener);
    removeEventListener("popstate", onBack);
  };
}

/**
 * State that lives in the address of the page.
 * `defaults` must be a constant outside of the component.
 */
export function useWish<T extends Values>(defaults: T): [T, (change: Partial<T>) => void] {
  const current = useSyncExternalStore(
    subscribe,
    () => {
      if (!values || pathname !== location.pathname) {
        values = read(defaults);
        pathname = location.pathname;
      }
      return values as T;
    },
    () => defaults,
  );

  const change = useCallback(
    (part: Partial<T>) => {
      values = { ...(values ?? defaults), ...part } as T;
      listeners.forEach((listener) => listener());
      // Browsers only allow a limited number of address changes, and a slider makes many
      clearTimeout(timer);
      timer = setTimeout(() => write(defaults), 300);
    },
    [defaults],
  );

  return [current, change];
}
