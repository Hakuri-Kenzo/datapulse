import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";
const listeners = new Set<() => void>();

const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The choice lasts until the tab closes.
  }
  listeners.forEach((l) => l());
}

export const useTheme = (): Theme =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => "light");
