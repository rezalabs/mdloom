import { describe, expect, it } from "vitest";
import { replaceNextFrom } from "./replace";

describe("replaceNextFrom", () => {
    it("advances past the replacement instead of re-replacing it", () => {
        const pattern = /apple/;
        const first = replaceNextFrom("apple banana apple cherry apple", pattern, "applepie", 0);
        expect(first).not.toBeNull();
        expect(first?.content).toBe("applepie banana apple cherry apple");

        const second = replaceNextFrom(
            first?.content ?? "",
            pattern,
            "applepie",
            first?.offset ?? 0,
        );
        expect(second?.content).toBe("applepie banana applepie cherry apple");
    });

    it("wraps to the first match when no later match exists", () => {
        const result = replaceNextFrom("one two one", /one/, "1", 9);

        expect(result?.content).toBe("1 two one");
        expect(result?.offset).toBe(1);
    });

    it("expands $& against the full match", () => {
        const result = replaceNextFrom("foo bar", /bar/, "[$&]", 0);

        expect(result?.content).toBe("foo [bar]");
        expect(result?.offset).toBe(9);
    });

    it("preserves lookbehind context when expanding", () => {
        const result = replaceNextFrom("ab", /(?<=a)b/, "X", 0);

        expect(result?.content).toBe("aX");
    });

    it("supports capture group replacements", () => {
        const result = replaceNextFrom("john smith", /(\w+) (\w+)/, "$2 $1", 0);

        expect(result?.content).toBe("smith john");
    });

    it("respects case-insensitive flags", () => {
        const result = replaceNextFrom("Apple apple", /apple/i, "pear", 0);

        expect(result?.content).toBe("pear apple");
        expect(result?.offset).toBe(4);
    });

    it("returns null when nothing matches", () => {
        expect(replaceNextFrom("abc", /xyz/, "1", 0)).toBeNull();
    });

    it("handles zero-length matches without looping", () => {
        const result = replaceNextFrom("ab", /x*/, "-", 0);

        expect(result?.content).toBe("-ab");
        expect(result?.offset).toBe(1);
    });

    it("clamps an offset beyond the document length", () => {
        const result = replaceNextFrom("abc", /a/, "X", 999);

        expect(result?.content).toBe("Xbc");
    });

    it("replaces only the targeted occurrence with a global input pattern", () => {
        const result = replaceNextFrom("a a a", /a/g, "b", 2);

        expect(result?.content).toBe("a b a");
        expect(result?.offset).toBe(3);
    });
});
