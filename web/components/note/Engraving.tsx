"use client";

import { useEffect, useRef } from "react";
import { petal } from "@/lib/guilloche";
import { watchTheme } from "@/lib/theme";

interface Props {
  /** Number of petals of the rosette. The notes use the interest rate, so each rate has its own. */
  petals: number;
  className?: string;
}

/** Rings of the rosette: radius, depth of the petals, number of curves. */
const RINGS = [
  [1, 0.15, 16],
  [0.72, 0.2, 12],
] as const;

const FRAME = 1000 / 30;

/**
 * The line pattern of a banknote, drawn on a canvas behind the text of a note: a field of waves
 * that swells around a rosette. It moves slowly while it is on the screen, and stands still for
 * people who prefer less motion.
 */
export function Engraving({ petals, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(petals);

  useEffect(() => {
    wanted.current = petals;
  }, [petals]);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let ink = "";
    let frame = 0;
    let last = 0;
    let visible = false;
    // The petals fold in, change their number and unfold again
    let shown = wanted.current;
    let open = still ? 1 : 0;

    function draw(time: number) {
      const wide = width > height * 1.3;
      const cx = wide ? width - height * 0.5 : width * 0.78;
      const cy = wide ? height * 0.5 : height * 0.24;
      const radius = wide ? height * 0.36 : Math.min(width * 0.27, height * 0.2);
      context.clearRect(0, 0, width, height);
      context.strokeStyle = ink;
      context.lineWidth = 0.7;

      context.globalAlpha = 0.2;
      context.beginPath();
      const gap = 7;
      for (let line = -4; line * gap < height + 30; line++) {
        const y = line * gap;
        for (let x = -10; x <= width + 10; x += 9) {
          let at = y + Math.sin(x * 0.011 + time * 0.25 + line * 0.11) * 9 + Math.sin(x * 0.027 - time * 0.18 + line * 0.05) * 3.5;
          // Lines make room for the rosette, which makes it look raised
          const dx = x - cx;
          const dy = at - cy;
          const distance = Math.hypot(dx, dy) / radius;
          at += (dy / (Math.abs(dy) + 24)) * 34 * Math.exp(-distance * distance * 0.8);
          if (x === -10) context.moveTo(x, at);
          else context.lineTo(x, at);
        }
      }
      context.stroke();

      context.globalAlpha = 0.5;
      context.beginPath();
      RINGS.forEach(([size, depth, curves], ring) => {
        const spin = time * (ring ? -0.12 : 0.08);
        for (let curve = 0; curve < curves; curve++) {
          const turn = (curve / curves) * Math.PI * 2;
          const swing = depth * (0.25 + 0.75 * open) * Math.cos(turn * 0.5 + 0.6);
          petal(radius * size, swing, shown, turn, 200).forEach(([x, y], i) => {
            const px = cx + x * Math.cos(spin) - y * Math.sin(spin);
            const py = cy + x * Math.sin(spin) + y * Math.cos(spin);
            if (i) context.lineTo(px, py);
            else context.moveTo(px, py);
          });
        }
      });
      context.stroke();
      context.globalAlpha = 1;
    }

    function step(now: number) {
      frame = requestAnimationFrame(step);
      if (now - last < FRAME) return;
      last = now;
      if (shown !== wanted.current) {
        open -= 0.14;
        if (open <= 0) {
          open = 0;
          shown = wanted.current;
        }
      } else if (open < 1) open = Math.min(1, open + (1.02 - open) * 0.12);
      draw(now / 1000);
    }

    function resize() {
      const ratio = Math.min(devicePixelRatio, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      color();
    }

    function color() {
      ink = getComputedStyle(element).color;
      draw(last / 1000);
    }

    const size = new ResizeObserver(resize);
    size.observe(element);
    const view = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible || still) return;
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(step);
    });
    view.observe(element);
    const unwatch = watchTheme(color);
    return () => {
      unwatch();
      size.disconnect();
      view.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className={`text-ink ${className ?? ""}`} />;
}
