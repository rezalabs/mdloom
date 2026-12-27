import type { DocumentStats } from "#lib/types/index.js";

/** Average reading speed in words per minute used for reading time estimation. */
const WORDS_PER_MINUTE = 225;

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

    const words = trimmed.split(/\s+/).filter((word) => word.length > 0).length;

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
