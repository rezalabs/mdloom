<script lang="ts">
import { autocompletion, closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
    defaultKeymap,
    history,
    historyKeymap,
    indentWithTab,
    redo as redoCommand,
    redoDepth,
    undo as undoCommand,
    undoDepth,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { bracketMatching, indentOnInput } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { linter as cmLinter, type Diagnostic, lintGutter } from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import {
    ChangeSet,
    Compartment,
    EditorSelection,
    EditorState,
    type Extension,
} from "@codemirror/state";
import {
    placeholder as cmPlaceholder,
    dropCursor,
    EditorView,
    highlightActiveLine,
    highlightActiveLineGutter,
    keymap,
    lineNumbers,
    rectangularSelection,
} from "@codemirror/view";
import { createEventDispatcher, onDestroy, onMount } from "svelte";
import {
    activeFormats,
    content,
    cursorPosition,
    focusMode,
    isDirty,
    searchPattern,
    selectedWords,
    undoState,
    visibleLines,
} from "#lib/stores/editor.js";
import { settings } from "#lib/stores/settings.js";
import type { ToolbarAction } from "#lib/types/index.js";
import {
    activeFormatsAt,
    editorTheme,
    enclosingFormat,
    markdownColors,
    quietSurroundings,
    searchMatches,
    setSearchPattern,
} from "#lib/utils/editor-extensions.js";
import { insertBlock, toggleLinePrefix, toggleWrap } from "#lib/utils/format-edit.js";
import { applyLintFix, isFixable } from "#lib/utils/lint-fix.js";
import { lintMarkdown } from "#lib/utils/linter.js";
import type { TextRange } from "#lib/utils/search.js";
import { KEYBOARD_SHORTCUTS, TOOLBAR_ACTIONS } from "#lib/utils/shortcuts.js";
import { computeStatistics } from "#lib/utils/statistics.js";
import { minimalChange } from "#lib/utils/text-diff.js";

const dispatch = createEventDispatcher<{
    change: string;
    save: undefined;
    scroll: { line: number; atEnd: boolean };
}>();

/** Block-level inserts, which need blank lines around them to mean what they say. */
const BLOCK_ACTIONS = new Set(["code-block", "horizontal-rule", "table", "math-block"]);

/** Search keys the app's own search panel answers instead of CodeMirror's. */
const APP_SEARCH_KEYS = new Set(["Mod-f", "F3", "Mod-g", "Escape"]);

let editorContainer: HTMLDivElement;
let editorView: EditorView | null = null;
/** Tracks settings values from the last reconfiguration to avoid redundant rebuilds. */
let lastSettings: typeof $settings | null = null;
let scrollFrame = 0;

/** Holds the parts that depend on settings, so changing one keeps undo history and scroll. */
const preferences = new Compartment();
const focusStyling = new Compartment();

function markdownLinter(): Extension {
    return cmLinter(
        (view) => {
            const source = view.state.doc.toString();
            return lintMarkdown(source).map((result): Diagnostic => {
                const line = view.state.doc.line(Math.min(result.line, view.state.doc.lines));
                return {
                    from: line.from,
                    to: line.to,
                    severity: result.severity,
                    message: `${result.message} (${result.ruleId})`,
                    actions: isFixable(result, source)
                        ? [
                              {
                                  name: "Fix",
                                  apply: (target) => {
                                      const before = target.state.doc.toString();
                                      const after = applyLintFix(before, result);
                                      target.dispatch({ changes: minimalChange(before, after) });
                                  },
                              },
                          ]
                        : [],
                };
            });
        },
        { delay: 500 },
    );
}

function formattingKeymap(): Extension {
    const bindings = KEYBOARD_SHORTCUTS.flatMap((shortcut) => {
        const action = TOOLBAR_ACTIONS.find((candidate) => candidate.id === shortcut.actionId);
        if (!action) return [];
        const run = (): boolean => {
            applyToolbarAction(action);
            return true;
        };
        const modifiers = `Mod-${shortcut.shift ? "Shift-" : ""}${shortcut.alt ? "Alt-" : ""}`;
        const keys = [`${modifiers}${shortcut.key}`];
        // Browsers keep Ctrl+1 to Ctrl+3 for switching tabs, so headings also answer to Alt.
        if (/^\d$/.test(shortcut.key)) keys.push(`Mod-Alt-${shortcut.key}`);
        return keys.map((key) => ({ key, run, preventDefault: true }));
    });
    return keymap.of(bindings);
}

function buildPreferences(current: typeof $settings): Extension[] {
    const extensions: Extension[] = [
        EditorState.tabSize.of(current.tabSize),
        EditorView.contentAttributes.of({
            style: `font-size: ${current.fontSize}px`,
            spellcheck: current.spellCheck ? "true" : "false",
        }),
    ];
    if (current.lineNumbers) extensions.push(lineNumbers());
    if (current.highlightActiveLine) {
        extensions.push(highlightActiveLine(), highlightActiveLineGutter());
    }
    if (current.bracketMatching) extensions.push(bracketMatching());
    if (current.lintEnabled) extensions.push(markdownLinter(), lintGutter());
    if (current.lineWrapping) extensions.push(EditorView.lineWrapping);
    return extensions;
}

function buildExtensions(): Extension[] {
    return [
        // First, so CodeMirror's own Ctrl+I and Ctrl+Shift+K do not win over italic and code block.
        formattingKeymap(),
        editorTheme,
        markdownColors,
        yamlFrontmatter({
            content: markdown({ base: markdownLanguage, codeLanguages: languages }),
        }),
        history(),
        dropCursor(),
        rectangularSelection(),
        indentOnInput(),
        highlightSelectionMatches(),
        searchMatches,
        closeBrackets(),
        autocompletion(),
        keymap.of([
            ...closeBracketsKeymap,
            ...searchKeymap.filter((binding) => !APP_SEARCH_KEYS.has(binding.key ?? "")),
            ...historyKeymap,
            ...defaultKeymap,
            indentWithTab,
            {
                key: "Mod-s",
                run: () => {
                    dispatch("save");
                    return true;
                },
            },
        ]),
        EditorView.contentAttributes.of({ "aria-label": "Markdown source", tabindex: "0" }),
        EditorView.updateListener.of((update) => {
            if (update.docChanged) {
                const newContent = update.state.doc.toString();
                content.set(newContent);
                isDirty.set(true);
                dispatch("change", newContent);
            }
            if (update.selectionSet || update.docChanged) reportState(update.state);
            if (update.geometryChanged || update.viewportChanged) reportScroll();
        }),
        cmPlaceholder("Start writing markdown..."),
        preferences.of(buildPreferences($settings)),
        focusStyling.of($focusMode ? quietSurroundings : []),
    ];
}

/** Publishes everything the rest of the interface shows about the cursor and selection. */
function reportState(state: EditorState): void {
    const { head, from, to, empty } = state.selection.main;
    const line = state.doc.lineAt(head);
    cursorPosition.set({ line: line.number, column: head - line.from + 1 });
    selectedWords.set(empty ? 0 : computeStatistics(state.sliceDoc(from, to)).words);
    activeFormats.set(activeFormatsAt(state));
    undoState.set({ canUndo: undoDepth(state) > 0, canRedo: redoDepth(state) > 0 });
}

/** The (fractional) source line at a scroll offset. */
function lineAtOffset(view: EditorView, offset: number): number {
    const block = view.lineBlockAtHeight(offset - view.documentPadding.top);
    const into = (offset - view.documentPadding.top - block.top) / block.height;
    return view.state.doc.lineAt(block.from).number + Math.max(0, Math.min(into, 1));
}

/** Reports the visible range at most once a frame, however fast the wheel spins. */
function reportScroll(): void {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        const view = editorView;
        if (!view || view.scrollDOM.clientHeight === 0) return;
        const { scrollTop, clientHeight, scrollHeight } = view.scrollDOM;
        const top = lineAtOffset(view, scrollTop);
        visibleLines.set({
            from: Math.floor(top),
            to: Math.floor(lineAtOffset(view, scrollTop + clientHeight)),
        });
        dispatch("scroll", { line: top, atEnd: scrollTop + clientHeight >= scrollHeight - 1 });
    });
}

function createState(text: string): EditorState {
    return EditorState.create({ doc: text, extensions: buildExtensions() });
}

function initializeEditor(): void {
    editorView = new EditorView({ state: createState($content), parent: editorContainer });
    editorView.scrollDOM.addEventListener("scroll", reportScroll, { passive: true });
    reportState(editorView.state);

    // Re-measure layout after custom fonts load to fix selection positioning
    document.fonts?.ready.then(() => editorView?.requestMeasure());
}

function settingsChanged(current: typeof $settings, prev: typeof $settings | null): boolean {
    if (!prev) return true;
    return (
        current.fontSize !== prev.fontSize ||
        current.tabSize !== prev.tabSize ||
        current.lineWrapping !== prev.lineWrapping ||
        current.lineNumbers !== prev.lineNumbers ||
        current.highlightActiveLine !== prev.highlightActiveLine ||
        current.bracketMatching !== prev.bracketMatching ||
        current.spellCheck !== prev.spellCheck ||
        current.lintEnabled !== prev.lintEnabled
    );
}

function applyWrap(view: EditorView, action: ToolbarAction): void {
    const { state } = view;
    const { from, to } = state.selection.main;
    const before = action.before ?? "";
    const after = action.after ?? "";

    // Inside formatted text already: lift the markers off, wherever the cursor is in it.
    const active = enclosingFormat(state, action.id);
    if (active) {
        view.dispatch({
            changes: [
                { from: active.open.from, to: active.open.from + before.length },
                { from: active.close.to - after.length, to: active.close.to },
            ],
        });
        return;
    }
    const edit = toggleWrap(state.doc.toString(), from, to, before, after);
    view.dispatch({
        changes: { from: edit.from, to: edit.to, insert: edit.insert },
        selection: { anchor: edit.selectFrom, head: edit.selectTo },
        scrollIntoView: true,
    });
}

function applyBlock(view: EditorView, action: ToolbarAction): void {
    const { state } = view;
    const { from, to } = state.selection.main;
    const body = state.sliceDoc(from, to) || "text";
    const block =
        action.action === "wrap"
            ? `${action.before ?? ""}${body}${action.after ?? ""}`
            : (action.insertText ?? "");
    const edit = insertBlock(state.doc.toString(), from, to, block);
    const start = edit.selectTo - block.replace(/^\n+|\n+$/g, "").length;
    const bodyStart = start + (action.before?.length ?? 0);
    view.dispatch({
        changes: { from: edit.from, to: edit.to, insert: edit.insert },
        selection:
            action.action === "wrap"
                ? { anchor: bodyStart, head: bodyStart + body.length }
                : { anchor: edit.selectTo },
        scrollIntoView: true,
    });
}

function applyPrefix(view: EditorView, action: ToolbarAction): void {
    const { state } = view;
    const { anchor, head, from, to } = state.selection.main;
    const first = state.doc.lineAt(from);
    const last = state.doc.lineAt(to);
    const lines = state.sliceDoc(first.from, last.to).split("\n");
    const updated = toggleLinePrefix(lines, action.prefix ?? "");

    let offset = first.from;
    const edits = lines.map((line, index) => {
        const change = minimalChange(line, updated[index]);
        const start = offset;
        offset += line.length + 1;
        return { from: start + change.from, to: start + change.to, insert: change.insert };
    });
    const changes = ChangeSet.of(edits, state.doc.length);
    view.dispatch({
        changes,
        // Mapped forward, so the cursor lands after a marker added right where it stands.
        selection: { anchor: changes.mapPos(anchor, 1), head: changes.mapPos(head, 1) },
        scrollIntoView: true,
    });
}

export function applyToolbarAction(action: ToolbarAction): void {
    if (!editorView) return;
    if (BLOCK_ACTIONS.has(action.id)) {
        applyBlock(editorView, action);
    } else if (action.action === "wrap") {
        applyWrap(editorView, action);
    } else if (action.action === "prefix") {
        applyPrefix(editorView, action);
    } else if (action.action === "insert") {
        editorView.dispatch(editorView.state.replaceSelection(action.insertText ?? ""));
    }
    editorView.focus();
}

/** Loads a different document. Undo history starts over: it belonged to the last one. */
export function setContent(newContent: string): void {
    if (!editorView) return;
    editorView.setState(createState(newContent));
    editorView.dispatch({ effects: setSearchPattern.of($searchPattern) });
    editorView.scrollDOM.scrollTop = 0;
    reportState(editorView.state);
    reportScroll();
}

export function focus(): void {
    editorView?.focus();
}

export function undo(): void {
    if (editorView) undoCommand(editorView);
    editorView?.focus();
}

export function redo(): void {
    if (editorView) redoCommand(editorView);
    editorView?.focus();
}

/** Text currently selected, for prefilling the search field. */
export function getSelectedText(): string {
    if (!editorView) return "";
    const { from, to } = editorView.state.selection.main;
    return editorView.state.sliceDoc(from, to);
}

/** Position from which the next search step starts. */
export function getSelection(): TextRange {
    const range = editorView?.state.selection.main;
    return { from: range?.from ?? 0, to: range?.to ?? 0 };
}

/** Selects one or more ranges and brings the first into view, leaving focus where it is. */
export function selectRanges(ranges: TextRange[]): void {
    if (!editorView || ranges.length === 0) return;
    editorView.dispatch({
        selection: EditorSelection.create(
            ranges.map((range) => EditorSelection.range(range.from, range.to)),
        ),
        effects: EditorView.scrollIntoView(ranges[0].from, { y: "center" }),
    });
}

/** Moves the cursor to a 1-based line, brings it near the top, and focuses the editor. */
export function scrollToLine(lineNumber: number): void {
    if (!editorView) return;
    const doc = editorView.state.doc;
    const line = doc.line(Math.max(1, Math.min(lineNumber, doc.lines)));
    editorView.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: "start", yMargin: 24 }),
    });
    editorView.focus();
}

/** Scrolls so a (fractional) source line sits at the top, without touching the cursor. */
export function alignToLine(position: number, atEnd = false): void {
    const view = editorView;
    if (!view) return;
    if (atEnd) {
        view.scrollDOM.scrollTop = view.scrollDOM.scrollHeight;
        return;
    }
    const number = Math.max(1, Math.min(Math.floor(position), view.state.doc.lines));
    const block = view.lineBlockAt(view.state.doc.line(number).from);
    const within = Math.max(0, Math.min(position - number, 1)) * block.height;
    view.scrollDOM.scrollTop =
        position <= 1 ? 0 : block.top + within + view.documentPadding.top;
}

// Edits made elsewhere (search and replace, frontmatter, ticking a task) are real user
// edits: they go through the editor, so they can be undone and are saved like typing.
$: if (editorView && $content !== undefined) {
    const current = editorView.state.doc.toString();
    if ($content !== current) {
        editorView.dispatch({ changes: minimalChange(current, $content) });
    }
}

/** Applies editor preferences in place, keeping undo history, cursor, and scroll position. */
function applyPreferences(view: EditorView, current: typeof $settings): void {
    lastSettings = { ...current };
    view.dispatch({ effects: preferences.reconfigure(buildPreferences(current)) });
}

$: if (editorView && settingsChanged($settings, lastSettings)) {
    applyPreferences(editorView, $settings);
}

$: editorView?.dispatch({ effects: setSearchPattern.of($searchPattern) });

$: editorView?.dispatch({
    effects: focusStyling.reconfigure($focusMode ? quietSurroundings : []),
});

onMount(() => {
    lastSettings = { ...$settings };
    initializeEditor();
});

onDestroy(() => {
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
    editorView?.destroy();
    editorView = null;
});
</script>

<div class="editor-wrapper" class:focused={$focusMode} bind:this={editorContainer}></div>

<style>
	.editor-wrapper {
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.editor-wrapper :global(.cm-editor) {
		height: 100%;
	}

	.editor-wrapper :global(.cm-scroller) {
		overflow: auto;
		font-family: var(--font-mono);
		line-height: 1.7;
	}

	.editor-wrapper :global(.cm-content) {
		padding: var(--space-4) var(--space-3) 30vh var(--space-1);
	}

	/* The caret and the shuttle on the document map show where typing goes. */
	.editor-wrapper :global(.cm-focused) {
		outline: none;
	}

	.editor-wrapper :global(.cm-lineNumbers .cm-gutterElement) {
		min-width: 2.5rem;
		padding: 0 var(--space-2);
		font-size: 0.8em;
		font-variant-numeric: tabular-nums;
	}

	.editor-wrapper :global(.cm-match) {
		background: var(--match);
		border-radius: 2px;
	}

	.editor-wrapper :global(.cm-match-current) {
		background: var(--match-current);
		color: var(--on-highlight);
	}

	.editor-wrapper :global(.cm-lintRange) {
		background-image: none;
		text-underline-offset: 0.25em;
	}

	.editor-wrapper :global(.cm-lintRange-error) {
		text-decoration: 2px wavy underline var(--danger);
	}

	.editor-wrapper :global(.cm-lintRange-warning) {
		text-decoration: 1px wavy underline var(--warn-ink);
	}

	.editor-wrapper :global(.cm-lintRange-info) {
		text-decoration: 1px dotted underline var(--ink-soft);
	}

	.editor-wrapper :global(.cm-tooltip) {
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius-control);
		background: var(--sheet);
		color: var(--ink);
		box-shadow: var(--lift-high);
		font-family: var(--font-ui);
		font-size: var(--text-sm);
		overflow: hidden;
	}

	.editor-wrapper :global(.cm-tooltip-autocomplete > ul > li) {
		padding: var(--space-1) var(--space-2);
		font-family: var(--font-mono);
	}

	.editor-wrapper :global(.cm-tooltip-autocomplete > ul > li[aria-selected]) {
		background: var(--primary);
		color: var(--on-primary);
	}

	.editor-wrapper :global(.cm-diagnostic) {
		padding: var(--space-2) var(--space-3);
		border-left-width: 4px;
	}

	.editor-wrapper :global(.cm-diagnosticAction) {
		padding: 0.125rem var(--space-2);
		border-radius: var(--radius-small);
		background: var(--primary);
		color: var(--on-primary);
		font-weight: 600;
	}

	/* CodeMirror's "go to line" panel */
	.editor-wrapper :global(.cm-panels) {
		border-color: var(--rule);
		background: var(--paper-sunk);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: var(--text-sm);
	}

	.editor-wrapper :global(.cm-panels .cm-textfield),
	.editor-wrapper :global(.cm-panels .cm-button) {
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius-small);
		background: var(--sheet);
		color: var(--ink);
	}

	.editor-wrapper :global(.cm-line) {
		transition: opacity var(--glide) linear;
	}

	.editor-wrapper :global(.cm-quiet) {
		opacity: 0.4;
	}

	.focused :global(.cm-gutters) {
		display: none;
	}

	.focused :global(.cm-content) {
		max-width: var(--measure);
		margin: 0 auto;
		padding-top: 18vh;
	}

	.focused :global(.cm-activeLine) {
		background: none;
	}
</style>
