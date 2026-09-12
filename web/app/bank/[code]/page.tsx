import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Steps } from "@/components/banks/Steps";
import { Page } from "@/components/site/Page";
import { Logo } from "@/components/ui/Logo";
import { shortName } from "@/lib/banks";
import { getData } from "@/lib/data";
import { toDeposits, type Deposit, type Payout } from "@/lib/deposits";
import { day, percent, rupees, term } from "@/lib/format";
import { LOANS, rankLoans } from "@/lib/loans";
import { toAccounts } from "@/lib/savings";

type Props = PageProps<"/bank/[code]">;

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getData()).banks.map(({ code }) => ({ code }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const bank = (await getData()).banks.find((entry) => entry.code === code);
  if (!bank) return {};
  return {
    title: `${bank.name} interest rates`,
    description: `All fixed deposit, savings and loan rates of ${bank.name}, and how they changed.`,
    alternates: { canonical: `/bank/${code}` },
  };
}

const PAYOUTS: [Payout, string][] = [
  ["end", "At the end"],
  ["year", "Every year"],
  ["half", "Every 6 months"],
  ["quarter", "Every 3 months"],
  ["month", "Every month"],
];

export default async function BankPage({ params }: Props) {
  const { code } = await params;
  const data = await getData();
  const bank = data.banks.find((entry) => entry.code === code);
  if (!bank) notFound();

  const rates = data.rates.filter((rate) => rate.bank === code);
  const deposits = toDeposits(rates);
  const normal = deposits.filter((deposit) => deposit.who === "everyone");
  const special = deposits.filter((deposit) => deposit.who !== "everyone");
  const payouts = PAYOUTS.filter(([payout]) => normal.some((deposit) => deposit.payout === payout));
  const history = data.history.filter((point) => point.bank === code && (!point.payout || point.payout === "at-maturity"));
  const first = data.history[0]?.day ?? data.collected;
  const accounts = toAccounts(rates);
  const loans = LOANS.map((loan) => ({ loan, rates: rates.filter((rate) => rate.product === loan.key) })).filter(
    (group) => group.rates.length,
  );

  // Special offers and offers for one app have the same term as the normal ones, so they get their own row
  const rows = [...new Map(normal.map((deposit) => [`${deposit.months} ${deposit.note ?? ""}`, deposit])).values()].sort(
    (a, b) => a.months - b.months || (a.note ?? "").localeCompare(b.note ?? ""),
  );

  return (
    <Page note="purple">
      <div className="iris relative overflow-hidden border-y border-ink/15">
        <div
          aria-hidden
          className="absolute top-1/2 right-[4%] hidden size-[30rem] -translate-y-1/2 bg-ink opacity-35 [mask:url(/pattern/rosette.svg)_center/contain_no-repeat] md:block"
        />
        <div className="wrap relative flex flex-wrap items-center gap-x-8 gap-y-5 py-10">
          <Logo bank={code} className="h-20 w-36" />
          <div className="flex-1">
            <h1 className="engraved text-balance max-w-[14ch] text-[clamp(2rem,4.5vw,3.5rem)] text-ink">{bank.name}</h1>
            <p className="mt-3">
              {bank.collected ? `Rates read on ${day(bank.collected)}` : "No rates yet"},{" "}
              <a className="link" href={bank.ratesPage} rel="noopener" target="_blank">
                see the page of the bank
              </a>
            </p>
          </div>
        </div>
      </div>

      {bank.stale && (
        <p className="wrap mt-6">
          <span className="block rounded-md bg-text px-4 py-3 text-white">
            The rates page of {shortName(code, bank.name)} could not be read lately. These are the last known rates, and they are
            not part of the comparisons.
          </span>
        </p>
      )}

      {rows.length > 0 && (
        <section className="wrap mt-14">
          <h2 className="engraved text-3xl">Fixed deposits</h2>
          <p className="mt-2 mb-4 text-soft">Percent a year, by the time the interest is paid.</p>
          <div className="overflow-x-auto">
            <table className="rates min-w-[44rem]">
              <thead>
                <tr>
                  <th scope="col">Term</th>
                  {payouts.map(([payout, label]) => (
                    <th key={payout} scope="col">
                      {label}
                    </th>
                  ))}
                  <th scope="col">Smallest deposit</th>
                  <th scope="col">Since {day(first)}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const points = row.note ? [] : history.filter((point) => point.months === row.months);
                  return (
                    <tr key={`${row.months}${row.note}`}>
                      <td>
                        {term(row.months)}
                        {row.note && <span className="block text-sm text-soft">{row.note}</span>}
                      </td>
                      {payouts.map(([payout]) => {
                        const offer = normal.find((d) => d.months === row.months && d.note === row.note && d.payout === payout);
                        return <td key={payout}>{offer && <Rate deposit={offer} />}</td>;
                      })}
                      <td className="whitespace-nowrap">{row.min ? rupees(row.min) : ""}</td>
                      <td className="text-sm text-soft">
                        {points.length > 1 ? <Steps points={points} from={first} to={data.collected} /> : points.length === 1 && "no change"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {special.length > 0 && (
            <>
              <h3 className="mt-8 mb-2 text-lg font-semibold">For some people only</h3>
              <ul className="max-w-xl">
                {special.map((deposit) => (
                  <li key={`${deposit.months}${deposit.payout}${deposit.who}`} className="flex justify-between border-t border-rule py-2.5">
                    <span>
                      {deposit.who === "seniors" ? "Seniors" : "Retirement benefits"}, {term(deposit.months)}, paid{" "}
                      {PAYOUTS.find(([payout]) => payout === deposit.payout)![1].toLowerCase()}
                    </span>
                    <span className="font-semibold">{percent(deposit.rate)} %</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="wrap mt-16 grid items-start gap-x-16 gap-y-16 lg:grid-cols-2">
        {accounts.length > 0 && (
          <section>
            <h2 className="engraved mb-4 text-3xl">Savings</h2>
            <ul>
              {accounts.map((account) => (
                <li key={`${account.name}${account.min}${account.rate}`} className="flex justify-between gap-6 border-t border-rule py-2.5">
                  <span>
                    {account.name}
                    {(account.min >= 1000 || account.max !== Infinity) && (
                      <span className="block text-sm text-soft">
                        {account.max === Infinity ? `from ${rupees(account.min)}` : `${rupees(account.min)} to ${rupees(account.max)}`}
                      </span>
                    )}
                  </span>
                  <span className="font-semibold whitespace-nowrap">
                    {percent(account.rate)}
                    {account.upTo && ` to ${percent(account.upTo)}`} %
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {loans.length > 0 && (
          <section>
            <h2 className="engraved mb-4 text-3xl">Loans and cards</h2>
            <ul>
              {loans.map(({ loan, rates: own }) => {
                const terms = [...new Set(own.map((rate) => rate.months))].sort((a, b) => (a ?? 0) - (b ?? 0));
                return terms.map((months) => {
                  const group = own.filter((rate) => rate.months === months).map((rate) => ({ ...rate, months: null }));
                  const offer = rankLoans(group, loan.key, null, null).exact[0];
                  if (!offer) return null;
                  return (
                    <li key={`${loan.key}${months}`} className="flex justify-between gap-6 border-t border-rule py-2.5">
                      <span>
                        {loan.label}
                        {months && `, up to ${term(months)}`}
                        {offer.condition && <span className="block text-sm text-soft">{offer.condition}</span>}
                      </span>
                      <span className="font-semibold whitespace-nowrap">
                        {percent(offer.low)}
                        {offer.high > offer.low && ` to ${percent(offer.high)}`} %
                      </span>
                    </li>
                  );
                });
              })}
            </ul>
          </section>
        )}
      </div>
    </Page>
  );
}

function Rate({ deposit }: { deposit: Deposit }) {
  return (
    <>
      <span className="font-semibold">{percent(deposit.rate)}</span>
      {deposit.rate - deposit.yearly > 0.01 && (
        <span className="block text-sm whitespace-nowrap text-soft">earns {percent(deposit.yearly)} a year</span>
      )}
    </>
  );
}
