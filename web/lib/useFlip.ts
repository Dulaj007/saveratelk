"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Lets the rows of a list slide to their new place when the order changes.
 * Every row needs a `data-key`. `order` is any text that changes together with the order.
 */
export function useFlip<T extends HTMLElement>(order: string): RefObject<T | null> {
  const list = useRef<T>(null);
  const places = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const before = places.current;
    places.current = new Map(rows.map((row) => [row.dataset.key!, row.offsetTop]));
    if (still || !before.size) return;
    for (const row of rows) {
      const old = before.get(row.dataset.key!);
      const move = old === undefined ? 0 : old - row.offsetTop;
      const frames =
        old === undefined
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [{ transform: `translateY(${move}px)` }, { transform: "none" }];
      if (move || old === undefined) row.animate(frames, { duration: 450, easing: "cubic-bezier(.22,1,.36,1)" });
    }
  }, [order]);

  return list;
}
