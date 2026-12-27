import { get } from "svelte/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { content } from "./editor";
import { changeWithUndo, dismissNotice, holdNotice, notices, notify } from "./notices";

beforeEach(() => {
    vi.useFakeTimers();
    notices.set([]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("notices", () => {
    it("leaves after its reading time, unless held", () => {
        notify("a");
        notify("b", { action: { label: "Undo", run: () => {} } });
        holdNotice(get(notices)[1].id);
        vi.advanceTimersByTime(60_000);
        expect(get(notices).map((n) => n.message)).toEqual(["b"]);
        dismissNotice(get(notices)[0].id);
        expect(get(notices)).toEqual([]);
    });

    it("replaces repeats and keeps only the latest few", () => {
        for (const message of ["a", "a", "b", "c", "d"]) notify(message);
        expect(get(notices).map((n) => n.message)).toEqual(["b", "c", "d"]);
    });
});

describe("changeWithUndo", () => {
    it("restores the previous text", () => {
        content.set("before");
        changeWithUndo("after", "Changed.");
        expect(get(content)).toBe("after");
        get(notices)[0].action?.run();
        expect(get(content)).toBe("before");
    });

    it("never throws away newer edits", () => {
        content.set("before");
        changeWithUndo("after", "Changed.");
        content.set("after and more");
        get(notices)[0].action?.run();
        expect(get(content)).toBe("after and more");
    });
});
