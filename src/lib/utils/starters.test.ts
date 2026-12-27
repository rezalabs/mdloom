import { describe, expect, it } from "vitest";
import { parseFrontmatter } from "./frontmatter";
import { lintMarkdown } from "./linter";
import { STARTERS } from "./starters";

describe("STARTERS", () => {
    it.each(STARTERS)("$label starts out valid and lint-free", (starter) => {
        const text = starter.build("2026-12-21");
        expect(parseFrontmatter(text).error).toBeNull();
        expect(lintMarkdown(text)).toEqual([]);
        expect(starter.fileName).toMatch(/\.md$/);
    });
});
