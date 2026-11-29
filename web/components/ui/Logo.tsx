import Image from "next/image";
import { logoOf, shortName } from "@/lib/banks";

/** Logo of a bank on white paper. Decorative, the name always stands next to it. */
export function Logo({ bank, className = "h-10 w-16" }: { bank: string; className?: string }) {
  const logo = logoOf(bank);
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-white ring-1 ring-black/8 ${className}`}>
      {logo ? (
        <Image src={logo} alt="" fill sizes="112px" className="object-contain p-1" />
      ) : (
        <span aria-hidden className="engraved text-base text-black/70">
          {shortName(bank)
            .split(" ")
            .map((word) => word[0])
            .slice(0, 2)
            .join("")}
        </span>
      )}
    </span>
  );
}
