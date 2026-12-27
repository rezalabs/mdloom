import { describe, expect, it } from "vitest";
import { lineToTop, topToLine } from "./scroll-map";

const anchors = [
    { line: 1, top: 0 },
    { line: 5, top: 100 },
    { line: 15, top: 400 },
];

describe("scroll mapping", () => {
    it("interpolates between anchors in both directions", () => {
        expect(lineToTop(anchors, 3)).toBe(50);
        expect(topToLine(anchors, 250)).toBe(10);
        expect(topToLine(anchors, lineToTop(anchors, 12))).toBeCloseTo(12);
    });

    it("clamps at both ends and tolerates an empty preview", () => {
        expect(lineToTop(anchors, 0)).toBe(0);
        expect(lineToTop(anchors, 99)).toBe(400);
        expect(topToLine([], 10)).toBe(0);
    });
});
