import { describe, expect, it } from "vitest";
import { minimalChange } from "./text-diff";

describe("minimalChange", () => {
    it.each([
        ["abc", "abXc", { from: 2, to: 2, insert: "X" }],
        ["abc", "ac", { from: 1, to: 2, insert: "" }],
        ["aaa", "aa", { from: 2, to: 3, insert: "" }],
        ["", "new", { from: 0, to: 0, insert: "new" }],
        ["same", "same", { from: 4, to: 4, insert: "" }],
    ])("turns %j into %j", (before, after, expected) => {
        const change = minimalChange(before, after);
        expect(change).toEqual(expected);
        expect(before.slice(0, change.from) + change.insert + before.slice(change.to)).toBe(after);
    });
});
