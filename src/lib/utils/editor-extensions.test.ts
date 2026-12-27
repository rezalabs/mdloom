import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { activeFormatsAt, enclosingFormat } from "./editor-extensions";

/** Builds a state with the cursor where "|" stands in the text. */
function stateAt(marked: string): EditorState {
    const cursor = marked.indexOf("|");
    return EditorState.create({
        doc: marked.replace("|", ""),
        selection: { anchor: cursor },
        extensions: yamlFrontmatter({ content: markdown({ base: markdownLanguage }) }),
    });
}

describe("activeFormatsAt", () => {
    it.each([
        ["a **b|c** d", ["bold"]],
        ["a ***b|c*** d", ["bold", "italic"]],
        ["## He|ading", ["heading-2"]],
        ["- it|em", ["unordered-list"]],
        ["- [ ] ta|sk", ["task-list"]],
        ["> 1. o|ne", ["blockquote", "ordered-list"]],
        ["---\ntitle: a\n---\n\n`co|de`", ["code-inline"]],
        ["pla|in", []],
    ])("reads %j", (marked, expected) => {
        expect([...activeFormatsAt(stateAt(marked))].sort()).toEqual([...expected].sort());
    });
});

describe("enclosingFormat", () => {
    it("finds the markers around the cursor", () => {
        const found = enclosingFormat(stateAt("a **b|c** d"), "bold");
        expect([found?.open.from, found?.close.to]).toEqual([2, 8]);
        expect(enclosingFormat(stateAt("a **b|c** d"), "italic")).toBeNull();
    });
});
