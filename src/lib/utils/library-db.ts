import type { DocumentSummary, StoredDocument } from "#lib/types/index.js";
import { computeStatistics } from "#lib/utils/statistics.js";
import { parseFrontmatter } from "#lib/utils/frontmatter.js";
import { encodeSwatch } from "#lib/utils/threads.js";

const DATABASE = "mdloom";
const VERSION = 1;
/** Texts and list entries live apart, so showing the list never loads every document. */
const TEXTS = "documents";
const SUMMARIES = "summaries";

let connection: Promise<IDBDatabase> | null = null;

function connect(): Promise<IDBDatabase> {
    connection ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DATABASE, VERSION);
        request.onupgradeneeded = () => {
            request.result.createObjectStore(TEXTS, { keyPath: "id" });
            request.result.createObjectStore(SUMMARIES, { keyPath: "id" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
        // A failed open must not be remembered, or one hiccup would disable the library.
        connection = null;
        throw error;
    });
    return connection;
}

/** Runs work in one transaction and settles when the data is safely written, not merely queued. */
async function transact<T>(
    mode: "readonly" | "readwrite",
    work: (texts: IDBObjectStore, summaries: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
    const database = await connect();
    return new Promise<T>((resolve, reject) => {
        const transaction = database.transaction([TEXTS, SUMMARIES], mode);
        const request = work(transaction.objectStore(TEXTS), transaction.objectStore(SUMMARIES));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

/** Condenses a document into its list entry. */
export function summarize(document: StoredDocument): DocumentSummary {
    return {
        id: document.id,
        name: document.name,
        updatedAt: document.updatedAt,
        words: computeStatistics(parseFrontmatter(document.content).content).words,
        swatch: encodeSwatch(document.content),
    };
}

export async function readSummaries(): Promise<DocumentSummary[]> {
    const summaries = await transact<DocumentSummary[]>("readonly", (_texts, store) =>
        store.getAll(),
    );
    return summaries.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function readDocument(id: string): Promise<StoredDocument | null> {
    const found = await transact<StoredDocument | undefined>("readonly", (texts) => texts.get(id));
    return found ?? null;
}

export async function writeDocument(document: StoredDocument): Promise<void> {
    await transact("readwrite", (texts, summaries) => {
        texts.put(document);
        return summaries.put(summarize(document));
    });
}

export async function removeDocument(id: string): Promise<void> {
    await transact("readwrite", (texts, summaries) => {
        texts.delete(id);
        return summaries.delete(id);
    });
}

export async function clearDocuments(): Promise<void> {
    await transact("readwrite", (texts, summaries) => {
        texts.clear();
        return summaries.clear();
    });
}
