import { afterEach, describe, expect, it, vi } from "vitest";
import { cancelPendingRender, renderMarkdown, renderMarkdownDebounced } from "./markdown";

describe("renderMarkdown", () => {
    it("renders an ATX heading with a generated id", async () => {
        const html = await renderMarkdown("# Hello World");

        expect(html).toContain('<h1 id="hello-world">Hello World</h1>');
    });

    it("allocates unique ids for duplicate headings, matching the table of contents", async () => {
        const html = await renderMarkdown("# Same\n\n# Same\n\n# Same");

        expect(html).toContain('<h1 id="same">Same</h1>');
        expect(html).toContain('<h1 id="same-1">Same</h1>');
        expect(html).toContain('<h1 id="same-2">Same</h1>');
    });

    it("renders emoji shortcodes so heading ids match shortcode-free slugs", async () => {
        const html = await renderMarkdown("## Hello :smile:");

        expect(html).toContain('<h2 id="hello">Hello 😄</h2>');
    });

    it("keeps Unicode heading ids and matching anchor links in preview and export", async () => {
        const source = "# 日本語\n\n## Résumé\n\n[Jump to section](#日本語)";

        for (const html of [
            await renderMarkdown(source),
            await renderMarkdown(source, { lineOffset: 0 }),
        ]) {
            expect(html).toMatch(/<h1 id="日本語"(?: data-line="\d+")?>日本語<\/h1>/);
            expect(html).toMatch(/<h2 id="résumé"(?: data-line="\d+")?>Résumé<\/h2>/);
            const href = html.match(/href="#([^"]+)"/)?.[1] ?? "";
            expect(decodeURIComponent(href)).toBe("日本語");
        }
    });

    it("opens external links in a new tab with noopener noreferrer", async () => {
        const html = await renderMarkdown("[docs](https://example.com/page)");

        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="noopener noreferrer"');
        expect(html).toContain('href="https://example.com/page"');
    });

    it("keeps in-page anchor links in the same tab", async () => {
        const html = await renderMarkdown("[jump](#section)");

        expect(html).toContain('href="#section"');
        expect(html).not.toContain('target="_blank"');
    });

    it("renders a GFM table", async () => {
        const html = await renderMarkdown("| A | B |\n| --- | --- |\n| 1 | 2 |");

        expect(html).toContain("<table>");
        expect(html).toContain("<th>A</th>");
        expect(html).toContain("<td>1</td>");
    });

    it("strips embedded script tags while keeping surrounding content", async () => {
        const html = await renderMarkdown("<script>alert(1)</script>\n\nSafe");

        expect(html).not.toContain("<script>");
        expect(html).toContain("Safe");
    });

    it("keeps the language class on fenced code blocks", async () => {
        const html = await renderMarkdown("```js\nconst x = 1;\n```");

        expect(html).toContain('class="hljs language-js"');
        expect(html).toContain('class="hljs-keyword"');
    });

    it("renders inline math through KaTeX", async () => {
        const html = await renderMarkdown("Inline $E = mc^2$");

        expect(html).toContain("katex");
    });

    it("returns a render-error paragraph when rendering fails", async () => {
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        // A non-string value is impossible under the declared type but reachable
        // from untyped JavaScript callers. It makes the internal processor throw,
        // which exercises the catch branch.
        const html = await renderMarkdown(1 as unknown as string);

        expect(html).toBe('<p class="render-error">Failed to render markdown</p>');
        expect(errorSpy).toHaveBeenCalledTimes(1);
        errorSpy.mockRestore();
    });
});

describe("footnotes", () => {
    it("links each reference to an id that exists", async () => {
        const html = await renderMarkdown("Hi[^1]\n\n[^1]: note");

        for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
            expect(html).toContain(`id="${target}"`);
        }
    });
});

describe("preview rendering", () => {
    it("marks blocks with their line in the full document", async () => {
        const html = await renderMarkdown("# A\n\ntext", { lineOffset: 4 });

        expect(html).toContain('<h1 id="a" data-line="5">');
        expect(html).toContain('<p data-line="7">');
    });

    it("makes each task tickable and names it without its subtasks", async () => {
        const html = await renderMarkdown("- [x] one\n  - [ ] two", { lineOffset: 0 });

        expect(html).toContain('checked data-task-line="1" aria-label="one"');
        expect(html).toContain('data-task-line="2" aria-label="two"');
        expect(html).not.toContain("disabled");
    });

    it("adds a copy button to code blocks", async () => {
        const html = await renderMarkdown("```js\na\n```", { lineOffset: 0 });

        expect(html).toContain('<button type="button" class="copy-code">Copy</button>');
    });

    it("keeps every preview aid out of exported HTML", async () => {
        const html = await renderMarkdown("- [ ] a\n\n```\nb\n```");

        expect(html).not.toMatch(/data-line|data-task-line|copy-code/);
        expect(html).toContain("disabled");
    });
});

describe("renderMarkdownDebounced", () => {
    afterEach(() => {
        cancelPendingRender();
        vi.useRealTimers();
    });

    it("invokes the callback with rendered HTML after the default delay", async () => {
        vi.useFakeTimers();
        const callback = vi.fn<(html: string) => void>();

        renderMarkdownDebounced("# Title", callback);
        expect(callback).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(150);

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback.mock.calls[0][0]).toContain('<h1 id="title">Title</h1>');
    });

    it("waits the full configured delay before rendering", async () => {
        vi.useFakeTimers();
        const callback = vi.fn<(html: string) => void>();

        renderMarkdownDebounced("# Title", callback, 500);

        await vi.advanceTimersByTimeAsync(499);
        expect(callback).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);
        expect(callback).toHaveBeenCalledTimes(1);
    });

    it("renders only the most recent source when rescheduled", async () => {
        vi.useFakeTimers();
        const callback = vi.fn<(html: string) => void>();

        renderMarkdownDebounced("# First", callback);
        renderMarkdownDebounced("# Second", callback);

        await vi.advanceTimersByTimeAsync(150);

        expect(callback).toHaveBeenCalledTimes(1);
        expect(callback.mock.calls[0][0]).toContain("Second");
        expect(callback.mock.calls[0][0]).not.toContain("First");
    });

    it("does not invoke the callback after a pending render is cancelled", async () => {
        vi.useFakeTimers();
        const callback = vi.fn<(html: string) => void>();

        renderMarkdownDebounced("# Title", callback);
        cancelPendingRender();

        await vi.advanceTimersByTimeAsync(150);

        expect(callback).not.toHaveBeenCalled();
    });
});
