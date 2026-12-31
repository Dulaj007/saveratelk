import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/site/Page";
import { Logo } from "@/components/ui/Logo";
import { shortName } from "@/lib/banks";
import { getData } from "@/lib/data";
import { shortDay } from "@/lib/format";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "How it works",
  description: "Where the rates come from, how they are compared and what is left out.",
  alternates: { canonical: "/about" },
};

export const revalidate = 3600;

const PARTS = [
  {
    title: "Every morning a program reads the banks",
    text: "At half past five it opens the public rates page of each bank, the same page you can open yourself, and stores every number with the date. It follows the rules a bank sets for programs. If a bank says no, its rates are not collected.",
  },
  {
    title: "The words of the banks become the same words",
    text: "One bank says “at maturity”, another “end of term”. One gives card rates by the month, another by the year. The site turns all of it into the same form. Numbers that cannot be true, like a deposit rate of 1200 %, are thrown away.",
  },
  {
    title: "Offers are compared in rupees",
    text: "You see what your amount earns, not only a percentage. For terms of more than a year with the interest at the end, the site also shows what that means for one year, because the advertised number is higher than what you really earn.",
  },
  {
    title: "Old numbers never win",
    text: "Each bank has its own date. If a bank could not be read for a week, it leaves the comparison, and its page shows the last known rates with a warning.",
  },
];

export default async function AboutPage() {
  const { banks } = await getData();
  return (
    <Page note="green">
      <div className="wrap pt-8 pb-12 sm:pt-12">
        <h1 className="engraved text-balance max-w-[20ch] text-[clamp(2.5rem,5.4vw,4.25rem)]">Eleven rate pages, read for you every day</h1>
      </div>
      <div className="wrap grid gap-x-16 gap-y-14 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-10">
          {PARTS.map((part) => (
            <section key={part.title}>
              <h2 className="text-xl font-semibold">{part.title}</h2>
              <p className="mt-2 max-w-prose leading-relaxed text-soft">{part.text}</p>
            </section>
          ))}
          <section>
            <h2 className="text-xl font-semibold">What it is not</h2>
            <p className="mt-2 max-w-prose leading-relaxed text-soft">
              {SITE.name} is a private project. It is not a bank and not a financial adviser, and no bank pays for its place. A
              program can misread a page, so check the rate at the bank before you sign anything. If you find a mistake, please{" "}
              <a className="link" href={SITE.author.url}>
                tell {SITE.author.name}
              </a>
              .
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Use the numbers yourself</h2>
            <p className="mt-2 max-w-prose leading-relaxed text-soft">
              All current rates are free to use as{" "}
              <a className="link" href="/api/rates">
                JSON
              </a>{" "}
              or as{" "}
              <a className="link" href="/api/rates?format=csv">
                CSV
              </a>{" "}
              for a spreadsheet. Add <code>?product=fd</code> or <code>?bank=hnb</code> to get only a part.
            </p>
          </section>
        </div>
        <section>
          <h2 className="text-xl font-semibold">The banks and their last reading</h2>
          <ul className="mt-3 border-b border-rule">
            {banks.map((bank) => (
              <li key={bank.code} className="border-t border-rule">
                <Link href={`/bank/${bank.code}`} className="flex items-center gap-4 py-2.5 hover:text-ink">
                  <Logo bank={bank.code} />
                  <span className="flex-1">{shortName(bank.code, bank.name)}</span>
                  <span className="text-sm text-soft">
                    {bank.collected ? shortDay(bank.collected) : "never"}
                    {bank.stale && ", not readable"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
