import { derived, writable } from "svelte/store";
import type { CursorPosition, ViewMode } from "#lib/types/index.js";
import { settings } from "#lib/stores/settings.js";
import {
    countFrontmatterLines,
    extractHeadings,
    locateHeadings,
    parseFrontmatter,
} from "#lib/utils/frontmatter.js";
import { lintMarkdown } from "#lib/utils/linter.js";
import { computeStatistics } from "#lib/utils/statistics.js";
import { loadContent, loadDocumentId, loadFileName } from "#lib/utils/storage.js";

/** Default date used in the sample welcome document's frontmatter. */
const SAMPLE_DATE = "2026-01-01";

/** Demonstrates markdown features for the welcome screen: frontmatter, GFM, math, code blocks, and more. */
export const SAMPLE_CONTENT = `---
title: Welcome to MdLoom
author: You
date: ${SAMPLE_DATE}
tags: [markdown, editor, demo]
---

# Welcome to MdLoom

A **comprehensive** markdown editor with live preview, linting, and frontmatter support.

## Features

- ✏️ Full-featured CodeMirror 6 editor
- 👁️ Live preview with GFM support
- 📋 YAML frontmatter parsing
- 🔍 Markdown linting & diagnostics
- 🎨 Light and dark themes
- 📊 Document statistics
- ⌨️ Keyboard shortcuts
- 📤 Export to HTML, Markdown, or plain text
- 🧮 Math equations with KaTeX

## GitHub Flavored Markdown

### Task Lists

- [x] Editor with syntax highlighting
- [x] Live preview
- [x] Frontmatter support
- [ ] Your next great idea

### Tables

| Feature | Status | Priority |
| --- | --- | --- |
| Editor | Done | High |
| Preview | Done | High |
| Linting | Done | Medium |
| Export | Done | Medium |

### Code Blocks

\`\`\`javascript
function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet('World'));
\`\`\`

## Math Support

Inline math: $E = mc^2$

Block math:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} dx = \\sqrt{\\pi}
$$

## Blockquote

> "The best way to predict the future is to invent it."
>
> Alan Kay

---

*Start editing to see the live preview in action!*
`;

// Initialize from persisted state before any component mounts so restoring a
// draft never passes through the editor's change pipeline and marks it dirty.
export const content = writable<string>(loadContent() ?? SAMPLE_CONTENT);
/** Library id of the open document; empty until the page assigns one on first visit. */
export const documentId = writable<string>(loadDocumentId() ?? "");
export const fileName = writable<string>(loadFileName());
export const isDirty = writable<boolean>(false);
export const lastSaved = writable<number | null>(null);
export const cursorPosition = writable<CursorPosition>({ line: 1, column: 1 });
export const viewMode = writable<ViewMode>("split");
export const isFullscreen = writable<boolean>(false);
export const renderedHtml = writable<string>("");
export const showLintPanel = writable<boolean>(false);
export const showExportModal = writable<boolean>(false);
export const showFrontmatterEditor = writable<boolean>(false);
export const showSearchReplace = writable<boolean>(false);
export const showSidebar = writable<boolean>(false);
export const showSettingsPanel = writable<boolean>(false);
export const showCommandPalette = writable<boolean>(false);
export const showShortcuts = writable<boolean>(false);
/** Hides everything but the page being written, dimming all but the current paragraph. */
export const focusMode = writable<boolean>(false);
/** Toolbar action ids that apply where the cursor is. */
export const activeFormats = writable<ReadonlySet<string>>(new Set());
export const undoState = writable<{ canUndo: boolean; canRedo: boolean }>({
    canUndo: false,
    canRedo: false,
});
export const selectedWords = writable<number>(0);
/** First and last source lines on screen, for the document map. */
export const visibleLines = writable<{ from: number; to: number }>({ from: 1, to: 1 });
/** Pattern the editor highlights while the search panel is open. */
export const searchPattern = writable<RegExp | null>(null);

/** Derives the parsed frontmatter data and body content from the full editor content. */
export const documentData = derived(content, ($content) => {
    const { data, content: body, error } = parseFrontmatter($content);
    return { frontmatter: data, body, frontmatterError: error };
});

/** Derives the table of contents as an array of heading nodes from the document body. */
export const headings = derived(documentData, ($doc) => {
    return extractHeadings($doc.body);
});

/** The same headings with their line in the full document, for jumping to them in the editor. */
export const outline = derived([content, documentData], ([$content, $doc]) => {
    const offset = countFrontmatterLines($content, $doc.body);
    return locateHeadings($doc.body).map((node) => ({ ...node, line: node.line + offset }));
});

/** Derives document statistics (word count, reading time, etc.) from the body content. */
export const statistics = derived(documentData, ($doc) => {
    return computeStatistics($doc.body);
});

/** Derives lint diagnostics from the full editor content, empty while linting is disabled. */
export const lintDiagnostics = derived([content, settings], ([$content, $settings]) =>
    $settings.lintEnabled ? lintMarkdown($content) : [],
);

/** Derives a summary of lint diagnostics grouped by severity (errors, warnings, info). */
export const lintSummary = derived(lintDiagnostics, ($diagnostics) => {
    const summary = { errors: 0, warnings: 0, info: 0, total: 0 };
    for (const diagnostic of $diagnostics) {
        if (diagnostic.severity === "error") summary.errors++;
        else if (diagnostic.severity === "warning") summary.warnings++;
        else summary.info++;
        summary.total++;
    }
    return summary;
});
