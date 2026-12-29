import type { DocumentStats } from "#lib/types/index.js";

/** Average reading speed in words per minute used for reading time estimation. */
const WORDS_PER_MINUTE = 225;

/** Opening bullet or ordered-list marker, with its trailing space. */
const LIST_MARKER = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)/;

/** Task-list checkbox that can follow a list marker. */
const TASK_CHECKBOX = /^\[[ xX]\](?:[ \t]+|$)/;

/** Removes list markers and task checkboxes so they do not count as words. */
function stripListSyntax(text: string): string {
    return text
        .split(/\r?\n/)
        .map((line) => {
            const withoutMarker = line.replace(LIST_MARKER, "");
            if (withoutMarker === line) return line;
            return withoutMarker.replace(TASK_CHECKBOX, "");
        })
        .join("\n");
}

/** Computes document statistics (word count, character count, reading time, etc.) from text content. */
export function computeStatistics(text: string): DocumentStats {
    const trimmed = text.trim();

    if (trimmed.length === 0) {
        return {
            words: 0,
            characters: 0,
            charactersNoSpaces: 0,
            lines: 0,
            paragraphs: 0,
            readingTimeMinutes: 0,
        };
    }

    const words = stripListSyntax(trimmed)
        .split(/\s+/)
        .filter((word) => word.length > 0).length;

    const characters = text.length;
    const charactersNoSpaces = text.replace(/\s/g, "").length;
    const lines = text.split("\n").length;

    const paragraphs = trimmed.split(/\n\s*\n/).filter((para) => para.trim().length > 0).length;

    const readingTimeMinutes = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));

    return {
        words,
        characters,
        charactersNoSpaces,
        lines,
        paragraphs,
        readingTimeMinutes,
    };
}
