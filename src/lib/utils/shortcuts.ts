import type { ToolbarAction } from "#lib/types/index.js";

export const TOOLBAR_ACTIONS: ToolbarAction[] = [
    {
        id: "heading-1",
        label: "Heading 1",
        icon: "H1",
        shortcut: "Ctrl+1",
        action: "prefix",
        prefix: "# ",
    },
    {
        id: "heading-2",
        label: "Heading 2",
        icon: "H2",
        shortcut: "Ctrl+2",
        action: "prefix",
        prefix: "## ",
    },
    {
        id: "heading-3",
        label: "Heading 3",
        icon: "H3",
        shortcut: "Ctrl+3",
        action: "prefix",
        prefix: "### ",
    },
    {
        id: "bold",
        label: "Bold",
        icon: "B",
        shortcut: "Ctrl+B",
        action: "wrap",
        before: "**",
        after: "**",
    },
    {
        id: "italic",
        label: "Italic",
        icon: "I",
        shortcut: "Ctrl+I",
        action: "wrap",
        before: "*",
        after: "*",
    },
    {
        id: "strikethrough",
        label: "Strikethrough",
        icon: "S",
        shortcut: "Ctrl+Shift+S",
        action: "wrap",
        before: "~~",
        after: "~~",
    },
    {
        id: "code-inline",
        label: "Inline Code",
        icon: "</>",
        shortcut: "Ctrl+E",
        action: "wrap",
        before: "`",
        after: "`",
    },
    {
        id: "code-block",
        label: "Code Block",
        icon: "{ }",
        shortcut: "Ctrl+Shift+K",
        action: "wrap",
        before: "```\n",
        after: "\n```",
    },
    {
        id: "link",
        label: "Link",
        icon: "🔗",
        shortcut: "Ctrl+K",
        action: "wrap",
        before: "[",
        after: "](url)",
    },
    {
        id: "image",
        label: "Image",
        icon: "🖼",
        action: "insert",
        insertText: "![alt text](image-url)",
    },
    {
        id: "blockquote",
        label: "Blockquote",
        icon: "❝",
        shortcut: "Ctrl+Shift+Q",
        action: "prefix",
        prefix: "> ",
    },
    {
        id: "unordered-list",
        label: "Bullet List",
        icon: "•",
        action: "prefix",
        prefix: "- ",
    },
    {
        id: "ordered-list",
        label: "Numbered List",
        icon: "1.",
        action: "prefix",
        prefix: "1. ",
    },
    {
        id: "task-list",
        label: "Task List",
        icon: "☑",
        action: "prefix",
        prefix: "- [ ] ",
    },
    {
        id: "horizontal-rule",
        label: "Horizontal Rule",
        icon: "—",
        action: "insert",
        insertText: "\n---\n",
    },
    {
        id: "table",
        label: "Table",
        icon: "⊞",
        action: "insert",
        insertText:
            "| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell 1 | Cell 2 | Cell 3 |",
    },
    {
        id: "math-inline",
        label: "Inline Math",
        icon: "π",
        action: "wrap",
        before: "$",
        after: "$",
    },
    {
        id: "math-block",
        label: "Math Block",
        icon: "Σ",
        action: "insert",
        insertText: "$$\nE = mc^2\n$$",
    },
];

export interface ShortcutBinding {
    key: string;
    ctrl?: boolean;
    shift?: boolean;
    alt?: boolean;
    actionId: string;
}

export const KEYBOARD_SHORTCUTS: ShortcutBinding[] = [
    { key: "1", ctrl: true, actionId: "heading-1" },
    { key: "2", ctrl: true, actionId: "heading-2" },
    { key: "3", ctrl: true, actionId: "heading-3" },
    { key: "b", ctrl: true, actionId: "bold" },
    { key: "i", ctrl: true, actionId: "italic" },
    { key: "e", ctrl: true, actionId: "code-inline" },
    { key: "k", ctrl: true, actionId: "link" },
    {
        key: "k",
        ctrl: true,
        shift: true,
        actionId: "code-block",
    },
    {
        key: "s",
        ctrl: true,
        shift: true,
        actionId: "strikethrough",
    },
    {
        key: "q",
        ctrl: true,
        shift: true,
        actionId: "blockquote",
    },
];
