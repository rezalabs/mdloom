import { describe, expect, it } from "vitest";
import { insertBlock, toggleLinePrefix, toggleWrap } from "./format-edit";

/** Applies an edit and marks the resulting selection with brackets. */
function wrap(content: string, from: number, to: number, before: string, after = before): string {
    const edit = toggleWrap(content, from, to, before, after);
    const text = content.slice(0, edit.from) + edit.insert + content.slice(edit.to);
    return `${text.slice(0, edit.selectFrom)}[${text.slice(edit.selectFrom, edit.selectTo)}]${text.slice(edit.selectTo)}`;
}

describe("toggleWrap", () => {
    it("wraps a selection and keeps it selected", () => {
        expect(wrap("a b", 0, 1, "**")).toBe("**[a]** b");
    });

    it("inserts a placeholder when nothing is selected", () => {
        expect(wrap("", 0, 0, "**")).toBe("**[text]**");
    });

    it("removes markers around or inside the selection", () => {
        expect(wrap("**a** b", 2, 3, "**")).toBe("[a] b");
        expect(wrap("**a** b", 0, 5, "**")).toBe("[a] b");
    });

    it("keeps bold and italic apart", () => {
        expect(wrap("**a**", 2, 3, "*")).toBe("***[a]***");
        expect(wrap("***a***", 3, 4, "*")).toBe("**[a]**");
        expect(wrap("***a***", 3, 4, "**")).toBe("*[a]*");
        expect(wrap("*a*", 1, 2, "**")).toBe("***[a]***");
    });

    it("always wraps when the markers differ", () => {
        expect(wrap("a", 0, 1, "[", "](url)")).toBe("[[a]](url)");
    });
});

describe("toggleLinePrefix", () => {
    it("prefixes every selected line and skips blanks between them", () => {
        expect(toggleLinePrefix(["a", "", "b"], "- ")).toEqual(["- a", "", "- b"]);
        expect(toggleLinePrefix(["a", "b"], "> ")).toEqual(["> a", "> b"]);
    });

    it("numbers ordered lists", () => {
        expect(toggleLinePrefix(["a", "b", "c"], "1. ")).toEqual(["1. a", "2. b", "3. c"]);
    });

    it("removes the prefix when every line has it", () => {
        expect(toggleLinePrefix(["- a", "- b"], "- ")).toEqual(["a", "b"]);
        expect(toggleLinePrefix(["1. a", "2. b"], "1. ")).toEqual(["a", "b"]);
        expect(toggleLinePrefix(["# a"], "# ")).toEqual(["a"]);
    });

    it("converts between list types without nesting", () => {
        expect(toggleLinePrefix(["- a", "- b"], "1. ")).toEqual(["1. a", "2. b"]);
        expect(toggleLinePrefix(["- a"], "- [ ] ")).toEqual(["- [ ] a"]);
        expect(toggleLinePrefix(["- [x] a"], "- ")).toEqual(["- a"]);
        expect(toggleLinePrefix(["  - a"], "1. ")).toEqual(["  1. a"]);
    });

    it("changes heading levels and starts a list on an empty line", () => {
        expect(toggleLinePrefix(["### a"], "# ")).toEqual(["# a"]);
        expect(toggleLinePrefix([""], "- ")).toEqual(["- "]);
    });
});

describe("insertBlock", () => {
    function insert(content: string, at: number): string {
        const edit = insertBlock(content, at, at, "\n---\n");
        return content.slice(0, edit.from) + edit.insert + content.slice(edit.to);
    }

    it("never lets a rule turn the line above into a heading", () => {
        expect(insert("para", 4)).toBe("para\n\n---\n");
        expect(insert("para\n", 5)).toBe("para\n\n---\n");
        expect(insert("para\n\n", 6)).toBe("para\n\n---\n");
        expect(insert("", 0)).toBe("---\n");
    });

    it("splits a line cleanly", () => {
        expect(insert("ab", 1)).toBe("a\n\n---\n\nb");
    });
});
