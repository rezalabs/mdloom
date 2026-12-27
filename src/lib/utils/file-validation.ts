/** Maximum size of a file the editor will open. */
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

/** MIME types accepted when opening a file. */
export const VALID_FILE_TYPES = ["text/markdown", "text/plain", "text/x-markdown"];

/** File extensions accepted when opening a file. */
export const VALID_FILE_EXTENSIONS = [".md", ".markdown", ".txt", ".text"];

/**
 * Validates a file before opening it, shared by the file picker and drag-and-drop
 * so both entry paths enforce the same size and type rules.
 * Returns an error message for the user, or null when the file is acceptable.
 */
export function validateFileToOpen(name: string, size: number, type: string): string | null {
    if (size > MAX_FILE_SIZE_BYTES) {
        const sizeMB = (size / 1024 / 1024).toFixed(1);
        return `File "${name}" is too large (${sizeMB} MB). Maximum size is 5 MB.`;
    }

    const extension = `.${name.split(".").pop()?.toLowerCase()}`;
    if (!VALID_FILE_TYPES.includes(type) && !VALID_FILE_EXTENSIONS.includes(extension)) {
        return `Cannot open "${name}". Only Markdown (.md, .markdown) and text (.txt, .text) files are supported.`;
    }

    return null;
}
