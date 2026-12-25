import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chooseTheme, currentTheme, restoreTheme, themeColors, watchTheme } from "@/lib/theme";

const css = readFileSync("app/globals.css", "utf8");
const NOTES = ["green", "blue", "orange", "purple"] as const;
const THEMES = ["light", "dark"] as const;

/** Both values of light-dark(), for one theme. */
function colours(text: string, theme: "light" | "dark"): Record<string, string> {
  const pairs = [...text.matchAll(/--([\w-]+): light-dark\((#\w{6}), (#\w{6})\);/g)];
  return Object.fromEntries(pairs.map(([, name, light, dark]) => [name, theme === "light" ? light : dark]));
}

const note = (name: string, theme: "light" | "dark") => ({
  ...colours(css.slice(css.indexOf(`[data-note="${name}"] {`)).split("}")[0], theme),
  text: colours(css, theme)["color-text"],
});

/** Contrast of two colours, as WCAG defines it. */
function contrast(one: string, two: string) {
  const [dark, light] = [one, two]
    .map((hex) => {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const value = parseInt(hex.slice(at, at + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    })
    .sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

describe.each(NOTES.flatMap((name) => THEMES.map((theme) => [name, theme] as const)))("the %s note, %s", (name, theme) => {
  const colour = note(name, theme) as Record<string, string>;

  it.each([
    ["ink", "paper"],
    ["ink-soft", "paper"],
    ["text", "paper"],
    // The number and the text on the three tints of the note
    ...["a", "b", "c"].flatMap((tint) => [
      ["ink", tint],
      ["text", tint],
    ]),
  ])("%s can be read on %s", (text, ground) => {
    expect(contrast(colour[text], colour[ground])).toBeGreaterThanOrEqual(4.5);
  });
});

it.each(THEMES)("gives the frame of the browser the colour of the %s page", (theme) => {
  expect(themeColors[theme]).toBe((note("green", theme) as Record<string, string>).paper);
});

describe("theme", () => {
  let system: { matches: boolean; change: () => void };
  let stored: Map<string, string>;
  let page: { dataset: Record<string, string | undefined> };
  let target: EventTarget;

  beforeEach(() => {
    let listener = () => {};
    system = { matches: false, change: () => listener() };
    stored = new Map();
    page = { dataset: {} };
    target = Object.assign(new EventTarget(), {
      matchMedia: () => ({
        get matches() {
          return system.matches;
        },
        addEventListener: (_: string, call: () => void) => (listener = call),
        removeEventListener: () => (listener = () => {}),
      }),
    });
    vi.stubGlobal("window", target);
    vi.stubGlobal("document", { documentElement: page });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });

  const load = () => new Function(restoreTheme)();

  it("is the one of the browser until the visitor chooses", () => {
    load();
    expect(page.dataset.theme).toBeUndefined();
    expect(currentTheme()).toBe("light");
    system.matches = true;
    expect(currentTheme()).toBe("dark");
  });

  it("comes back after a reload", () => {
    chooseTheme("dark");
    page.dataset = {};
    load();
    expect(currentTheme()).toBe("dark");
  });

  it("follows the browser again when both agree", () => {
    chooseTheme("dark");
    chooseTheme("light");
    expect(stored.size).toBe(0);
    system.matches = true;
    expect(currentTheme()).toBe("dark");
  });

  it("ignores a stored value that is no theme", () => {
    stored.set("theme", "blue");
    load();
    expect(page.dataset.theme).toBeUndefined();
  });

  it("still changes when the browser blocks the storage", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(load).not.toThrow();
    chooseTheme("dark");
    expect(currentTheme()).toBe("dark");
  });

  it("tells about the button, the browser and other tabs", () => {
    const listener = vi.fn();
    const stop = watchTheme(listener);
    chooseTheme("dark");
    system.change();
    target.dispatchEvent(Object.assign(new Event("storage"), { key: "theme", newValue: "light" }));
    expect(listener).toHaveBeenCalledTimes(3);
    expect(currentTheme()).toBe("light");
    stop();
    chooseTheme("dark");
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
