import type { LintDiagnostic } from "#lib/types/index.js";
import { createFenceState, updateFenceState } from "#lib/utils/code-fence.js";

interface LintRule {
    id: string;
    severity: "error" | "warning" | "info";
    check: (
        line: string,
        lineNumber: number,
        allLines: string[],
        skipped: boolean[],
    ) => string | null;
}

/** Maximum allowed line length before triggering a lint warning. */
const MAX_LINE_LENGTH = 300;
/** Maximum allowed heading text length before triggering a lint warning. */
const MAX_HEADING_LENGTH = 100;

/** Built-in markdown lint rules. Each rule checks a single line or the entire document context and returns an error message or null. */
const rules: LintRule[] = [
    {
        id: "no-trailing-spaces",
        severity: "warning",
        check: (line) => {
            if (/\S\s{2}$/.test(line)) return null;
            if (/\s+$/.test(line) && line.trim().length > 0) {
                return "Trailing spaces detected";
            }
            return null;
        },
    },
    {
        id: "no-multiple-blank-lines",
        severity: "warning",
        check: (_line, lineNumber, allLines) => {
            if (lineNumber < 2) return null;
            const current = allLines[lineNumber - 1];
            const prev = allLines[lineNumber - 2];
            const prevPrev = lineNumber >= 3 ? allLines[lineNumber - 3] : null;
            if (
                current.trim() === "" &&
                prev.trim() === "" &&
                prevPrev !== null &&
                prevPrev.trim() === ""
            ) {
                return "Multiple consecutive blank lines";
            }
            return null;
        },
    },
    {
        id: "heading-space-after-hash",
        severity: "error",
        check: (line) => {
            const match = line.match(/^(#{1,6})(.)/);
            if (match && match[2] !== " ") {
                return "Missing space after heading hash(es)";
            }
            return null;
        },
    },
    {
        id: "heading-increment",
        severity: "warning",
        check: (line, lineNumber, allLines, skipped) => {
            const headingMatch = line.match(/^(#{1,6})\s/);
            if (!headingMatch) return null;
            const currentLevel = headingMatch[1].length;
            for (let i = lineNumber - 2; i >= 0; i--) {
                if (skipped[i]) continue;
                const prevMatch = allLines[i].match(/^(#{1,6})\s/);
                if (prevMatch) {
                    const prevLevel = prevMatch[1].length;
                    if (currentLevel > prevLevel + 1) {
                        return `Heading level skipped from h${prevLevel} to h${currentLevel}`;
                    }
                    break;
                }
            }
            return null;
        },
    },
    {
        id: "no-duplicate-heading",
        severity: "info",
        check: (line, lineNumber, allLines, skipped) => {
            const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
            if (!headingMatch) return null;
            const text = headingMatch[2].trim().toLowerCase();
            for (let i = 0; i < lineNumber - 1; i++) {
                if (skipped[i]) continue;
                const prevMatch = allLines[i].match(/^(#{1,6})\s+(.+)$/);
                if (prevMatch) {
                    const prevText = prevMatch[2].trim().toLowerCase();
                    if (prevText === text) {
                        return `Duplicate heading "${headingMatch[2].trim()}"`;
                    }
                }
            }
            return null;
        },
    },
    {
        id: "line-length",
        severity: "info",
        check: (line) => {
            if (line.startsWith("|")) return null;
            if (line.startsWith("![")) return null;
            if (/^\[.+\]:\s/.test(line)) return null;
            if (line.length > MAX_LINE_LENGTH) {
                return `Line exceeds ${MAX_LINE_LENGTH} characters (${line.length})`;
            }
            return null;
        },
    },
    {
        id: "heading-length",
        severity: "warning",
        check: (line) => {
            const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
            if (!headingMatch) return null;
            const text = headingMatch[1].trim();
            if (text.length > MAX_HEADING_LENGTH) {
                return `Heading exceeds ${MAX_HEADING_LENGTH} characters`;
            }
            return null;
        },
    },
    {
        id: "no-empty-link",
        severity: "error",
        check: (line) => {
            if (/\[([^\]]*)\]\(\s*\)/.test(line)) {
                return "Empty link URL detected";
            }
            return null;
        },
    },
    {
        id: "no-bare-url",
        severity: "info",
        check: (line) => {
            if (line.trimStart().startsWith("```")) return null;
            if (/^(?: {4}|\t)/.test(line)) return null;
            const bareUrlPattern = /(?<!\(|<|`|"|'|\[)https?:\/\/[^\s)>\]`"']+/;
            if (bareUrlPattern.test(line)) {
                const inMarkdownLink = /\[.*?\]\(https?:\/\//.test(line);
                const inAngleBrackets = /<https?:\/\//.test(line);
                const inAutolink = /\[https?:\/\/.*?\]/.test(line);
                if (!inMarkdownLink && !inAngleBrackets && !inAutolink) {
                    return "Bare URL should be wrapped in angle brackets or a link";
                }
            }
            return null;
        },
    },
    {
        id: "list-marker-consistency",
        severity: "warning",
        check: (line, lineNumber, allLines, skipped) => {
            const dashList = /^\s*-\s/.test(line);
            const starList = /^\s*\*\s/.test(line);
            if (!dashList && !starList) return null;
            const currentMarker = dashList ? "-" : "*";
            for (let i = lineNumber - 2; i >= 0; i--) {
                if (skipped[i]) continue;
                const prevLine = allLines[i];
                if (prevLine.trim() === "") continue;
                const prevDash = /^\s*-\s/.test(prevLine);
                const prevStar = /^\s*\*\s/.test(prevLine);
                if (prevDash || prevStar) {
                    const prevMarker = prevDash ? "-" : "*";
                    if (prevMarker !== currentMarker) {
                        return "Inconsistent list marker style";
                    }
                }
                break;
            }
            return null;
        },
    },
];

/** Marks lines inside frontmatter or a fenced code block so cross-line rules can ignore them. */
function computeSkippedLines(lines: string[]): boolean[] {
    const skipped = new Array<boolean>(lines.length).fill(false);
    const fence = createFenceState();
    let inFrontmatter = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (i === 0 && line.trim() === "---") {
            inFrontmatter = true;
            skipped[i] = true;
            continue;
        }
        if (inFrontmatter) {
            skipped[i] = true;
            if (line.trim() === "---") {
                inFrontmatter = false;
            }
            continue;
        }
        if (updateFenceState(fence, line)) {
            skipped[i] = true;
            continue;
        }
        if (fence.marker !== null) {
            skipped[i] = true;
        }
    }

    return skipped;
}

/**
 * Analyzes markdown content for common issues and returns diagnostic messages.
 * Skips code blocks and frontmatter sections during analysis.
 */
export function lintMarkdown(content: string): LintDiagnostic[] {
    const lines = content.split("\n");
    const diagnostics: LintDiagnostic[] = [];
    const skipped = computeSkippedLines(lines);

    for (let i = 0; i < lines.length; i++) {
        if (skipped[i]) continue;
        const line = lines[i];
        const lineNumber = i + 1;

        for (const rule of rules) {
            const message = rule.check(line, lineNumber, lines, skipped);
            if (message) {
                diagnostics.push({
                    line: lineNumber,
                    column: 1,
                    severity: rule.severity,
                    message,
                    ruleId: rule.id,
                });
            }
        }
    }

    return diagnostics;
}
