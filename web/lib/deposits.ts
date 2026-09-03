import { yearly } from "./interest";
import type { RawRate } from "./types";

export type Payout = "end" | "month" | "quarter" | "half" | "year";

export const PAYOUT_NAMES: Record<Payout, string> = {
  end: "at the end",
  month: "every month",
  quarter: "every 3 months",
  half: "every 6 months",
  year: "every year",
};

const PAYOUTS: Record<string, Payout> = {
  monthly: "month",
  quarterly: "quarter",
  "semi-annually": "half",
  annually: "year",
};

/** A fixed deposit offer in the words of this site. */
export interface Deposit {
  bank: string;
  months: number;
  /** The number on the poster of the bank. */
  rate: number;
  /** What it really earns a year. Offers with different terms are compared by this. */
  yearly: number;
  payout: Payout;
  min: number;
  /** Who can have it. */
  who: "everyone" | "seniors" | "retired";
  note: string | null;
}

export function toDeposits(rates: RawRate[]): Deposit[] {
  return rates
    .filter((rate) => rate.product === "fd" && rate.months)
    .map((rate) => {
      const payout = PAYOUTS[rate.payout ?? ""] ?? "end";
      const notes = rate.notes ?? "";
      const who = /senior/i.test(notes) ? "seniors" : /retire/i.test(notes) ? "retired" : "everyone";
      return {
        bank: rate.bank,
        months: rate.months!,
        rate: rate.rate,
        yearly: yearly(rate.rate, rate.months!, payout === "end"),
        payout,
        min: rate.min ?? 0,
        who,
        note: who === "everyone" ? rate.notes : null,
      };
    });
}

export interface Wish {
  amount: number;
  months: number;
  payout: Payout;
  senior: boolean;
}

function fits(deposit: Deposit, wish: Omit<Wish, "months">): boolean {
  return (
    deposit.payout === wish.payout &&
    deposit.min <= wish.amount &&
    (deposit.who === "everyone" || (deposit.who === "seniors" && wish.senior))
  );
}

/** The best offer of every bank for a wish, best bank first. */
export function rank(deposits: Deposit[], wish: Wish): Deposit[] {
  const best = new Map<string, Deposit>();
  for (const deposit of deposits) {
    if (deposit.months !== wish.months || !fits(deposit, wish)) continue;
    const known = best.get(deposit.bank);
    if (!known || deposit.rate > known.rate) best.set(deposit.bank, deposit);
  }
  return [...best.values()].sort((a, b) => b.rate - a.rate || a.bank.localeCompare(b.bank));
}

export interface TermBest {
  months: number;
  /** All offers that share the best rate. */
  offers: Deposit[];
}

/** The best offer for every term that at least one bank has. */
export function bestByTerm(deposits: Deposit[], wish: Omit<Wish, "months">): TermBest[] {
  const terms = [...new Set(deposits.filter((d) => fits(d, wish)).map((d) => d.months))].sort((a, b) => a - b);
  return terms.map((months) => {
    const offers = rank(deposits, { ...wish, months });
    return { months, offers: offers.filter((offer) => offer.rate === offers[0].rate) };
  });
}

/**
 * Terms close to the chosen one that earn clearly more a year. Banks often have an odd term,
 * like 7 or 13 months, with a much better rate than the usual ones next to it.
 */
export function betterNearby(terms: TermBest[], months: number, limit = 3): TermBest[] {
  const chosen = terms.find((term) => term.months === months);
  if (!chosen) return [];
  const reach = Math.max(3, months / 2);
  return terms
    .filter((term) => Math.abs(term.months - months) <= reach)
    .filter((term) => term.offers[0].yearly >= chosen.offers[0].yearly + 0.2)
    .sort((a, b) => b.offers[0].yearly - a.offers[0].yearly)
    .slice(0, limit)
    .sort((a, b) => a.months - b.months);
}
