import type { ReactNode } from "react";

export interface Question {
  title: string;
  answer: ReactNode;
}

export function Questions({ items }: { items: Question[] }) {
  return (
    <div className="border-b border-rule">
      {items.map((item) => (
        <details key={item.title} className="group border-t border-rule">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-medium hover:text-ink [&::-webkit-details-marker]:hidden">
            {item.title}
            <span aria-hidden className="text-xl text-soft transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="max-w-prose pb-5 leading-relaxed text-soft">{item.answer}</div>
        </details>
      ))}
    </div>
  );
}
