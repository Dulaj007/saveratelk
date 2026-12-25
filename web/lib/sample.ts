import sample from "@/data/sample.json";
import { fullName } from "./banks";
import { withAge } from "./queries";
import type { Product, RateData } from "./types";

interface SampleRate {
  product_type: string;
  tenure_months?: number;
  interest_rate: number;
  annual_effective_rate?: number;
  min_deposit?: number;
  interest_payment?: string;
  notes?: string;
  source_url: string;
}

interface SampleFile {
  banks: Record<string, { collected: string; rates: SampleRate[] }>;
  history: { bank: string; tenure_months: number; interest_payment?: string; day: string; rate: number }[];
}

/** Rates from data/sample.json, written by ../scraper/export_sample.py. */
export function readSample(): RateData {
  const file = sample as SampleFile;
  const banks = Object.entries(file.banks).map(([code, bank]) => ({
    code,
    name: fullName(code),
    website: new URL(bank.rates[0].source_url).origin,
    ratesPage: bank.rates[0].source_url,
    collected: new Date(bank.collected).toISOString(),
  }));
  return {
    ...withAge(banks.sort((a, b) => a.name.localeCompare(b.name))),
    rates: Object.entries(file.banks).flatMap(([bank, { rates }]) =>
      rates.map((rate) => ({
        bank,
        product: rate.product_type as Product,
        months: rate.tenure_months ?? null,
        rate: rate.interest_rate,
        effective: rate.annual_effective_rate ?? null,
        min: rate.min_deposit ?? null,
        payout: rate.interest_payment ?? null,
        notes: rate.notes ?? null,
        source: rate.source_url,
      })),
    ),
    history: file.history.map((point) => ({
      bank: point.bank,
      months: point.tenure_months,
      payout: point.interest_payment ?? null,
      day: point.day,
      rate: point.rate,
    })),
    average: null,
    sample: true,
  };
}
