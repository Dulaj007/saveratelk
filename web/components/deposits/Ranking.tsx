"use client";

import Link from "next/link";
import { useState } from "react";
import { LeftOut } from "@/components/ui/LeftOut";
import { Row } from "@/components/ui/Row";
import { shortName } from "@/lib/banks";
import { PAYOUT_NAMES, type Deposit, type Wish } from "@/lib/deposits";
import { percent, rupees, shortDay, term } from "@/lib/format";
import { interest } from "@/lib/interest";
import type { Bank } from "@/lib/types";
import { useFlip } from "@/lib/useFlip";

interface Props {
  ranking: Deposit[];
  /** Every offer, for the details of a bank. */
  deposits: Deposit[];
  banks: Bank[];
  wish: Wish;
  /** Part of the interest that stays after tax. */
  keep: number;
}

/** All banks for the chosen deposit, best first. A tap on a bank shows its other offers for the term. */
export function Ranking({ ranking, deposits, banks, wish, keep }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const list = useFlip<HTMLOListElement>(ranking.map((offer) => offer.bank).join());
  const earns = (offer: Deposit) => interest(wish.amount, offer.rate, wish.payout === "month" ? 1 : wish.months) * keep;
  const best = ranking[0] ? earns(ranking[0]) : 0;
  const missing = banks.filter((bank) => !bank.stale && !ranking.some((offer) => offer.bank === bank.code));

  return (
    <div>
      <ol ref={list} className="border-b border-rule">
        {ranking.map((offer) => {
          const place = ranking.findIndex((other) => other.rate === offer.rate) + 1;
          const less = best - earns(offer);
          const others = deposits.filter((d) => d.bank === offer.bank && d.months === wish.months && d !== offer);
          const bank = banks.find(({ code }) => code === offer.bank)!;
          const shown = open === offer.bank;
          return (
            <li key={offer.bank} data-key={offer.bank} className="border-t border-rule">
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => setOpen(shown ? null : offer.bank)}
                className="block w-full cursor-pointer transition-colors hover:bg-white/60"
              >
                <Row
                  place={place}
                  bank={offer.bank}
                  title={shortName(offer.bank)}
                  detail={offer.note ?? (offer.who === "seniors" && "Senior rate")}
                  share={earns(offer) / best}
                  rate={`${percent(offer.rate)} %`}
                  value={rupees(earns(offer))}
                  valueDetail={less >= 1 ? `${rupees(less)} less` : "best"}
                  end={shown ? "−" : "+"}
                />
              </button>

              {shown && (
                <div className="mb-4 grid gap-6 rounded-md bg-white/70 p-5 sm:ml-11 sm:grid-cols-2">
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-soft">Other ways to get {term(wish.months)} here</h3>
                    {others.length ? (
                      <ul>
                        {others.map((other) => (
                          <li key={`${other.payout}${other.who}${other.note}`} className="flex justify-between gap-4 py-1">
                            <span>
                              Paid {PAYOUT_NAMES[other.payout]}
                              {other.who === "seniors" && ", for seniors"}
                              {other.who === "retired" && ", for retirement benefits"}
                              {other.note && `, ${other.note}`}
                            </span>
                            <span className="font-medium">{percent(other.rate)} %</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>This is the only offer for {term(wish.months)}.</p>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-1.5">
                    {offer.min > 0 && <p>Smallest deposit: {rupees(offer.min)}</p>}
                    <p className="text-soft">Read on {shortDay(bank.collected!)}</p>
                    <a className="link" href={bank.ratesPage} rel="noopener" target="_blank">
                      Check it at the bank
                    </a>
                    <Link className="link" href={`/bank/${offer.bank}`}>
                      All rates of {shortName(offer.bank)}
                    </Link>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {missing.length > 0 && (
        <p className="mt-4 text-sm text-soft">
          No such deposit: {missing.map((bank) => shortName(bank.code)).join(", ")}
        </p>
      )}
      <LeftOut banks={banks} />
    </div>
  );
}
