import "server-only";
import { cache } from "react";
import { Pool } from "pg";
import { readAll } from "./queries";
import { readSample } from "./sample";
import type { RateData, RawRate } from "./types";

let pool: Pool | undefined;

function connect(url: string): Pool {
  const local = ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
  return new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true }, max: 4 });
}

/**
 * All data of the site. The pages are built once and renewed every hour (see `revalidate` in
 * each page), so a visitor never waits for the database. If a renewal fails the error is thrown
 * on purpose: Next.js then keeps the last good page instead of storing an empty one.
 */
export const getData = cache(async (): Promise<RateData> => {
  const url = process.env.DATABASE_URL;
  if (!url) return readSample();
  pool ??= connect(url);
  const data = await readAll((sql) => pool!.query(sql));
  return data.rates.length ? data : readSample();
});

/** The rates of all banks that were read lately. Only these are compared with each other. */
export function withoutStale({ banks, rates }: RateData): RawRate[] {
  const stale = new Set(banks.filter((bank) => bank.stale).map((bank) => bank.code));
  return rates.filter((rate) => !stale.has(rate.bank));
}
