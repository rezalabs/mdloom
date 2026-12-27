/** A task marker, including one nested inside quotes. */
const TASK_MARKER = /^(\s*(?:>\s?)*\s*(?:[-*+]|\d{1,9}[.)])[ \t]+)\[([ xX])\]/;

/** Ticks or unticks the task on a 1-based source line. Null when that line holds no task. */
export function toggleTaskAtLine(content: string, lineNumber: number): string | null {
    const lines = content.split("\n");
    const line = lines[lineNumber - 1];
    if (line === undefined || !TASK_MARKER.test(line)) return null;
    lines[lineNumber - 1] = line.replace(
        TASK_MARKER,
        (_match, lead, mark) => `${lead}[${mark === " " ? "x" : " "}]`,
    );
    return lines.join("\n");
}
