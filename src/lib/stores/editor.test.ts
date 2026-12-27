import { get } from "svelte/store";
import { beforeEach, describe, expect, it } from "vitest";
import {
    content,
    documentData,
    headings,
    isFullscreen,
    lintDiagnostics,
    lintSummary,
    outline,
    showSidebar,
    statistics,
    viewMode,
} from "./editor";

beforeEach(() => {
    content.set("");
});

describe("documentData", () => {
    it("splits frontmatter from the body", () => {
        content.set("---\ntitle: T\n---\n\nBody");

        expect(get(documentData)).toEqual({
            frontmatter: { title: "T" },
            body: "\nBody",
            frontmatterError: null,
        });
    });

    it("returns empty frontmatter and the full body when none is present", () => {
        content.set("Just body");

        expect(get(documentData)).toEqual({
            frontmatter: {},
            body: "Just body",
            frontmatterError: null,
        });
    });
});

describe("headings", () => {
    it("derives headings from the body only", () => {
        content.set("---\ntitle: T\n---\n\n# Real\n\n## Sub");

        expect(get(headings)).toEqual([
            { level: 1, text: "Real", id: "real" },
            { level: 2, text: "Sub", id: "sub" },
        ]);
    });

    it("returns an empty array when the body has no headings", () => {
        content.set("---\ntitle: T\n---\n\nPlain text");

        expect(get(headings)).toEqual([]);
    });

    it("allocates unique ids for duplicate headings", () => {
        content.set("# Same\n\n# Same");

        expect(get(headings).map((h) => h.id)).toEqual(["same", "same-1"]);
    });

    it("includes setext headings", () => {
        content.set("Title\n===\n\nBody");

        expect(get(headings)).toEqual([{ level: 1, text: "Title", id: "title" }]);
    });
});

describe("outline", () => {
    it("locates headings in the full document, frontmatter included", () => {
        content.set("---\ntitle: T\n---\n\n# Real\n\nTwo\nlines\n---");

        expect(get(outline).map((h) => [h.text, h.line])).toEqual([
            ["Real", 5],
            ["Two lines", 7],
        ]);
    });
});

describe("statistics", () => {
    it("derives statistics from the body only", () => {
        content.set("---\ntitle: T\n---\n\nHello world");

        const stats = get(statistics);
        expect(stats.words).toBe(2);
        expect(stats.paragraphs).toBe(1);
    });
});

describe("lintDiagnostics", () => {
    it("derives diagnostics from the full content including frontmatter", () => {
        content.set("#NoSpace");

        const diagnostics = get(lintDiagnostics);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0].ruleId).toBe("heading-space-after-hash");
    });
});

describe("lintSummary", () => {
    it("aggregates diagnostics by severity", () => {
        content.set("#NoSpace   \n\n# Title\n\n# Title");

        expect(get(lintSummary)).toEqual({ errors: 1, warnings: 1, info: 1, total: 3 });
    });

    it("returns a zeroed summary for clean content", () => {
        content.set("# Title\n\nBody");

        expect(get(lintSummary)).toEqual({ errors: 0, warnings: 0, info: 0, total: 0 });
    });
});

describe("view state defaults", () => {
    it("initializes the view toggles", () => {
        expect(get(viewMode)).toBe("split");
        expect(get(isFullscreen)).toBe(false);
        expect(get(showSidebar)).toBe(false);
    });
});
