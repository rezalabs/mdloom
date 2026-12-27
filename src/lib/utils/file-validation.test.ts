import { describe, expect, it } from "vitest";
import { MAX_FILE_SIZE_BYTES, validateFileToOpen } from "./file-validation";

describe("validateFileToOpen", () => {
    it("accepts markdown and text extensions", () => {
        for (const name of ["notes.md", "notes.markdown", "notes.txt", "notes.text", "NOTES.MD"]) {
            expect(validateFileToOpen(name, 100, "")).toBeNull();
        }
    });

    it("accepts known text MIME types even with an unusual extension", () => {
        expect(validateFileToOpen("notes.dat", 100, "text/plain")).toBeNull();
        expect(validateFileToOpen("notes.dat", 100, "text/markdown")).toBeNull();
        expect(validateFileToOpen("notes.dat", 100, "text/x-markdown")).toBeNull();
    });

    it("accepts a file at exactly the size limit", () => {
        expect(validateFileToOpen("notes.md", MAX_FILE_SIZE_BYTES, "text/markdown")).toBeNull();
    });

    it("rejects a file above the size limit with a size message", () => {
        const message = validateFileToOpen("big.md", MAX_FILE_SIZE_BYTES + 1, "text/markdown");

        expect(message).toContain('File "big.md" is too large');
        expect(message).toContain("Maximum size is 5 MB.");
    });

    it("rejects unsupported types with a guidance message", () => {
        const message = validateFileToOpen("photo.png", 100, "image/png");

        expect(message).toBe(
            'Cannot open "photo.png". Only Markdown (.md, .markdown) and text (.txt, .text) files are supported.',
        );
    });

    it("rejects files without a recognized extension or type", () => {
        expect(validateFileToOpen("README", 100, "")).not.toBeNull();
        expect(validateFileToOpen("archive.zip", 100, "application/zip")).not.toBeNull();
    });

    it("checks size before type", () => {
        const message = validateFileToOpen("photo.png", MAX_FILE_SIZE_BYTES + 1, "image/png");

        expect(message).toContain("too large");
    });
});
