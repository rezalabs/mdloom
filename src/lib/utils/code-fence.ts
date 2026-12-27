/** Opening or closing code fence: three or more backticks or tildes, indented at most three spaces. */
const FENCE_PATTERN = /^ {0,3}(`{3,}|~{3,})/;

/** Tracks the currently open fenced code block. */
export interface FenceState {
    marker: "`" | "~" | null;
    length: number;
}

/** Creates an empty fence state. */
export function createFenceState(): FenceState {
    return { marker: null, length: 0 };
}

/**
 * Updates the fence state for one line.
 * Returns true when the line is a fence delimiter (opening or closing).
 * A closing fence must use the same marker and be at least as long as the opener.
 */
export function updateFenceState(state: FenceState, line: string): boolean {
    const match = line.match(FENCE_PATTERN);
    if (!match) return false;

    const marker = match[1].startsWith("~") ? "~" : "`";
    const length = match[1].length;

    if (state.marker === null) {
        state.marker = marker;
        state.length = length;
        return true;
    }

    if (marker === state.marker && length >= state.length) {
        state.marker = null;
        state.length = 0;
        return true;
    }

    return false;
}
