/** Scores: a match at the start of the label beats one at the start of a word, and so on down. */
const SCORE_LABEL_START = 100;
const SCORE_WORD_START = 60;
const SCORE_INSIDE = 30;

/** Scores one typed word against a text; 0 means it is absent. */
function scoreWord(word: string, text: string): number {
    const index = text.indexOf(word);
    if (index === -1) return 0;
    if (index === 0) return SCORE_LABEL_START;
    return /[\s\-./(]/.test(text[index - 1]) ? SCORE_WORD_START : SCORE_INSIDE;
}

/**
 * Ranks items by how well every typed word matches, dropping items that miss one.
 * Ties keep their original order, and an empty query returns everything.
 */
export function rankByQuery<T>(
    items: readonly T[],
    query: string,
    label: (item: T) => string,
    keywords: (item: T) => string = () => "",
): T[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [...items];

    return items
        .map((item) => {
            const text = label(item).toLowerCase();
            const extra = keywords(item).toLowerCase();
            let total = 0;
            for (const word of words) {
                const score = scoreWord(word, text) || (extra.includes(word) ? 1 : 0);
                if (score === 0) return { item, total: 0 };
                total += score;
            }
            return { item, total };
        })
        .filter((entry) => entry.total > 0)
        .sort((a, b) => b.total - a.total)
        .map((entry) => entry.item);
}
