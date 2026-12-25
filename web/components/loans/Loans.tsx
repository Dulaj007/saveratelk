"use client";

import { Note, Value } from "@/components/note/Note";
import { Amount } from "@/components/ui/Amount";
import { Choice } from "@/components/ui/Choice";
import { LeftOut } from "@/components/ui/LeftOut";
import { Row } from "@/components/ui/Row";
import { shortName } from "@/lib/banks";
import { percent, rupees, term } from "@/lib/format";
import { instalment, interest } from "@/lib/interest";
import { LOANS, rankLoans, type LoanOffer } from "@/lib/loans";
import type { Bank, RawRate } from "@/lib/types";
import { useFlip } from "@/lib/useFlip";
import { useTween } from "@/lib/useTween";
import { useWish } from "@/lib/useWish";

/** Zero means the usual value of the chosen kind of loan. */
const DEFAULTS = { type: "housing_loan", amount: 0, months: 0 };

export function Loans({ rates, banks }: { rates: RawRate[]; banks: Bank[] }) {
  const [wish, change] = useWish(DEFAULTS);
  const loan = LOANS.find((type) => type.key === wish.type) ?? LOANS[0];
  const amount = wish.amount || loan.amount;
  const months = loan.terms.length ? (loan.terms.includes(wish.months) ? wish.months : loan.terms[loan.terms.length >> 1]) : null;
  const { exact, starting } = rankLoans(rates, loan.key, months, amount);
  const best = exact[0] ?? starting[0];

  // With a term there is an equal sum every month, without one only the interest is known
  const monthly = (rate: number) => (months ? instalment(amount, rate, months) : interest(amount, rate, 1));
  const cost = (rate: number) => (months ? monthly(rate) * months - amount : monthly(rate));
  const shown = useTween(best ? monthly(best.low) : 0);
  const list = useFlip<HTMLOListElement>(`${loan.key}${exact.map((offer) => offer.bank).join()}`);
  const most = Math.max(...exact.map((offer) => cost(offer.low)));

  return (
    <>
      <div className="wrap mb-10">
        <Choice
          label="What is it for?"
          quiet
          options={LOANS.map(({ key, label }) => ({ value: key, label }))}
          value={loan.key}
          onChange={(type) => change({ type, amount: 0, months: 0 })}
        />
      </div>
      <div className="wrap grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,23rem)_1fr] lg:grid-rows-[auto_1fr]">
        <Amount
          label={months ? "I want to borrow" : "I owe"}
          value={amount}
          presets={[0.5, 1, 2, 4].map((times) => times * loan.amount)}
          onChange={(value) => change({ amount: value })}
        />
        {months && (
          <div className="order-1 lg:order-none lg:col-start-1">
            <Choice
              label="And pay it back in"
              options={loan.terms.map((value) => ({ value, label: term(value) }))}
              value={months}
              onChange={(value) => change({ months: value })}
            />
          </div>
        )}
        {best && (
          <Note
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
            title={
              <>
                {rupees(amount)}
                {months && ` for ${term(months)}`}
              </>
            }
            petals={Math.round(best.low)}
            print={exact.map((offer) => `${shortName(offer.bank)} ${percent(offer.low)}`).join(" · ")}
            seal={
              <>
                <span className="engraved text-4xl sm:text-5xl">{percent(best.low)}</span>
                <span className="mt-1 text-sm font-medium">% a year</span>
              </>
            }
          >
            <p className="text-lg text-ink">{months ? "You pay every month, from" : "One month costs, from"}</p>
            <Value>{rupees(shown)}</Value>
            <p className="mt-4 leading-relaxed text-pretty sm:text-[1.0625rem]">
              at {shortName(best.bank)}
              {best.condition && ` (${best.condition})`}
              {months && (
                <>
                  <br />
                  {rupees(cost(best.low))} interest in total
                </>
              )}
            </p>
          </Note>
        )}
      </div>

      <section className="wrap mt-16">
        {exact.length ? (
          <>
            <h2 className="engraved text-3xl">Cheapest bank first</h2>
            <p className="mt-2 mb-6 max-w-prose text-soft">
              Most banks have a low rate for some customers and a higher one for everybody else, so there are two numbers.
              {months && " The bar is the interest you pay in total at the lower rate."}
            </p>
            <ol ref={list} className="border-b border-rule">
              {exact.map((offer) => (
                <li key={offer.bank} data-key={offer.bank} className="border-t border-rule">
                  <Row
                    place={exact.findIndex((other) => other.low === offer.low) + 1}
                    bank={offer.bank}
                    title={shortName(offer.bank)}
                    detail={offer.condition}
                    share={cost(offer.low) / most}
                    rate={span(offer)}
                    value={rupees(monthly(offer.low))}
                    valueDetail={offer.high > offer.low ? `to ${rupees(monthly(offer.high))}` : "a month"}
                  />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <h2 className="engraved text-3xl">No bank names a rate for {months ? term(months) : "this"}</h2>
        )}
        <LeftOut banks={banks} />
      </section>

      {starting.length > 0 && (
        <section className="wrap mt-14">
          <h2 className="text-lg font-semibold">These banks only name a rate to start from</h2>
          <p className="mt-1 mb-4 max-w-prose text-soft">
            They do not say what {months ? term(months) : "a longer term"} costs, so ask them for an offer.
          </p>
          <ul className="flex flex-wrap gap-3">
            {starting.map((offer) => (
              <li key={offer.bank} className="rounded-sm bg-white/70 px-4 py-3 ring-1 ring-rule">
                <span className="font-medium">{shortName(offer.bank)}</span> {span(offer)}
                {offer.condition && <span className="block text-sm text-soft">{offer.condition}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** "13.00 %" or "13.00 to 15.50 %" */
function span({ low, high }: LoanOffer): string {
  return high > low ? `${percent(low)} to ${percent(high)} %` : `${percent(low)} %`;
}
