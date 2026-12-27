import { describe, expect, it } from "vitest";
import { applyLintFix, fixAllLint, isFixable } from "./lint-fix";
import { lintMarkdown } from "./linter";

describe("applyLintFix", () => {
    it("fixes only the reported line", () => {
        const content = "a   \nb   ";
        const [first] = lintMarkdown(content);
        expect(applyLintFix(content, first)).toBe("a\nb   ");
    });

    it("leaves rules that need judgment unchanged", () => {
        const content = "# A\n\n### B";
        const [skip] = lintMarkdown(content);
        expect(skip.ruleId).toBe("heading-increment");
        expect(isFixable(skip, content)).toBe(false);
        expect(applyLintFix(content, skip)).toBe(content);
    });

    it("ignores a diagnostic for a line that no longer exists", () => {
        const [stale] = lintMarkdown("a\nb   ");
        expect(applyLintFix("a", stale)).toBe("a");
    });

    it("does not touch seven hashes", () => {
        const [seven] = lintMarkdown("####### x");
        expect(isFixable(seven, "####### x")).toBe(false);
    });
});

describe("fixAllLint", () => {
    it("repairs every fixable rule in one go", () => {
        const messy = "#Title  \t\n\n\n\n\n- a\n* b\n- c\n\nSee https://example.com/a.";
        const fixed = fixAllLint(messy);
        expect(fixed).toBe("# Title\n\n\n- a\n- b\n- c\n\nSee <https://example.com/a>.");
        expect(lintMarkdown(fixed)).toEqual([]);
    });

    it("leaves code blocks and clean text alone", () => {
        const clean = "# A\n\n```\n#x   \n```";
        expect(fixAllLint(clean)).toBe(clean);
    });
});
