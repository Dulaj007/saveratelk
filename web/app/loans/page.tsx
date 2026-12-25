import type { Metadata } from "next";
import { Loans } from "@/components/loans/Loans";
import { Freshness } from "@/components/site/Freshness";
import { Page } from "@/components/site/Page";
import { getData, withoutStale } from "@/lib/data";
import { LOANS } from "@/lib/loans";

export const metadata: Metadata = {
  title: "Loans and credit cards",
  description:
    "What does a loan cost every month in Sri Lanka? House, personal, vehicle, education and gold loans and credit cards, bank by bank.",
  alternates: { canonical: "/loans" },
};

export const revalidate = 3600;

export default async function LoansPage() {
  const data = await getData();
  const kinds = new Set<string>(LOANS.map((loan) => loan.key));

  return (
    <Page note="orange">
      <div className="wrap pt-8 pb-9 sm:pt-12">
        <h1 className="engraved text-balance max-w-[18ch] text-[clamp(2.5rem,5.4vw,4.25rem)]">What a loan costs every month</h1>
        <div className="mt-4">
          <Freshness data={data} />
        </div>
      </div>
      <Loans rates={withoutStale(data).filter((rate) => kinds.has(rate.product))} banks={data.banks} />
    </Page>
  );
}
