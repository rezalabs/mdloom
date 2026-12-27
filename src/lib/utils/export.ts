import type { ExportFormat } from "#lib/types/index.js";
import { createFenceState, updateFenceState } from "#lib/utils/code-fence.js";
import { parseFrontmatter } from "#lib/utils/frontmatter.js";
import { renderMarkdown } from "#lib/utils/markdown.js";
import hljsGithubCss from "highlight.js/styles/github.css?raw";
import { version as katexVersion } from "katex/package.json";

/** Available export formats with metadata for file extension and MIME type. */
export const EXPORT_FORMATS: ExportFormat[] = [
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
];

/** Wraps rendered HTML body in a standalone HTML document with embedded styles. */
function buildHtmlDocument(htmlBody: string, title: string, embeddedKatexCss: string): string {
    const katexStyles = embeddedKatexCss
        ? `<style>${embeddedKatexCss}</style>`
        : `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@${katexVersion}/dist/katex.min.css">`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
${katexStyles}
<style>${hljsGithubCss}</style>
<style>
  body {
    font-family: Georgia, 'Times New Roman', serif;
    max-width: 48rem;
    margin: 2rem auto;
    padding: 0 1.5rem;
    line-height: 1.7;
    color: #2d2d2d;
  }
  h1, h2, h3, h4, h5, h6 {
    font-family: 'Trebuchet MS', sans-serif;
    margin-top: 2rem;
  }
  pre {
    background: #f5f5f0;
    padding: 1rem;
    border-radius: 0.375rem;
    overflow-x: auto;
  }
  code {
    font-family: 'Courier New', monospace;
    font-size: 0.9em;
  }
  blockquote {
    border-left: 4px solid #d97756;
    margin-left: 0;
    padding-left: 1rem;
    color: #555;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 1rem 0;
  }
  th, td {
    border: 1px solid #ddd;
    padding: 0.5rem 0.75rem;
    text-align: left;
  }
  th { background: #f5f5f0; }
  img { max-width: 100%; height: auto; }
  a { color: #2d5016; }
  hr { border: none; border-top: 2px solid #e0e0d8; margin: 2rem 0; }
</style>
</head>
<body>
${htmlBody}
</body>
</html>`;
}

/**
 * Escapes HTML special characters to prevent XSS in exported documents.
 */
function escapeHtml(text: string): string {
    const map: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
    };
    return text.replace(/[&<>"']/g, (char) => map[char]);
}

/** Removes markdown syntax from one line outside code blocks, keeping all textual content. */
function stripLineMarkdown(line: string): string {
    return line
        .replace(/^#{1,6}[ \t]+/, "")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/\*(.+?)\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/_(.+?)_/g, "$1")
        .replace(/~~(.+?)~~/g, "$1")
        .replace(/`(.+?)`/g, "$1")
        .replace(/!\[(.*?)\]\(.+?\)/g, "$1")
        .replace(/\[(.+?)\]\(.+?\)/g, "$1")
        .replace(/^[ \t]*[-*+][ \t]+/, "")
        .replace(/^[ \t]*\d+\.[ \t]+/, "")
        .replace(/^[ \t]*>[ \t]+/, "")
        .replace(/^[-*_]{3,}[ \t]*$/, "");
}

/**
 * Removes markdown syntax from content, leaving plain text.
 * Strips frontmatter and syntax markers while preserving textual content:
 * code block text and image alt text survive, and horizontal rules in the body
 * never swallow the sections between them.
 */
function stripMarkdown(markdown: string): string {
    const { content: body } = parseFrontmatter(markdown);
    const lines = body.split("\n");
    const fence = createFenceState();
    const kept: string[] = [];

    for (const line of lines) {
        if (updateFenceState(fence, line)) continue;
        kept.push(fence.marker !== null ? line : stripLineMarkdown(line));
    }

    return kept
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/**
 * Renders the current markdown to fresh HTML for export and clipboard copy.
 * Independent of the preview's debounced render so exports always contain the
 * latest content, even in editor-only mode where no preview is mounted.
 */
export async function renderHtmlForExport(markdownContent: string): Promise<string> {
    const { content: body } = parseFrontmatter(markdownContent);
    return renderMarkdown(body);
}

/** Triggers a browser download of the document in the specified format. */
export function exportDocument(
    formatId: string,
    markdownContent: string,
    renderedHtml: string,
    fileName: string,
    embeddedKatexCss = "",
): void {
    let content: string;
    let mimeType: string;
    let extension: string;

    switch (formatId) {
        case "html": {
            const title = fileName.replace(/\.\w+$/, "");
            content = buildHtmlDocument(renderedHtml, title, embeddedKatexCss);
            mimeType = "text/html";
            extension = ".html";
            break;
        }
        case "md": {
            content = markdownContent;
            mimeType = "text/markdown";
            extension = ".md";
            break;
        }
        case "txt": {
            content = stripMarkdown(markdownContent);
            mimeType = "text/plain";
            extension = ".txt";
            break;
        }
        default:
            return;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const baseName = fileName.replace(/\.\w+$/, "");
    anchor.href = url;
    anchor.download = `${baseName}${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
}

/**
 * Copies rendered HTML to the system clipboard using the Clipboard API.
 */
export function copyHtmlToClipboard(html: string): Promise<void> {
    return navigator.clipboard.writeText(html);
}

/**
 * Copies the document so it pastes with its formatting into email and word
 * processors, and as markdown into anything that only takes plain text.
 */
export function copyRichText(html: string, markdown: string): Promise<void> {
    return navigator.clipboard.write([
        new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([markdown], { type: "text/plain" }),
        }),
    ]);
}
