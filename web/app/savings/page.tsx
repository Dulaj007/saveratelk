import type { Metadata } from "next";
import { Savings } from "@/components/savings/Savings";
import { Freshness } from "@/components/site/Freshness";
import { Page } from "@/components/site/Page";
import { getData, withoutStale } from "@/lib/data";
import { rank, toDeposits } from "@/lib/deposits";

export const metadata: Metadata = {
  title: "Savings accounts",
  description: "Which savings account in Sri Lanka pays the most for your balance? For adults, children, women and seniors.",
  alternates: { canonical: "/savings" },
};

export const revalidate = 3600;

export default async function SavingsPage() {
  const data = await getData();
  const rates = withoutStale(data);
  const deposit = rank(toDeposits(rates), { amount: 1_000_000, months: 12, payout: "end", senior: false })[0];

  return (
    <Page note="blue">
      <div className="wrap pt-8 pb-9 sm:pt-12">
        <h1 className="engraved text-balance max-w-[18ch] text-[clamp(2.5rem,5.4vw,4.25rem)]">Money you can take out any day</h1>
        <div className="mt-4">
          <Freshness data={data} />
        </div>
      </div>
      <Savings rates={rates.filter((rate) => rate.product === "savings")} banks={data.banks} deposit={deposit ?? null} />
    </Page>
  );
}
