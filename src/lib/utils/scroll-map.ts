/** A preview element's source line and its distance from the top of the preview. */
export interface ScrollAnchor {
    line: number;
    top: number;
}

/** Interpolates one axis of the anchors from the other, clamping past either end. */
function interpolate(
    anchors: readonly ScrollAnchor[],
    value: number,
    from: keyof ScrollAnchor,
    to: keyof ScrollAnchor,
): number {
    if (anchors.length === 0) return 0;
    let low = 0;
    let high = anchors.length - 1;
    if (value <= anchors[low][from]) return anchors[low][to];
    if (value >= anchors[high][from]) return anchors[high][to];
    while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (anchors[middle][from] <= value) low = middle;
        else high = middle;
    }
    const span = anchors[high][from] - anchors[low][from];
    const progress = span > 0 ? (value - anchors[low][from]) / span : 0;
    return anchors[low][to] + progress * (anchors[high][to] - anchors[low][to]);
}

/** Where a (fractional) source line sits in the preview. */
export function lineToTop(anchors: readonly ScrollAnchor[], line: number): number {
    return interpolate(anchors, line, "line", "top");
}

/** Which (fractional) source line sits at a preview scroll position. */
export function topToLine(anchors: readonly ScrollAnchor[], top: number): number {
    return interpolate(anchors, top, "top", "line");
}
