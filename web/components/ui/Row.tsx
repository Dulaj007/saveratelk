import type { ReactNode } from "react";
import { Logo } from "./Logo";

interface Props {
  place: number;
  bank: string;
  title: string;
  detail?: ReactNode;
  /** Length of the bar, 0 to 1. */
  share: number;
  rate: string;
  value: string;
  valueDetail: string;
  /** Space for a sign at the end of the row. */
  end?: ReactNode;
}

/** One bank in a ranked list. */
export function Row({ place, bank, title, detail, share, rate, value, valueDetail, end }: Props) {
  const first = place === 1;
  return (
    <span className="group/row grid w-full grid-cols-[1.25rem_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 text-left sm:grid-cols-[1.25rem_auto_15rem_minmax(0,1fr)_auto_1rem] sm:gap-x-5">
      <span className={`text-sm ${first ? "font-semibold text-ink" : "text-soft"}`}>{place}</span>
      <Logo bank={bank} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{title}</span>
        {detail && <span className="block text-sm text-pretty text-soft">{detail}</span>}
      </span>
      <span className="order-last col-span-4 flex items-center gap-3 sm:order-none sm:col-span-1">
        <span className="h-2.5 flex-1">
          <span
            className={`block h-full rounded-r-[3px] transition-[width] duration-500 ease-out ${first ? "bg-ink" : "bg-ink/35"}`}
            style={{ width: `${Math.min(1, share) * 100}%` }}
          />
        </span>
        <span className="min-w-16 text-right text-[0.9375rem] whitespace-nowrap">{rate}</span>
      </span>
      <span className="text-right sm:min-w-36">
        <span className="block font-semibold whitespace-nowrap">{value}</span>
        <span className="block text-sm text-soft">{valueDetail}</span>
      </span>
      <span aria-hidden className="hidden text-soft sm:block">
        {end}
      </span>
    </span>
  );
}
