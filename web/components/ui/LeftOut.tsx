import Link from "next/link";
import { shortName } from "@/lib/banks";
import { shortDay } from "@/lib/format";
import type { Bank } from "@/lib/types";

/** Names the banks that are missing in a comparison because their rates are too old. */
export function LeftOut({ banks }: { banks: Bank[] }) {
  const stale = banks.filter((bank) => bank.stale);
  if (!stale.length) return null;
  return (
    <p className="mt-3 text-sm text-soft">
      Not compared, because their pages could not be read lately:{" "}
      {stale.map((bank, i) => (
        <span key={bank.code}>
          {i > 0 && ", "}
          <Link className="link" href={`/bank/${bank.code}`}>
            {shortName(bank.code)}
          </Link>
          {bank.collected && ` (last on ${shortDay(bank.collected)})`}
        </span>
      ))}
    </p>
  );
}
