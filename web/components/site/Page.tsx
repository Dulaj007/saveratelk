import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";

/** The frame of every page. `note` picks the banknote that gives the page its colours. */
export function Page({ note, children }: { note: "green" | "blue" | "orange" | "purple"; children: ReactNode }) {
  return (
    <div data-note={note} className="flex min-h-dvh flex-col bg-paper">
      <a
        href="#main"
        className="absolute left-4 -top-20 z-10 rounded-md bg-ink px-4 py-2 text-paper focus:top-4"
      >
        Skip to the content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
