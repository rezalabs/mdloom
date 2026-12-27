import { get } from "svelte/store";
import { beforeEach, describe, expect, it } from "vitest";
import { isDarkTheme, systemPrefersDark, themeMode } from "./theme";

beforeEach(() => {
    themeMode.set("light");
    systemPrefersDark.set(false);
});

describe("theme stores", () => {
    it("defaults to light mode with dark mode disabled", () => {
        expect(get(themeMode)).toBe("light");
        expect(get(isDarkTheme)).toBe(false);
    });

    it("derives dark mode when the theme is dark", () => {
        themeMode.set("dark");

        expect(get(isDarkTheme)).toBe(true);
    });
});

describe("system theme mode", () => {
    it("follows the system preference when mode is system", () => {
        themeMode.set("system");
        systemPrefersDark.set(true);
        expect(get(isDarkTheme)).toBe(true);

        systemPrefersDark.set(false);
        expect(get(isDarkTheme)).toBe(false);
    });

    it("keeps explicit choices independent of the system preference", () => {
        systemPrefersDark.set(true);
        themeMode.set("light");
        expect(get(isDarkTheme)).toBe(false);

        themeMode.set("dark");
        systemPrefersDark.set(false);
        expect(get(isDarkTheme)).toBe(true);
    });
});
