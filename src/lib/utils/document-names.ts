import { VALID_FILE_EXTENSIONS } from "#lib/utils/file-validation.js";

export const DEFAULT_FILE_NAME = "untitled.md";

/** Characters that at least one major operating system refuses in a file name. */
const FORBIDDEN_CHARACTERS = /[\\/:*?"<>|]/g;

const UNTITLED = /^untitled(?:-\d+)?\.md$/;

/** Turns whatever was typed into a usable file name, or null when nothing usable is left. */
export function normalizeFileName(input: string): string | null {
    const cleaned = [...input.replace(FORBIDDEN_CHARACTERS, "-")]
        .filter((char) => char >= " ")
        .join("")
        .trim()
        .replace(/^\.+/, "");
    if (cleaned === "") return null;
    const known = VALID_FILE_EXTENSIONS.some((ext) => cleaned.toLowerCase().endsWith(ext));
    return known ? cleaned : `${cleaned}.md`;
}

/** Appends -2, -3, ... until a name is free, keeping the extension in place. */
export function uniqueName(name: string, taken: Iterable<string>): string {
    const used = new Set(taken);
    if (!used.has(name)) return name;
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const extension = dot > 0 ? name.slice(dot) : "";
    let count = 2;
    while (used.has(`${base}-${count}${extension}`)) count++;
    return `${base}-${count}${extension}`;
}

/** Reports whether a name was assigned by the app rather than chosen by the user. */
export function isUntitled(name: string): boolean {
    return UNTITLED.test(name);
}
