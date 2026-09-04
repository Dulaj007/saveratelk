import { describe, expect, it } from "vitest";
import { listBanks } from "@/lib/banks";
import { latestChanges } from "@/lib/changes";
import { bestByTerm, betterNearby, rank, toDeposits } from "@/lib/deposits";
import { rankLoans } from "@/lib/loans";
import { listPlans, rankAccounts, readTier, toAccounts } from "@/lib/savings";
import type { RawRate } from "@/lib/types";

function rate(bank: string, product: RawRate["product"], value: number, more: Partial<RawRate> = {}): RawRate {
  const empty = { months: null, effective: null, min: null, payout: null, notes: null, source: "https://example.com" };
  return { ...empty, bank, product, rate: value, ...more };
}

describe("fixed deposits", () => {
  const deposits = toDeposits([
    rate("hnb", "fd", 10, { months: 12, payout: "at-maturity" }),
    rate("hnb", "fd", 10.5, { months: 12, payout: "at-maturity", notes: "Senior Citizens rate" }),
    rate("hnb", "fd", 9.55, { months: 12, payout: "monthly" }),
    rate("boc", "fd", 8, { months: 12, payout: "at-maturity" }),
    rate("seylan", "fd", 10, { months: 12, payout: "at-maturity" }),
    rate("nsb", "fd", 11, { months: 12, payout: "at-maturity", min: 1_000_000 }),
    rate("sampath", "fd", 10.5, { months: 13, payout: "at-maturity" }),
    rate("boc", "fd", 7.75, { months: 6 }),
  ]);
  const wish = { amount: 100_000, months: 12, payout: "end", senior: false } as const;

  it("has the best offer of each bank first", () => {
    expect(rank(deposits, wish).map((d) => [d.bank, d.rate])).toEqual([["hnb", 10], ["seylan", 10], ["boc", 8]]);
  });

  it("knows who can have an offer", () => {
    expect(rank(deposits, { ...wish, senior: true })[0].rate).toBe(10.5);
    expect(rank(deposits, { ...wish, amount: 1_000_000 })[0].bank).toBe("nsb");
    expect(rank(deposits, { ...wish, payout: "month" }).map((d) => d.bank)).toEqual(["hnb"]);
  });

  it("finds all banks with the best rate of a term", () => {
    const terms = bestByTerm(deposits, wish);
    expect(terms.map((t) => t.months)).toEqual([6, 12, 13]);
    expect(terms[1].offers).toHaveLength(2);
  });

  it("points to a better term close by", () => {
    const terms = bestByTerm(deposits, wish);
    expect(betterNearby(terms, 12).map((t) => t.months)).toEqual([13]);
    expect(betterNearby(terms, 13)).toEqual([]);
    expect(betterNearby(terms, 99)).toEqual([]);
  });
});

describe("savings accounts", () => {
  it.each([
    ["Capital Savings Account LKR 50,000 to LKR 99,999", "Capital Savings Account", 50_000, 99_999],
    ["HNB Savings + - 1,000,000 and above", "HNB Savings +", 1_000_000, Infinity],
    ["E-Saver + - Rs. 500,000.00 to Rs. 4,999,999.99", "E-Saver +", 500_000, 4_999_999.99],
    ["HNB Youth - up to LKR 9,999", "HNB Youth", 0, 9_999],
    ["Easy Saver - Tier 1– 0-2,499.99", "Easy Saver", 0, 2_499.99],
    ["Big Saver Plus - Tier 3 1 Million and above", "Big Saver Plus", 1_000_000, Infinity],
    ["Isuru Udana (Deposits upto Rs. 500,000/- )", "Isuru Udana", 0, 500_000],
    ["Isuru Udana(over Rs. 500,000/-)", "Isuru Udana", 500_000, Infinity],
    ["Rs.50,000/= to Rs.499,999/=", "Savings account", 50_000, 499_999],
    ["25,000- to less than 100,000/-", "Savings account", 25_000, 100_000],
    ["Happy Savings, up to 6%", "Happy Savings", 0, Infinity],
    ["18 + Youth Savings Account Scheme", "18 + Youth Savings Account Scheme", 0, Infinity],
    ["Saving Planner - Individual - 2-5 Years", "Saving Planner - Individual - 2-5 Years", 0, Infinity],
  ])("reads %s", (notes, name, min, max) => {
    expect(readTier(notes)).toEqual({ name, min, max });
  });

  const accounts = toAccounts([
    rate("dfcc", "savings", 3.5, { notes: "50,000.00 – 499,999" }),
    rate("dfcc", "savings", 4.5, { notes: "500,000 – 999,999" }),
    rate("hnb", "savings", 4, { notes: "Singithi Kirikatiyo Account" }),
    rate("hnb", "savings", 2, { notes: "Ordinary Savings Account" }),
    rate("ndb", "savings", 6.5, { notes: "Privilege Junior Savings - Tier 3 Reward Interest" }),
    rate("ndb", "savings", 8.5, { notes: "Saving Planner - Minor - 2-5 Years" }),
    rate("nationstrust", "savings", 7.5, { notes: "Corporate Money Market Savings - 0 and above" }),
  ]);

  it("compares the step that fits the balance", () => {
    expect(rankAccounts(accounts, 499_999.5, "everyone")[0]).toMatchObject({ bank: "dfcc", rate: 3.5 });
    expect(rankAccounts(accounts, 500_000, "everyone")[0]).toMatchObject({ bank: "dfcc", rate: 4.5 });
  });

  it("shows children's accounts only for children", () => {
    expect(rankAccounts(accounts, 1_000, "everyone").map((a) => a.rate)).toEqual([2]);
    expect(rankAccounts(accounts, 1_000, "children").map((a) => a.rate)).toEqual([4]);
  });

  it("keeps plans apart", () => {
    expect(listPlans(accounts).map((plan) => plan.bank)).toEqual(["ndb"]);
  });
});

describe("loans", () => {
  const rates = [
    rate("hnb", "housing_loan", 14, { months: 60, notes: "4 to 5 Years, salary to HNB" }),
    rate("hnb", "housing_loan", 15.5, { months: 60, notes: "4 to 5 Years, other customers" }),
    rate("hnb", "housing_loan", 15.5, { months: 120, notes: "8 to 10 Years, salary to HNB" }),
    rate("boc", "housing_loan", 14, { months: 120, notes: "BOC Housing Loan: Up to 10 years" }),
    rate("boc", "housing_loan", 15.5, { notes: "BOC Housing Loan: Above 15 years" }),
    rate("peoples", "housing_loan", 13.5, { notes: "up to 15.5%" }),
  ];

  it("takes the rates of the term that fits", () => {
    expect(rankLoans(rates, "housing_loan", 60, 1_000_000)).toEqual({
      exact: [
        { bank: "boc", low: 14, high: 14, condition: "BOC Housing Loan" },
        { bank: "hnb", low: 14, high: 15.5, condition: "Salary to HNB" },
      ],
      starting: [{ bank: "peoples", low: 13.5, high: 15.5, condition: null }],
    });
  });

  it("respects the size of the loan", () => {
    const sizes = [
      rate("boc", "housing_loan", 13, { months: 120, notes: "Aggregate Housing Loan amount up to Rs. 5.0 Mn: Up to 10 years" }),
      rate("boc", "housing_loan", 13.5, { months: 120, notes: "Aggregate Housing Loan amount from Rs. 5.0 Mn up to Rs. 7.5 Mn: Up to 10 years" }),
      rate("boc", "housing_loan", 14, { months: 120, notes: "BOC Housing Loan: Up to 10 years" }),
    ];
    const lowest = (amount: number) => rankLoans(sizes, "housing_loan", 120, amount).exact[0];
    expect([4_000_000, 6_000_000, 20_000_000].map((amount) => lowest(amount).low)).toEqual([13, 13.5, 14]);
    expect(lowest(6_000_000).condition).toBe("Loan of Rs. 5.0 Mn to Rs. 7.5 Mn");
  });

  it("does not use the rate for the best customers for long terms", () => {
    const seylan = rate("seylan", "housing_loan", 12.5, { notes: "From 12.5% at 01 Year tenure (best-case category)" });
    const list = rankLoans([...rates, seylan], "housing_loan", 60, 1_000_000);
    expect(list.starting.map((offer) => offer.bank)).toEqual(["peoples", "seylan"]);
    expect(rankLoans([seylan], "housing_loan", 12, 1_000_000).exact).toHaveLength(1);
  });

  it("uses open ended rates for long terms", () => {
    expect(rankLoans(rates, "housing_loan", 240, 1_000_000).exact.map((offer) => [offer.bank, offer.low])).toEqual([["boc", 15.5]]);
  });

  it.each([
    ["Platinum (For loans obtained by employees who earn a monthly salary above Rs.200,000/- or by professionals)", "Platinum (salary above Rs 200,000)"],
    ["All pawning facilities below Rs. 1 Mn", "All pawning facilities below Rs. 1 Mn"],
    ["Aggregate Housing Loan amount up to Rs. 5.0 Mn: Up to 10 years", "Loan up to Rs. 5.0 Mn"],
    ["Home Loans (Variable interest rate); up to 14.50%", "Variable rate"],
    ["28% p.a. / 2.3% monthly", null],
    ["-Up to 3 Years", null],
  ])("shortens the condition %s", (notes, condition) => {
    expect(rankLoans([rate("boc", "pawning", 14, { notes })], "pawning", null, 1_000_000).exact[0].condition).toBe(condition);
  });
});

describe("changes", () => {
  it("lists only real changes, newest first", () => {
    const point = { bank: "hnb", months: 12, payout: "at-maturity" };
    const history = [
      { ...point, day: "2026-07-24", rate: 10 },
      { ...point, day: "2026-06-19", rate: 9.5 },
      { ...point, day: "2026-08-01", rate: 9.75 },
      { ...point, payout: "monthly", day: "2026-08-02", rate: 9 },
    ];
    expect(latestChanges(history)).toEqual([
      { bank: "hnb", months: 12, day: "2026-08-01", from: 10, to: 9.75 },
      { bank: "hnb", months: 12, day: "2026-07-24", from: 9.5, to: 10 },
    ]);
  });
});

describe("bank names", () => {
  it("shortens long lists", () => {
    expect(listBanks(["hnb"])).toBe("HNB");
    expect(listBanks(["hnb", "seylan"])).toBe("HNB and Seylan Bank");
    expect(listBanks(["hnb", "seylan", "ndb", "dfcc"])).toBe("HNB, Seylan Bank and 2 more");
  });
});
