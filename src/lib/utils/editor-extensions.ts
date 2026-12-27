import { HighlightStyle, syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { type EditorState, type Extension, StateEffect, StateField } from "@codemirror/state";
import {
    Decoration,
    type DecorationSet,
    EditorView,
    ViewPlugin,
    type ViewUpdate,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { findMatches } from "#lib/utils/search.js";

type SyntaxNode = ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]>;

/** Editor chrome, drawn from the same tokens as everything else. */
export const editorTheme = EditorView.theme({
    "&": { backgroundColor: "var(--paper)", color: "var(--ink)" },
    ".cm-content": { caretColor: "var(--accent-ink)" },
    "&.cm-focused .cm-cursor, .cm-dropCursor": {
        borderLeft: "2px solid var(--accent-ink)",
    },
    ".cm-gutters": {
        backgroundColor: "var(--paper)",
        color: "var(--ink-soft)",
        border: "none",
    },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--ink)" },
    ".cm-activeLine": {
        backgroundColor: "color-mix(in srgb, var(--primary-wash) 55%, transparent)",
    },
    ".cm-selectionMatch": { backgroundColor: "var(--primary-wash)" },
    "&.cm-focused .cm-matchingBracket": {
        backgroundColor: "var(--match)",
        color: "inherit",
    },
    ".cm-placeholder": { color: "var(--ink-soft)" },
});

/** Markdown reads as writing first: structure stands out, its punctuation steps back. */
export const markdownColors = syntaxHighlighting(
    HighlightStyle.define([
        { tag: tags.heading, color: "var(--primary)", fontWeight: "700" },
        { tag: tags.strong, fontWeight: "700" },
        { tag: tags.emphasis, fontStyle: "italic" },
        { tag: tags.strikethrough, textDecoration: "line-through" },
        { tag: tags.link, color: "var(--accent-ink)" },
        { tag: tags.url, color: "var(--accent-ink)" },
        { tag: tags.quote, color: "var(--ink-soft)", fontStyle: "italic" },
        { tag: tags.monospace, color: "var(--primary)" },
        { tag: [tags.processingInstruction, tags.meta], color: "var(--ink-soft)" },
        { tag: tags.contentSeparator, color: "var(--accent-ink)", fontWeight: "700" },
        { tag: tags.atom, color: "var(--accent-ink)" },
        { tag: tags.comment, color: "var(--ink-soft)", fontStyle: "italic" },
        { tag: [tags.keyword, tags.operatorKeyword], color: "var(--accent-ink)" },
        { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: "var(--primary)" },
        { tag: [tags.string, tags.special(tags.string)], color: "var(--warn-ink)" },
        { tag: [tags.number, tags.bool, tags.null], color: "var(--danger)" },
        { tag: [tags.function(tags.variableName), tags.typeName], color: "var(--primary)" },
    ]),
);

/** Decorates only what is on screen, so document length does not matter. */
function onScreen(
    build: (view: EditorView) => DecorationSet,
    needsRebuild: (update: ViewUpdate) => boolean,
): Extension {
    return ViewPlugin.fromClass(
        class {
            decorations: DecorationSet;

            constructor(view: EditorView) {
                this.decorations = build(view);
            }

            update(update: ViewUpdate): void {
                if (update.docChanged || update.viewportChanged || needsRebuild(update)) {
                    this.decorations = build(update.view);
                }
            }
        },
        { decorations: (plugin) => plugin.decorations },
    );
}

/** Tells the editor which search matches to mark; null clears them. */
export const setSearchPattern = StateEffect.define<RegExp | null>();

const patternField = StateField.define<RegExp | null>({
    create: () => null,
    update(value, transaction) {
        for (const effect of transaction.effects) {
            if (effect.is(setSearchPattern)) return effect.value;
        }
        return value;
    },
});

const matchMark = Decoration.mark({ class: "cm-match" });
const currentMatchMark = Decoration.mark({ class: "cm-match cm-match-current" });

/** Marks every search match on screen, and the selected one more strongly. */
export const searchMatches: Extension = [
    patternField,
    onScreen(
        (view) => {
            const pattern = view.state.field(patternField);
            const { from, to } = view.state.selection.main;
            const marks = view.visibleRanges.flatMap((range) =>
                findMatches(view.state.sliceDoc(range.from, range.to), pattern).map((match) => {
                    const start = range.from + match.from;
                    const end = range.from + match.to;
                    const mark = start === from && end === to ? currentMatchMark : matchMark;
                    return mark.range(start, end);
                }),
            );
            return Decoration.set(marks);
        },
        (update) =>
            update.selectionSet ||
            update.startState.field(patternField) !== update.state.field(patternField),
    ),
];

const quietLine = Decoration.line({ class: "cm-quiet" });

/** Quiets every line outside the paragraph being written. */
export const quietSurroundings: Extension = onScreen(
    (view) => {
        const { doc, selection } = view.state;
        let first = doc.lineAt(selection.main.from).number;
        let last = doc.lineAt(selection.main.to).number;
        const isText = (line: number): boolean => doc.line(line).text.trim() !== "";
        if (isText(first)) while (first > 1 && isText(first - 1)) first--;
        if (isText(last)) while (last < doc.lines && isText(last + 1)) last++;

        const quiet = [];
        for (const range of view.visibleRanges) {
            for (let at = range.from; at <= range.to; ) {
                const line = doc.lineAt(at);
                if (line.number < first || line.number > last)
                    quiet.push(quietLine.range(line.from));
                at = line.to + 1;
            }
        }
        return Decoration.set(quiet);
    },
    (update) => update.selectionSet,
);

/** Syntax nodes that correspond to a toolbar action. */
const NODE_ACTIONS: Record<string, string> = {
    StrongEmphasis: "bold",
    Emphasis: "italic",
    Strikethrough: "strikethrough",
    InlineCode: "code-inline",
    Blockquote: "blockquote",
    OrderedList: "ordered-list",
    ATXHeading1: "heading-1",
    ATXHeading2: "heading-2",
    ATXHeading3: "heading-3",
    SetextHeading1: "heading-1",
    SetextHeading2: "heading-2",
};

/** Walks outward from the cursor through every syntax node that contains it. */
function* enclosingNodes(state: EditorState): Generator<SyntaxNode> {
    const position = state.selection.main.head;
    // Either side of the cursor counts, so formatting stays "on" at its own edge.
    for (const side of [-1, 1] as const) {
        let node: SyntaxNode | null = syntaxTree(state).resolveInner(position, side);
        while (node) {
            yield node;
            node = node.parent;
        }
    }
}

/** Ids of the toolbar actions already applied where the cursor is. */
export function activeFormatsAt(state: EditorState): Set<string> {
    const active = new Set<string>();
    let isTask = false;
    let isBullet = false;
    for (const node of enclosingNodes(state)) {
        const action = NODE_ACTIONS[node.name];
        if (action) active.add(action);
        if (node.name === "Task") isTask = true;
        if (node.name === "BulletList") isBullet = true;
    }
    if (isTask) active.add("task-list");
    else if (isBullet) active.add("unordered-list");
    return active;
}

/** The inline formatting node around the selection for an action, with its two markers. */
export function enclosingFormat(
    state: EditorState,
    actionId: string,
): { open: SyntaxNode; close: SyntaxNode } | null {
    const { from, to } = state.selection.main;
    for (const node of enclosingNodes(state)) {
        if (NODE_ACTIONS[node.name] !== actionId || node.from > from || node.to < to) continue;
        const open = node.firstChild;
        const close = node.lastChild;
        if (open && close && open.name.endsWith("Mark") && close.name.endsWith("Mark")) {
            return { open, close };
        }
    }
    return null;
}
