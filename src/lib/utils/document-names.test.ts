import { describe, expect, it } from "vitest";
import { isUntitled, normalizeFileName, uniqueName } from "./document-names";

describe("normalizeFileName", () => {
    it("adds an extension only when a known one is missing", () => {
        expect(normalizeFileName("notes")).toBe("notes.md");
        expect(normalizeFileName("v1.2 plan")).toBe("v1.2 plan.md");
        expect(normalizeFileName("todo.TXT")).toBe("todo.TXT");
    });

    it("replaces characters file systems refuse", () => {
        expect(normalizeFileName(" a/b:c ")).toBe("a-b-c.md");
    });

    it("rejects names with nothing left", () => {
        expect(normalizeFileName("   ")).toBeNull();
        expect(normalizeFileName("...")).toBeNull();
    });
});

describe("uniqueName", () => {
    it("counts up past taken names", () => {
        expect(uniqueName("a.md", [])).toBe("a.md");
        expect(uniqueName("a.md", ["a.md", "a-2.md"])).toBe("a-3.md");
        expect(uniqueName("a", ["a"])).toBe("a-2");
    });
});

describe("isUntitled", () => {
    it("recognizes only names the app assigns", () => {
        expect(isUntitled("untitled.md")).toBe(true);
        expect(isUntitled("untitled-4.md")).toBe(true);
        expect(isUntitled("untitled-novel.md")).toBe(false);
    });
});
