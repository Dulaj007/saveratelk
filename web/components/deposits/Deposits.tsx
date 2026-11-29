"use client";

import { useMemo } from "react";
import { Note, Value } from "@/components/note/Note";
import { Amount } from "@/components/ui/Amount";
import { Choice } from "@/components/ui/Choice";
import { Logo } from "@/components/ui/Logo";
import { Switch } from "@/components/ui/Switch";
import { listBanks, shortName } from "@/lib/banks";
import { bestByTerm, betterNearby, rank, toDeposits, type Payout, type TermBest } from "@/lib/deposits";
import { addMonths, day, percent, rupees, term } from "@/lib/format";
import { INSURED, insuredParts, interest, TAX_ON_INTEREST } from "@/lib/interest";
import type { Bank, RateData, RawRate } from "@/lib/types";
import { useTween } from "@/lib/useTween";
import { useWish } from "@/lib/useWish";
import { Ranking } from "./Ranking";
import { TermChart } from "./TermChart";

const DEFAULTS = { amount: 1_000_000, months: 12, pay: "end", senior: false, tax: false };
const PRESETS = [100_000, 500_000, 1_000_000, 5_000_000];

interface Props {
  rates: RawRate[];
  banks: Bank[];
  average: RateData["average"];
  /** The day the rates were read, deposits start then. */
  start: string;
}

export function Deposits({ rates, banks, average, start }: Props) {
  const [wish, change] = useWish(DEFAULTS);
  const payout: Payout = wish.pay === "month" ? "month" : "end";

  const { deposits, fresh } = useMemo(() => {
    const stale = new Set(banks.filter((bank) => bank.stale).map((bank) => bank.code));
    const all = toDeposits(rates);
    return { deposits: all, fresh: all.filter((deposit) => !stale.has(deposit.bank)) };
  }, [rates, banks]);

  const search = { amount: wish.amount, payout, senior: wish.senior };
  const terms = bestByTerm(fresh, search);
  // Not every term exists for every payout, so take the closest one
  const months = terms.length
    ? terms.reduce((a, b) => (Math.abs(b.months - wish.months) < Math.abs(a.months - wish.months) ? b : a)).months
    : wish.months;
  const ranking = rank(fresh, { ...search, months });
  const winners = ranking.filter((offer) => offer.rate === ranking[0].rate);
  const best = ranking[0];
  const better = betterNearby(terms, months);
  const keep = wish.tax ? 1 - TAX_ON_INTEREST : 1;

  const total = best ? interest(wish.amount, best.rate, months) * keep : 0;
  const shown = useTween(payout === "month" ? total / months : total);
  const end = addMonths(new Date(start), months);

  return (
    <>
      <div className="wrap grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,23rem)_1fr] lg:grid-rows-[auto_1fr]">
        <Amount label="I want to put away" value={wish.amount} presets={PRESETS} onChange={(amount) => change({ amount })} />
        <div className="order-1 space-y-7 lg:order-none lg:col-start-1">
          <Choice
            label="The interest should come"
            options={[
              { value: "end", label: "At the end" },
              { value: "month", label: "Every month" },
            ]}
            value={payout}
            onChange={(pay) => change({ pay })}
          />
          <div className="space-y-2">
            <Switch label="I am 60 or older" checked={wish.senior} onChange={(senior) => change({ senior })} />
            <Switch label="Take off the 10 % tax" checked={wish.tax} onChange={(tax) => change({ tax })} />
          </div>
        </div>

        {best && (
          <Note
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
            title={
              <>
                {rupees(wish.amount)} for {term(months)}
              </>
            }
            petals={Math.max(5, Math.round(best.rate))}
            print={ranking.map((offer) => `${shortName(offer.bank)} ${percent(offer.rate)}`).join(" · ")}
            seal={
              <>
                <span className="engraved text-4xl sm:text-5xl">{percent(best.rate)}</span>
                <span className="mt-1 text-sm font-medium">% a year</span>
              </>
            }
          >
            <p className="text-lg text-ink">{payout === "month" ? "You get every month" : "You earn"}</p>
            <Value>{rupees(shown)}</Value>
            <p className="mt-4 leading-relaxed text-pretty sm:text-[1.0625rem] text-text">
              at {listBanks(winners.map((offer) => offer.bank))}
              <br />
              {payout === "month" ? (
                <>and {rupees(wish.amount)} back on {day(end)}</>
              ) : (
                <>
                  {rupees(wish.amount + total)} back on {day(end)}
                </>
              )}
            </p>
          </Note>
        )}
      </div>

      <section className="wrap mt-14">
        <h2 className="engraved text-3xl">For how long?</h2>
        <p className="mt-2 mb-4 max-w-prose text-soft">
          Every column is the best rate for one term. Tap one to see it on the note.
        </p>
        <TermChart
          terms={terms}
          months={months}
          special={better.map((entry) => entry.months)}
          onChange={(value) => change({ months: value })}
        />
      </section>

      {better.length > 0 && (
        <section className="wrap mt-10">
          <h2 className="text-lg font-semibold">A slightly different term pays more</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {better.map((entry) => (
              <Better key={entry.months} entry={entry} amount={wish.amount} than={months} onChoose={() => change({ months: entry.months })} />
            ))}
          </ul>
        </section>
      )}

      <section className="wrap mt-16">
        <h2 className="engraved text-3xl">
          {term(months)[0].toUpperCase() + term(months).slice(1)}, bank by bank
        </h2>
        <p className="mt-2 mb-6 max-w-prose text-soft">
          Interest {payout === "month" ? "every month" : "for the whole term"}
          {wish.tax ? " after 10 % tax" : " before tax"}.
          {average &&
            ` All deposits in the country earned ${percent(average.value)} % on average in ${average.period}, says the Central Bank.`}
        </p>
        <Ranking ranking={ranking} deposits={deposits} banks={banks} wish={{ ...search, months }} keep={keep} />
      </section>

      {wish.amount > INSURED && best && (
        <Split amount={wish.amount} banks={ranking.map((offer) => ({ code: offer.bank, rate: offer.rate }))} />
      )}
    </>
  );
}

interface BetterProps {
  entry: TermBest;
  amount: number;
  /** The chosen term. */
  than: number;
  onChoose: () => void;
}

function Better({ entry, amount, than, onChoose }: BetterProps) {
  const offer = entry.offers[0];
  const difference = Math.abs(entry.months - than);
  return (
    <li>
      <button
        type="button"
        onClick={onChoose}
        className="iris flex w-full cursor-pointer items-center gap-4 rounded-sm p-4 text-left ring-1 ring-ink/20 transition-shadow hover:ring-ink"
      >
        <Logo bank={offer.bank} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">
            {percent(offer.rate)} % for {term(entry.months)}
          </span>
          <span className="block text-sm">
            {listBanks(entry.offers.map(({ bank }) => bank), 1)}, {term(difference)} {entry.months > than ? "longer" : "shorter"}
          </span>
        </span>
        <span className="text-right text-sm">
          <span className="block font-semibold">{rupees(interest(amount, offer.rate, entry.months))}</span>
          interest
        </span>
      </button>
    </li>
  );
}

/** Big sums are only insured up to a limit in one bank, so this spreads them over the best banks. */
function Split({ amount, banks }: { amount: number; banks: { code: string; rate: number }[] }) {
  const parts = insuredParts(amount);
  const enough = parts.length <= banks.length;
  return (
    <section className="wrap mt-16">
      <div className="grid gap-x-12 gap-y-6 rounded-sm bg-slab p-6 text-white sm:p-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="engraved text-3xl">Not all of this is insured</h2>
          <p className="mt-3 max-w-prose text-white/85">
            If a bank fails, you get back {rupees(INSURED)} at most. The limit counts for each person and each bank, so more
            banks protect more money.
          </p>
        </div>
        {enough ? (
          <ol className="flex flex-col gap-1.5">
            {parts.map((part, i) => (
              <li key={banks[i].code} className="flex items-center gap-4 rounded-sm bg-white/10 p-2 pr-4">
                <Logo bank={banks[i].code} />
                <span className="flex-1">{shortName(banks[i].code)}</span>
                <span className="hidden text-white/75 sm:inline">{percent(banks[i].rate)} %</span>
                <span className="w-32 text-right font-semibold">{rupees(part)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="self-center text-lg">
            You would need {parts.length} banks to insure all of it. With the {banks.length} here, {rupees(banks.length * INSURED)}{" "}
            can be covered.
          </p>
        )}
      </div>
    </section>
  );
}
