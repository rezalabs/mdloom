import { get, writable } from "svelte/store";
import type { EditorSettings } from "#lib/types/index.js";
import { DEFAULT_SETTINGS } from "#lib/types/index.js";
import { saveSettings } from "#lib/utils/storage.js";

const store = writable<EditorSettings>(DEFAULT_SETTINGS);

/**
 * Settings store that persists every real change to localStorage.
 * Choices such as theme and view mode must survive a reload without requiring
 * an explicit save, so persistence lives here instead of in individual callers.
 * Writes are skipped when a change produces the same object, which keeps
 * no-op sync updates from touching storage.
 */
export const settings = {
    subscribe: store.subscribe,
    set(value: EditorSettings): void {
        const previous = get(store);
        store.set(value);
        if (value !== previous) {
            saveSettings(value);
        }
    },
    update(updater: (value: EditorSettings) => EditorSettings): void {
        const previous = get(store);
        store.update(updater);
        const next = get(store);
        if (next !== previous) {
            saveSettings(next);
        }
    },
};
