import type { EditorSettings } from "#lib/types/index.js";
import { COLORS, DEFAULT_SETTINGS, PREVIEW_FONTS } from "#lib/types/index.js";

const STORAGE_PREFIX = "mdloom";
/** Exported so other tabs' writes can be recognized in storage events. */
export const CONTENT_KEY = `${STORAGE_PREFIX}:content`;
const SETTINGS_KEY = `${STORAGE_PREFIX}:settings`;
const FILENAME_KEY = `${STORAGE_PREFIX}:filename`;
const DOCUMENT_ID_KEY = `${STORAGE_PREFIX}:document-id`;
const SPLIT_RATIO_KEY = `${STORAGE_PREFIX}:split-ratio`;

/**
 * Tests localStorage availability by attempting a write then delete cycle.
 * Returns false outside the browser, or if localStorage is disabled,
 * quota-exceeded, or otherwise inaccessible.
 */
function isLocalStorageAvailable(): boolean {
    // Node exposes an experimental localStorage accessor that warns on access;
    // storage is a browser facility, so skip the probe entirely outside one.
    if (typeof window === "undefined") return false;
    try {
        const testKey = `${STORAGE_PREFIX}:__availability_probe__`;
        localStorage.setItem(testKey, "1");
        localStorage.removeItem(testKey);
        return true;
    } catch {
        return false;
    }
}

/**
 * Saves editor content to localStorage.
 * Returns false if storage is unavailable or the write fails.
 */
export function saveContent(content: string): boolean {
    if (!isLocalStorageAvailable()) return false;
    try {
        localStorage.setItem(CONTENT_KEY, content);
        return true;
    } catch (error) {
        console.error("Failed to save content:", error);
        return false;
    }
}

/**
 * Retrieves saved editor content from localStorage.
 * Returns null if storage is unavailable or no content exists.
 */
export function loadContent(): string | null {
    if (!isLocalStorageAvailable()) return null;
    try {
        return localStorage.getItem(CONTENT_KEY);
    } catch {
        return null;
    }
}

/**
 * Saves editor settings to localStorage as JSON.
 * Returns false if storage is unavailable or the write fails.
 */
export function saveSettings(settings: EditorSettings): boolean {
    if (!isLocalStorageAvailable()) return false;
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        return true;
    } catch (error) {
        console.error("Failed to save settings:", error);
        return false;
    }
}

/**
 * Validates and sanitizes settings loaded from localStorage.
 * Ensures numeric values are within acceptable ranges and enums match allowed values.
 */
function validateLoadedSettings(parsed: unknown): Partial<EditorSettings> {
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return {};
    }
    const p = parsed as Record<string, unknown>;
    const result: Partial<EditorSettings> = {};

    if (typeof p.fontSize === "number" && p.fontSize >= 10 && p.fontSize <= 28) {
        result.fontSize = p.fontSize;
    }
    if (typeof p.tabSize === "number" && p.tabSize >= 1 && p.tabSize <= 8) {
        result.tabSize = p.tabSize;
    }
    if (
        typeof p.previewFontSize === "number" &&
        p.previewFontSize >= 12 &&
        p.previewFontSize <= 24
    ) {
        result.previewFontSize = p.previewFontSize;
    }
    if (
        typeof p.autoSaveInterval === "number" &&
        p.autoSaveInterval >= 1000 &&
        p.autoSaveInterval <= 60000
    ) {
        result.autoSaveInterval = p.autoSaveInterval;
    }
    if (typeof p.lineWrapping === "boolean") result.lineWrapping = p.lineWrapping;
    if (typeof p.lineNumbers === "boolean") result.lineNumbers = p.lineNumbers;
    if (typeof p.highlightActiveLine === "boolean")
        result.highlightActiveLine = p.highlightActiveLine;
    if (typeof p.bracketMatching === "boolean") result.bracketMatching = p.bracketMatching;
    if (typeof p.autoSave === "boolean") result.autoSave = p.autoSave;
    if (typeof p.spellCheck === "boolean") result.spellCheck = p.spellCheck;
    if (typeof p.lintEnabled === "boolean") result.lintEnabled = p.lintEnabled;
    if (p.viewMode === "split" || p.viewMode === "editor" || p.viewMode === "preview") {
        result.viewMode = p.viewMode;
    }
    if (p.theme === "light" || p.theme === "dark" || p.theme === "system") {
        result.theme = p.theme;
    }
    if (typeof p.reduceMotion === "boolean") result.reduceMotion = p.reduceMotion;
    if (typeof p.syncScroll === "boolean") result.syncScroll = p.syncScroll;
    if (typeof p.showWeave === "boolean") result.showWeave = p.showWeave;
    result.color = COLORS.find((name) => name === p.color) ?? DEFAULT_SETTINGS.color;
    result.previewFont =
        PREVIEW_FONTS.find((name) => name === p.previewFont) ?? DEFAULT_SETTINGS.previewFont;

    return result;
}

/**
 * Loads editor settings from localStorage, validating each value.
 * Returns default settings if storage is unavailable, corrupted, or missing.
 */
export function loadSettings(): EditorSettings {
    if (!isLocalStorageAvailable()) return DEFAULT_SETTINGS;
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return DEFAULT_SETTINGS;
        const parsed = JSON.parse(raw);
        const validated = validateLoadedSettings(parsed);
        return { ...DEFAULT_SETTINGS, ...validated };
    } catch {
        return DEFAULT_SETTINGS;
    }
}

/**
 * Saves the current filename to localStorage.
 * Returns false if storage is unavailable or the write fails.
 */
export function saveFileName(name: string): boolean {
    if (!isLocalStorageAvailable()) return false;
    try {
        localStorage.setItem(FILENAME_KEY, name);
        return true;
    } catch (error) {
        console.error("Failed to save filename:", error);
        return false;
    }
}

/**
 * Retrieves the saved filename from localStorage.
 * Returns "untitled.md" as default if storage is unavailable or no filename exists.
 */
export function loadFileName(): string {
    if (!isLocalStorageAvailable()) return "untitled.md";
    try {
        return localStorage.getItem(FILENAME_KEY) || "untitled.md";
    } catch {
        return "untitled.md";
    }
}

/** Remembers which library document the saved content belongs to. */
export function saveDocumentId(id: string): boolean {
    if (!isLocalStorageAvailable()) return false;
    try {
        localStorage.setItem(DOCUMENT_ID_KEY, id);
        return true;
    } catch {
        return false;
    }
}

/** Retrieves the id of the open document, or null when none was recorded. */
export function loadDocumentId(): string | null {
    if (!isLocalStorageAvailable()) return null;
    try {
        return localStorage.getItem(DOCUMENT_ID_KEY);
    } catch {
        return null;
    }
}

/**
 * Saves the split pane ratio to localStorage.
 */
export function saveSplitRatio(ratio: number): boolean {
    if (!isLocalStorageAvailable()) return false;
    try {
        localStorage.setItem(SPLIT_RATIO_KEY, String(ratio));
        return true;
    } catch {
        return false;
    }
}

/**
 * Loads the saved split pane ratio from localStorage.
 * Returns null if no value is saved or storage is unavailable.
 */
export function loadSplitRatio(): number | null {
    if (!isLocalStorageAvailable()) return null;
    try {
        const raw = localStorage.getItem(SPLIT_RATIO_KEY);
        if (!raw) return null;
        const parsed = Number(raw);
        if (Number.isNaN(parsed) || parsed < 20 || parsed > 80) return null;
        return parsed;
    } catch {
        return null;
    }
}

/**
 * Clears all editor data from localStorage (content, settings, filename, document id, and split ratio).
 */
export function clearStorage(): void {
    if (!isLocalStorageAvailable()) return;
    try {
        localStorage.removeItem(CONTENT_KEY);
        localStorage.removeItem(SETTINGS_KEY);
        localStorage.removeItem(FILENAME_KEY);
        localStorage.removeItem(DOCUMENT_ID_KEY);
        localStorage.removeItem(SPLIT_RATIO_KEY);
    } catch (error) {
        console.error("Failed to clear storage:", error);
    }
}
