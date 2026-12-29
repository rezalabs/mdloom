import { describe, expect, it } from "vitest";
import { parseFrontmatter } from "./frontmatter";
import { lintMarkdown } from "./linter";
import { isBlankDraft, STARTERS, starterDraftName } from "./starters";

describe("STARTERS", () => {
    it.each(STARTERS)("$label starts out valid and lint-free", (starter) => {
        const text = starter.build("2026-12-21");
        expect(parseFrontmatter(text).error).toBeNull();
        expect(lintMarkdown(text)).toEqual([]);
        expect(starter.fileName).toMatch(/\.md$/);
    });
});

describe("starter placement", () => {
    it("treats whitespace-only content as a blank draft", () => {
        expect(isBlankDraft("")).toBe(true);
        expect(isBlankDraft("  \n\t")).toBe(true);
    });

    it("does not treat content or frontmatter as blank", () => {
        expect(isBlankDraft("# Note")).toBe(false);
        expect(isBlankDraft("---\ntitle: T\n---\n")).toBe(false);
    });

    it("keeps a custom draft name but replaces an untitled name", () => {
        expect(starterDraftName("sprint.md", "meeting-notes.md")).toBe("sprint.md");
        expect(starterDraftName("untitled.md", "meeting-notes.md")).toBe("meeting-notes.md");
        expect(starterDraftName("untitled-2.md", "meeting-notes-2.md")).toBe("meeting-notes-2.md");
    });
});
