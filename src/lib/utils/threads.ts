import { createFenceState, updateFenceState } from "#lib/utils/code-fence.js";

/** What a source line is made of. Each kind is woven in its own color. */
export const THREAD_KINDS = [
    "blank",
    "text",
    "heading",
    "list",
    "quote",
    "code",
    "table",
    "math",
    "image",
    "rule",
    "frontmatter",
] as const;

export type ThreadKind = (typeof THREAD_KINDS)[number];

/** Rows in the small cloth sample shown beside a stored document. */
export const SWATCH_ROWS = 14;

/** One character per kind, so a swatch can be stored as a short string. */
const KIND_CODES = "_thlqcbmirf";

const HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;
const LIST = /^\s*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
const QUOTE = /^ {0,3}>/;
const TABLE = /^\s*\|.*\|\s*$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const SETEXT = /^ {0,3}(?:=+|-+)[ \t]*$/;
const IMAGE = /^\s*!\[[^\]]*\]\([^)]*\)\s*$/;
const MATH_FENCE = /^\s*\$\$/;

function classifyPlainLine(line: string): ThreadKind {
    if (line.trim() === "") return "blank";
    if (HEADING.test(line)) return "heading";
    if (RULE.test(line)) return "rule";
    if (LIST.test(line)) return "list";
    if (QUOTE.test(line)) return "quote";
    if (TABLE.test(line)) return "table";
    if (IMAGE.test(line)) return "image";
    return "text";
}

/** Names the kind of every source line, in order. Drives the woven document map. */
export function classifyLines(markdown: string): ThreadKind[] {
    const lines = markdown.split("\n");
    const kinds: ThreadKind[] = [];
    const fence = createFenceState();
    let inFrontmatter = false;
    let inMath = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (i === 0 && line.trim() === "---" && lines.indexOf("---", 1) > 0) {
            inFrontmatter = true;
            kinds.push("frontmatter");
            continue;
        }
        if (inFrontmatter) {
            kinds.push("frontmatter");
            if (line.trim() === "---") inFrontmatter = false;
            continue;
        }
        if (inMath) {
            kinds.push("math");
            if (line.includes("$$")) inMath = false;
            continue;
        }
        if (updateFenceState(fence, line) || fence.marker !== null) {
            kinds.push("code");
            continue;
        }
        if (MATH_FENCE.test(line)) {
            kinds.push("math");
            // "$$ x $$" opens and closes on one line.
            inMath = line.trim() === "$$" || line.indexOf("$$") === line.lastIndexOf("$$");
            continue;
        }
        // An underline turns the paragraph above it into a heading.
        if (SETEXT.test(line) && kinds[i - 1] === "text") {
            kinds[i - 1] = "heading";
            kinds.push("heading");
            continue;
        }
        kinds.push(classifyPlainLine(line));
    }

    return kinds;
}

/** Picks the kind that best represents a run of lines: any structure beats plain text. */
function representative(kinds: ThreadKind[]): ThreadKind {
    if (kinds.includes("heading")) return "heading";
    const structural = kinds.find((kind) => kind !== "blank" && kind !== "text");
    if (structural) return structural;
    return kinds.includes("text") ? "text" : "blank";
}

/** Fits line kinds into at most `rows` rows, merging neighbors only when they do not fit. */
export function fitRows(kinds: ThreadKind[], rows: number): ThreadKind[] {
    if (kinds.length <= rows) return kinds;
    const fitted: ThreadKind[] = [];
    for (let row = 0; row < rows; row++) {
        const start = Math.floor((row * kinds.length) / rows);
        const end = Math.floor(((row + 1) * kinds.length) / rows);
        fitted.push(representative(kinds.slice(start, Math.max(end, start + 1))));
    }
    return fitted;
}

/** Condenses a document into a storable string that identifies it at a glance. */
export function encodeSwatch(markdown: string): string {
    const woven = classifyLines(markdown).filter((kind) => kind !== "blank");
    return fitRows(woven, SWATCH_ROWS)
        .map((kind) => KIND_CODES[THREAD_KINDS.indexOf(kind)])
        .join("");
}

/** Reads a stored swatch back into kinds, ignoring characters it does not know. */
export function decodeSwatch(swatch: string): ThreadKind[] {
    return [...swatch].flatMap((code) => {
        const kind = THREAD_KINDS[KIND_CODES.indexOf(code)];
        return kind ? [kind] : [];
    });
}

/** The rows that differ between two versions, found by trimming the shared head and tail. */
export function changedRange(
    before: readonly ThreadKind[],
    after: readonly ThreadKind[],
): { from: number; to: number } {
    const shared = Math.min(before.length, after.length);
    let from = 0;
    while (from < shared && before[from] === after[from]) from++;
    let tail = 0;
    while (
        tail < shared - from &&
        before[before.length - 1 - tail] === after[after.length - 1 - tail]
    ) {
        tail++;
    }
    return { from, to: after.length - tail };
}
