"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Note, Value } from "@/components/note/Note";
import { Amount } from "@/components/ui/Amount";
import { Choice } from "@/components/ui/Choice";
import { LeftOut } from "@/components/ui/LeftOut";
import { Logo } from "@/components/ui/Logo";
import { Row } from "@/components/ui/Row";
import { listBanks, shortName } from "@/lib/banks";
import { percent, rupees } from "@/lib/format";
import { interest } from "@/lib/interest";
import { listPlans, rankAccounts, SAVERS, toAccounts, type Account, type Saver } from "@/lib/savings";
import type { Bank, RawRate } from "@/lib/types";
import { useFlip } from "@/lib/useFlip";
import { useTween } from "@/lib/useTween";
import { useWish } from "@/lib/useWish";

const DEFAULTS = { amount: 250_000, who: "everyone" };
const PRESETS = [10_000, 250_000, 500_000, 1_000_000];

interface Props {
  rates: RawRate[];
  banks: Bank[];
  /** The best deposit for one year, to compare with. */
  deposit: { rate: number } | null;
}

/** Says which balance a rate is for, unless it counts for every balance. */
function range({ min, max }: Account): string {
  if (max !== Infinity) return min ? `${rupees(min)} to ${rupees(max)}` : `up to ${rupees(max)}`;
  return min >= 1000 ? `from ${rupees(min)}` : "";
}

export function Savings({ rates, banks, deposit }: Props) {
  const [wish, change] = useWish(DEFAULTS);
  const who: Saver = SAVERS.some((saver) => saver.key === wish.who) ? (wish.who as Saver) : "everyone";
  const accounts = useMemo(() => toAccounts(rates), [rates]);
  const ranking = rankAccounts(accounts, wish.amount, who);
  const plans = listPlans(accounts).filter((plan) => plan.who === "everyone" || plan.who === who);
  const best = ranking[0];
  const winners = ranking.filter((account) => account.rate === best.rate);
  const earns = (rate: number) => interest(wish.amount, rate, 12);
  const shown = useTween(best ? earns(best.rate) : 0);
  const list = useFlip<HTMLOListElement>(ranking.map((account) => account.bank).join());

  return (
    <>
      <div className="wrap grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,23rem)_1fr] lg:grid-rows-[auto_1fr]">
        <Amount label="In my account I have" value={wish.amount} presets={PRESETS} onChange={(amount) => change({ amount })} />
        <div className="order-1 lg:order-none lg:col-start-1">
          <Choice
            label="The account is for"
            options={SAVERS.map(({ key, label }) => ({ value: key, label }))}
            value={who}
            onChange={(value) => change({ who: value })}
          />
        </div>
        {best && (
          <Note
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
            title={<>{rupees(wish.amount)}, always at hand</>}
            petals={Math.max(5, Math.round(best.rate) + 4)}
            print={ranking.map((account) => `${shortName(account.bank)} ${percent(account.rate)}`).join(" · ")}
            seal={
              <>
                <span className="engraved text-4xl sm:text-5xl">{percent(best.rate)}</span>
                <span className="mt-1 text-sm font-medium">% a year</span>
              </>
            }
          >
            <p className="text-lg text-ink">In one year you earn</p>
            <Value>{rupees(shown)}</Value>
            <p className="mt-4 leading-relaxed text-pretty sm:text-[1.0625rem]">
              {winners.length === 1 ? (
                <>
                  {best.name} at {shortName(best.bank)}
                </>
              ) : (
                <>at {listBanks(winners.map((account) => account.bank))}</>
              )}
            </p>
          </Note>
        )}
      </div>

      <section className="wrap mt-16">
        <h2 className="engraved text-3xl">The best account of each bank</h2>
        <p className="mt-2 mb-6 max-w-prose text-soft">
          Many accounts pay more for a higher balance. The rate here is the one for {rupees(wish.amount)}, and the interest
          is for a full year.
        </p>
        <ol ref={list} className="border-b border-rule">
          {ranking.map((account) => (
            <li key={account.bank} data-key={account.bank} className="border-t border-rule">
              <Row
                place={ranking.findIndex((other) => other.rate === account.rate) + 1}
                bank={account.bank}
                title={shortName(account.bank)}
                detail={[account.name, range(account)].filter(Boolean).join(", ")}
                share={account.rate / best.rate}
                rate={`${percent(account.rate)} %`}
                value={rupees(earns(account.rate))}
                valueDetail={account.upTo ? `up to ${account.upTo} % possible` : "a year"}
              />
            </li>
          ))}
        </ol>
        <LeftOut banks={banks} />
        {deposit && best && deposit.rate > best.rate && (
          <p className="mt-6 max-w-prose">
            If you do not need the money for a year, the best{" "}
            <Link className="link" href={`/?amount=${wish.amount}`}>
              fixed deposit
            </Link>{" "}
            pays {rupees(earns(deposit.rate) - earns(best.rate))} more.
          </p>
        )}
      </section>

      {plans.length > 0 && (
        <section className="wrap mt-20">
          <h2 className="engraved text-3xl">Savings plans</h2>
          <p className="mt-2 mb-6 max-w-prose text-soft">
            Here you pay in every month, or leave the money for some years. In return the rate is close to a fixed deposit.
          </p>
          <ul className="grid gap-x-12 border-b border-rule lg:grid-cols-2">
            {plans.map((plan) => (
              <li key={`${plan.bank}${plan.name}${plan.rate}${plan.min}`} className="flex items-center gap-4 border-t border-rule py-3">
                <Logo bank={plan.bank} />
                <span className="flex-1">
                  {plan.name}
                  <span className="block text-sm text-soft">{shortName(plan.bank)}</span>
                </span>
                <span className="font-semibold">{percent(plan.rate)} %</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
