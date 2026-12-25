/**
 * The fine line patterns of banknotes. All of them are simple curves that are drawn many times
 * with a small shift, so that they cross in a regular net.
 */

type Point = [x: number, y: number];

/** One closed curve of a rosette around 0, 0. `turn` shifts the petals. */
export function petal(radius: number, depth: number, petals: number, turn: number, steps = 260): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    const r = radius * (1 + depth * Math.cos(petals * angle + turn));
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
}

/** One line of a braided band that repeats after `width`. */
export function strand(width: number, height: number, turn: number, steps = 48): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * Math.PI * 2;
    return [(i / steps) * width, height / 2 + Math.sin(t + turn) * Math.cos(turn * 2 + t) * height * 0.46];
  });
}

/** SVG path data with one decimal, to keep the files small. */
export function toPath(points: Point[], close = false): string {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${+x.toFixed(1)} ${+y.toFixed(1)}`).join("") + (close ? "Z" : "");
}
