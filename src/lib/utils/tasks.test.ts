import { describe, expect, it } from "vitest";
import { toggleTaskAtLine } from "./tasks";

describe("toggleTaskAtLine", () => {
    it("ticks and unticks the requested line only", () => {
        const source = "- [ ] a\n- [x] b\n- [X] c";
        expect(toggleTaskAtLine(source, 1)).toBe("- [x] a\n- [x] b\n- [X] c");
        expect(toggleTaskAtLine(source, 3)).toBe("- [ ] a\n- [x] b\n- [ ] c");
    });

    it("handles nested, numbered, and quoted tasks", () => {
        expect(toggleTaskAtLine("  * [ ] a", 1)).toBe("  * [x] a");
        expect(toggleTaskAtLine("1. [x] a", 1)).toBe("1. [ ] a");
        expect(toggleTaskAtLine("> - [ ] a", 1)).toBe("> - [x] a");
    });

    it("refuses lines without a task", () => {
        expect(toggleTaskAtLine("- a [ ]", 1)).toBeNull();
        expect(toggleTaskAtLine("- [ ] a", 9)).toBeNull();
    });
});
