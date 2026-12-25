/**
 * Draws the pattern files in public/pattern and the icon of the site.
 *
 *     node scripts/patterns.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { petal, strand, toPath } from "../lib/guilloche.ts";

const root = new URL("..", import.meta.url);
mkdirSync(new URL("public/pattern", root), { recursive: true });

function save(file: string, svg: string): void {
  writeFileSync(new URL(file, root), `${svg}\n`);
}

const band = Array.from({ length: 14 }, (_, i) => toPath(strand(84, 28, (i / 14) * Math.PI))).join("");
save(
  "public/pattern/band.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 28" width="84" height="28"><path d="${band}" fill="none" stroke="#000" stroke-width=".55"/></svg>`,
);

const rings: [radius: number, depth: number, petals: number, lines: number][] = [
  [150, 0.2, 12, 14],
  [96, 0.26, 12, 10],
];
const rosette = rings
  .flatMap(([radius, depth, petals, lines]) =>
    Array.from({ length: lines }, (_, i) => toPath(petal(radius, depth, petals, (i / lines) * Math.PI * 2, 180), true)),
  )
  .join("");
save(
  "public/pattern/rosette.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-184 -184 368 368"><path d="${rosette}" fill="none" stroke="#000" stroke-width=".7"/></svg>`,
);

const flower = Array.from({ length: 4 }, (_, i) => toPath(petal(19, 0.28, 8, (i / 4) * Math.PI * 2, 96), true)).join("");
save(
  "app/icon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-32 -32 64 64"><rect x="-32" y="-32" width="64" height="64" rx="14" fill="#0e4433"/><path d="${flower}" fill="none" stroke="#f3edc6" stroke-width="1.6"/><circle r="6" fill="#f3edc6"/></svg>`,
);
