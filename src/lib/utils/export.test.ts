import { version as katexVersion } from "katex/package.json";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    copyHtmlToClipboard,
    copyRichText,
    EXPORT_FORMATS,
    exportDocument,
    renderHtmlForExport,
} from "./export";

interface FakeAnchor {
    href: string;
    download: string;
    click: ReturnType<typeof vi.fn>;
}

let anchor: FakeAnchor;
let capturedBlob: Blob | null;
let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;

function requireCapturedBlob(): Blob {
    if (!capturedBlob) {
        throw new Error("exportDocument did not create a Blob");
    }
    return capturedBlob;
}

beforeEach(() => {
    anchor = { href: "", download: "", click: vi.fn() };
    capturedBlob = null;
    createObjectURL = vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return "blob:mock-url";
    });
    revokeObjectURL = vi.fn();
    writeText = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("document", { createElement: vi.fn(() => anchor) });
    vi.stubGlobal("navigator", { clipboard: { writeText } });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("EXPORT_FORMATS", () => {
    it("defines the exact export catalogue", () => {
        expect(EXPORT_FORMATS).toEqual([
            {
                id: "html",
                label: "HTML Document",
                extension: ".html",
                mimeType: "text/html",
            },
            {
                id: "md",
                label: "Markdown",
                extension: ".md",
                mimeType: "text/markdown",
            },
            {
                id: "txt",
                label: "Plain Text",
                extension: ".txt",
                mimeType: "text/plain",
            },
        ]);
    });
});

describe("exportDocument", () => {
    it("wraps rendered HTML in a standalone document and triggers a download", async () => {
        exportDocument("html", "# Heading", "<h1>Heading</h1>", "My <Notes>.md");

        const html = await requireCapturedBlob().text();
        expect(html).toContain("<!DOCTYPE html>");
        expect(html).toContain("<title>My &lt;Notes&gt;</title>");
        expect(html).toContain("<h1>Heading</h1>");
        expect(requireCapturedBlob().type).toBe("text/html");
        expect(anchor.href).toBe("blob:mock-url");
        expect(anchor.download).toBe("My <Notes>.html");
        expect(anchor.click).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    });

    it("escapes HTML characters in the document title", async () => {
        exportDocument("html", "", "<p>x</p>", 'a"b&c<d>.md');

        const html = await requireCapturedBlob().text();
        expect(html).toContain("<title>a&quot;b&amp;c&lt;d&gt;</title>");
    });

    it("inlines embedded KaTeX CSS instead of CDN links", async () => {
        exportDocument("html", "# H", "<h1>H</h1>", "doc.md", ".katex{color:red}");

        const html = await requireCapturedBlob().text();
        expect(html).toContain("<style>.katex{color:red}</style>");
        expect(html).not.toContain("cdn.jsdelivr.net");
    });

    it("falls back to the KaTeX CDN link when no embedded CSS is provided", async () => {
        exportDocument("html", "# H", "<h1>H</h1>", "doc.md");

        const html = await requireCapturedBlob().text();
        expect(html).toContain("cdn.jsdelivr.net/npm/katex");
    });

    it("pins the KaTeX CDN fallback to the bundled KaTeX version", async () => {
        exportDocument("html", "# H", "<h1>H</h1>", "doc.md");

        const html = await requireCapturedBlob().text();
        expect(html).toContain(`katex@${katexVersion}/dist/katex.min.css`);
    });

    it("exports raw markdown unchanged with the markdown MIME type", async () => {
        exportDocument("md", "# Keep **this**", "<h1>Ignored</h1>", "notes.md");

        expect(await requireCapturedBlob().text()).toBe("# Keep **this**");
        expect(requireCapturedBlob().type).toBe("text/markdown");
        expect(anchor.download).toBe("notes.md");
        expect(anchor.click).toHaveBeenCalledTimes(1);
    });

    it("strips frontmatter when exporting plain text", async () => {
        exportDocument("txt", "---\ntitle: X\n---\n\nHello", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("Hello");
        expect(requireCapturedBlob().type).toBe("text/plain");
    });

    it("strips headings and emphasis when exporting plain text", async () => {
        exportDocument("txt", "# Title\n\n**bold** and *italic*", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("Title\n\nbold and italic");
    });

    it("removes link URLs while keeping the link text", async () => {
        exportDocument("txt", "[text](https://example.com)", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("text");
    });

    it("removes inline code backticks", async () => {
        exportDocument("txt", "`code`", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("code");
    });

    it("keeps image alt text while removing image syntax", async () => {
        exportDocument("txt", "![alt](img.png)", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("alt");
    });

    it("keeps code block text while removing fence delimiters", async () => {
        exportDocument("txt", "Before\n\n```js\nconst x = 1;\n```\n\nAfter", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("Before\n\nconst x = 1;\n\nAfter");
    });

    it("removes unordered list markers", async () => {
        exportDocument("txt", "- one\n- two", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("one\ntwo");
    });

    it("removes blockquote markers", async () => {
        exportDocument("txt", "> quote", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("quote");
    });

    it("removes horizontal rules", async () => {
        exportDocument("txt", "text\n\n---\n\nmore", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("text\n\nmore");
    });

    it("preserves the blank line before a blockquote", async () => {
        exportDocument("txt", "one\n\n> quote", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("one\n\nquote");
    });

    it("preserves the blank line before a list", async () => {
        exportDocument("txt", "one\n\n- two", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("one\n\ntwo");
    });

    it("keeps tilde-fenced code block text", async () => {
        exportDocument("txt", "Before\n\n~~~js\nconst x = 1;\n~~~\n\nAfter", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("Before\n\nconst x = 1;\n\nAfter");
    });

    it("preserves sections between horizontal rules", async () => {
        exportDocument("txt", "Intro\n\n---\n\nMiddle section\n\n---\n\nEnd", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("Intro\n\nMiddle section\n\nEnd");
    });

    it("keeps markdown-like lines inside code blocks verbatim", async () => {
        exportDocument("txt", "```\n# not a heading\n- not a list\n```\n\nAfter", "", "doc.md");

        expect(await requireCapturedBlob().text()).toBe("# not a heading\n- not a list\n\nAfter");
    });

    it("does nothing for an unknown format id", () => {
        exportDocument("docx", "content", "<p>x</p>", "file.md");

        expect(createObjectURL).not.toHaveBeenCalled();
        expect(anchor.click).not.toHaveBeenCalled();
        expect(revokeObjectURL).not.toHaveBeenCalled();
    });

    it("appends the extension to a file name that has none", () => {
        exportDocument("md", "content", "", "notes");

        expect(anchor.download).toBe("notes.md");
    });

    it("replaces only the final extension of a multi-dot file name", () => {
        exportDocument("md", "content", "", "archive.v2.md");

        expect(anchor.download).toBe("archive.v2.md");
    });
});

describe("copyRichText", () => {
    it("offers formatted HTML with the markdown as its plain-text form", async () => {
        const write = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal("navigator", { clipboard: { write } });
        vi.stubGlobal(
            "ClipboardItem",
            class {
                constructor(readonly parts: Record<string, Blob>) {}
            },
        );

        await copyRichText("<b>a</b>", "**a**");

        const { parts } = write.mock.calls[0][0][0];
        expect(await parts["text/html"].text()).toBe("<b>a</b>");
        expect(await parts["text/plain"].text()).toBe("**a**");
    });
});

describe("copyHtmlToClipboard", () => {
    it("writes the HTML to the system clipboard", async () => {
        await copyHtmlToClipboard("<p>Hello</p>");

        expect(writeText).toHaveBeenCalledWith("<p>Hello</p>");
    });

    it("propagates clipboard rejection to the caller", async () => {
        const failure = new Error("clipboard permission denied");
        writeText.mockRejectedValueOnce(failure);

        await expect(copyHtmlToClipboard("<p>Hello</p>")).rejects.toBe(failure);
    });
});

describe("renderHtmlForExport", () => {
    it("renders the current content fresh, excluding frontmatter", async () => {
        const html = await renderHtmlForExport("---\ntitle: X\n---\n\n# Fresh heading");

        expect(html).toContain('<h1 id="fresh-heading">Fresh heading</h1>');
        expect(html).not.toContain("title: X");
    });

    it("renders content that the preview never rendered", async () => {
        const html = await renderHtmlForExport("# Only typed, never previewed");

        expect(html).toContain("Only typed, never previewed");
    });
});
