"use client";

import { Page } from "@/components/site/Page";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page note="orange">
      <div className="wrap py-20">
        <h1 className="engraved text-[clamp(2.5rem,6vw,5rem)] text-ink">The rates could not be loaded</h1>
        <p className="mt-5 mb-8 max-w-prose text-lg text-soft">
          Something went wrong on our side. Mostly it works again after a moment.
        </p>
        <button type="button" onClick={reset} className="min-h-11 cursor-pointer rounded-full bg-ink px-6 text-paper">
          Try again
        </button>
      </div>
    </Page>
  );
}
