import { describe, expect, it } from "vitest";
import { lintMarkdown } from "./linter";

/** Filters diagnostics to those matching the given rule ID. */
function findByRule(diagnostics: ReturnType<typeof lintMarkdown>, ruleId: string) {
    return diagnostics.filter((d) => d.ruleId === ruleId);
}

// no-trailing-spaces
describe("lintMarkdown: no-trailing-spaces", () => {
    it("detects trailing spaces on non-empty lines", () => {
        const diags = lintMarkdown("Hello   \n");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(1);
        expect(matches[0].line).toBe(1);
        expect(matches[0].severity).toBe("warning");
    });

    it("detects a single trailing space", () => {
        const diags = lintMarkdown("Hello \n");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(1);
    });

    it("detects a trailing tab", () => {
        const diags = lintMarkdown("Hello\t\n");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(1);
    });

    it("allows intentional two-space line break at end", () => {
        const diags = lintMarkdown("Hello  \n");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(0);
    });

    it("does not flag lines without trailing spaces", () => {
        const diags = lintMarkdown("Clean line\nAnother clean line");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(0);
    });

    it("does not flag blank lines (whitespace-only)", () => {
        const diags = lintMarkdown("Line\n   \nNext");
        const matches = findByRule(diags, "no-trailing-spaces");
        expect(matches).toHaveLength(0);
    });
});

// no-multiple-blank-lines
describe("lintMarkdown: no-multiple-blank-lines", () => {
    it("reports one diagnostic for three consecutive blank lines", () => {
        const diags = lintMarkdown("Hello\n\n\n\nWorld");
        const matches = findByRule(diags, "no-multiple-blank-lines");
        expect(matches).toHaveLength(1);
        expect(matches[0].line).toBe(4);
    });

    it("reports two diagnostics for four consecutive blank lines", () => {
        const diags = lintMarkdown("Hello\n\n\n\n\nWorld");
        const matches = findByRule(diags, "no-multiple-blank-lines");
        expect(matches).toHaveLength(2);
    });

    it("allows two consecutive blank lines", () => {
        const diags = lintMarkdown("Hello\n\n\nWorld");
        const matches = findByRule(diags, "no-multiple-blank-lines");
        expect(matches).toHaveLength(0);
    });

    it("allows single blank lines between paragraphs", () => {
        const diags = lintMarkdown("Paragraph 1\n\nParagraph 2");
        const matches = findByRule(diags, "no-multiple-blank-lines");
        expect(matches).toHaveLength(0);
    });
});

// heading-space-after-hash
describe("lintMarkdown: heading-space-after-hash", () => {
    it("detects missing space after heading hash", () => {
        const diags = lintMarkdown("#Heading");
        const matches = findByRule(diags, "heading-space-after-hash");
        expect(matches).toHaveLength(1);
        expect(matches[0].severity).toBe("error");
    });

    it("passes for properly spaced headings", () => {
        const diags = lintMarkdown("# Heading");
        const matches = findByRule(diags, "heading-space-after-hash");
        expect(matches).toHaveLength(0);
    });

    it("detects issue for multiple heading levels", () => {
        const diags = lintMarkdown("##NoSpace\n###AlsoNoSpace");
        const matches = findByRule(diags, "heading-space-after-hash");
        expect(matches).toHaveLength(2);
    });
});

// heading-increment
describe("lintMarkdown: heading-increment", () => {
    it("detects skipped heading level (h1 to h3)", () => {
        const diags = lintMarkdown("# Title\n\n### Skipped");
        const matches = findByRule(diags, "heading-increment");
        expect(matches).toHaveLength(1);
        expect(matches[0].message).toContain("h1");
        expect(matches[0].message).toContain("h3");
    });

    it("passes for sequential heading levels", () => {
        const diags = lintMarkdown("# Title\n\n## Section\n\n### Subsection");
        const matches = findByRule(diags, "heading-increment");
        expect(matches).toHaveLength(0);
    });

    it("allows going from deeper to shallower level", () => {
        const diags = lintMarkdown("# Title\n\n## Section\n\n### Sub\n\n## Another Section");
        const matches = findByRule(diags, "heading-increment");
        expect(matches).toHaveLength(0);
    });

    it("does not flag the first heading at any level", () => {
        const diags = lintMarkdown("### First Heading");
        const matches = findByRule(diags, "heading-increment");
        expect(matches).toHaveLength(0);
    });

    it("detects a multi-level skip from h1 to h4", () => {
        const diags = lintMarkdown("# Title\n\n#### Deep");
        const matches = findByRule(diags, "heading-increment");
        expect(matches).toHaveLength(1);
        expect(matches[0].message).toContain("h1");
        expect(matches[0].message).toContain("h4");
    });
});

// no-duplicate-heading
describe("lintMarkdown: no-duplicate-heading", () => {
    it("detects duplicate heading text", () => {
        const diags = lintMarkdown("# Title\n\n# Title");
        const matches = findByRule(diags, "no-duplicate-heading");
        expect(matches).toHaveLength(1);
        expect(matches[0].severity).toBe("info");
    });

    it("detects duplicates case-insensitively", () => {
        const diags = lintMarkdown("## Hello\n\n## hello");
        const matches = findByRule(diags, "no-duplicate-heading");
        expect(matches).toHaveLength(1);
    });

    it("allows different heading texts", () => {
        const diags = lintMarkdown("# First\n\n# Second");
        const matches = findByRule(diags, "no-duplicate-heading");
        expect(matches).toHaveLength(0);
    });
});

// line-length
describe("lintMarkdown: line-length", () => {
    it("detects lines exceeding 300 characters", () => {
        const longLine = "x".repeat(301);
        const diags = lintMarkdown(longLine);
        const matches = findByRule(diags, "line-length");
        expect(matches).toHaveLength(1);
        expect(matches[0].message).toContain("301");
    });

    it("passes for lines at exactly 300 characters", () => {
        const line = "x".repeat(300);
        const diags = lintMarkdown(line);
        const matches = findByRule(diags, "line-length");
        expect(matches).toHaveLength(0);
    });

    it("exempts table lines from line length check", () => {
        const tableLine = `| ${"x".repeat(350)} |`;
        const diags = lintMarkdown(tableLine);
        const matches = findByRule(diags, "line-length");
        expect(matches).toHaveLength(0);
    });

    it("exempts image lines from line length check", () => {
        const imgLine = `![${"x".repeat(350)}](url)`;
        const diags = lintMarkdown(imgLine);
        const matches = findByRule(diags, "line-length");
        expect(matches).toHaveLength(0);
    });

    it("exempts reference-style link definition lines", () => {
        const refLine = `[label]: ${"x".repeat(350)}`;
        const diags = lintMarkdown(refLine);
        const matches = findByRule(diags, "line-length");
        expect(matches).toHaveLength(0);
    });
});

// heading-length
describe("lintMarkdown: heading-length", () => {
    it("detects headings exceeding 100 characters", () => {
        const heading = `# ${"x".repeat(101)}`;
        const diags = lintMarkdown(heading);
        const matches = findByRule(diags, "heading-length");
        expect(matches).toHaveLength(1);
        expect(matches[0].severity).toBe("warning");
    });

    it("passes for headings at exactly 100 characters", () => {
        const heading = `# ${"x".repeat(100)}`;
        const diags = lintMarkdown(heading);
        const matches = findByRule(diags, "heading-length");
        expect(matches).toHaveLength(0);
    });
});

// no-empty-link
describe("lintMarkdown: no-empty-link", () => {
    it("detects links with empty URL", () => {
        const diags = lintMarkdown("[click here]()");
        const matches = findByRule(diags, "no-empty-link");
        expect(matches).toHaveLength(1);
        expect(matches[0].severity).toBe("error");
    });

    it("detects links with whitespace-only URL", () => {
        const diags = lintMarkdown("[click here](  )");
        const matches = findByRule(diags, "no-empty-link");
        expect(matches).toHaveLength(1);
    });

    it("passes for links with valid URLs", () => {
        const diags = lintMarkdown("[click](https://example.com)");
        const matches = findByRule(diags, "no-empty-link");
        expect(matches).toHaveLength(0);
    });

    it("detects a link with empty text and empty URL", () => {
        const diags = lintMarkdown("[]()");
        const matches = findByRule(diags, "no-empty-link");
        expect(matches).toHaveLength(1);
    });
});

// no-bare-url
describe("lintMarkdown: no-bare-url", () => {
    it("detects bare URLs not wrapped in markdown link", () => {
        const diags = lintMarkdown("Visit https://example.com today");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(1);
    });

    it("passes for URLs in markdown links", () => {
        const diags = lintMarkdown("[link](https://example.com)");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });

    it("passes for URLs in angle brackets", () => {
        const diags = lintMarkdown("<https://example.com>");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });

    it("ignores URLs inside code blocks", () => {
        const md = "```\nhttps://example.com\n```";
        const diags = lintMarkdown(md);
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });

    it("ignores URLs inside inline code", () => {
        const diags = lintMarkdown("`https://example.com`");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });

    it("ignores URLs in indented code blocks", () => {
        const diags = lintMarkdown("    https://example.com");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });

    it("ignores URLs inside autolinks", () => {
        const diags = lintMarkdown("[https://example.com]");
        const matches = findByRule(diags, "no-bare-url");
        expect(matches).toHaveLength(0);
    });
});

// list-marker-consistency
describe("lintMarkdown: list-marker-consistency", () => {
    it("detects inconsistent list markers (dash then asterisk)", () => {
        const diags = lintMarkdown("- Item one\n* Item two");
        const matches = findByRule(diags, "list-marker-consistency");
        expect(matches).toHaveLength(1);
    });

    it("passes for consistent dash markers", () => {
        const diags = lintMarkdown("- Item one\n- Item two\n- Item three");
        const matches = findByRule(diags, "list-marker-consistency");
        expect(matches).toHaveLength(0);
    });

    it("passes for consistent asterisk markers", () => {
        const diags = lintMarkdown("* Item one\n* Item two");
        const matches = findByRule(diags, "list-marker-consistency");
        expect(matches).toHaveLength(0);
    });

    it("detects inconsistent list markers (asterisk then dash)", () => {
        const diags = lintMarkdown("* Item one\n- Item two");
        const matches = findByRule(diags, "list-marker-consistency");
        expect(matches).toHaveLength(1);
    });
});

// Frontmatter and code block skipping
describe("lintMarkdown: frontmatter and code block handling", () => {
    it("skips frontmatter content from lint checks", () => {
        const md = "---\ntitle: Test   \ndate: 2024-01-01\n---\n\nClean content";
        const diags = lintMarkdown(md);
        const trailingSpaces = findByRule(diags, "no-trailing-spaces");
        expect(trailingSpaces).toHaveLength(0);
    });

    it("skips content inside code blocks", () => {
        const md = "```\n#NoSpace\n[bad]()\n```";
        const diags = lintMarkdown(md);
        expect(findByRule(diags, "heading-space-after-hash")).toHaveLength(0);
        expect(findByRule(diags, "no-empty-link")).toHaveLength(0);
    });

    it("skips content inside tilde-fenced code blocks", () => {
        const md = "~~~\n#NoSpace\n[bad]()\n~~~";
        const diags = lintMarkdown(md);
        expect(findByRule(diags, "heading-space-after-hash")).toHaveLength(0);
        expect(findByRule(diags, "no-empty-link")).toHaveLength(0);
    });

    it("ignores headings inside code blocks when checking duplicates", () => {
        const md = "```\n# Title\n```\n# Title";
        expect(findByRule(lintMarkdown(md), "no-duplicate-heading")).toHaveLength(0);
    });

    it("ignores headings inside code blocks when checking increments", () => {
        const md = "```\n# inside\n```\n#### Deep";
        expect(findByRule(lintMarkdown(md), "heading-increment")).toHaveLength(0);
    });

    it("ignores list markers inside code blocks", () => {
        const md = "```\n- item\n```\n* real";
        expect(findByRule(lintMarkdown(md), "list-marker-consistency")).toHaveLength(0);
    });

    it("returns no diagnostics for clean markdown", () => {
        const md = "# Title\n\nA paragraph.\n\n## Section\n\nAnother paragraph.";
        expect(lintMarkdown(md)).toEqual([]);
    });

    it("skips the remainder of the document when frontmatter is unclosed", () => {
        const md = "---\ntitle: Test\n#NoSpace";
        expect(lintMarkdown(md)).toEqual([]);
    });

    it("lints a delimiter that is not on the first line", () => {
        const md = "Intro\n\n---\n#NoSpace";
        const diags = lintMarkdown(md);
        expect(findByRule(diags, "heading-space-after-hash")).toHaveLength(1);
    });
});

// Diagnostic structure
describe("lintMarkdown: diagnostic structure", () => {
    it("returns diagnostics with required fields", () => {
        const diags = lintMarkdown("#NoSpace");
        expect(diags).toHaveLength(1);
        const diag = diags[0];
        expect(diag).toHaveProperty("line");
        expect(diag).toHaveProperty("column");
        expect(diag).toHaveProperty("severity");
        expect(diag).toHaveProperty("message");
        expect(diag).toHaveProperty("ruleId");
        expect(typeof diag.line).toBe("number");
        expect(typeof diag.column).toBe("number");
        expect(diag.column).toBe(1);
        expect(typeof diag.message).toBe("string");
        expect(typeof diag.ruleId).toBe("string");
        expect(["error", "warning", "info"]).toContain(diag.severity);
    });

    it("reports correct 1-based line numbers", () => {
        const diags = lintMarkdown("Clean\n#NoSpace");
        const matches = findByRule(diags, "heading-space-after-hash");
        expect(matches).toHaveLength(1);
        expect(matches[0].line).toBe(2);
    });
});
