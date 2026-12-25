import type { Product, RawRate } from "./types";

export type LoanKind = Exclude<Product, "fd" | "savings">;

export interface LoanType {
  key: LoanKind;
  label: string;
  /** Terms to choose from, in months. Without terms there are no instalments. */
  terms: number[];
  amount: number;
}

export const LOANS: LoanType[] = [
  { key: "housing_loan", label: "House", terms: [60, 84, 120, 180, 240], amount: 5_000_000 },
  { key: "personal_loan", label: "Personal", terms: [12, 24, 36, 60, 84], amount: 1_000_000 },
  { key: "leasing", label: "Vehicle", terms: [12, 24, 36, 48, 60], amount: 3_000_000 },
  { key: "education_loan", label: "Education", terms: [12, 24, 36, 48, 60, 84], amount: 1_000_000 },
  { key: "pawning", label: "Gold", terms: [], amount: 100_000 },
  { key: "overdraft", label: "Overdraft", terms: [], amount: 100_000 },
  { key: "card", label: "Credit card", terms: [], amount: 100_000 },
];

/** What one bank asks for a loan: from its best customers up to everybody else. */
export interface LoanOffer {
  bank: string;
  low: number;
  high: number;
  /** Who gets the lowest rate. */
  condition: string | null;
}

export interface LoanList {
  /** Banks with a rate for exactly this term, cheapest first. */
  exact: LoanOffer[];
  /**
   * Banks that only name a rate to start from. It cannot be compared with the others. The ones
   * with a rate for their best customers and shortest term come last.
   */
  starting: LoanOffer[];
}

/** Rows that share a table with a loan, but are something else. */
const OTHER = /machinery|margin trading|casual excess|temporary/i;

const BEST_CASE = /best-case/i;
const BEST_CUSTOMERS = "Best customers only";

/** The terms a rate is for: longer than `from`, up to `to` months. Null if the bank does not say. */
function span(rate: RawRate): { from: number; to: number } | null {
  if (BEST_CASE.test(rate.notes ?? "")) return { from: 0, to: 12 };
  const above = /above (\d+) years?/i.exec(rate.notes ?? "");
  const from = above ? Number(above[1]) * 12 : 0;
  if (rate.months) return { from, to: rate.months };
  return above ? { from, to: Infinity } : null;
}

/** Some rates are only for loans of a certain size, like "from Rs. 5.0 Mn up to Rs. 7.5 Mn". */
function allows(rate: RawRate, amount: number): boolean {
  const text = rate.notes ?? "";
  const millions = (pattern: RegExp) => Number(pattern.exec(text)?.[1] ?? NaN) * 1_000_000;
  const least = millions(/(?:from|above) rs\.? ?([\d.]+) ?mn/i);
  const most = millions(/(?:up ?to|below) rs\.? ?([\d.]+) ?mn/i);
  return !(amount < least) && !(amount > most);
}

const CONDITIONS: [RegExp, string][] = [
  [/\s+/g, " "],
  // "4 to 5 Years, salary to HNB"
  [/^(?:up to )?\d[\d\s-]*(?:to \d+ )?years?, /i, ""],
  // "BOC Housing Loan: Up to 10 years"
  [/:\s*(?:up ?to|above|\d).*years?.*$/i, ""],
  [/\(for loans obtained by employees who earn a monthly salary above rs\.? ?([\d,]+).*$/i, "(salary above Rs $1)"],
  [/\(for loans obtained by.*$/i, "(with certain accounts)"],
  [/aggregate housing loan amount/i, "Loan"],
  [/from (rs\. ?[\d.]+ ?mn) up to/i, "of $1 to"],
  [/^.*variable interest rate.*$/i, "Variable rate"],
  [/^general personal loan.*$/i, ""],
  [/ ?\((?:minimum|maximum) rate\)/i, ""],
  [/;? ?\bup to [\d.]+ ?%/i, ""],
  // Notes that only repeat the term or the name of the loan
  [/^\W*(?:up to )?\d+.*(?:years?|monthly)$/i, ""],
  [/^(?:pawning|general pawning|overdrafts?|credit cards?|standard|other customers)$/i, ""],
];

/** The part of a note that says who gets a rate. */
function readCondition(notes: string | null): string | null {
  if (!notes) return null;
  if (BEST_CASE.test(notes)) return BEST_CUSTOMERS;
  const text = CONDITIONS.reduce((rest, [pattern, word]) => rest.replace(pattern, word).trim(), notes);
  return text ? text[0].toUpperCase() + text.slice(1) : null;
}

function toOffer(bank: string, rates: RawRate[]): LoanOffer {
  const lowest = rates.reduce((a, b) => (b.rate < a.rate ? b : a));
  const tops = rates.map((rate) => Math.max(rate.rate, Number(/up to ([\d.]+) ?%/i.exec(rate.notes ?? "")?.[1] ?? 0)));
  return { bank, low: lowest.rate, high: Math.max(...tops), condition: readCondition(lowest.notes) };
}

/**
 * Every bank with a rate for this loan. Without a term (gold, cards) all rates are exact, and
 * without an amount the rates for all sizes count.
 */
export function rankLoans(rates: RawRate[], kind: LoanKind, months: number | null, amount: number | null): LoanList {
  const banks = new Map<string, RawRate[]>();
  for (const rate of rates) {
    if (rate.product !== kind || OTHER.test(rate.notes ?? "") || (amount && !allows(rate, amount))) continue;
    banks.set(rate.bank, [...(banks.get(rate.bank) ?? []), rate]);
  }

  const list: LoanList = { exact: [], starting: [] };
  for (const [bank, all] of banks) {
    if (!months) {
      list.exact.push(toOffer(bank, all));
      continue;
    }
    const spans = all.map((rate) => ({ rate, span: span(rate) }));
    const matching = spans.filter((entry) => entry.span && entry.span.from < months && months <= entry.span.to);
    if (matching.length) {
      // A rate "up to 5 years" also covers 2 years, but one "up to 3 years" fits better
      const nearest = Math.min(...matching.map((entry) => entry.span!.to));
      list.exact.push(toOffer(bank, matching.filter((entry) => entry.span!.to === nearest).map((entry) => entry.rate)));
      continue;
    }
    const open = all.filter((rate) => !span(rate) || BEST_CASE.test(rate.notes ?? ""));
    if (open.length) list.starting.push(toOffer(bank, open));
  }
  const cheapest = (a: LoanOffer, b: LoanOffer) => a.low - b.low || a.high - b.high || a.bank.localeCompare(b.bank);
  list.exact.sort(cheapest);
  const bestCase = (offer: LoanOffer) => Number(offer.condition === BEST_CUSTOMERS);
  list.starting.sort((a, b) => bestCase(a) - bestCase(b) || cheapest(a, b));
  return list;
}
