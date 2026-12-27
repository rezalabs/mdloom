import { get, writable } from "svelte/store";
import { content } from "#lib/stores/editor.js";

export interface Notice {
    id: number;
    message: string;
    tone: "info" | "error";
    action?: { label: string; run: () => void };
}

/** Reading time for a plain message, and the longer window given when there is something to press. */
const NOTICE_MS = 4000;
const ACTION_NOTICE_MS = 9000;

/** Older notices give way once this many are on screen. */
const MAX_NOTICES = 3;

export const notices = writable<Notice[]>([]);

/** Text for screen readers only, for changes that are already plain to see. */
export const announcement = writable<string>("");

const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 0;

export function dismissNotice(id: number): void {
    holdNotice(id);
    notices.update((list) => list.filter((notice) => notice.id !== id));
}

/** Stops a notice's countdown while the pointer or focus is on it. */
export function holdNotice(id: number): void {
    clearTimeout(timers.get(id));
    timers.delete(id);
}

/** Starts, or restarts, the countdown to a notice leaving on its own. */
export function releaseNotice(notice: Notice): void {
    holdNotice(notice.id);
    const delay = notice.action ? ACTION_NOTICE_MS : NOTICE_MS;
    timers.set(
        notice.id,
        setTimeout(() => dismissNotice(notice.id), delay),
    );
}

export function notify(
    message: string,
    options: { tone?: Notice["tone"]; action?: Notice["action"] } = {},
): void {
    const notice: Notice = {
        id: nextId++,
        message,
        tone: options.tone ?? "info",
        action: options.action,
    };
    // Repeating a message replaces it rather than stacking copies.
    notices.update((list) =>
        [...list.filter((other) => other.message !== message), notice].slice(-MAX_NOTICES),
    );
    releaseNotice(notice);
}

/** Replaces the document text and offers the way back, instead of asking for permission first. */
export function changeWithUndo(updated: string, message: string): void {
    const before = get(content);
    content.set(updated);
    notify(message, {
        action: {
            label: "Undo",
            run: () => {
                if (get(content) === updated) content.set(before);
                else notify("You've edited since then. Use Undo in the toolbar to step back.");
            },
        },
    });
}
