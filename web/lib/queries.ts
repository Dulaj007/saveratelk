import type { HistoryPoint, RateData, RawRate } from "./types";

/** Anything that runs SQL: the connection pool, or the small test database. */
export type Run = (sql: string) => Promise<{ rows: unknown[] }>;

/** A bank counts as stale if it was read this many days before the newest one. */
const STALE_DAYS = 7;

const DAY = 86_400_000;

/**
 * The last run of every bank that found something. Only the rates of this run are current: a
 * product the bank has removed since then is not in it and so disappears from the site.
 */
const LAST_RUNS = `
  SELECT DISTINCT ON (bank_id) bank_id, started_at, finished_at
  FROM scrape_runs
  WHERE status = 'ok' AND records_found > 0 AND bank_id IS NOT NULL
  ORDER BY bank_id, finished_at DESC`;

const BANKS = `
  SELECT b.code, b.name, b.website_url AS website, b.rates_page_url AS "ratesPage", l.finished_at AS collected
  FROM banks b
  LEFT JOIN (${LAST_RUNS}) l ON l.bank_id = b.id
  WHERE b.is_active
  ORDER BY b.name`;

/** Old readings of cards can be per month. No card has a yearly rate this low, so they are easy to tell apart. */
const HIGHEST_MONTHLY_CARD_RATE = 6;

const RATES = `
  SELECT DISTINCT b.code AS bank, r.product_type AS product, r.tenure_months AS months,
    (CASE WHEN r.product_type = 'card' AND r.interest_rate < ${HIGHEST_MONTHLY_CARD_RATE}
      THEN r.interest_rate * 12 ELSE r.interest_rate END)::float8 AS rate, r.annual_effective_rate::float8 AS effective,
    r.min_deposit::float8 AS min, r.interest_payment AS payout, r.notes, r.source_url AS source
  FROM rates r
  JOIN (${LAST_RUNS}) l ON l.bank_id = r.bank_id AND r.scraped_at BETWEEN l.started_at AND l.finished_at
  JOIN banks b ON b.id = r.bank_id
  WHERE b.is_active
  ORDER BY bank, product, months, rate`;

/**
 * Fixed deposits since the beginning. There is one row for each bank, term and day, most of them
 * the same as the day before, so only the days with a new rate leave the database.
 */
const HISTORY = `
  WITH days AS (
    SELECT bank_id, tenure_months, interest_payment,
      (scraped_at AT TIME ZONE 'Asia/Colombo')::date AS day, MAX(interest_rate) AS rate
    FROM rates
    WHERE product_type = 'fd' AND notes IS NULL AND tenure_months IS NOT NULL
    GROUP BY 1, 2, 3, 4
  ), steps AS (
    SELECT *, LAG(rate) OVER (PARTITION BY bank_id, tenure_months, interest_payment ORDER BY day) AS before
    FROM days
  )
  SELECT b.code AS bank, s.tenure_months AS months, s.interest_payment AS payout,
    to_char(s.day, 'YYYY-MM-DD') AS day, s.rate::float8 AS rate
  FROM steps s
  JOIN banks b ON b.id = s.bank_id
  WHERE b.is_active AND s.before IS DISTINCT FROM s.rate
  ORDER BY s.day, bank, months`;

const AVERAGE = `
  SELECT value::float8 AS value, period
  FROM cbsl_benchmarks
  WHERE indicator = 'awfdr' AND period IS NOT NULL
  ORDER BY to_date(period, 'FMMonth YYYY') DESC, scraped_at DESC
  LIMIT 1`;

interface BankRow {
  code: string;
  name: string;
  website: string;
  ratesPage: string;
  collected: Date | string | null;
}

/** Everything the site shows, in four queries. */
export async function readAll(run: Run): Promise<RateData> {
  const [banks, rates, history, average] = await Promise.all([BANKS, RATES, HISTORY, AVERAGE].map(run));
  const rows = (banks.rows as BankRow[]).map((bank) => ({
    ...bank,
    collected: bank.collected && new Date(bank.collected).toISOString(),
  }));
  return {
    ...withAge(rows),
    rates: rates.rows as RawRate[],
    history: history.rows as HistoryPoint[],
    average: (average.rows[0] as RateData["average"]) ?? null,
    sample: false,
  };
}

/** Marks banks that are much older than the rest. */
export function withAge<T extends { collected: string | null }>(
  banks: T[],
): { banks: (T & { stale: boolean })[]; collected: string; age: number } {
  const newest = banks.reduce((latest, bank) => (bank.collected && bank.collected > latest ? bank.collected : latest), "");
  const oldest = Date.parse(newest) - STALE_DAYS * DAY;
  return {
    banks: banks.map((bank) => ({ ...bank, stale: !bank.collected || Date.parse(bank.collected) < oldest })),
    collected: newest,
    age: (Date.now() - Date.parse(newest)) / DAY,
  };
}
