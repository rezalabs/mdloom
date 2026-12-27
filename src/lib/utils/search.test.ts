import { describe, expect, it } from "vitest";
import {
    buildReplacement,
    buildSearchPattern,
    findMatches,
    MAX_MATCHES,
    type SearchQuery,
    stepMatch,
} from "./search";

function query(overrides: Partial<SearchQuery>): SearchQuery {
    return { term: "", caseSensitive: false, regex: false, wholeWord: false, ...overrides };
}

function count(content: string, overrides: Partial<SearchQuery>): number {
    return findMatches(content, buildSearchPattern(query(overrides), true)).length;
}

describe("buildSearchPattern", () => {
    it("treats a plain term literally", () => {
        expect(count("a.b axb", { term: "a.b" })).toBe(1);
        expect(count("a.b axb", { term: "a.b", regex: true })).toBe(2);
    });

    it("honors case and whole-word options", () => {
        expect(count("Cat cat", { term: "cat", caseSensitive: true })).toBe(1);
        expect(count("cat concat cat's", { term: "cat", wholeWord: true })).toBe(2);
        expect(count("C++ x", { term: "c++", wholeWord: true })).toBe(1);
    });

    it("rejects empty, invalid, and over-long patterns", () => {
        expect(buildSearchPattern(query({}), true)).toBeNull();
        expect(buildSearchPattern(query({ term: "(", regex: true }), true)).toBeNull();
        expect(buildSearchPattern(query({ term: "a".repeat(501), regex: true }), true)).toBeNull();
    });
});

describe("buildReplacement", () => {
    it("inserts dollar signs verbatim outside regex mode", () => {
        const plain = query({ term: "x" });
        expect("x".replace("x", buildReplacement(plain, "$$a$&"))).toBe("$$a$&");
    });

    it("keeps group references in regex mode", () => {
        const pattern = query({ term: "(a)", regex: true });
        expect("a".replace(/(a)/, buildReplacement(pattern, "[$1]"))).toBe("[a]");
    });
});

describe("findMatches", () => {
    it("skips empty matches and caps the list", () => {
        expect(findMatches("abc", /x*/)).toEqual([]);
        expect(findMatches("a".repeat(MAX_MATCHES + 10), /a/)).toHaveLength(MAX_MATCHES);
    });
});

describe("stepMatch", () => {
    const matches = [
        { from: 2, to: 4 },
        { from: 8, to: 10 },
    ];

    it("moves forward and wraps", () => {
        expect(stepMatch(matches, 0, "next")).toBe(0);
        expect(stepMatch(matches, 4, "next")).toBe(1);
        expect(stepMatch(matches, 10, "next")).toBe(0);
    });

    it("moves backward and wraps", () => {
        expect(stepMatch(matches, 8, "previous")).toBe(0);
        expect(stepMatch(matches, 2, "previous")).toBe(1);
        expect(stepMatch([], 0, "next")).toBe(-1);
    });
});
