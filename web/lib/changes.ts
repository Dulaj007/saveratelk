import type { HistoryPoint } from "./types";

export interface Change {
  bank: string;
  months: number;
  day: string;
  from: number;
  to: number;
}

/** The latest changes of rates that are paid at the end, newest first. */
export function latestChanges(history: HistoryPoint[]): Change[] {
  const changes: Change[] = [];
  const last = new Map<string, number>();
  for (const point of [...history].sort((a, b) => a.day.localeCompare(b.day))) {
    if (point.payout && point.payout !== "at-maturity") continue;
    const key = `${point.bank} ${point.months}`;
    const from = last.get(key);
    if (from !== undefined && from !== point.rate) {
      changes.push({ bank: point.bank, months: point.months, day: point.day, from, to: point.rate });
    }
    last.set(key, point.rate);
  }
  return changes.sort((a, b) => b.day.localeCompare(a.day) || a.bank.localeCompare(b.bank) || a.months - b.months);
}
