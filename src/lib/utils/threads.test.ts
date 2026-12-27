import { describe, expect, it } from "vitest";
import {
    changedRange,
    classifyLines,
    decodeSwatch,
    encodeSwatch,
    fitRows,
    SWATCH_ROWS,
    THREAD_KINDS,
} from "./threads";

describe("classifyLines", () => {
    it("names each kind of line", () => {
        const source = [
            "# Title",
            "",
            "Prose",
            "- item",
            "2. item",
            "> quote",
            "| a | b |",
            "![alt](x.png)",
            "***",
        ].join("\n");
        expect(classifyLines(source)).toEqual([
            "heading",
            "blank",
            "text",
            "list",
            "list",
            "quote",
            "table",
            "image",
            "rule",
        ]);
    });

    it("keeps markdown inside a fence as code", () => {
        expect(classifyLines("```\n# not a heading\n```\n# real")).toEqual([
            "code",
            "code",
            "code",
            "heading",
        ]);
    });

    it("reads frontmatter only when it is closed", () => {
        expect(classifyLines("---\ntitle: T\n---\nx")).toEqual([
            "frontmatter",
            "frontmatter",
            "frontmatter",
            "text",
        ]);
        expect(classifyLines("---\nx")).toEqual(["rule", "text"]);
    });

    it("tracks multi-line math and closes single-line math", () => {
        expect(classifyLines("$$\nx\n$$\ny")).toEqual(["math", "math", "math", "text"]);
        expect(classifyLines("$$ x $$\ny")).toEqual(["math", "text"]);
    });

    it("treats an underlined paragraph as a heading", () => {
        expect(classifyLines("Title\n===")).toEqual(["heading", "heading"]);
    });

    it("returns one row per line", () => {
        expect(classifyLines("")).toEqual(["blank"]);
        expect(classifyLines("a\nb\n")).toHaveLength(3);
    });
});

describe("fitRows", () => {
    it("leaves short documents alone", () => {
        expect(fitRows(["text", "blank"], 5)).toEqual(["text", "blank"]);
    });

    it("keeps headings visible when rows merge", () => {
        expect(fitRows(["text", "heading", "list", "blank"], 2)).toEqual(["heading", "list"]);
    });
});

describe("swatches", () => {
    it("round-trips every kind", () => {
        const encoded = encodeSwatch("# A\n\ntext\n\n- b\n\n> c");
        expect(decodeSwatch(encoded)).toEqual(["heading", "text", "list", "quote"]);
        expect(new Set(THREAD_KINDS).size).toBe(11);
    });

    it("caps the length and ignores unknown codes", () => {
        expect(encodeSwatch("a\n".repeat(200))).toHaveLength(SWATCH_ROWS);
        expect(decodeSwatch("h?t")).toEqual(["heading", "text"]);
    });
});

describe("changedRange", () => {
    it("isolates an inserted row", () => {
        expect(changedRange(["heading", "text"], ["heading", "list", "text"])).toEqual({
            from: 1,
            to: 2,
        });
    });

    it("is empty when nothing changed", () => {
        const { from, to } = changedRange(["text"], ["text"]);
        expect(to - from).toBe(0);
    });
});
