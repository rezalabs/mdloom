import { derived, writable } from "svelte/store";
import type { ThemeMode } from "#lib/types/index.js";

export const themeMode = writable<ThemeMode>("system");

const darkModeQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

/** Tracks the operating system color-scheme preference for the "system" theme mode. */
export const systemPrefersDark = writable<boolean>(darkModeQuery?.matches ?? false);

if (darkModeQuery) {
    darkModeQuery.addEventListener("change", (event) => {
        systemPrefersDark.set(event.matches);
    });
}

export const isDarkTheme = derived([themeMode, systemPrefersDark], ([$mode, $systemDark]) =>
    $mode === "system" ? $systemDark : $mode === "dark",
);
