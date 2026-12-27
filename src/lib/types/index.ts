export interface EditorDocument {
    content: string;
    frontmatter: Record<string, unknown>;
    body: string;
    fileName: string;
    isDirty: boolean;
    lastSaved: number | null;
}

export interface LintDiagnostic {
    line: number;
    column: number;
    severity: "error" | "warning" | "info";
    message: string;
    ruleId: string;
}

export interface HeadingNode {
    level: number;
    text: string;
    id: string;
}

export interface DocumentStats {
    words: number;
    characters: number;
    charactersNoSpaces: number;
    lines: number;
    paragraphs: number;
    readingTimeMinutes: number;
}

export interface CursorPosition {
    line: number;
    column: number;
}

export type ViewMode = "split" | "editor" | "preview";

export type ThemeMode = "light" | "dark" | "system";

/** Named for the plant dyes that color cloth: madder is red, heather a soft purple. */
export const COLORS = ["forest", "indigo", "madder", "heather"] as const;
export type ColorName = (typeof COLORS)[number];

export const PREVIEW_FONTS = ["serif", "sans", "legible"] as const;
export type PreviewFont = (typeof PREVIEW_FONTS)[number];

export interface EditorSettings {
    fontSize: number;
    tabSize: number;
    lineWrapping: boolean;
    lineNumbers: boolean;
    highlightActiveLine: boolean;
    bracketMatching: boolean;
    autoSave: boolean;
    autoSaveInterval: number;
    spellCheck: boolean;
    lintEnabled: boolean;
    viewMode: ViewMode;
    theme: ThemeMode;
    previewFontSize: number;
    color: ColorName;
    previewFont: PreviewFont;
    reduceMotion: boolean;
    syncScroll: boolean;
    showWeave: boolean;
}

export const DEFAULT_SETTINGS: EditorSettings = {
    fontSize: 15,
    tabSize: 2,
    lineWrapping: true,
    lineNumbers: true,
    highlightActiveLine: true,
    bracketMatching: true,
    autoSave: true,
    autoSaveInterval: 5000,
    spellCheck: false,
    lintEnabled: true,
    viewMode: "split",
    theme: "system",
    previewFontSize: 16,
    color: "forest",
    previewFont: "serif",
    reduceMotion: false,
    syncScroll: true,
    showWeave: true,
};

export interface ToolbarAction {
    id: string;
    label: string;
    icon: string;
    shortcut?: string;
    action: "wrap" | "prefix" | "insert" | "custom";
    before?: string;
    after?: string;
    prefix?: string;
    insertText?: string;
}

export interface ExportFormat {
    id: string;
    label: string;
    extension: string;
    mimeType: string;
}

/** A document kept in this browser's library. */
export interface StoredDocument {
    id: string;
    name: string;
    content: string;
    updatedAt: number;
}

/** What the document list shows, stored apart so listing never loads full texts. */
export interface DocumentSummary {
    id: string;
    name: string;
    updatedAt: number;
    words: number;
    swatch: string;
}

/** Something the user can do, listed in the command palette and the shortcut sheet. */
export interface Command {
    id: string;
    label: string;
    group: string;
    icon: string;
    shortcut?: string;
    keywords?: string;
    run: () => void;
}
