/** The kinds of products in the `rates` table, see ../db/schema.sql. */
export const PRODUCTS = [
  "fd",
  "savings",
  "card",
  "housing_loan",
  "personal_loan",
  "leasing",
  "education_loan",
  "pawning",
  "overdraft",
] as const;

export type Product = (typeof PRODUCTS)[number];

/** One rate exactly as the bank published it. */
export interface RawRate {
  bank: string;
  product: Product;
  months: number | null;
  rate: number;
  /** Annual effective rate, if the bank publishes one. */
  effective: number | null;
  /** Smallest deposit in rupees. */
  min: number | null;
  payout: string | null;
  notes: string | null;
  source: string;
}

export interface Bank {
  code: string;
  name: string;
  website: string;
  ratesPage: string;
  /** When the rates of this bank were last read. Null if that never worked. */
  collected: string | null;
  /** The bank could not be read for a while. Its rates are shown, but not ranked. */
  stale: boolean;
}

/** The rate of a fixed deposit from a certain day on, until the next change. */
export interface HistoryPoint {
  bank: string;
  months: number;
  payout: string | null;
  day: string;
  rate: number;
}

export interface RateData {
  banks: Bank[];
  rates: RawRate[];
  history: HistoryPoint[];
  /** What all banks of the country paid on average for fixed deposits, from the Central Bank. */
  average: { value: number; period: string } | null;
  /** When the newest rates were read. */
  collected: string;
  /** How many days ago that was, when the page was built. */
  age: number;
  /** True without a database. The rates are then a snapshot from the repository. */
  sample: boolean;
}
