import { describe, expect, it } from "vitest";
import { applyLinePrefix } from "./prefix-edit";

describe("applyLinePrefix", () => {
    it("prepends a heading prefix to a plain line", () => {
        expect(applyLinePrefix("Title", "# ")).toBe("# Title");
    });

    it("replaces an existing heading level instead of stacking markers", () => {
        expect(applyLinePrefix("## Title", "# ")).toBe("# Title");
        expect(applyLinePrefix("# Title", "### ")).toBe("### Title");
    });

    it("is idempotent when the heading level already matches", () => {
        expect(applyLinePrefix("## Title", "## ")).toBe("## Title");
    });

    it("repairs a heading marker without a space", () => {
        expect(applyLinePrefix("#Title", "# ")).toBe("# Title");
    });

    it("handles a bare hash line", () => {
        expect(applyLinePrefix("##", "# ")).toBe("# ");
    });

    it("does not treat seven hashes as a heading marker", () => {
        expect(applyLinePrefix("####### text", "# ")).toBe("# ####### text");
    });

    it("skips list and quote prefixes the line already carries", () => {
        expect(applyLinePrefix("- item", "- ")).toBe("- item");
        expect(applyLinePrefix("> quote", "> ")).toBe("> quote");
        expect(applyLinePrefix("1. item", "1. ")).toBe("1. item");
        expect(applyLinePrefix("- [ ] task", "- [ ] ")).toBe("- [ ] task");
    });

    it("prepends prefixes to plain lines", () => {
        expect(applyLinePrefix("item", "- ")).toBe("- item");
        expect(applyLinePrefix("quote", "> ")).toBe("> quote");
        expect(applyLinePrefix("task", "- [ ] ")).toBe("- [ ] task");
    });

    it("handles empty lines", () => {
        expect(applyLinePrefix("", "# ")).toBe("# ");
        expect(applyLinePrefix("", "- ")).toBe("- ");
    });
});
