import Link from "next/link";
import { SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-24">
      <div className="band opacity-60" />
      <div className="wrap grid gap-8 py-10 text-[0.9375rem] sm:grid-cols-[1fr_auto]">
        <p className="max-w-prose text-soft">
          {SITE.name} only collects what the banks publish. It is not a bank, gives no advice and earns nothing from any
          offer. Rates can change at any time, so ask the bank before you decide.
        </p>
        <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-2 sm:justify-end">
          <Link className="link" href="/about">
            How it works
          </Link>
          <a className="link" href="/api/rates?format=csv">
            All rates as a table
          </a>
        </nav>
        <p className="text-soft sm:col-span-2">
          Developed by{" "}
          <a className="link" href={SITE.author.url}>
            {SITE.author.name}
          </a>
        </p>
      </div>
    </footer>
  );
}
