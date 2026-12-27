import type { LintDiagnostic } from "#lib/types/index.js";
import { lintMarkdown } from "#lib/utils/linter.js";

/** Repeated passes settle fixes that expose others; each pass only shrinks the list. */
const MAX_FIX_PASSES = 10;

const BARE_URL = /(?<!\(|<|`|"|'|\[)https?:\/\/[^\s)>\]`"']+/g;

/** Punctuation that ends a sentence rather than the address in front of it. */
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

function wrapBareUrls(line: string): string {
    return line.replace(BARE_URL, (match) => {
        const tail = match.match(TRAILING_PUNCTUATION)?.[0] ?? "";
        return `<${match.slice(0, match.length - tail.length)}>${tail}`;
    });
}

/** Swaps a bullet for the marker its neighbors use. */
function swapListMarker(line: string): string {
    return line.replace(/^(\s*)([-*])(\s)/, (_match, indent, marker, space) => {
        return `${indent}${marker === "-" ? "*" : "-"}${space}`;
    });
}

/** Line rewrites for the rules with exactly one sensible repair; null deletes the line. */
const FIXES: Record<string, (line: string) => string | null> = {
    "no-trailing-spaces": (line) => line.trimEnd(),
    "no-multiple-blank-lines": () => null,
    "heading-space-after-hash": (line) => line.replace(/^(#{1,6})(?!#)\s*/, "$1 "),
    "no-bare-url": wrapBareUrls,
    "list-marker-consistency": swapListMarker,
};

/** Reports whether fixing this diagnostic would change the text. */
export function isFixable(diagnostic: LintDiagnostic, content: string): boolean {
    return applyLintFix(content, diagnostic) !== content;
}

/** Repairs one diagnostic, returning the content unchanged when no safe repair exists. */
export function applyLintFix(content: string, diagnostic: LintDiagnostic): string {
    const fix = FIXES[diagnostic.ruleId];
    const lines = content.split("\n");
    const index = diagnostic.line - 1;
    if (!fix || index < 0 || index >= lines.length) return content;

    const fixed = fix(lines[index]);
    if (fixed === null) lines.splice(index, 1);
    else lines[index] = fixed;
    return lines.join("\n");
}

/** Repairs everything with a safe fix, leaving judgment calls such as heading order alone. */
export function fixAllLint(content: string): string {
    let current = content;
    for (let pass = 0; pass < MAX_FIX_PASSES; pass++) {
        // Bottom-up, so a deleted line never shifts one still waiting to be fixed.
        const next = lintMarkdown(current).reduceRight(applyLintFix, current);
        if (next === current) break;
        current = next;
    }
    return current;
}
