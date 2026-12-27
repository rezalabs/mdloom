import { get } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "#lib/types/index.js";
import { settings } from "./settings";

const SETTINGS_KEY = "mdloom:settings";

/** In-memory localStorage replacement for persistence assertions. */
class FakeStorage {
    private readonly store = new Map<string, string>();

    get length(): number {
        return this.store.size;
    }

    getItem(key: string): string | null {
        return this.store.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        this.store.set(key, value);
    }

    removeItem(key: string): void {
        this.store.delete(key);
    }

    clear(): void {
        this.store.clear();
    }

    key(index: number): string | null {
        return Array.from(this.store.keys())[index] ?? null;
    }
}

let storage: FakeStorage;

beforeEach(() => {
    storage = new FakeStorage();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", storage);
    settings.set(DEFAULT_SETTINGS);
    storage.clear();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("settings store", () => {
    it("initializes with the default settings", () => {
        expect(get(settings)).toEqual(DEFAULT_SETTINGS);
    });

    it("stores the latest value written", () => {
        settings.set({ ...DEFAULT_SETTINGS, fontSize: 22, theme: "dark" });

        expect(get(settings).fontSize).toBe(22);
        expect(get(settings).theme).toBe("dark");
    });
});

describe("settings persistence", () => {
    it("persists a set value without an explicit save", () => {
        settings.set({ ...DEFAULT_SETTINGS, theme: "dark" });

        expect(JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}")).toMatchObject({ theme: "dark" });
    });

    it("persists an update without an explicit save", () => {
        settings.update((s) => ({ ...s, viewMode: "preview" }));

        expect(JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}")).toMatchObject({
            viewMode: "preview",
        });
    });

    it("does not write when an update returns the same object", () => {
        settings.update((s) => s);

        expect(storage.length).toBe(0);
    });

    it("survives unavailable storage without throwing", () => {
        vi.unstubAllGlobals();

        expect(() => settings.set({ ...DEFAULT_SETTINGS, fontSize: 20 })).not.toThrow();
        expect(get(settings).fontSize).toBe(20);
    });
});
