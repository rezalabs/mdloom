import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkEmoji from "remark-emoji";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import type { VFile } from "vfile";

import { createHeadingIdAllocator } from "#lib/utils/frontmatter.js";

/** Extends the default rehype-sanitize schema to allow language class names on code elements and KaTeX math classes. */
const sanitizeSchema: SanitizeSchema = {
    ...defaultSchema,
    attributes: {
        ...defaultSchema.attributes,
        code: [["className", /^language-./, "math-inline", "math-display"]],
    },
};

interface HastNode {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, unknown>;
    children?: HastNode[];
    position?: { start: { line: number } };
}

/** Recursively extracts all text content from an HAST node for heading ID generation. */
function extractTextContent(node: HastNode): string {
    if (node.type === "text") return node.value || "";
    if (node.children) {
        return node.children.map(extractTextContent).join("");
    }
    return "";
}

/**
 * Rehype plugin that assigns an `id` attribute to every heading element based on its text content.
 * Ids are allocated with the same uniqueness rule as the table of contents so anchor links match.
 */
function rehypeHeadingIds() {
    return (tree: HastNode) => {
        const allocateId = createHeadingIdAllocator();
        function walk(node: HastNode) {
            if (node.type === "element" && /^h[1-6]$/.test(node.tagName || "")) {
                const text = extractTextContent(node);
                if (!node.properties) node.properties = {};
                node.properties.id = allocateId(text);
            }
            if (node.children) {
                for (const child of node.children) {
                    walk(child);
                }
            }
        }
        walk(tree);
    };
}

/**
 * Rehype plugin that opens external http(s) links in a new tab so clicking a
 * preview link never navigates away from the editor. Runs after sanitization;
 * noopener noreferrer prevents reverse tabnabbing and referrer leakage.
 */
function rehypeExternalLinks() {
    return (tree: HastNode) => {
        function walk(node: HastNode) {
            if (node.type === "element" && node.tagName === "a") {
                const href = node.properties?.href;
                if (typeof href === "string" && /^https?:\/\//i.test(href)) {
                    if (!node.properties) node.properties = {};
                    node.properties.target = "_blank";
                    node.properties.rel = "noopener noreferrer";
                }
            }
            if (node.children) {
                for (const child of node.children) {
                    walk(child);
                }
            }
        }
        walk(tree);
    };
}

/**
 * Rehype plugin that repairs footnote ids. Footnotes arrive already prefixed, and
 * sanitization prefixes every id again, which left footnote links pointing nowhere.
 */
function rehypeFootnoteIds() {
    return (tree: HastNode) => {
        function walk(node: HastNode) {
            const id = node.properties?.id;
            if (node.properties && typeof id === "string") {
                node.properties.id = id.replace(/^(?:user-content-){2}/, "user-content-");
            }
            node.children?.forEach(walk);
        }
        walk(tree);
    };
}

/** Block elements that carry their source line, so the preview and editor can scroll together. */
const ANCHORED_TAGS = new Set([
    "p",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "pre",
    "blockquote",
    "table",
    "tr",
    "hr",
]);

/** Finds a task's own checkbox, without descending into tasks nested below it. */
function findCheckbox(node: HastNode): HastNode | null {
    for (const child of node.children ?? []) {
        if (child.tagName === "input" && child.properties?.type === "checkbox") return child;
        if (child.tagName === "ul" || child.tagName === "ol") continue;
        const found = findCheckbox(child);
        if (found) return found;
    }
    return null;
}

/** The task's own words, leaving out any list nested below it. */
function taskLabel(node: HastNode): string {
    const own = (node.children ?? []).filter((c) => c.tagName !== "ul" && c.tagName !== "ol");
    return own.map(extractTextContent).join("").trim() || "Task";
}

/**
 * Rehype plugin that adds what only the live preview needs: source lines on blocks,
 * tickable task checkboxes, and a copy button on code. Exports never run it.
 */
function rehypePreviewAids() {
    return (tree: HastNode, file: VFile) => {
        const { lineOffset } = file.data;
        const offset = typeof lineOffset === "number" ? lineOffset : 0;

        function walk(node: HastNode): HastNode {
            node.children = node.children?.map(walk);
            const line = node.position?.start.line;
            if (node.type !== "element" || !node.tagName || line === undefined) return node;
            if (!ANCHORED_TAGS.has(node.tagName)) return node;

            node.properties = { ...node.properties, dataLine: line + offset };

            if (node.tagName === "li") {
                const checkbox = findCheckbox(node);
                if (checkbox?.properties?.disabled) {
                    checkbox.properties = {
                        type: "checkbox",
                        checked: checkbox.properties.checked,
                        dataTaskLine: line + offset,
                        ariaLabel: taskLabel(node),
                    };
                }
            }
            if (node.tagName === "pre") {
                const copy: HastNode = {
                    type: "element",
                    tagName: "button",
                    properties: { type: "button", className: ["copy-code"] },
                    children: [{ type: "text", value: "Copy" }],
                };
                return {
                    type: "element",
                    tagName: "div",
                    properties: { className: ["code-block"] },
                    children: [node, copy],
                };
            }
            return node;
        }
        walk(tree);
    };
}

/** Builds the unified pipeline for markdown-to-HTML conversion. */
function createProcessor(forPreview: boolean) {
    return unified()
        .use(remarkParse)
        .use(remarkFrontmatter, ["yaml"])
        .use(remarkGfm)
        .use(remarkMath)
        .use(remarkEmoji)
        .use(remarkRehype, { allowDangerousHtml: true })
        .use(rehypeRaw)
        .use(rehypeSanitize, sanitizeSchema)
        .use(rehypeFootnoteIds)
        .use(rehypeExternalLinks)
        .use(rehypeHighlight, { detect: true, ignoreMissing: true })
        .use(rehypeKatex)
        .use(rehypeHeadingIds)
        .use(forPreview ? [rehypePreviewAids] : [])
        .use(rehypeStringify);
}

const documentProcessor = createProcessor(false);
const previewProcessor = createProcessor(true);

/** Asks for preview markup, given how many source lines (frontmatter) precede the body. */
export interface PreviewOptions {
    lineOffset: number;
}

/**
 * Converts markdown source to HTML with support for GFM, math, syntax highlighting, and sanitization.
 * With preview options, the result also carries the attributes and controls the live preview uses.
 */
export async function renderMarkdown(source: string, preview?: PreviewOptions): Promise<string> {
    try {
        const result = preview
            ? await previewProcessor.process({
                  value: source,
                  data: { lineOffset: preview.lineOffset },
              })
            : await documentProcessor.process(source);
        return String(result);
    } catch (error) {
        console.error("Markdown render error:", error);
        return '<p class="render-error">Failed to render markdown</p>';
    }
}

let renderTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Debounces markdown rendering to avoid excessive re-renders during typing.
 * Cancels any pending render and schedules a new one after the specified delay.
 */
export function renderMarkdownDebounced(
    source: string,
    callback: (html: string) => void,
    delay: number = 150,
    preview?: PreviewOptions,
): void {
    if (renderTimer) {
        clearTimeout(renderTimer);
    }
    renderTimer = setTimeout(async () => {
        renderTimer = null;
        const html = await renderMarkdown(source, preview);
        callback(html);
    }, delay);
}

/**
 * Cancels any pending debounced render operation.
 */
export function cancelPendingRender(): void {
    if (renderTimer) {
        clearTimeout(renderTimer);
        renderTimer = null;
    }
}
