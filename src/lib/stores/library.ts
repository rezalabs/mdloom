import { get, writable } from "svelte/store";
import { content, documentId, fileName, SAMPLE_CONTENT } from "#lib/stores/editor.js";
import type { DocumentSummary, StoredDocument } from "#lib/types/index.js";
import { DEFAULT_FILE_NAME, isUntitled, uniqueName } from "#lib/utils/document-names.js";
import {
    clearDocuments,
    readDocument,
    readSummaries,
    removeDocument,
    writeDocument,
} from "#lib/utils/library-db.js";

/** Every document in the library, most recently edited first. */
export const documents = writable<DocumentSummary[]>([]);

/** False when the browser refuses a database, as some private modes do. */
export const libraryAvailable = writable<boolean>(true);

/** The last version written, so saving an unchanged document does not make it look edited. */
let mirrored: StoredDocument | null = null;

export function createDocumentId(): string {
    // randomUUID needs a secure context, which plain-http development hosts lack.
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Rereads the list, picking up changes made in other tabs. */
export async function refresh(): Promise<void> {
    documents.set(await readSummaries());
}

/** Reports whether nothing would be missed if this document were not kept. */
function isDisposable(name: string, text: string): boolean {
    return isUntitled(name) && (text.trim() === "" || text === SAMPLE_CONTENT);
}

/**
 * Copies the open document into the library. The open document also lives in
 * localStorage, which can be written while a tab closes and a database cannot.
 * Returns false when the library could not take it.
 */
export async function mirrorCurrent(): Promise<boolean> {
    const id = get(documentId);
    const name = get(fileName);
    const text = get(content);
    if (mirrored?.id === id && mirrored.name === name && mirrored.content === text) return true;

    try {
        if (isDisposable(name, text)) {
            await removeDocument(id);
            mirrored = null;
        } else {
            const document = { id, name, content: text, updatedAt: Date.now() };
            await writeDocument(document);
            mirrored = document;
        }
        libraryAvailable.set(true);
        await refresh();
        return true;
    } catch (error) {
        console.error("Failed to update the document library:", error);
        libraryAvailable.set(false);
        return false;
    }
}

/** Loads the library and brings its copy of the open document up to date. */
export async function initLibrary(): Promise<void> {
    try {
        // The stored copy may already match; comparing keeps its edit time truthful.
        mirrored = await readDocument(get(documentId));
        await refresh();
    } catch (error) {
        console.error("The document library is unavailable:", error);
        libraryAvailable.set(false);
        return;
    }
    await mirrorCurrent();
}

/** Reads a document in full. Null when it is gone or the library cannot be read. */
export async function fetchDocument(id: string): Promise<StoredDocument | null> {
    try {
        return await readDocument(id);
    } catch (error) {
        console.error("Failed to read a document:", error);
        return null;
    }
}

/** Adds or restores a document without opening it. Returns false when it could not be kept. */
export async function keepDocument(document: StoredDocument): Promise<boolean> {
    try {
        await writeDocument(document);
        await refresh();
        return true;
    } catch (error) {
        console.error("Failed to add a document:", error);
        return false;
    }
}

export async function deleteDocument(id: string): Promise<boolean> {
    try {
        await removeDocument(id);
        if (mirrored?.id === id) mirrored = null;
        await refresh();
        return true;
    } catch (error) {
        console.error("Failed to delete a document:", error);
        return false;
    }
}

export async function emptyLibrary(): Promise<void> {
    mirrored = null;
    try {
        await clearDocuments();
        await refresh();
    } catch (error) {
        console.error("Failed to empty the library:", error);
    }
}

/** A name no other document uses. */
export function freeName(name: string = DEFAULT_FILE_NAME): string {
    const openId = get(documentId);
    const others = get(documents).filter((entry) => entry.id !== openId);
    return uniqueName(name, [...others.map((entry) => entry.name), get(fileName)]);
}
