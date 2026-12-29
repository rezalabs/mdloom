import { describe, expect, it } from "vitest";
import { computeStatistics } from "./statistics";

describe("computeStatistics", () => {
    // Empty / whitespace-only inputs
    it("returns all zeros for empty string", () => {
        const stats = computeStatistics("");
        expect(stats).toEqual({
            words: 0,
            characters: 0,
            charactersNoSpaces: 0,
            lines: 0,
            paragraphs: 0,
            readingTimeMinutes: 0,
        });
    });

    it("returns all zeros for whitespace-only string", () => {
        const stats = computeStatistics("   \n  \t  ");
        expect(stats).toEqual({
            words: 0,
            characters: 0,
            charactersNoSpaces: 0,
            lines: 0,
            paragraphs: 0,
            readingTimeMinutes: 0,
        });
    });

    // Single word / single line
    it("counts a single word correctly", () => {
        const stats = computeStatistics("Hello");
        expect(stats.words).toBe(1);
        expect(stats.characters).toBe(5);
        expect(stats.charactersNoSpaces).toBe(5);
        expect(stats.lines).toBe(1);
        expect(stats.paragraphs).toBe(1);
    });

    it("counts multiple words on a single line", () => {
        const stats = computeStatistics("Hello beautiful world");
        expect(stats.words).toBe(3);
        expect(stats.characters).toBe(21);
        expect(stats.charactersNoSpaces).toBe(19);
        expect(stats.lines).toBe(1);
    });

    // Multi-line and paragraph counting
    it("counts lines correctly across newlines", () => {
        const stats = computeStatistics("Line one\nLine two\nLine three");
        expect(stats.lines).toBe(3);
        expect(stats.words).toBe(6);
    });

    it("counts paragraphs separated by blank lines", () => {
        const text = "First paragraph.\n\nSecond paragraph.\n\nThird paragraph.";
        const stats = computeStatistics(text);
        expect(stats.paragraphs).toBe(3);
    });

    it("treats single newlines as same paragraph", () => {
        const text = "Line one\nLine two\nLine three";
        const stats = computeStatistics(text);
        expect(stats.paragraphs).toBe(1);
    });

    // Character counts
    it("counts characters including spaces", () => {
        const stats = computeStatistics("a b c");
        expect(stats.characters).toBe(5);
    });

    it("counts characters excluding spaces", () => {
        const stats = computeStatistics("a b c");
        expect(stats.charactersNoSpaces).toBe(3);
    });

    it("excludes tabs and newlines from no-space count", () => {
        const stats = computeStatistics("hello\tworld\nfoo");
        expect(stats.charactersNoSpaces).toBe(13);
    });

    // Reading time calculation
    it("returns minimum 1 minute reading time for non-empty text", () => {
        const stats = computeStatistics("Short.");
        expect(stats.readingTimeMinutes).toBe(1);
    });

    it("calculates reading time based on 225 words per minute", () => {
        const words = Array.from({ length: 450 }, () => "word").join(" ");
        const stats = computeStatistics(words);
        expect(stats.readingTimeMinutes).toBe(2);
    });

    it("rounds reading time up (ceil)", () => {
        const words = Array.from({ length: 226 }, () => "word").join(" ");
        const stats = computeStatistics(words);
        expect(stats.readingTimeMinutes).toBe(2);
    });

    it("returns 1 minute for exactly 225 words", () => {
        const words = Array.from({ length: 225 }, () => "word").join(" ");
        const stats = computeStatistics(words);
        expect(stats.readingTimeMinutes).toBe(1);
    });

    // Edge cases
    it("handles text with only newlines", () => {
        const stats = computeStatistics("\n\n\n");
        expect(stats.words).toBe(0);
    });

    it("handles text with multiple consecutive spaces", () => {
        const stats = computeStatistics("hello     world");
        expect(stats.words).toBe(2);
    });

    it("handles text with leading/trailing whitespace", () => {
        const stats = computeStatistics("  hello world  ");
        expect(stats.words).toBe(2);
        expect(stats.characters).toBe(15);
    });

    it("counts a trailing newline as an additional line", () => {
        const stats = computeStatistics("a\n");
        expect(stats.lines).toBe(2);
        expect(stats.words).toBe(1);
    });

    it("splits paragraphs on CRLF blank lines", () => {
        const stats = computeStatistics("First\r\n\r\nSecond");
        expect(stats.paragraphs).toBe(2);
    });

    it("treats a whitespace-only separator line as a paragraph break", () => {
        const stats = computeStatistics("A\n   \nB");
        expect(stats.paragraphs).toBe(2);
    });

    it("does not count leading blank lines as paragraphs", () => {
        const stats = computeStatistics("\n\nHello\n\nWorld");
        expect(stats.paragraphs).toBe(2);
    });

    it("counts words separated by punctuation", () => {
        const stats = computeStatistics("hello, world!");
        expect(stats.words).toBe(2);
    });

    it("excludes list markers and unchecked task checkboxes from word counts", () => {
        expect(computeStatistics("- [ ] Check links").words).toBe(2);
        expect(computeStatistics("- [ ] Check links\n- [ ] Ship it").words).toBe(4);
    });

    it("keeps word count unchanged when a task is checked", () => {
        expect(computeStatistics("- [ ] Check links").words).toBe(
            computeStatistics("- [x] Check links").words,
        );
        expect(computeStatistics("- [X] Check links").words).toBe(2);
    });

    it("excludes ordered and unordered list markers", () => {
        expect(computeStatistics("* item").words).toBe(1);
        expect(computeStatistics("+ item").words).toBe(1);
        expect(computeStatistics("1. item").words).toBe(1);
        expect(computeStatistics("2) item").words).toBe(1);
        expect(computeStatistics("  - nested item").words).toBe(2);
    });

    it("counts a list item with only a checkbox as zero words", () => {
        expect(computeStatistics("- [ ]").words).toBe(0);
    });

    it("returns one minute at the 224-word boundary", () => {
        const words = Array.from({ length: 224 }, () => "word").join(" ");
        expect(computeStatistics(words).readingTimeMinutes).toBe(1);
    });

    it("returns three minutes at the 451-word boundary", () => {
        const words = Array.from({ length: 451 }, () => "word").join(" ");
        expect(computeStatistics(words).readingTimeMinutes).toBe(3);
    });
});
