import { describe, expect, it } from "vitest";
import { rankByQuery } from "./fuzzy";

const labels = ["Copy as rich text", "Save", "Task list", "Inline code"];

describe("rankByQuery", () => {
    it("returns everything for an empty query", () => {
        expect(rankByQuery(labels, " ", (l) => l)).toEqual(labels);
    });

    it("ranks starts above word starts above insides", () => {
        expect(rankByQuery(["Recode", "Inline code", "Code"], "code", (l) => l)).toEqual([
            "Code",
            "Inline code",
            "Recode",
        ]);
    });

    it("needs every word and searches keywords last", () => {
        expect(rankByQuery(labels, "text rich", (l) => l)).toEqual(["Copy as rich text"]);
        expect(
            rankByQuery(
                labels,
                "todo",
                (l) => l,
                (l) => (l === "Task list" ? "todo" : ""),
            ),
        ).toEqual(["Task list"]);
        expect(rankByQuery(labels, "zzz", (l) => l)).toEqual([]);
    });
});
