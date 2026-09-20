import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { readAll } from "@/lib/queries";
import { readSample } from "@/lib/sample";
import type { RateData } from "@/lib/types";

/** Runs the real schema in a small Postgres inside the test. */
describe("reading the database", () => {
  let data: RateData;

  beforeAll(async () => {
    const db = new PGlite();
    for (const file of ["schema.sql", "seed_banks.sql"]) await db.exec(readFileSync(`../db/${file}`, "utf8"));

    const run = (bank: string, day: string, found: number, rates: [number | null, number, string?][] = []) =>
      db.exec(`
        INSERT INTO scrape_runs (bank_id, status, records_found, started_at, finished_at)
          SELECT id, 'ok', ${found}, '${day} 00:00Z', '${day} 00:01Z' FROM banks WHERE code = '${bank}';
        ${rates
          .map(
            ([months, rate, notes]) => `
        INSERT INTO rates (bank_id, product_type, tenure_months, interest_rate, notes, source_url, scraped_at)
          SELECT id, 'fd', ${months}, ${rate}, ${notes ? `'${notes}'` : "NULL"}, 'https://example.com', '${day} 00:00:30Z'
          FROM banks WHERE code = '${bank}';`,
          )
          .join("")}`);

    await run("hnb", "2026-08-01", 3, [[12, 9.5], [7, 11], [12, 10, "Senior"]]);
    await run("hnb", "2026-08-02", 1, [[12, 9.5]]);
    await run("hnb", "2026-08-03", 1, [[12, 10]]);
    // The old scraper stored runs without a single rate as "ok"
    await run("hnb", "2026-08-04", 0);
    await run("boc", "2026-07-15", 1, [[12, 8]]);
    await run("commercial", "2026-07-20", 1);
    await db.exec(`
      INSERT INTO rates (bank_id, product_type, interest_rate, source_url, scraped_at)
        SELECT id, 'card', 2.33, 'https://example.com', '2026-07-20 00:00:30Z' FROM banks WHERE code = 'commercial';
      INSERT INTO cbsl_benchmarks (indicator, value, period, source_url, scraped_at) VALUES
        ('awfdr', 8.1, 'April 2026', 'https://example.com', '2026-06-01'),
        ('awfdr', 8.4, 'October 2026', 'https://example.com', '2026-10-01'),
        ('awdr', 7, 'November 2026', 'https://example.com', '2026-11-01')`);
    data = await readAll((sql) => db.query(sql));
  }, 60_000);

  it("turns old monthly card rates into yearly ones", () => {
    expect(data.rates.find((rate) => rate.product === "card")).toMatchObject({ bank: "commercial", rate: 27.96 });
  });

  it("only has the rates of the last run that found something", () => {
    expect(data.rates.filter((rate) => rate.product === "fd").map((rate) => [rate.bank, rate.months, rate.rate])).toEqual([["boc", 12, 8], ["hnb", 12, 10]]);
  });

  it("marks banks that were not read for a while", () => {
    expect(data.collected).toBe("2026-08-03T00:01:00.000Z");
    expect(data.banks.find((bank) => bank.code === "hnb")).toMatchObject({ stale: false, name: "Hatton National Bank" });
    expect(data.banks.find((bank) => bank.code === "boc")?.stale).toBe(true);
    expect(data.banks.find((bank) => bank.code === "dfcc")).toMatchObject({ collected: null, stale: true });
  });

  it("only reports the days on which a rate changed", () => {
    expect(data.history.filter((point) => point.bank === "hnb" && point.months === 12)).toEqual([
      { bank: "hnb", months: 12, payout: null, day: "2026-08-01", rate: 9.5 },
      { bank: "hnb", months: 12, payout: null, day: "2026-08-03", rate: 10 },
    ]);
  });

  it("uses the newest month of the Central Bank", () => {
    expect(data.average).toEqual({ value: 8.4, period: "October 2026" });
  });
});

describe("the sample", () => {
  it("has rates of every bank", () => {
    const sample = readSample();
    expect(sample.banks).toHaveLength(11);
    expect(sample.banks.filter((bank) => bank.stale).map((bank) => bank.code)).toEqual(["commercial", "panasia"]);
    expect(sample.rates.length).toBeGreaterThan(400);
    expect(sample.sample).toBe(true);
  });
});
