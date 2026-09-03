import type { RawRate } from "./types";

export type Saver = "everyone" | "children" | "youth" | "women" | "seniors";

export const SAVERS: { key: Saver; label: string }[] = [
  { key: "everyone", label: "Anyone" },
  { key: "children", label: "Children" },
  { key: "youth", label: "Young adults" },
  { key: "women", label: "Women" },
  { key: "seniors", label: "Seniors" },
];

/** One step of a savings account: this rate counts for a balance from `min` up to `max`. */
export interface Account {
  bank: string;
  name: string;
  rate: number;
  min: number;
  max: number;
  /** Null for accounts only some people can have, like businesses or people who work abroad. */
  who: Saver | null;
  /** Plans need a fixed sum every month or keep the money for years, so they are listed apart. */
  plan: boolean;
  /** The highest rate, if the bank names a range. */
  upTo: number | null;
}

const AMOUNT = String.raw`(?:rs\.?|lkr)?\s*(\d[\d,]*(?:\.\d+)?)(\s*(?:mn|million))?(?:\/[-=]?)?`;
// Not the "18 +" of an age, the "2-5 Years" of a plan or the "8%" of a rate
const END = String.raw`(?![\d,.]*\s*(?:years?|%|\+))`;
const RANGE = new RegExp(String.raw`${AMOUNT}(?:\s*(?:-|to\b|less than))+\s*${AMOUNT}${END}`, "i");
const FROM = new RegExp(String.raw`(?:over\s*${AMOUNT}${END}|${AMOUNT}\s*(?:and|&)?\s*(?:above|over))`, "i");
const BELOW = new RegExp(String.raw`(?:below|less than|up\s?to)\s*${AMOUNT}${END}`, "i");

function toNumber(digits: string, unit?: string): number {
  return Number(digits.replaceAll(",", "")) * (unit ? 1_000_000 : 1);
}

/** Splits the text of a bank, like "Mega Saver - 500,000 - 999,999.99", into name and balance. */
export function readTier(notes: string): { name: string; min: number; max: number } {
  const text = notes
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/tier ?\d+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  let min = 0;
  let max = Infinity;
  let start = text.length;

  const range = RANGE.exec(text);
  const from = range ? null : FROM.exec(text);
  const below = range || from ? null : BELOW.exec(text);
  if (range) {
    [min, max] = [toNumber(range[1], range[2]), toNumber(range[3], range[4])];
    start = range.index;
  } else if (from) {
    min = toNumber(from[1] ?? from[3], from[2] ?? from[4]);
    start = from.index;
  } else if (below) {
    max = toNumber(below[1], below[2]);
    start = below.index;
  }

  const name = text
    .slice(0, start)
    .replace(/,? up to [\d.]+%.*$/i, "")
    .replace(/\(\s*(deposits)?\s*$/i, "")
    .replace(/[\s\-(]+$/, "")
    .replace(/ - (n\/a|lkr)$/i, "")
    .trim();
  return { name: name || "Savings account", min, max };
}

const KINDS: [RegExp, Saver | null][] = [
  [/corporate|business|co-op|non.?.ndividual|samurdhi|employed abroad/i, null],
  [/minor|child|kid|junior|teen|\blama\b|kirikatiyo|kekulu|hapan|shilpa|sisu|isuru/i, "children"],
  [/senior|pension|sathkara|prabuddha|parinatha|aachara|adhistana/i, "seniors"],
  [/kantha|vanitha|sthree|araliya|women|anagi/i, "women"],
  [/youth|yauwana|\byes\b|\bzee\b|pixel/i, "youth"],
];

const PLAN = /planner|investment (plan|account)|certificate|call deposit|avurudu|niwasa/i;

export function toAccounts(rates: RawRate[]): Account[] {
  return rates
    .filter((rate) => rate.product === "savings")
    // Extra interest that only counts in months without a withdrawal
    .filter((rate) => !/reward/i.test(rate.notes ?? ""))
    .map((rate) => {
      const notes = rate.notes ?? "";
      const tier = readTier(notes);
      const kind = KINDS.find(([pattern]) => pattern.test(notes));
      const upTo = /up to ([\d.]+)\s*%/i.exec(notes);
      return {
        ...tier,
        bank: rate.bank,
        rate: rate.rate,
        min: Math.max(tier.min, rate.min ?? 0),
        who: kind ? kind[1] : "everyone",
        plan: PLAN.test(notes),
        upTo: upTo ? Number(upTo[1]) : null,
      };
    });
}

/** The best account of every bank for a balance, best bank first. */
export function rankAccounts(accounts: Account[], balance: number, who: Saver): Account[] {
  const best = new Map<string, Account>();
  for (const account of accounts) {
    if (account.plan || !account.rate) continue;
    if (account.who !== "everyone" && account.who !== who) continue;
    // Banks write "up to 49,999" or "up to 49,999.99", so the step ends at the next full rupee
    if (balance < account.min || balance >= Math.floor(account.max) + 1) continue;
    const known = best.get(account.bank);
    if (!known || account.rate > known.rate) best.set(account.bank, account);
  }
  return [...best.values()].sort((a, b) => b.rate - a.rate || a.bank.localeCompare(b.bank));
}

/** All plans, best first. Every plan is listed once for each of its rates. */
export function listPlans(accounts: Account[]): Account[] {
  return accounts.filter((account) => account.plan && account.who && account.rate).sort((a, b) => b.rate - a.rate);
}
