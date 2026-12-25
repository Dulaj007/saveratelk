import { day } from "@/lib/format";
import type { RateData } from "@/lib/types";

/** Older rates get a warning instead of a plain date. */
const OLD_DAYS = 4;

/** Says how old the rates are, and more loudly if they are too old. */
export function Freshness({ data }: { data: RateData }) {
  if (data.sample) {
    return (
      <p className="text-sm text-soft">
        A snapshot of {day(data.collected)}. This copy of the site is not connected to the live rates.
      </p>
    );
  }
  if (data.age > OLD_DAYS) {
    return (
      <p role="status" className="rounded-md bg-text px-4 py-3 text-[0.9375rem] text-white">
        These rates are from {day(data.collected)}. The daily update has not worked since then, so please check with the
        bank.
      </p>
    );
  }
  return <p className="text-sm text-soft">Rates of {day(data.collected)}, straight from the pages of the banks</p>;
}
