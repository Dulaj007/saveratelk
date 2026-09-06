import type { Metadata } from "next";
import { Changes } from "@/components/deposits/Changes";
import { Deposits } from "@/components/deposits/Deposits";
import { Freshness } from "@/components/site/Freshness";
import { Page } from "@/components/site/Page";
import { Questions } from "@/components/site/Questions";
import { shortName } from "@/lib/banks";
import { latestChanges } from "@/lib/changes";
import { getData, withoutStale } from "@/lib/data";
import { bestByTerm, toDeposits } from "@/lib/deposits";
import { percent, rupees, term } from "@/lib/format";
import { INSURED, interest, TAX_FREE_INCOME, yearly } from "@/lib/interest";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { description: SITE.description, alternates: { canonical: "/" } };

/** The pages are renewed every hour, the rates change once a day. */
export const revalidate = 3600;

export default async function HomePage() {
  const data = await getData();
  const rates = data.rates.filter((rate) => rate.product === "fd");
  const terms = bestByTerm(toDeposits(withoutStale(data)), {
    amount: 1_000_000,
    payout: "end",
    senior: false,
  });

  // Lets search engines show the best offers
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Best fixed deposit rates in Sri Lanka",
    itemListElement: terms.map(({ months, offers }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "DepositAccount",
        name: `Fixed deposit for ${term(months)}`,
        provider: { "@type": "BankOrCreditUnion", name: shortName(offers[0].bank) },
        interestRate: offers[0].rate,
        url: `${SITE.url}/?months=${months}`,
      },
    })),
  };

  return (
    <Page note="green">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
      <div className="wrap pt-8 pb-9 sm:pt-12">
        <h1 className="engraved text-balance max-w-[16ch] text-[clamp(2.5rem,5.4vw,4.25rem)]">See what your savings can earn</h1>
        <div className="mt-4">
          <Freshness data={data} />
        </div>
      </div>

      <Deposits rates={rates} banks={data.banks} average={data.average} start={data.collected} />

      <section className="wrap mt-20">
        <h2 className="engraved text-3xl">Rates that changed lately</h2>
        <p className="mt-2 mb-6 max-w-prose text-soft">With the day on which this site saw the new rate for the first time.</p>
        <Changes changes={latestChanges(data.history)} />
      </section>

      <section className="wrap mt-20 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,23rem)_1fr]">
        <h2 className="engraved text-3xl">Good to know</h2>
        <Questions
          items={[
            {
              title: "Why is 13 % for 5 years not 13 % a year?",
              answer: (
                <>
                  The bank pays it once, after 5 years, and adds no interest to your interest in between. {rupees(100_000)}{" "}
                  become {rupees(100_000 + interest(100_000, 13, 60))}. With interest added every year,{" "}
                  {percent(yearly(13, 60, true))} % would give the same. The solid columns in the chart show this number, so
                  short and long terms can be compared.
                </>
              ),
            },
            {
              title: "How much tax do I pay on interest?",
              answer: (
                <>
                  The bank keeps 10 % of the interest and sends it to the Inland Revenue Department. If your whole income is
                  below {rupees(TAX_FREE_INCOME)} a year, you can hand in a self declaration and get everything paid out.{" "}
                  <a
                    className="link"
                    href="https://assets.kpmg.com/content/dam/kpmg/lk/pdf/kpmg-tax-news/2025/april-2025/Tax-Flash-News-Circulars-Issued-by-the-Department-of-Inland-Revenue.pdf"
                  >
                    More about the circulars
                  </a>
                </>
              ),
            },
            {
              title: "What happens to my money if a bank fails?",
              answer: (
                <>
                  The deposit insurance of the Central Bank pays back up to {rupees(INSURED)} for each person and bank,
                  interest included.{" "}
                  <a className="link" href="https://www.cbsl.gov.lk/en/faq/deposit-insurance">
                    Questions and answers of the Central Bank
                  </a>
                </>
              ),
            },
            {
              title: "Can I take the money out early?",
              answer:
                "Mostly yes, but the bank then pays a much lower rate for the time it had the money. Ask for the rule before you sign, it is different in every bank.",
            },
          ]}
        />
      </section>
    </Page>
  );
}
