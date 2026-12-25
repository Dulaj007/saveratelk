import { Logo } from "@/components/ui/Logo";
import { shortName } from "@/lib/banks";
import type { Change } from "@/lib/changes";
import { day, percent, term } from "@/lib/format";

/** So many groups are shown. A group is everything a bank changed on one day. */
const GROUPS = 6;

/** The latest changes of deposit rates, newest first. */
export function Changes({ changes }: { changes: Change[] }) {
  const groups = new Map<string, Change[]>();
  for (const change of changes) {
    const key = `${change.day} ${change.bank}`;
    groups.set(key, [...(groups.get(key) ?? []), change]);
  }
  return (
    <ol className="grid gap-x-12 lg:grid-cols-2">
      {[...groups.values()].slice(0, GROUPS).map((group) => (
        <li key={`${group[0].day}${group[0].bank}`} className="flex gap-4 border-t border-rule py-4">
          <Logo bank={group[0].bank} />
          <div>
            <p>
              <span className="font-medium">{shortName(group[0].bank)}</span>
              <span className="text-soft">, {day(group[0].day)}</span>
            </p>
            <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
              {group.map((change) => (
                <li key={change.months}>
                  {term(change.months)}{" "}
                  <span className="text-soft">
                    {percent(change.from)} {change.to > change.from ? "up to" : "down to"}
                  </span>{" "}
                  <span className="font-semibold text-ink">{percent(change.to)} %</span>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}
