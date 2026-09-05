"use client";

import { useEffect, useRef, useState } from "react";

const DURATION = 550;

/** Runs a number to its new value instead of jumping there. */
export function useTween(target: number): number {
  const [value, setValue] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, (now - start) / DURATION);
      current.current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 4);
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return value;
}
