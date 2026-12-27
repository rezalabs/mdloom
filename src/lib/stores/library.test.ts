import "fake-indexeddb/auto";
import { get } from "svelte/store";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { content, documentId, fileName, SAMPLE_CONTENT } from "./editor";
import {
    createDocumentId,
    deleteDocument,
    documents,
    emptyLibrary,
    fetchDocument,
    freeName,
    initLibrary,
    keepDocument,
    libraryAvailable,
    mirrorCurrent,
} from "./library";

function open(id: string, name: string, text: string): void {
    documentId.set(id);
    fileName.set(name);
    content.set(text);
}

beforeEach(async () => {
    await emptyLibrary();
    open("a", "a.md", "# A\n\none two");
});

describe("document library", () => {
    it("keeps each document under its own id", async () => {
        await mirrorCurrent();
        open("b", "b.md", "second");
        await mirrorCurrent();

        expect(get(documents).map((d) => d.name)).toContain("a.md");
        expect((await fetchDocument("a"))?.content).toBe("# A\n\none two");
        expect((await fetchDocument("b"))?.content).toBe("second");
    });

    it("summarizes words and shape", async () => {
        await mirrorCurrent();
        expect(get(documents)[0]).toMatchObject({ words: 4, swatch: "ht" });
    });

    it("does not re-date a document saved without changes", async () => {
        const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
        await mirrorCurrent();
        clock.mockReturnValue(2000);
        await mirrorCurrent();
        expect(get(documents)[0].updatedAt).toBe(1000);
        await initLibrary();
        expect(get(documents)[0].updatedAt).toBe(1000);
        clock.mockRestore();
    });

    it("does not collect blank or untouched welcome documents", async () => {
        open("c", "untitled.md", "  ");
        await mirrorCurrent();
        open("d", "untitled-2.md", SAMPLE_CONTENT);
        await mirrorCurrent();
        expect(get(documents)).toEqual([]);

        open("e", "plan.md", "");
        await mirrorCurrent();
        expect(get(documents)).toHaveLength(1);
    });

    it("deletes and restores", async () => {
        await mirrorCurrent();
        const kept = await fetchDocument("a");
        await deleteDocument("a");
        expect(await fetchDocument("a")).toBeNull();
        if (kept) await keepDocument(kept);
        expect(get(documents)).toHaveLength(1);
    });

    it("suggests names that are free", async () => {
        await mirrorCurrent();
        expect(freeName("a.md")).toBe("a-2.md");
        expect(freeName()).toBe("untitled.md");
        expect(createDocumentId()).not.toBe(createDocumentId());
    });

    it("reports an unavailable database instead of throwing", async () => {
        const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
        const broken = vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(() => {
            throw new Error("blocked");
        });
        expect(await mirrorCurrent()).toBe(false);
        expect(get(libraryAvailable)).toBe(false);
        expect(await fetchDocument("a")).toBeNull();
        broken.mockRestore();
        quiet.mockRestore();
    });
});
