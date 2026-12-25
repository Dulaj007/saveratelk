"use client";

import { useId, useState } from "react";
import { amountInWords, number } from "@/lib/format";

const MAX = 1_000_000_000;

interface Props {
  label: string;
  value: number;
  presets: number[];
  onChange: (value: number) => void;
}

/** A field for rupees with a few usual amounts to tap. */
export function Amount({ label, value, presets, onChange }: Props) {
  const id = useId();
  // While typing, the field may be empty. The last amount stays in use until there is a new one
  const [empty, setEmpty] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-soft">
        {label}
      </label>
      <div className="flex items-baseline gap-2 border-b-2 border-ink pb-1.5 focus-within:border-text">
        <span aria-hidden className="engraved text-2xl text-ink">
          Rs
        </span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={empty ? "" : number(value)}
          onChange={(event) => {
            const amount = Number(event.target.value.replace(/\D/g, ""));
            setEmpty(!amount);
            if (amount) onChange(Math.min(amount, MAX));
          }}
          onBlur={() => setEmpty(false)}
          className="engraved w-full min-w-0 bg-transparent text-4xl text-text outline-none"
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={preset === value}
            onClick={() => {
              setEmpty(false);
              onChange(preset);
            }}
            className="min-h-9 rounded-full px-3 text-sm text-soft ring-1 ring-rule transition-colors hover:text-ink hover:ring-ink aria-pressed:bg-tint aria-pressed:text-ink aria-pressed:ring-ink"
          >
            {amountInWords(preset)}
          </button>
        ))}
      </div>
    </div>
  );
}
