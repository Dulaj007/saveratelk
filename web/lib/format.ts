import type { RateRow } from "./db";

const whole = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });

/** 1234567.8 -> "1,234,568" */
export function number(value: number): string {
  return whole.format(value);
}

/** 1234567.8 -> "Rs 1,234,568". The space does not break, so the number stays on one line. */
export function rupees(value: number): string {
  return `Rs\u00a0${number(value)}`;
}

/** 1500000 -> "1.5 million", 100000 -> "100,000" */
export function amountInWords(value: number): string {
  if (value < 1_000_000) return number(value);
  return `${Number((value / 1_000_000).toFixed(2))} million`;
}

/** 9.5 -> "9.50" */
export function percent(value: number, digits = 2): string {
  return value.toFixed(digits);
}

/** 1 -> "1 month", 12 -> "1 year", 18 -> "18 months", 24 -> "2 years" */
export function term(months: number): string {
  if (months % 12 === 0) return months === 12 ? "1 year" : `${months / 12} years`;
  return months === 1 ? "1 month" : `${months} months`;
}

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Colombo",
});
const shortFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });

/** "25 December 2026", in the time of Sri Lanka. */
export function day(date: string | Date): string {
  return dayFormat.format(new Date(date));
}

/** "25 Dec" */
export function shortDay(date: string | Date): string {
  return shortFormat.format(new Date(date));
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const wanted = result.getMonth() + months;
  result.setMonth(wanted);
  // 31 January + 1 month is the last day of February, not the 3rd of March
  if (result.getMonth() !== ((wanted % 12) + 12) % 12) result.setDate(0);
  return result;
}

/** The most recent scraped_at across any number of rate-row batches, as a "12 Jun 2026"-style string. */
export function formatUpdatedDate(rows: RateRow[][]): string {
  const latest = rows.flat().reduce<Date | null>((max, r) => {
    const d = new Date(r.scraped_at);
    return !max || d > max ? d : max;
  }, null);
  return (latest ?? new Date()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
