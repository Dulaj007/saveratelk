import type { Metadata } from "next";
import Link from "next/link";
import { Freshness } from "@/components/site/Freshness";
import { Page } from "@/components/site/Page";
import { Logo } from "@/components/ui/Logo";
import { shortName } from "@/lib/banks";
import { getData } from "@/lib/data";
import { rank, toDeposits } from "@/lib/deposits";
import { percent, shortDay, term } from "@/lib/format";
import { rankAccounts, toAccounts } from "@/lib/savings";

export const metadata: Metadata = {
  title: "All banks",
  description: "The deposit and savings rates of eleven banks in Sri Lanka in one table.",
  alternates: { canonical: "/banks" },
};

export const revalidate = 3600;

const TERMS = [3, 6, 12, 24, 36, 60];

export default async function BanksPage() {
  const data = await getData();
  const deposits = toDeposits(data.rates);
  const accounts = toAccounts(data.rates);

  const rows = data.banks.map((bank) => {
    const own = deposits.filter((deposit) => deposit.bank === bank.code);
    return {
      bank,
      rates: [
        ...TERMS.map((months) => rank(own, { amount: 1_000_000, months, payout: "end", senior: false })[0]?.rate),
        rankAccounts(accounts.filter((account) => account.bank === bank.code), 100_000, "everyone")[0]?.rate,
      ],
    };
  });
  const best = rows[0].rates.map((_, column) =>
    Math.max(...rows.filter((row) => !row.bank.stale).map((row) => row.rates[column] ?? 0)),
  );

  return (
    <Page note="purple">
      <div className="wrap pt-8 pb-9 sm:pt-12">
        <h1 className="engraved text-balance max-w-[18ch] text-[clamp(2.5rem,5.4vw,4.25rem)]">All banks on one page</h1>
        <p className="mt-4 max-w-prose text-soft">
          Fixed deposits with the interest at the end, and the best savings account for 100,000 rupees. The best rate of each
          column is marked.
        </p>
        <div className="mt-2">
          <Freshness data={data} />
        </div>
      </div>

      <div className="wrap overflow-x-auto pb-2">
        <table className="rates min-w-[50rem]">
          <thead>
            <tr>
              <th scope="col">Bank</th>
              {TERMS.map((months) => (
                <th key={months} scope="col">
                  {term(months)}
                </th>
              ))}
              <th scope="col">Savings</th>
              <th scope="col">Read on</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ bank, rates }) => (
              <tr key={bank.code}>
                <td>
                  <Link href={`/bank/${bank.code}`} className="flex items-center gap-4 py-1 font-medium hover:text-ink">
                    <Logo bank={bank.code} />
                    {shortName(bank.code, bank.name)}
                  </Link>
                </td>
                {rates.map((rate, column) => (
                  <td key={column}>
                    {rate === undefined ? (
                      <span className="text-soft">none</span>
                    ) : rate === best[column] && !bank.stale ? (
                      <span className="iris rounded-sm px-2 py-1 font-semibold text-ink ring-1 ring-ink/30">{percent(rate)}</span>
                    ) : (
                      <span className={`px-2 ${bank.stale ? "text-soft" : ""}`}>{percent(rate)}</span>
                    )}
                  </td>
                ))}
                <td className="text-sm whitespace-nowrap text-soft">{bank.collected ? shortDay(bank.collected) : "never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
