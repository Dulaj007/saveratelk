"use client";

import { useEffect, useRef } from "react";
import { listBanks } from "@/lib/banks";
import type { TermBest } from "@/lib/deposits";
import { percent, term } from "@/lib/format";

const HEIGHT = 190;
const LINES = [5, 10];

interface Props {
  terms: TermBest[];
  months: number;
  /** Terms that get a label because they stand out. */
  special: number[];
  onChange: (months: number) => void;
}

/**
 * The best rate for every term, which is also how a term is chosen. A solid column is what a
 * deposit earns a year. For long terms the bank advertises more than that, the outline shows it.
 */
export function TermChart({ terms, months, special, onChange }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const top = Math.max(12, ...terms.map(({ offers }) => offers[0].rate)) * 1.12;
  const height = (rate: number) => (rate / top) * HEIGHT;
  const advertised = terms.some(({ offers }) => offers[0].rate > offers[0].yearly + 0.01);

  // On a phone the chart is wider than the screen, so bring the chosen term into view
  useEffect(() => {
    const box = strip.current;
    const chosen = box?.querySelector<HTMLElement>("[aria-checked=true]");
    if (box && chosen) box.scrollTo({ left: chosen.offsetLeft - box.clientWidth / 2 + chosen.offsetWidth / 2, behavior: "smooth" });
  }, [months, terms.length]);

  function move(event: React.KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = terms[terms.findIndex((entry) => entry.months === months) + step];
    if (!next) return;
    onChange(next.months);
    strip.current?.querySelector<HTMLElement>(`[data-months="${next.months}"]`)?.focus();
  }

  return (
    <div>
      <div className="relative">
        {LINES.map((rate) => (
          <div key={rate} aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: 28 + HEIGHT - height(rate) }}>
            <div className="border-t border-rule" />
            <span className="absolute -top-2.5 left-0 bg-paper pr-2 text-xs text-soft">{rate} %</span>
          </div>
        ))}

        <div
          ref={strip}
          role="radiogroup"
          aria-label="Term of the deposit"
          onKeyDown={move}
          className="relative ml-10 flex overflow-x-auto [scrollbar-width:none]"
        >
          {terms.map(({ months: value, offers }) => {
            const { rate, yearly } = offers[0];
            const chosen = value === months;
            const banks = listBanks(offers.map((offer) => offer.bank), 3);
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen ? 0 : -1}
                data-months={value}
                aria-label={`${term(value)}, ${percent(rate)} %, ${banks}`}
                onClick={() => onChange(value)}
                className="group relative flex min-w-14 flex-1 cursor-pointer flex-col items-center pt-7 -outline-offset-2"
              >
                <span className="relative flex w-full items-end justify-center" style={{ height: HEIGHT }}>
                  <span
                    className={`absolute text-sm transition-opacity ${chosen ? "font-semibold text-ink" : special.includes(value) ? "text-ink" : "text-soft opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}
                    style={{ bottom: height(rate) + 5 }}
                  >
                    {percent(yearly, 1)}
                  </span>
                  {rate > yearly + 0.01 && (
                    <span
                      className="absolute bottom-0 w-7 rounded-t-[3px] border border-b-0 border-dashed border-ink/45"
                      style={{ height: height(rate) }}
                    />
                  )}
                  <span
                    className={`w-7 rounded-t-[3px] transition-[height,background-color] duration-500 ${chosen ? "bg-ink" : "bg-[color-mix(in_srgb,var(--ink)_32%,var(--paper))] group-hover:bg-[color-mix(in_srgb,var(--ink)_55%,var(--paper))]"}`}
                    style={{ height: height(yearly) }}
                  />
                </span>
                <span
                  className={`w-full border-t border-ink/40 py-2.5 text-sm whitespace-nowrap ${chosen ? "font-semibold text-ink" : "text-soft"}`}
                >
                  {value % 12 && value < 24 ? `${value} mo` : `${value / 12} yr`}
                </span>
                {/* Who pays it, next to the pointer */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-0 z-10 hidden rounded bg-text px-2 py-1 text-xs whitespace-nowrap text-white group-hover:block"
                >
                  {banks}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {advertised && (
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-soft">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[2px] bg-ink/40" /> What you earn a year
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[2px] border border-dashed border-ink/60" /> What the bank advertises for the
            whole term
          </span>
        </p>
      )}
    </div>
  );
}
