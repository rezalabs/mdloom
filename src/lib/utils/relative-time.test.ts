import { describe, expect, it } from "vitest";
import { describeAge } from "./relative-time";

const NOW = Date.UTC(2026, 11, 21, 12);

describe("describeAge", () => {
    it("steps from minutes to days to a date", () => {
        const ago = (ms: number): string => describeAge(NOW - ms, NOW, "en-US");
        expect(ago(5_000)).toBe("just now");
        expect(ago(5 * 60_000)).toBe("5 min. ago");
        expect(ago(3 * 3_600_000)).toBe("3 hr. ago");
        expect(ago(86_400_000)).toBe("yesterday");
        expect(ago(30 * 86_400_000)).toContain("2026");
    });
});
