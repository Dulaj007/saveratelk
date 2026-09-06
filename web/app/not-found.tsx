import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/site/Page";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Page note="purple">
      <div className="wrap py-20">
        <h1 className="engraved text-[clamp(2.5rem,6vw,5rem)] text-ink">This note is not in circulation</h1>
        <p className="mt-5 max-w-prose text-lg text-soft">
          There is no page at this address. The rates are on the{" "}
          <Link className="link" href="/">
            first page
          </Link>
          , and every bank is in the{" "}
          <Link className="link" href="/banks">
            list of banks
          </Link>
          .
        </p>
      </div>
    </Page>
  );
}
