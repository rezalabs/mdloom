import { describe, expect, it } from "vitest";
import type { ShortcutBinding } from "./shortcuts";
import { KEYBOARD_SHORTCUTS, TOOLBAR_ACTIONS } from "./shortcuts";

// TOOLBAR_ACTIONS data integrity
describe("TOOLBAR_ACTIONS", () => {
    it("contains at least 10 actions", () => {
        expect(TOOLBAR_ACTIONS.length).toBeGreaterThanOrEqual(10);
    });

    it("has unique ids for every action", () => {
        const ids = TOOLBAR_ACTIONS.map((a) => a.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it("every action has a non-empty id, label, icon, and valid action type", () => {
        const validTypes = ["wrap", "prefix", "insert", "custom"];
        for (const action of TOOLBAR_ACTIONS) {
            expect(action.id.length).toBeGreaterThan(0);
            expect(action.label.length).toBeGreaterThan(0);
            expect(action.icon.length).toBeGreaterThan(0);
            expect(validTypes).toContain(action.action);
        }
    });

    it("defines the exact toolbar action ids in order", () => {
        expect(TOOLBAR_ACTIONS.map((a) => a.id)).toEqual([
            "heading-1",
            "heading-2",
            "heading-3",
            "bold",
            "italic",
            "strikethrough",
            "code-inline",
            "code-block",
            "link",
            "image",
            "blockquote",
            "unordered-list",
            "ordered-list",
            "task-list",
            "horizontal-rule",
            "table",
            "math-inline",
            "math-block",
        ]);
    });

    it("wrap actions have both before and after properties", () => {
        const wrapActions = TOOLBAR_ACTIONS.filter((a) => a.action === "wrap");
        expect(wrapActions.length).toBeGreaterThan(0);
        for (const action of wrapActions) {
            expect(typeof action.before).toBe("string");
            expect(typeof action.after).toBe("string");
        }
    });

    it("defines the exact wrap delimiters for every wrap action", () => {
        const delimiters = TOOLBAR_ACTIONS.filter((a) => a.action === "wrap").map((a) => [
            a.id,
            a.before,
            a.after,
        ]);
        expect(delimiters).toEqual([
            ["bold", "**", "**"],
            ["italic", "*", "*"],
            ["strikethrough", "~~", "~~"],
            ["code-inline", "`", "`"],
            ["code-block", "```\n", "\n```"],
            ["link", "[", "](url)"],
            ["math-inline", "$", "$"],
        ]);
    });

    it("prefix actions have a prefix property", () => {
        const prefixActions = TOOLBAR_ACTIONS.filter((a) => a.action === "prefix");
        expect(prefixActions.length).toBeGreaterThan(0);
        for (const action of prefixActions) {
            expect(typeof action.prefix).toBe("string");
            expect(action.prefix?.length).toBeGreaterThan(0);
        }
    });

    it("defines the exact prefix for every prefix action", () => {
        const prefixes = TOOLBAR_ACTIONS.filter((a) => a.action === "prefix").map((a) => [
            a.id,
            a.prefix,
        ]);
        expect(prefixes).toEqual([
            ["heading-1", "# "],
            ["heading-2", "## "],
            ["heading-3", "### "],
            ["blockquote", "> "],
            ["unordered-list", "- "],
            ["ordered-list", "1. "],
            ["task-list", "- [ ] "],
        ]);
    });

    it("insert actions have an insertText property", () => {
        const insertActions = TOOLBAR_ACTIONS.filter((a) => a.action === "insert");
        expect(insertActions.length).toBeGreaterThan(0);
        for (const action of insertActions) {
            expect(typeof action.insertText).toBe("string");
            expect(action.insertText?.length).toBeGreaterThan(0);
        }
    });

    it("defines the exact insert text for every insert action", () => {
        const inserts = TOOLBAR_ACTIONS.filter((a) => a.action === "insert").map((a) => [
            a.id,
            a.insertText,
        ]);
        expect(inserts).toEqual([
            ["image", "![alt text](image-url)"],
            ["horizontal-rule", "\n---\n"],
            [
                "table",
                "| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell 1 | Cell 2 | Cell 3 |",
            ],
            ["math-block", "$$\nE = mc^2\n$$"],
        ]);
    });

    it("contains expected core formatting actions", () => {
        const ids = TOOLBAR_ACTIONS.map((a) => a.id);
        expect(ids).toContain("bold");
        expect(ids).toContain("italic");
        expect(ids).toContain("heading-1");
        expect(ids).toContain("link");
        expect(ids).toContain("code-inline");
        expect(ids).toContain("code-block");
    });

    it("bold action wraps with double asterisks", () => {
        const bold = TOOLBAR_ACTIONS.find((a) => a.id === "bold");
        expect(bold?.before).toBe("**");
        expect(bold?.after).toBe("**");
    });

    it("italic action wraps with single asterisk", () => {
        const italic = TOOLBAR_ACTIONS.find((a) => a.id === "italic");
        expect(italic?.before).toBe("*");
        expect(italic?.after).toBe("*");
    });

    it("heading prefixes include correct number of hashes", () => {
        const h1 = TOOLBAR_ACTIONS.find((a) => a.id === "heading-1");
        const h2 = TOOLBAR_ACTIONS.find((a) => a.id === "heading-2");
        const h3 = TOOLBAR_ACTIONS.find((a) => a.id === "heading-3");
        expect(h1?.prefix).toBe("# ");
        expect(h2?.prefix).toBe("## ");
        expect(h3?.prefix).toBe("### ");
    });
});

// KEYBOARD_SHORTCUTS data integrity
describe("KEYBOARD_SHORTCUTS", () => {
    it("contains at least 5 shortcuts", () => {
        expect(KEYBOARD_SHORTCUTS.length).toBeGreaterThanOrEqual(5);
    });

    it("every shortcut references a valid toolbar action", () => {
        const actionIds = new Set(TOOLBAR_ACTIONS.map((a) => a.id));
        for (const shortcut of KEYBOARD_SHORTCUTS) {
            expect(actionIds.has(shortcut.actionId)).toBe(true);
        }
    });

    it("every shortcut has a non-empty key", () => {
        for (const shortcut of KEYBOARD_SHORTCUTS) {
            expect(shortcut.key.length).toBeGreaterThan(0);
        }
    });

    it("all shortcuts require ctrl modifier", () => {
        for (const shortcut of KEYBOARD_SHORTCUTS) {
            expect(shortcut.ctrl).toBe(true);
        }
    });

    it("shortcut key + modifier combinations are unique", () => {
        const combos = KEYBOARD_SHORTCUTS.map(
            (s: ShortcutBinding) =>
                `${s.key}-${s.ctrl ? "c" : ""}-${s.shift ? "s" : ""}-${s.alt ? "a" : ""}`,
        );
        expect(new Set(combos).size).toBe(combos.length);
    });

    it("bold shortcut is Ctrl+B", () => {
        const boldShortcut = KEYBOARD_SHORTCUTS.find((s) => s.actionId === "bold");
        expect(boldShortcut?.key).toBe("b");
        expect(boldShortcut?.ctrl).toBe(true);
    });

    it("italic shortcut is Ctrl+I", () => {
        const italicShortcut = KEYBOARD_SHORTCUTS.find((s) => s.actionId === "italic");
        expect(italicShortcut?.key).toBe("i");
        expect(italicShortcut?.ctrl).toBe(true);
    });

    it("declares a matching toolbar shortcut label for every keyboard binding", () => {
        for (const binding of KEYBOARD_SHORTCUTS) {
            const action = TOOLBAR_ACTIONS.find((a) => a.id === binding.actionId);
            const parts = action?.shortcut?.split("+") ?? [];
            expect(parts, `missing shortcut label for ${binding.actionId}`).not.toHaveLength(0);
            expect(parts[parts.length - 1].toLowerCase()).toBe(binding.key);
            expect(parts.includes("Ctrl")).toBe(binding.ctrl ?? false);
            expect(parts.includes("Shift")).toBe(binding.shift ?? false);
            expect(parts.includes("Alt")).toBe(binding.alt ?? false);
        }
    });

    it("exposes a keyboard binding for every toolbar shortcut label", () => {
        for (const action of TOOLBAR_ACTIONS) {
            if (!action.shortcut) continue;
            const parts = action.shortcut.split("+");
            const binding = KEYBOARD_SHORTCUTS.find((s) => s.actionId === action.id);
            expect(binding?.key, `missing keyboard binding for ${action.id}`).toBe(
                parts[parts.length - 1].toLowerCase(),
            );
            expect(binding?.ctrl ?? false).toBe(parts.includes("Ctrl"));
            expect(binding?.shift ?? false).toBe(parts.includes("Shift"));
            expect(binding?.alt ?? false).toBe(parts.includes("Alt"));
        }
    });
});
