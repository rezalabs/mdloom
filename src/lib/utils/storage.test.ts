import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "#lib/types/index.js";
import {
    clearStorage,
    loadContent,
    loadDocumentId,
    loadFileName,
    loadSettings,
    loadSplitRatio,
    saveContent,
    saveDocumentId,
    saveFileName,
    saveSettings,
    saveSplitRatio,
} from "./storage";

const CONTENT_KEY = "mdloom:content";
const SETTINGS_KEY = "mdloom:settings";
const SPLIT_RATIO_KEY = "mdloom:split-ratio";

/** In-memory localStorage replacement with controllable failure injection. */
class FakeStorage {
    private readonly store = new Map<string, string>();
    /** When set, `setItem` throws for this exact key (simulates a quota failure). */
    public failOnSetKey: string | null = null;
    /** When true, every `setItem` call throws (simulates disabled storage). */
    public throwOnSet = false;

    get length(): number {
        return this.store.size;
    }

    clear(): void {
        this.store.clear();
    }

    getItem(key: string): string | null {
        return this.store.get(key) ?? null;
    }

    key(index: number): string | null {
        return Array.from(this.store.keys())[index] ?? null;
    }

    removeItem(key: string): void {
        this.store.delete(key);
    }

    setItem(key: string, value: string): void {
        if (this.throwOnSet || this.failOnSetKey === key) {
            throw new Error("storage failure");
        }
        this.store.set(key, value);
    }
}

let storage: FakeStorage;

beforeEach(() => {
    storage = new FakeStorage();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", storage);
    vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("content persistence", () => {
    it("round-trips saved content", () => {
        expect(saveContent("# Draft")).toBe(true);
        expect(loadContent()).toBe("# Draft");
    });

    it("returns null when no content has been saved", () => {
        expect(loadContent()).toBeNull();
    });

    it("returns false and stores nothing when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(saveContent("# Draft")).toBe(false);
        expect(storage.length).toBe(0);
    });

    it("returns null when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(loadContent()).toBeNull();
    });

    it("returns false when the content write fails after the availability probe", () => {
        storage.failOnSetKey = CONTENT_KEY;

        expect(saveContent("# Draft")).toBe(false);
        expect(loadContent()).toBeNull();
        expect(console.error).toHaveBeenCalled();
    });
});

describe("settings persistence", () => {
    it("round-trips settings", () => {
        const custom = { ...DEFAULT_SETTINGS, fontSize: 20, theme: "dark" as const };

        expect(saveSettings(custom)).toBe(true);
        expect(loadSettings()).toEqual(custom);
    });

    it("returns defaults when no settings have been saved", () => {
        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("returns defaults when the stored JSON is corrupted", () => {
        localStorage.setItem(SETTINGS_KEY, "{not valid json");

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("returns defaults when the stored value is not an object", () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify([1, 2, 3]));

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("merges validated values over the defaults", () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fontSize: 20, lineWrapping: false }));

        expect(loadSettings()).toEqual({
            ...DEFAULT_SETTINGS,
            fontSize: 20,
            lineWrapping: false,
        });
    });

    it("accepts numeric settings at their exact lower boundaries", () => {
        const boundary = {
            fontSize: 10,
            tabSize: 1,
            previewFontSize: 12,
            autoSaveInterval: 1000,
        };
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(boundary));

        expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, ...boundary });
    });

    it("accepts numeric settings at their exact upper boundaries", () => {
        const boundary = {
            fontSize: 28,
            tabSize: 8,
            previewFontSize: 24,
            autoSaveInterval: 60000,
        };
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(boundary));

        expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, ...boundary });
    });

    it("rejects numeric settings below their minimum", () => {
        localStorage.setItem(
            SETTINGS_KEY,
            JSON.stringify({ fontSize: 9, tabSize: 0, previewFontSize: 11, autoSaveInterval: 999 }),
        );

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("rejects numeric settings above their maximum", () => {
        localStorage.setItem(
            SETTINGS_KEY,
            JSON.stringify({
                fontSize: 29,
                tabSize: 9,
                previewFontSize: 25,
                autoSaveInterval: 60001,
            }),
        );

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("rejects invalid view and theme values", () => {
        localStorage.setItem(
            SETTINGS_KEY,
            JSON.stringify({ viewMode: "diagonal", theme: "sepia" }),
        );

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("accepts the system theme mode", () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: "system" }));

        expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: "system" });
    });

    it("ignores non-boolean values for boolean settings", () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify({ lineWrapping: "yes" }));

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("returns defaults when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });

    it("returns false when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(saveSettings(DEFAULT_SETTINGS)).toBe(false);
    });
});

describe("file name persistence", () => {
    it("round-trips a saved file name", () => {
        expect(saveFileName("notes.md")).toBe(true);
        expect(loadFileName()).toBe("notes.md");
    });

    it("defaults to untitled.md when no file name has been saved", () => {
        expect(loadFileName()).toBe("untitled.md");
    });

    it("defaults to untitled.md when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(loadFileName()).toBe("untitled.md");
    });

    it("returns false when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(saveFileName("notes.md")).toBe(false);
    });
});

describe("split ratio persistence", () => {
    it("round-trips a saved split ratio", () => {
        expect(saveSplitRatio(55)).toBe(true);
        expect(loadSplitRatio()).toBe(55);
    });

    it("accepts the exact boundary ratios 20 and 80", () => {
        saveSplitRatio(20);
        expect(loadSplitRatio()).toBe(20);

        saveSplitRatio(80);
        expect(loadSplitRatio()).toBe(80);
    });

    it("returns null for a ratio below the minimum", () => {
        saveSplitRatio(19);

        expect(loadSplitRatio()).toBeNull();
    });

    it("returns null for a ratio above the maximum", () => {
        saveSplitRatio(81);

        expect(loadSplitRatio()).toBeNull();
    });

    it("returns null for a non-numeric stored ratio", () => {
        localStorage.setItem(SPLIT_RATIO_KEY, "wide");

        expect(loadSplitRatio()).toBeNull();
    });

    it("returns null when no ratio has been saved", () => {
        expect(loadSplitRatio()).toBeNull();
    });

    it("returns false and null when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(saveSplitRatio(50)).toBe(false);
        expect(loadSplitRatio()).toBeNull();
    });
});

describe("clearStorage", () => {
    it("removes content, settings, file name, and split ratio", () => {
        saveContent("draft");
        saveSettings({ ...DEFAULT_SETTINGS, fontSize: 20 });
        saveFileName("draft.md");
        saveSplitRatio(60);

        clearStorage();

        expect(storage.length).toBe(0);
        expect(loadContent()).toBeNull();
        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
        expect(loadFileName()).toBe("untitled.md");
        expect(loadSplitRatio()).toBeNull();
    });

    it("does not throw when storage is unavailable", () => {
        storage.throwOnSet = true;

        expect(() => clearStorage()).not.toThrow();
    });
});

describe("document id and appearance persistence", () => {
    it("round-trips the open document id and clears it with everything else", () => {
        expect(loadDocumentId()).toBeNull();
        expect(saveDocumentId("doc-1")).toBe(true);
        expect(loadDocumentId()).toBe("doc-1");
        clearStorage();
        expect(loadDocumentId()).toBeNull();
    });

    it("round-trips appearance choices and rejects unknown ones", () => {
        saveSettings({ ...DEFAULT_SETTINGS, color: "indigo", previewFont: "legible" });
        expect(loadSettings()).toMatchObject({ color: "indigo", previewFont: "legible" });

        localStorage.setItem("mdloom:settings", JSON.stringify({ color: "neon", syncScroll: 1 }));
        expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    });
});
