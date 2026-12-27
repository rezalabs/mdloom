/** Result of a single replace-next step: the updated text and the position just past the replacement. */
export interface ReplaceNextResult {
    content: string;
    offset: number;
}

/**
 * Replaces the first match at or after fromOffset, wrapping to the document start
 * when no later match exists. Returns null when the pattern matches nothing.
 * The returned offset lands just past the inserted replacement so repeated calls
 * advance through the document instead of re-replacing their own output.
 */
export function replaceNextFrom(
    content: string,
    pattern: RegExp,
    replacement: string,
    fromOffset: number,
): ReplaceNextResult | null {
    const searchFlags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    const search = new RegExp(pattern.source, searchFlags);
    search.lastIndex = Math.max(0, Math.min(fromOffset, content.length));

    let match = search.exec(content);
    if (!match) {
        search.lastIndex = 0;
        match = search.exec(content);
    }
    if (!match) return null;

    // A sticky replacer anchored at the match position expands $& and friends
    // against the full document, preserving lookbehind context.
    const baseFlags = pattern.flags.replace("g", "");
    const replaceFlags = baseFlags.includes("y") ? baseFlags : `${baseFlags}y`;
    const replacer = new RegExp(pattern.source, replaceFlags);
    replacer.lastIndex = match.index;

    const updated = content.replace(replacer, replacement);
    const insertedLength = updated.length - content.length + match[0].length;
    return { content: updated, offset: match.index + insertedLength };
}
