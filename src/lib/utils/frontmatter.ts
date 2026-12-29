import { type Document, parse, parseDocument, stringify } from "yaml";
import type { HeadingNode } from "#lib/types/index.js";
import { createFenceState, updateFenceState } from "#lib/utils/code-fence.js";

/**
 * Creates a URL-friendly slug from heading text for anchor link navigation.
 * Unicode letters, numbers, and combining marks survive so non-Latin and
 * accented headings keep usable ids in every language.
 */
export function generateHeadingId(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
}

/** Parsed result with typed frontmatter data, the body content, the raw YAML string, and a parse error when the YAML is invalid. */
interface FrontmatterResult {
    data: Record<string, unknown>;
    content: string;
    raw: string;
    error: string | null;
}

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

/**
 * Extracts YAML frontmatter delimited by `---` markers and parses it with a
 * full YAML parser, so nested maps and arrays keep their structure.
 * Invalid YAML yields empty data plus the parse error instead of throwing.
 */
export function parseFrontmatter(source: string): FrontmatterResult {
    const match = source.match(FRONTMATTER_PATTERN);
    if (!match) {
        return { data: {}, content: source, raw: "", error: null };
    }

    const raw = match[1];
    const content = match[2];

    try {
        const parsed = parse(raw);
        if (parsed === null || parsed === undefined) {
            return { data: {}, content, raw, error: null };
        }
        if (typeof parsed !== "object" || Array.isArray(parsed)) {
            return { data: {}, content, raw, error: "Frontmatter is not a key-value mapping" };
        }
        return { data: parsed, content, raw, error: null };
    } catch (error) {
        return {
            data: {},
            content,
            raw,
            error: error instanceof Error ? error.message : "Invalid YAML",
        };
    }
}

/** Splits a document into its raw frontmatter YAML and its body. */
function splitDocument(source: string): { raw: string; body: string } {
    const match = source.match(FRONTMATTER_PATTERN);
    if (!match) return { raw: "", body: source };
    return { raw: match[1], body: match[2] };
}

/** Rebuilds a document from edited YAML, preserving the body byte-for-byte. */
function rebuildDocument(yamlText: string, body: string): string {
    const trimmed = yamlText.trim();
    // An empty block carries no data; removing the last field removes the block.
    if (trimmed === "" || trimmed === "{}") return body;
    const withNewline = yamlText.endsWith("\n") ? yamlText : `${yamlText}\n`;
    return `---\n${withNewline}---\n${body}`;
}

/** Parses a field input as a YAML value, falling back to the raw string when invalid. */
function parseFieldValue(raw: string): unknown {
    const trimmed = raw.trim();
    if (trimmed === "") return "";
    try {
        return parse(trimmed);
    } catch {
        return raw;
    }
}

/** Loads the frontmatter document for editing, refusing to touch invalid YAML. */
function openForEdit(source: string): { doc: Document; body: string } {
    const { raw, body } = splitDocument(source);
    const doc = parseDocument(raw);
    if (doc.errors.length > 0) {
        throw new Error(
            "Cannot edit frontmatter: the YAML is invalid. Fix it in the editor first.",
        );
    }
    return { doc, body };
}

/**
 * Sets a top-level frontmatter field through the YAML document tree, preserving
 * comments, key order, and the formatting of untouched entries. Adds the field
 * (and a frontmatter block when none exists) when the key is new.
 */
export function setFrontmatterField(source: string, key: string, rawValue: string): string {
    const { doc, body } = openForEdit(source);
    doc.set(key, parseFieldValue(rawValue));
    return rebuildDocument(doc.toString(), body);
}

/** Removes a top-level frontmatter field, preserving the remaining YAML as written. */
export function removeFrontmatterField(source: string, key: string): string {
    const { doc, body } = openForEdit(source);
    doc.delete(key);
    return rebuildDocument(doc.toString(), body);
}

/** Reports whether a frontmatter value can be edited in the flat field UI. */
export function isEditableFieldValue(value: unknown): boolean {
    if (Array.isArray(value)) {
        return value.every((item) => item === null || typeof item !== "object");
    }
    return value === null || typeof value !== "object";
}

/** Formats a frontmatter value for display in the flat field UI. */
export function formatFieldValue(value: unknown): string {
    if (Array.isArray(value) && isEditableFieldValue(value)) {
        return `[${value.map((item) => String(item)).join(", ")}]`;
    }
    if (value === null) return "null";
    if (value === undefined) return "";
    if (typeof value === "object") return stringify(value).trim();
    return String(value);
}

/**
 * Creates an id allocator that keeps heading slugs unique within one document,
 * appending -1, -2, ... to repeated slugs the way GitHub does. The table of
 * contents and the rendered preview must allocate ids with the same rule so
 * anchor navigation lands on the matching heading.
 */
export function createHeadingIdAllocator(): (text: string) => string {
    const used = new Map<string, number>();
    return (text: string) => {
        const base = generateHeadingId(text);
        const count = used.get(base) ?? 0;
        used.set(base, count + 1);
        return count === 0 ? base : `${base}-${count}`;
    };
}

/** Emoji shortcodes that remark-emoji converts to emoji before rendering. */
const EMOJI_SHORTCODE_PATTERN = /:[a-z0-9_+-]+:/gi;

/** Reports whether a line starts a block that cannot carry a setext underline. */
function isNonParagraphLine(line: string): boolean {
    return (
        /^#{1,6}(?:[ \t]|$)/.test(line) ||
        /^\s*(?:[-*+]|\d{1,9}[.)])[ \t]/.test(line) ||
        /^ {0,3}>/.test(line) ||
        /^(?: {4}|\t)/.test(line) ||
        /^ {0,3}([-*_])[ \t]*\1[ \t]*\1/.test(line)
    );
}

/** A heading together with its 1-based line, for jumping to it in the source. */
interface LocatedHeading extends HeadingNode {
    line: number;
}

/** Scans markdown content for ATX and setext headings, returning each heading's level, text, and a unique ID while ignoring headings inside code blocks. */
export function extractHeadings(markdown: string): HeadingNode[] {
    return locateHeadings(markdown).map(({ level, text, id }) => ({ level, text, id }));
}

/** Counts the lines taken up by frontmatter, so body lines can be mapped to document lines. */
export function countFrontmatterLines(source: string, body: string): number {
    return source.slice(0, source.length - body.length).split("\n").length - 1;
}

/** Finds the same headings as extractHeadings, with the line each one starts on. */
export function locateHeadings(markdown: string): LocatedHeading[] {
    const headings: LocatedHeading[] = [];
    const lines = markdown.split("\n");
    const fence = createFenceState();
    const allocateId = createHeadingIdAllocator();
    let paragraphLines: string[] = [];

    const pushHeading = (level: number, text: string, line: number): void => {
        // Shortcodes become emoji in the preview, and emoji drop out of slugs,
        // so ids are allocated on the shortcode-free text to stay aligned.
        const id = allocateId(text.replace(EMOJI_SHORTCODE_PATTERN, ""));
        headings.push({ level, text, id, line });
    };

    for (const [index, line] of lines.entries()) {
        if (updateFenceState(fence, line)) {
            paragraphLines = [];
            continue;
        }
        if (fence.marker !== null) {
            paragraphLines = [];
            continue;
        }

        const setext = line.match(/^ {0,3}(=+|-+)[ \t]*$/);
        if (setext && paragraphLines.length > 0) {
            pushHeading(
                setext[1].startsWith("=") ? 1 : 2,
                paragraphLines.join(" ").trim(),
                index + 1 - paragraphLines.length,
            );
            paragraphLines = [];
            continue;
        }

        const atx = line.match(/^(#{1,6})\s+(.+)$/);
        if (atx) {
            pushHeading(atx[1].length, atx[2].replace(/\s*#+\s*$/, "").trim(), index + 1);
            paragraphLines = [];
            continue;
        }

        if (line.trim() === "" || isNonParagraphLine(line)) {
            paragraphLines = [];
            continue;
        }

        paragraphLines.push(line.trim());
    }

    return headings;
}
