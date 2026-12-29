import { describe, expect, it } from "vitest";
import {
    extractHeadings,
    formatFieldValue,
    generateHeadingId,
    isEditableFieldValue,
    parseFrontmatter,
    removeFrontmatterField,
    setFrontmatterField,
} from "./frontmatter";

// generateHeadingId
describe("generateHeadingId", () => {
    it("converts text to lowercase kebab-case", () => {
        expect(generateHeadingId("Hello World")).toBe("hello-world");
    });

    it("strips special characters while preserving hyphens", () => {
        expect(generateHeadingId("C++ & Rust!")).toBe("c-rust");
    });

    it("collapses consecutive hyphens into one", () => {
        expect(generateHeadingId("foo - - bar")).toBe("foo-bar");
    });

    it("trims leading and trailing hyphens", () => {
        expect(generateHeadingId(" -hello- ")).toBe("hello");
    });

    it("returns empty string for input with only special characters", () => {
        expect(generateHeadingId("!!@@##")).toBe("");
    });

    it("handles empty string input", () => {
        expect(generateHeadingId("")).toBe("");
    });

    it("handles numeric-only text", () => {
        expect(generateHeadingId("123 456")).toBe("123-456");
    });

    it("preserves underscores as word characters", () => {
        expect(generateHeadingId("hello_world test")).toBe("hello_world-test");
    });

    it("handles mixed whitespace types", () => {
        expect(generateHeadingId("hello\tworld")).toBe("hello-world");
    });

    it("collapses repeated spaces into a single hyphen", () => {
        expect(generateHeadingId("hello   world")).toBe("hello-world");
    });

    it("preserves accented Unicode letters", () => {
        expect(generateHeadingId("Café")).toBe("café");
        expect(generateHeadingId("Résumé")).toBe("résumé");
    });

    it("preserves non-Latin letters", () => {
        expect(generateHeadingId("日本語")).toBe("日本語");
        expect(generateHeadingId("Привет мир")).toBe("привет-мир");
    });

    it("preserves combining marks in decomposed text", () => {
        expect(generateHeadingId("Cafe\u0301")).toBe("cafe\u0301");
    });

    it("returns empty string for a hyphens-only input", () => {
        expect(generateHeadingId("--")).toBe("");
    });

    it("collapses repeated hyphens between words", () => {
        expect(generateHeadingId("a--b")).toBe("a-b");
    });
});

// parseFrontmatter
describe("parseFrontmatter", () => {
    it("parses valid frontmatter with key-value pairs", () => {
        const input = "---\ntitle: Hello\nauthor: World\n---\n\nBody here";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({ title: "Hello", author: "World" });
        expect(result.content).toBe("\nBody here");
        expect(result.raw).toBe("title: Hello\nauthor: World");
    });

    it("returns empty data when no frontmatter present", () => {
        const input = "Just some content without frontmatter.";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.content).toBe(input);
        expect(result.raw).toBe("");
    });

    it("returns empty data when frontmatter delimiters are incomplete", () => {
        const input = "---\ntitle: Hello\nNo closing delimiter";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.content).toBe(input);
    });

    it("handles frontmatter with boolean and numeric values", () => {
        const input = "---\ndraft: true\ncount: 5\n---\nContent";
        const result = parseFrontmatter(input);
        expect(result.data.draft).toBe(true);
        expect(result.data.count).toBe(5);
    });

    it("handles frontmatter with array values", () => {
        const input = "---\ntags: [svelte, typescript]\n---\nContent";
        const result = parseFrontmatter(input);
        expect(result.data.tags).toEqual(["svelte", "typescript"]);
    });

    it("handles empty frontmatter block", () => {
        const input = "---\n\n---\nContent here";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.content).toBe("Content here");
    });

    it("skips comment lines in frontmatter", () => {
        const input = "---\n# This is a comment\ntitle: Test\n---\nBody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({ title: "Test" });
    });

    it("handles frontmatter with CRLF line endings", () => {
        const input = "---\r\ntitle: Hello\r\n---\r\nBody";
        const result = parseFrontmatter(input);
        expect(result.data.title).toBe("Hello");
    });

    it("handles content that is entirely frontmatter with no body", () => {
        const input = "---\ntitle: No body\n---\n";
        const result = parseFrontmatter(input);
        expect(result.data.title).toBe("No body");
        expect(result.content).toBe("");
    });

    it("returns an empty result for empty input", () => {
        const result = parseFrontmatter("");
        expect(result.data).toEqual({});
        expect(result.content).toBe("");
        expect(result.raw).toBe("");
    });

    it("reports an error for malformed YAML instead of silently skipping lines", () => {
        const input = "---\nnotakey\ntitle: X\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.error).not.toBeNull();
        expect(result.content).toBe("body");
    });

    it("keeps colons inside values", () => {
        const input = "---\nurl: http://example.com\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data.url).toBe("http://example.com");
    });

    it("reports duplicate keys as an error", () => {
        const input = "---\na: 1\na: 2\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.error).toContain("unique");
    });

    it("preserves nested map structure", () => {
        const input = "---\nsocial:\n  twitter: someone\n  mastodon: other\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({ social: { twitter: "someone", mastodon: "other" } });
        expect(result.error).toBeNull();
    });

    it("reports a non-mapping frontmatter block as an error", () => {
        const input = "---\njust a scalar\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.error).not.toBeNull();
    });

    it("does not parse frontmatter that does not start at the beginning", () => {
        const input = "leading\n---\ntitle: X\n---\nbody";
        const result = parseFrontmatter(input);
        expect(result.data).toEqual({});
        expect(result.content).toBe(input);
    });

    it("preserves later delimiters inside the body", () => {
        const input = "---\ntitle: X\n---\nbody\n---\nmore";
        const result = parseFrontmatter(input);
        expect(result.content).toBe("body\n---\nmore");
    });

    it("parses frontmatter with no trailing newline after the closing delimiter", () => {
        const result = parseFrontmatter("---\ntitle: X\n---");
        expect(result.data).toEqual({ title: "X" });
        expect(result.content).toBe("");
    });
});

// setFrontmatterField
describe("setFrontmatterField", () => {
    const source = "---\n# keep this comment\ntitle: Original\ntags: [a, b]\n---\nBody text";

    it("edits a value while preserving comments and untouched fields", () => {
        const result = setFrontmatterField(source, "title", "Changed");

        expect(result).toContain("# keep this comment");
        expect(result).toContain("title: Changed");
        expect(parseFrontmatter(result).data.tags).toEqual(["a", "b"]);
        expect(result).toContain("Body text");
    });

    it("preserves nested structure when editing a sibling field", () => {
        const nested = "---\ntitle: T\nsocial:\n  twitter: someone\n---\nBody";
        const result = setFrontmatterField(nested, "title", "New");

        expect(result).toContain("social:\n  twitter: someone");
        expect(parseFrontmatter(result).data).toEqual({
            title: "New",
            social: { twitter: "someone" },
        });
    });

    it("preserves key order", () => {
        const result = setFrontmatterField("---\nz: 1\na: 2\n---\n", "z", "9");

        expect(result.indexOf("z:")).toBeLessThan(result.indexOf("a:"));
    });

    it("adds a new field", () => {
        const result = setFrontmatterField(source, "draft", "true");

        expect(parseFrontmatter(result).data.draft).toBe(true);
    });

    it("creates a frontmatter block when none exists", () => {
        const result = setFrontmatterField("# Just a doc", "title", "Added");

        expect(result.startsWith("---\n")).toBe(true);
        expect(result).toContain("# Just a doc");
        expect(parseFrontmatter(result).data.title).toBe("Added");
    });

    it("coerces values using YAML rules", () => {
        const base = "---\n\n---\n";

        expect(parseFrontmatter(setFrontmatterField(base, "n", "42")).data.n).toBe(42);
        expect(parseFrontmatter(setFrontmatterField(base, "b", "true")).data.b).toBe(true);
        expect(parseFrontmatter(setFrontmatterField(base, "arr", "[a, b]")).data.arr).toEqual([
            "a",
            "b",
        ]);
        expect(parseFrontmatter(setFrontmatterField(base, "s", "hello world")).data.s).toBe(
            "hello world",
        );
        expect(parseFrontmatter(setFrontmatterField(base, "q", '"42"')).data.q).toBe("42");
        expect(parseFrontmatter(setFrontmatterField(base, "empty", "")).data.empty).toBe("");
        expect(parseFrontmatter(setFrontmatterField(base, "date", "2026-01-01")).data.date).toBe(
            "2026-01-01",
        );
    });

    it("keeps repeated edits stable", () => {
        const once = setFrontmatterField(source, "title", "Changed");
        const twice = setFrontmatterField(once, "title", "Changed");

        expect(twice).toBe(once);
    });

    it("preserves the body and its separator exactly", () => {
        for (const doc of ["---\ntitle: T\n---\nBody", "---\ntitle: T\n---\n\nBody"]) {
            const result = setFrontmatterField(doc, "title", "X");

            expect(parseFrontmatter(result).content).toBe(parseFrontmatter(doc).content);
        }
    });

    it("round-trips values with newlines, commas, and quotes", () => {
        const base = "---\n\n---\n";
        const note = setFrontmatterField(base, "note", '"line1\\nline2"');

        expect(parseFrontmatter(note).data.note).toBe("line1\nline2");

        const tags = setFrontmatterField(base, "tags", '["a,b", "c"]');
        expect(parseFrontmatter(tags).data.tags).toEqual(["a,b", "c"]);
    });

    it("refuses to edit invalid YAML", () => {
        expect(() => setFrontmatterField("---\na: 1\na: 2\n---\n", "a", "3")).toThrow();
    });
});

// removeFrontmatterField
describe("removeFrontmatterField", () => {
    it("removes a field and preserves the remaining YAML", () => {
        const source = "---\ntitle: T\n# author comment\nauthor: A\n---\nBody";
        const result = removeFrontmatterField(source, "title");

        expect(result).toContain("# author comment");
        expect(result).toContain("author: A");
        expect(result).not.toContain("title:");
    });

    it("removes the whole block when the last field is removed", () => {
        const result = removeFrontmatterField("---\ntitle: T\n---\nBody", "title");

        expect(result).toBe("Body");
    });

    it("removes a nested field entirely", () => {
        const source = "---\ntitle: T\nsocial:\n  twitter: x\n---\nBody";
        const result = removeFrontmatterField(source, "social");

        expect(parseFrontmatter(result).data).toEqual({ title: "T" });
    });

    it("refuses to edit invalid YAML", () => {
        expect(() => removeFrontmatterField("---\nbad: [\n---\n", "bad")).toThrow();
    });
});

// field value helpers
describe("field value helpers", () => {
    it("formats scalars, arrays, null, and nested values", () => {
        expect(formatFieldValue("text")).toBe("text");
        expect(formatFieldValue(42)).toBe("42");
        expect(formatFieldValue(null)).toBe("null");
        expect(formatFieldValue(["a", "b"])).toBe("[a, b]");
        expect(formatFieldValue({ twitter: "x" })).toBe("twitter: x");
    });

    it("marks flat values editable and nested values read-only", () => {
        expect(isEditableFieldValue("text")).toBe(true);
        expect(isEditableFieldValue(42)).toBe(true);
        expect(isEditableFieldValue(null)).toBe(true);
        expect(isEditableFieldValue(["a", "b"])).toBe(true);
        expect(isEditableFieldValue({ twitter: "x" })).toBe(false);
        expect(isEditableFieldValue([{ a: 1 }])).toBe(false);
    });
});

// extractHeadings
describe("extractHeadings", () => {
    it("extracts headings with correct levels, text, and ids", () => {
        const md = "# Title\n\n## Section\n\n### Subsection";
        const headings = extractHeadings(md);
        expect(headings).toEqual([
            { level: 1, text: "Title", id: "title" },
            { level: 2, text: "Section", id: "section" },
            { level: 3, text: "Subsection", id: "subsection" },
        ]);
    });

    it("returns empty array for markdown with no headings", () => {
        expect(extractHeadings("Just regular text.")).toEqual([]);
    });

    it("returns empty array for empty string", () => {
        expect(extractHeadings("")).toEqual([]);
    });

    it("ignores headings inside code blocks", () => {
        const md = "# Real heading\n\n```\n# Not a heading\n```\n\n## After code";
        const headings = extractHeadings(md);
        expect(headings).toHaveLength(2);
        expect(headings[0].text).toBe("Real heading");
        expect(headings[1].text).toBe("After code");
    });

    it("strips trailing hashes from ATX headings", () => {
        const md = "## Hello World ##";
        const headings = extractHeadings(md);
        expect(headings[0].text).toBe("Hello World");
    });

    it("handles all six heading levels", () => {
        const md = ["# H1", "## H2", "### H3", "#### H4", "##### H5", "###### H6"].join("\n");
        const headings = extractHeadings(md);
        expect(headings).toHaveLength(6);
        expect(headings.map((h) => h.level)).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it("does not match non-heading lines starting with hash", () => {
        const md = "#hashtag without space\n# Real Heading";
        const headings = extractHeadings(md);
        expect(headings).toHaveLength(1);
        expect(headings[0].text).toBe("Real Heading");
    });

    it("handles multiple code blocks correctly", () => {
        const md = [
            "# Before",
            "```",
            "# Inside first",
            "```",
            "## Between",
            "```",
            "# Inside second",
            "```",
            "### After",
        ].join("\n");
        const headings = extractHeadings(md);
        expect(headings).toHaveLength(3);
        expect(headings.map((h) => h.text)).toEqual(["Before", "Between", "After"]);
    });

    it("generates unique slugs for headings with special chars", () => {
        const md = "## Hello, World! 🎉";
        const headings = extractHeadings(md);
        expect(headings[0].id).toBe("hello-world");
    });

    it("ignores a hash without a following space", () => {
        expect(extractHeadings("#NoSpace")).toEqual([]);
    });

    it("ignores an indented heading", () => {
        expect(extractHeadings("  # Indented")).toEqual([]);
    });

    it("ignores a heading marker with no text", () => {
        expect(extractHeadings("# ")).toEqual([]);
    });

    it("ignores a bare hash sequence", () => {
        expect(extractHeadings("##")).toEqual([]);
    });

    it("extracts setext headings", () => {
        expect(extractHeadings("Title\n=====")).toEqual([{ level: 1, text: "Title", id: "title" }]);
        expect(extractHeadings("Subtitle\n-----")).toEqual([
            { level: 2, text: "Subtitle", id: "subtitle" },
        ]);
    });

    it("joins multi-line setext paragraph text", () => {
        expect(extractHeadings("First line\nsecond line\n===")).toEqual([
            { level: 1, text: "First line second line", id: "first-line-second-line" },
        ]);
    });

    it("does not treat a horizontal rule after a blank line as a setext heading", () => {
        expect(extractHeadings("Text\n\n---\n\nMore")).toEqual([]);
    });

    it("does not treat a rule after a list item as a setext heading", () => {
        expect(extractHeadings("- item\n---")).toEqual([]);
    });

    it("ignores setext-style lines inside code blocks", () => {
        expect(extractHeadings("```\nTitle\n===\n```\n\n# Real")).toEqual([
            { level: 1, text: "Real", id: "real" },
        ]);
    });

    it("trims surrounding whitespace from heading text", () => {
        const headings = extractHeadings("#   Spaced   ");
        expect(headings).toEqual([{ level: 1, text: "Spaced", id: "spaced" }]);
    });

    it("allocates unique ids for repeated heading text", () => {
        const headings = extractHeadings("# Same\n## Same\n### Same");
        expect(headings.map((h) => h.id)).toEqual(["same", "same-1", "same-2"]);
    });

    it("allocates unique ids for repeated Unicode headings", () => {
        const headings = extractHeadings("# 日本語\n## 日本語");
        expect(headings.map((h) => h.id)).toEqual(["日本語", "日本語-1"]);
    });

    it("aligns emoji shortcode heading ids with the rendered emoji text", () => {
        const headings = extractHeadings("## Hello :smile:");
        expect(headings).toEqual([{ level: 2, text: "Hello :smile:", id: "hello" }]);
    });

    it("ignores headings inside a fenced block that declares a language", () => {
        const md = "```js\n# not a heading\n```\n# yes";
        const headings = extractHeadings(md);
        expect(headings).toEqual([{ level: 1, text: "yes", id: "yes" }]);
    });

    it("ignores headings inside a tilde-fenced block", () => {
        const md = "~~~\n# not a heading\n~~~\n# yes";
        const headings = extractHeadings(md);
        expect(headings).toEqual([{ level: 1, text: "yes", id: "yes" }]);
    });
});
