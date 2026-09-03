import { describe, expect, it } from "vitest";
import { addMonths, amountInWords, day, term } from "@/lib/format";
import { instalment, insuredParts, interest, yearly } from "@/lib/interest";

describe("interest", () => {
  it("is simple interest for the whole term", () => {
    expect(interest(100_000, 10, 12)).toBe(10_000);
    expect(interest(1_000_000, 9.75, 6)).toBe(48_750);
    // HNB, 5 years at 13 %: 65,000 for every 100,000, not the 84,000 compound interest would give
    expect(interest(100_000, 13, 60)).toBe(65_000);
  });

  it("gives the same effective rate as the banks", () => {
    expect(yearly(13, 60, true)).toBeCloseTo(10.53, 2);
    expect(yearly(12, 48, true)).toBeCloseTo(10.3, 1);
    expect(yearly(11, 24, true)).toBeCloseTo(10.45, 2);
  });

  it("does not change rates up to a year or with regular payouts", () => {
    expect(yearly(9.75, 6, true)).toBe(9.75);
    expect(yearly(9.55, 60, false)).toBe(9.55);
  });
});

describe("loans", () => {
  it("has equal instalments that pay back the loan", () => {
    const monthly = instalment(1_000_000, 15, 36);
    expect(monthly).toBeCloseTo(34_665, 0);
    let left = 1_000_000;
    for (let month = 0; month < 36; month++) left += left * (0.15 / 12) - monthly;
    expect(left).toBeCloseTo(0, 4);
    expect(instalment(1200, 0, 12)).toBe(100);
  });
});

describe("insured parts", () => {
  it("fills one bank after the other", () => {
    expect(insuredParts(1_100_000)).toEqual([1_100_000]);
    expect(insuredParts(2_500_000)).toEqual([1_100_000, 1_100_000, 300_000]);
  });
});

describe("text", () => {
  it("names terms and amounts", () => {
    expect([1, 7, 12, 18, 24, 120].map(term)).toEqual(["1 month", "7 months", "1 year", "18 months", "2 years", "10 years"]);
    expect([50_000, 1_000_000, 2_750_000].map(amountInWords)).toEqual(["50,000", "1 million", "2.75 million"]);
  });

  it("uses the day of Sri Lanka", () => {
    expect(day("2026-12-24T23:45:00Z")).toBe("25 December 2026");
  });

  it("stays in the month when a day does not exist", () => {
    expect(addMonths(new Date(2027, 0, 31), 1).getDate()).toBe(28);
    expect(addMonths(new Date(2026, 10, 30), 3).getMonth()).toBe(1);
  });
});
