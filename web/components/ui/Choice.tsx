"use client";

import { useId } from "react";

interface Option<T> {
  value: T;
  label: string;
}

interface Props<T> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Hide the label for people who can see the options. */
  quiet?: boolean;
}

/** One of a few answers. These are real radio buttons, so arrow keys work. */
export function Choice<T extends string | number>({ label, options, value, onChange, quiet }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={quiet ? "sr-only" : "mb-2 text-sm font-medium text-soft"}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-10 cursor-pointer items-center rounded-full border border-rule bg-white/60 px-4 text-[0.9375rem] transition-colors select-none hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
