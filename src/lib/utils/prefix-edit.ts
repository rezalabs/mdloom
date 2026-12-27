/** An existing ATX heading marker, including bare hashes, but not seven or more hashes. */
const EXISTING_HEADING_PATTERN = /^#{1,6}(?!#)[ \t]*/;

/**
 * Applies a toolbar line prefix so the result matches the action's label.
 * Heading prefixes replace any existing heading marker, producing the requested
 * level instead of stacking hashes. Other prefixes are skipped when the line
 * already carries them, so repeated clicks never nest markers.
 * Returns the new line text, unchanged when the action would be a no-op.
 */
export function applyLinePrefix(lineText: string, prefix: string): string {
    if (/^#{1,6} $/.test(prefix)) {
        const existing = lineText.match(EXISTING_HEADING_PATTERN);
        if (existing) {
            return prefix + lineText.slice(existing[0].length);
        }
        return prefix + lineText;
    }

    if (lineText.startsWith(prefix)) return lineText;
    return prefix + lineText;
}
