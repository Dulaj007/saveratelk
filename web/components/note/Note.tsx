"use client";

import type { PointerEvent, ReactNode } from "react";
import { Engraving } from "./Engraving";

interface Props {
  /** Small line in the upper left corner. */
  title: ReactNode;
  /** The big number and everything around it. */
  children: ReactNode;
  /** Text in the middle of the rosette. */
  seal: ReactNode;
  /** Petals of the rosette. */
  petals: number;
  /** Tiny print along the lower edge. It repeats what the page says elsewhere. */
  print: string;
  className?: string;
}

/** The number a note is about. It gets smaller when it is long, so it never runs into the rosette. */
export function Value({ children }: { children: string }) {
  return (
    <p
      aria-live="polite"
      className="engraved mt-1 whitespace-nowrap text-ink [--room:72cqw] sm:[--room:48cqw]"
      style={{ fontSize: `min(5rem, calc(var(--room) / ${(children.length * 0.56).toFixed(2)}))` }}
    >
      {children}
    </p>
  );
}

/** A result in the form of a banknote. */
export function Note({ title, children, seal, petals, print, className = "" }: Props) {
  function tilt(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--light", String((event.clientX - box.left) / box.width));
  }

  return (
    <section
      aria-label="Result"
      onPointerMove={tilt}
      className={`iris sheen @container relative isolate flex min-h-[25rem] flex-col overflow-hidden rounded-sm sm:aspect-[2.05] sm:min-h-0 ${className}`}
    >
      <Engraving petals={petals} className="absolute inset-0 -z-10 size-full" />
      <div className="pointer-events-none absolute inset-2.5 -z-10 border border-ink/45 outline-1 outline-offset-3 outline-ink/25" />

      {/* The strip of foil. It changes its colour with the pointer, like a real one with the light */}
      <div
        aria-hidden
        className="foil absolute inset-y-0 left-[56%] -z-10 hidden w-4 opacity-70 mix-blend-multiply sm:block dark:mix-blend-screen"
      />

      <div className="flex flex-1 flex-col p-6 pb-4 sm:p-[4.5%] sm:pb-[2.5%]">
        <p className="max-w-[60%] text-sm font-medium text-ink sm:max-w-[50%]">{title}</p>
        <div className="mt-auto mb-auto pt-24 sm:max-w-[52%] sm:pt-0">{children}</div>
        <p aria-hidden className="mt-3 overflow-hidden text-[5px] tracking-[0.08em] whitespace-nowrap text-ink/70 uppercase">
          {`${print} · `.repeat(6)}
        </p>
      </div>

      <div className="absolute top-[24%] left-[78%] w-36 -translate-1/2 text-center sm:top-1/2 sm:left-auto sm:right-0 sm:aspect-square sm:h-full sm:w-auto sm:translate-x-0 sm:place-content-center sm:grid">
        <div className="mx-auto grid place-items-center rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--c)_96%,#fff)_60%,transparent)] px-4 py-5 text-ink">
          {seal}
        </div>
      </div>
    </section>
  );
}
