import { day, percent } from "@/lib/format";
import type { HistoryPoint } from "@/lib/types";

const WIDTH = 150;
const HEIGHT = 34;

interface Props {
  points: HistoryPoint[];
  /** First and last day of the chart, so all rows share the same time. */
  from: string;
  to: string;
}

/** How one rate moved since the first reading, as a line with steps. */
export function Steps({ points, from, to }: Props) {
  const start = Date.parse(from);
  const width = Math.max(1, Date.parse(to) - start);
  const rates = points.map((point) => point.rate);
  // At least half a percent, so that a small change does not look like a jump
  const middle = (Math.min(...rates) + Math.max(...rates)) / 2;
  const reach = Math.max(0.5, Math.max(...rates) - Math.min(...rates));
  const x = (date: string) => 3 + ((Date.parse(date) - start) / width) * (WIDTH - 6);
  const y = (rate: number) => HEIGHT / 2 - ((rate - middle) / reach) * (HEIGHT - 12);

  let path = "";
  points.forEach((point, i) => {
    path += i ? `H${x(point.day).toFixed(1)}V${y(point.rate).toFixed(1)}` : `M${x(point.day).toFixed(1)} ${y(point.rate).toFixed(1)}`;
  });
  const last = points.at(-1)!;
  const story = points.map((point) => `${percent(point.rate)} % from ${day(point.day)}`).join(", ");

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} role="img" aria-label={story} className="inline-block text-ink">
      <title>{story}</title>
      <path d={`${path}H${WIDTH - 3}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={WIDTH - 4} cy={y(last.rate)} r="4" fill="currentColor" stroke="var(--paper)" strokeWidth="2" />
    </svg>
  );
}
