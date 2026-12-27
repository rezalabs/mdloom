/**
 * Line icons on a 24-unit grid, drawn for one 2-unit round stroke so the whole set
 * reads as thread. Values are SVG path data.
 */
export const ICONS = {
    // Formatting; keys match toolbar action ids.
    "heading-1": "M4 6v12M12 6v12M4 12h8M17 11l3-2v9",
    "heading-2": "M4 6v12M12 6v12M4 12h8M16 11.5a2.2 2.2 0 1 1 3.8 1.6L16 18h4.5",
    "heading-3": "M4 6v12M12 6v12M4 12h8M16.5 9.5h4l-2.3 3a2.7 2.7 0 1 1-2 4.5",
    bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
    italic: "M11 5h6M7 19h6M14 5l-4 14",
    strikethrough:
        "M4 12h16M16.5 7.5C16 6 14.3 5 12 5c-2.7 0-4.5 1.3-4.5 3.3 0 1.5.9 2.5 2.5 3.1M7.3 16c.5 1.9 2.2 3 4.7 3 2.8 0 4.7-1.3 4.7-3.5 0-.4-.1-.8-.2-1.1",
    "code-inline": "M8 7l-5 5 5 5M16 7l5 5-5 5",
    "code-block": "M4 5h16v14H4zM9 10l-2 2 2 2M15 10l2 2-2 2",
    link: "M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0L5 13.3A4 4 0 0 0 10.7 19l1.3-1.3",
    image: "M4 5h16v14H4zM4 16l4.5-4.5 4 4L15 13l5 4.5M15.5 9h.01",
    blockquote: "M4 5v14M9 8h11M9 12h11M9 16h6",
    "unordered-list": "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
    "ordered-list":
        "M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 15.2a1.5 1.5 0 1 1 2.5 1.2L3.5 19.5H6.3",
    "task-list": "M3.5 4.5h5v5h-5zM3.5 14.5h5v5h-5zM5 6l2 2M7 6L5 8M12.5 7H20M12.5 17H20",
    "horizontal-rule": "M4 12h3M10.5 12h3M17 12h3",
    table: "M4 5h16v14H4zM4 10h16M10 10v9",
    "math-inline": "M4 8c1-1.5 2-2 3.5-2H20M9 6v12M15.5 6v9.5c0 1.7.8 2.5 2 2.5s1.8-.5 2.5-1.5",
    "math-block": "M18 7V5H6l6.5 7L6 19h12v-2",

    // Documents
    new: "M13 4H6v16h12V9zM13 4v5h5M12 12v5M9.5 14.5h5",
    open: "M4 19V6h5l2 2h7v3M4 19l3-8h14l-3 8z",
    save: "M5 5h11l3 3v11H5zM8.5 5v4.5h6V5M8.5 19v-5h7v5",
    export: "M12 15V4M8 8l4-4 4 4M5 13v7h14v-7",
    copy: "M9 9h11v11H9zM15 9V4H4v11h5",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
    print: "M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z",

    // Tools
    undo: "M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-4",
    redo: "M16 5l4 4-4 4M20 9H10a5.5 5.5 0 0 0 0 11h4",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20",
    frontmatter: "M4 12V4h8l8 8-8 8zM8.5 8.5h.01",
    checks: "M4 6h9M4 12h6M4 18h6M13.5 15.5l2.5 2.5 4.5-5.5",
    fix: "M20 4L9 15M4 20l5-5M13 4c-3 0-4 2-2 4s1 4-2 4M20 11c0 3-2 4-4 2s-4-1-4 2",
    documents: "M5 4h9l5 5v11H5zM5 9h14M5 14.5h14",
    settings:
        "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
    command: "M4 5h16v14H4zM8 9.5l2.5 2.5L8 14.5M13 15h3",
    keyboard: "M3 6h18v12H3zM7 10h.01M12 10h.01M17 10h.01M8 14h8",
    focus: "M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M8.5 12h7",
    "view-editor": "M4 20l1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5",
    "view-split": "M4 5h16v14H4zM12 5v3M12 10.5v3M12 16v3",
    "view-preview":
        "M12 7c-2-1.6-4.5-2-8-2v13c3.5 0 6 .4 8 2 2-1.6 4.5-2 8-2V5c-3.5 0-6 .4-8 2zM12 7v13",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
    moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
    fullscreen: "M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5",
    "fullscreen-exit": "M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5",

    // Marks
    close: "M6 6l12 12M18 6L6 18",
    check: "M5 12.5l4.5 4.5L19 7",
    up: "M6 14l6-6 6 6",
    down: "M6 10l6 6 6-6",
    error: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM9 9l6 6M15 9l-6 6",
    warning: "M12 4L2.5 20h19zM12 10v4.5M12 17.3h.01",
    info: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.8h.01",
    offline:
        "M4 4l16 16M8.5 15.5a5 5 0 0 1 6 -.5M5 12a10 10 0 0 1 3.5-2.3M13 8.6c2.3.2 4.4 1.3 6 3.4M12 19h.01",
} as const;

export type IconName = keyof typeof ICONS;

/** Narrows a stored or data-driven name to an icon, falling back to a plain mark. */
export function toIconName(name: string): IconName {
    return isIconName(name) ? name : "info";
}

function isIconName(name: string): name is IconName {
    return name in ICONS;
}
