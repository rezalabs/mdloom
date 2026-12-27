import { applyLinePrefix } from "#lib/utils/prefix-edit.js";

export interface WrapEdit {
    from: number;
    to: number;
    insert: string;
    selectFrom: number;
    selectTo: number;
}

/** Text a wrap action inserts when nothing is selected, ready to be typed over. */
const WRAP_PLACEHOLDER = "text";

/** Counts how many times a marker character repeats beside a position. */
function runLength(content: string, position: number, step: -1 | 1, char: string): number {
    let length = 0;
    let index = step === -1 ? position - 1 : position;
    while (content[index] === char) {
        length++;
        index += step;
    }
    return length;
}

/**
 * Reports whether a marker run contains this marker. Emphasis shares its
 * character with strong text, so "**" holds bold but not italic, and "***" both.
 */
function runHolds(length: number, marker: string): boolean {
    if (marker === "*") return length === 1 || length === 3;
    return length >= marker.length;
}

/**
 * Wraps a selection in markers, or removes them when the selection already
 * carries them inside or just outside its edges, so a second press undoes the first.
 */
export function toggleWrap(
    content: string,
    from: number,
    to: number,
    before: string,
    after: string,
): WrapEdit {
    const selected = content.slice(from, to);
    const symmetric = before === after;

    if (symmetric) {
        const char = before[0];
        const outside =
            runHolds(runLength(content, from, -1, char), before) &&
            runHolds(runLength(content, to, 1, char), after);
        if (outside) {
            const start = from - before.length;
            return {
                from: start,
                to: to + after.length,
                insert: selected,
                selectFrom: start,
                selectTo: start + selected.length,
            };
        }

        const inside =
            selected.length > before.length + after.length &&
            runHolds(runLength(selected, 0, 1, char), before) &&
            runHolds(runLength(selected, selected.length, -1, char), after);
        if (inside) {
            const inner = selected.slice(before.length, selected.length - after.length);
            return { from, to, insert: inner, selectFrom: from, selectTo: from + inner.length };
        }
    }

    const body = selected || WRAP_PLACEHOLDER;
    const start = from + before.length;
    return {
        from,
        to,
        insert: `${before}${body}${after}`,
        selectFrom: start,
        selectTo: start + body.length,
    };
}

const ORDERED_PREFIX = "1. ";
const TASK_PREFIX = "- [ ] ";

/** Any list marker, so switching list types replaces the marker instead of nesting it. */
const LIST_MARKER = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d{1,9}[.)] )/;

function carriesPrefix(line: string, prefix: string): boolean {
    if (prefix === ORDERED_PREFIX) return /^\s*\d{1,9}[.)] /.test(line);
    if (prefix === TASK_PREFIX) return /^\s*[-*+] \[[ xX]\] /.test(line);
    if (prefix === "- ") return /^\s*[-*+] (?!\[[ xX]\] )/.test(line);
    return line.startsWith(prefix);
}

function removePrefix(line: string, prefix: string): string {
    return isListPrefix(prefix) ? line.replace(LIST_MARKER, "$1") : line.slice(prefix.length);
}

function isListPrefix(prefix: string): boolean {
    return prefix === "- " || prefix === ORDERED_PREFIX || prefix === TASK_PREFIX;
}

/**
 * Applies a line prefix to every selected line, or removes it when they all
 * have it already. Numbered lists count up, blank lines between are left alone.
 */
export function toggleLinePrefix(lines: readonly string[], prefix: string): string[] {
    const isTarget = (line: string): boolean => lines.length === 1 || line.trim() !== "";
    const targets = lines.filter(isTarget);
    if (targets.length > 0 && targets.every((line) => carriesPrefix(line, prefix))) {
        return lines.map((line) => (isTarget(line) ? removePrefix(line, prefix) : line));
    }

    let count = 0;
    return lines.map((line) => {
        if (!isTarget(line)) return line;
        if (!isListPrefix(prefix)) return applyLinePrefix(line, prefix);
        count++;
        const marker = prefix === ORDERED_PREFIX ? `${count}. ` : prefix;
        const indent = line.match(/^\s*/)?.[0] ?? "";
        return `${indent}${marker}${line.replace(LIST_MARKER, "$1").slice(indent.length)}`;
    });
}

/**
 * Places a block (rule, table, fence) so it stands on its own: a rule typed right
 * under a paragraph would otherwise turn that paragraph into a heading.
 */
export function insertBlock(content: string, from: number, to: number, block: string): WrapEdit {
    const before = content.slice(0, from);
    const after = content.slice(to);
    const lead =
        before === "" || /\n[ \t]*\n$/.test(before) ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const tail = after === "" ? "\n" : after.startsWith("\n") ? "" : "\n\n";
    const body = block.replace(/^\n+|\n+$/g, "");
    const end = from + lead.length + body.length;
    return { from, to, insert: `${lead}${body}${tail}`, selectFrom: end, selectTo: end };
}
