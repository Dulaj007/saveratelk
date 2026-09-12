import type { NextRequest } from "next/server";
import { getData } from "@/lib/data";
import type { RawRate } from "@/lib/types";

const COLUMNS = ["bank", "product", "months", "rate", "effective", "min", "payout", "notes", "source"] as const;

/** Quotes a value for CSV. A leading = + - or @ would run as a formula in a spreadsheet. */
function cell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const text = /^[=+\-@\t]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * GET /api/rates?bank=hnb&product=fd&format=csv
 * All current rates as the banks publish them. Every parameter is optional.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const search = request.nextUrl.searchParams;
  const [bank, product, format] = ["bank", "product", "format"].map((name) => search.get(name));
  const data = await getData();
  const collected = new Map(data.banks.map((entry) => [entry.code, entry.collected]));
  const rates = data.rates
    .filter((rate) => (!bank || rate.bank === bank) && (!product || rate.product === product))
    .map((rate) => ({ ...rate, collected: collected.get(rate.bank) ?? null }));

  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
  };
  if (format === "csv") {
    const columns = [...COLUMNS, "collected"] as (keyof RawRate | "collected")[];
    const lines = rates.map((rate) => columns.map((column) => cell((rate as Record<string, string | number | null>)[column])).join(","));
    return new Response(`\uFEFF${[columns.join(","), ...lines].join("\r\n")}\r\n`, {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="saveratelk-${data.collected.slice(0, 10)}.csv"`,
      },
    });
  }
  return Response.json({ collected: data.collected, sample: data.sample, count: rates.length, rates }, { headers });
}
