import { describe, expect, it } from "vitest";
import { formatShortcut, usesCommandKey } from "./keys";

describe("formatShortcut", () => {
    it("uses symbols on a Mac and words elsewhere", () => {
        expect(formatShortcut("Ctrl+Shift+K", true)).toBe("⌘⇧K");
        expect(formatShortcut("Ctrl+Shift+K", false)).toBe("Ctrl+Shift+K");
        expect(formatShortcut("F1", true)).toBe("F1");
    });

    it("recognizes Apple platforms", () => {
        expect(usesCommandKey("MacIntel")).toBe(true);
        expect(usesCommandKey("Win32")).toBe(false);
    });
});
