"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE } from "@/lib/site";
import { ThemeButton } from "./ThemeButton";

const PAGES = [
  { href: "/", label: "Fixed deposits", short: "Deposits" },
  { href: "/savings", label: "Savings accounts", short: "Savings" },
  { href: "/loans", label: "Loans and cards", short: "Loans" },
  { href: "/banks", label: "Banks", short: "Banks" },
];

export function Header() {
  const path = usePathname();
  const current = path.startsWith("/bank") ? "/banks" : path;

  return (
    <header className="wrap flex flex-wrap items-center gap-x-2 gap-y-3 min-[360px]:gap-x-4 md:gap-x-10 pt-5 pb-3">
      <Link href="/" className="engraved text-2xl text-ink">
        {SITE.name}
      </Link>
      <nav aria-label="Products" className="order-last -mx-1 flex w-full md:order-none md:w-auto">
        {PAGES.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            aria-current={page.href === current ? "page" : undefined}
            className="relative flex min-h-10 flex-1 items-center justify-center px-3 text-[0.9375rem] whitespace-nowrap text-soft transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-ink after:transition-transform hover:text-ink aria-[current]:text-ink aria-[current]:after:scale-x-100 md:flex-none"
          >
            <span className="lg:hidden">{page.short}</span>
            <span className="hidden lg:inline">{page.label}</span>
          </Link>
        ))}
      </nav>
      <Link href="/about" className="ml-auto text-[0.9375rem] text-soft hover:text-ink">
        How it works
      </Link>
      <ThemeButton />
    </header>
  );
}
