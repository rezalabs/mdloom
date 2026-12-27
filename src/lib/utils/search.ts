/** The user's search, exactly as the search panel holds it. */
export interface SearchQuery {
    term: string;
    caseSensitive: boolean;
    regex: boolean;
    wholeWord: boolean;
}

export interface TextRange {
    from: number;
    to: number;
}

const MAX_REGEX_LENGTH = 500;

/** Matches beyond this are counted as "many"; highlighting more helps nobody. */
export const MAX_MATCHES = 5000;

function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Builds the pattern for a query, or null when it is empty, too long, or not valid regex. */
export function buildSearchPattern(query: SearchQuery, global: boolean): RegExp | null {
    if (!query.term) return null;
    if (query.regex && query.term.length > MAX_REGEX_LENGTH) return null;
    const core = query.regex ? query.term : escapeRegex(query.term);
    // Lookarounds instead of \b, so a word that starts or ends in punctuation still matches.
    const source = query.wholeWord ? `(?<!\\w)(?:${core})(?!\\w)` : core;
    try {
        return new RegExp(source, (query.caseSensitive ? "" : "i") + (global ? "g" : ""));
    } catch {
        return null;
    }
}

/** Text to substitute: "$" is only special in regex mode, so "$$" survives a plain replace. */
export function buildReplacement(query: SearchQuery, replacement: string): string {
    return query.regex ? replacement : replacement.replaceAll("$", "$$$$");
}

/** Lists matches in document order, skipping empty ones and stopping at MAX_MATCHES. */
export function findMatches(content: string, pattern: RegExp | null): TextRange[] {
    if (!pattern) return [];
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const ranges: TextRange[] = [];
    for (const match of content.matchAll(new RegExp(pattern.source, flags))) {
        if (match[0].length === 0) continue;
        ranges.push({ from: match.index, to: match.index + match[0].length });
        if (ranges.length >= MAX_MATCHES) break;
    }
    return ranges;
}

/** Index of the match to visit from a cursor position, wrapping at either end. -1 when none. */
export function stepMatch(
    matches: readonly TextRange[],
    cursor: number,
    direction: "next" | "previous",
): number {
    if (matches.length === 0) return -1;
    if (direction === "next") {
        const index = matches.findIndex((match) => match.from >= cursor);
        return index === -1 ? 0 : index;
    }
    const index = matches.findLastIndex((match) => match.to <= cursor);
    return index === -1 ? matches.length - 1 : index;
}
