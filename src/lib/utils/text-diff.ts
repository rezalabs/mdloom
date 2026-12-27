export interface TextChange {
    from: number;
    to: number;
    insert: string;
}

/**
 * Finds the single smallest replacement that turns one text into another, so an
 * edit made outside the editor keeps the cursor, scroll position, and undo steps.
 */
export function minimalChange(before: string, after: string): TextChange {
    const shared = Math.min(before.length, after.length);
    let from = 0;
    while (from < shared && before.charCodeAt(from) === after.charCodeAt(from)) from++;
    let tail = 0;
    while (
        tail < shared - from &&
        before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)
    ) {
        tail++;
    }
    return { from, to: before.length - tail, insert: after.slice(from, after.length - tail) };
}
