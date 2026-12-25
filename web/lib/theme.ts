export type Theme = "light" | "dark";

const KEY = "theme";
const CHANGED = "theme-changed";
const DARK = "(prefers-color-scheme: dark)";

/** Colour of the page, for the frame that phones draw around it. */
export const themeColors: Record<Theme, string> = { light: "#f3f7f1", dark: "#0c1411" };

/**
 * Runs in the head, so a stored choice is there before the first paint. Without one the page has no
 * theme of its own, and the style sheet follows the browser.
 */
export const restoreTheme = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

const ofSystem = (): Theme => (window.matchMedia(DARK).matches ? "dark" : "light");

function show(choice: string | null) {
  const { dataset } = document.documentElement;
  if (choice === "light" || choice === "dark") dataset.theme = choice;
  else delete dataset.theme;
}

/** The theme on the screen: the one that was chosen, or the one of the browser. */
export const currentTheme = () => (document.documentElement.dataset.theme as Theme | undefined) ?? ofSystem();

/** Choosing what the browser has anyway forgets the choice, so the page follows the browser again. */
export function chooseTheme(theme: Theme) {
  const choice = theme === ofSystem() ? null : theme;
  show(choice);
  try {
    if (choice) localStorage.setItem(KEY, choice);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Calls back for a press on the button, a change in the browser, and a choice in another tab. */
export function watchTheme(listener: () => void) {
  const system = window.matchMedia(DARK);
  const otherTab = ({ key, newValue }: StorageEvent) => {
    if (key !== KEY && key !== null) return;
    show(newValue);
    listener();
  };
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", otherTab);
  system.addEventListener("change", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", otherTab);
    system.removeEventListener("change", listener);
  };
}
