<script lang="ts">
import { createEventDispatcher, onDestroy, onMount } from "svelte";
import { content, cursorPosition, visibleLines } from "#lib/stores/editor.js";
import { reducedMotion } from "#lib/stores/motion.js";
import { settings } from "#lib/stores/settings.js";
import { isDarkTheme } from "#lib/stores/theme.js";
import { changedRange, classifyLines, fitRows, type ThreadKind } from "#lib/utils/threads.js";

/** Id of the pane this map scrolls. */
export let controls: string;
/** Puts the hover label on the right, for when the strip stands at the left edge. */
export let labelAfter = false;

const dispatch = createEventDispatcher<{ navigate: number }>();

/** Row height in pixels: tall enough to see the weave, until a long document must shrink it. */
const MAX_ROW = 8;
const MIN_ROW = 3;
/** Vertical threads. An odd count makes both edges of the cloth match. */
const WARPS = 7;
/** Pause between one thread starting and the next, capped so a long document still weaves fast. */
const STAGGER_MS = 14;
const MAX_STAGGER_TOTAL_MS = 420;
/** Typing changes the map often; redrawing after a short pause is enough to feel immediate. */
const SETTLE_MS = 60;

const KIND_NAMES: Record<ThreadKind, string> = {
    blank: "Blank line",
    text: "Text",
    heading: "Heading",
    list: "List",
    quote: "Quote",
    code: "Code",
    table: "Table",
    math: "Math",
    image: "Image",
    rule: "Divider",
    frontmatter: "Frontmatter",
};

let track: HTMLDivElement;
let canvas: HTMLCanvasElement;
let kinds: ThreadKind[] = [];
let rows: ThreadKind[] = [];
let rowHeight = MAX_ROW;
let width = 0;
let height = 0;
let frame = 0;
let settleTimer: ReturnType<typeof setTimeout> | null = null;
let resizeObserver: ResizeObserver | null = null;
/** When each still-moving row began its pass across the warp. */
const passes = new Map<number, number>();
let palette: Record<string, string> = {};
let duration = 0;
let hover: { y: number; label: string } | null = null;
let dragging = false;

function readPalette(): void {
    const style = getComputedStyle(track);
    const next: Record<string, string> = { warp: style.getPropertyValue("--warp") };
    for (const kind of Object.keys(KIND_NAMES)) {
        next[kind] = style.getPropertyValue(`--thread-${kind}`);
    }
    palette = next;
    duration = $reducedMotion ? 0 : Number.parseFloat(style.getPropertyValue("--weave"));
}

/** Runs the weft over and under the warp; headings use a denser twill so they stand out. */
function drawRow(context: CanvasRenderingContext2D, row: number, reach: number): void {
    const kind = rows[row];
    if (kind === "blank" || reach <= 0) return;
    const cell = width / WARPS;
    const y = row * rowHeight;
    const gap = rowHeight > 4 ? 1 : 0;
    const fromLeft = row % 2 === 0;

    context.save();
    context.beginPath();
    context.rect(fromLeft ? 0 : width * (1 - reach), y, width * reach, rowHeight);
    context.clip();
    context.fillStyle = palette[kind];
    // The thread runs the full width; where it passes under a warp it sinks and darkens.
    const sunk = rowHeight * 0.14;
    context.globalAlpha = 0.62;
    context.fillRect(0, y + sunk, width, rowHeight - gap - sunk * 2);
    context.globalAlpha = 1;
    for (let column = 0; column < WARPS; column++) {
        const over = kind === "heading" ? (column + row) % 4 !== 0 : (column + row) % 2 === 0;
        if (over) context.fillRect(column * cell, y, cell + 0.5, rowHeight - gap);
    }
    context.restore();
}

function draw(now: number): void {
    frame = 0;
    const context = canvas?.getContext("2d");
    if (!context || width === 0) return;
    const scale = window.devicePixelRatio || 1;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);

    context.fillStyle = palette.warp;
    const cell = width / WARPS;
    for (let column = 0; column < WARPS; column++) {
        context.fillRect(column * cell + cell / 2 - 1, 0, 2, height);
    }

    for (let row = 0; row < rows.length; row++) {
        const start = passes.get(row);
        let reach = 1;
        if (start !== undefined) {
            const progress = duration > 0 ? (now - start) / duration : 1;
            if (progress >= 1) passes.delete(row);
            else reach = progress <= 0 ? 0 : 1 - (1 - progress) ** 3;
        }
        drawRow(context, row, reach);
    }
    if (passes.size > 0) requestDraw();
}

function requestDraw(): void {
    if (!frame) frame = requestAnimationFrame(draw);
}

/** Recomputes the rows and sends a thread across each one that changed. */
function weave(source: string): void {
    const before = rows;
    kinds = classifyLines(source);
    const capacity = Math.max(1, Math.floor(height / MIN_ROW));
    rows = fitRows(kinds, capacity);
    rowHeight = Math.min(MAX_ROW, height / Math.max(rows.length, 1));

    if (duration > 0) {
        const { from, to } = changedRange(before, rows);
        const now = performance.now();
        const stagger = Math.min(STAGGER_MS, MAX_STAGGER_TOTAL_MS / Math.max(to - from, 1));
        passes.clear();
        for (let row = from; row < to; row++) passes.set(row, now + (row - from) * stagger);
    }
    requestDraw();
}

function scheduleWeave(source: string): void {
    if (!canvas) return;
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
        settleTimer = null;
        weave(source);
    }, SETTLE_MS);
}

function resize(): void {
    width = track.clientWidth;
    height = track.clientHeight;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const capacity = Math.max(1, Math.floor(height / MIN_ROW));
    rows = fitRows(kinds, capacity);
    rowHeight = Math.min(MAX_ROW, height / Math.max(rows.length, 1));
    draw(performance.now());
}

/** Waits for the page to apply the new colors before reading them back. */
function repaint(): void {
    requestAnimationFrame(() => {
        if (!track) return;
        readPalette();
        requestDraw();
    });
}

function lineAt(clientY: number): number {
    const y = clientY - track.getBoundingClientRect().top;
    const share = y / Math.max(rows.length * rowHeight, 1);
    return Math.max(1, Math.min(Math.floor(share * kinds.length) + 1, kinds.length));
}

/** Where a source line falls on the strip. Depends on the row layout, passed in to stay reactive. */
function offsetOf(line: number, total: number, clothHeight: number): number {
    return total > 0 ? (Math.max(0, Math.min(line, total)) / total) * clothHeight : 0;
}

function describe(line: number): string {
    const text = ($content.split("\n")[line - 1] ?? "").replace(/^[\s#>*\-+|]+/, "").slice(0, 48);
    const kind = KIND_NAMES[kinds[line - 1] ?? "blank"];
    return `Line ${line}, ${kind.toLowerCase()}${text ? `: ${text}` : ""}`;
}

function handlePointer(event: PointerEvent): void {
    const line = lineAt(event.clientY);
    const y = event.clientY - track.getBoundingClientRect().top;
    hover = { y, label: describe(line) };
    // Centers the chosen line, so what was pointed at is what comes into view.
    const half = ($visibleLines.to - $visibleLines.from) / 2;
    if (dragging) dispatch("navigate", Math.max(1, line - half));
}

function handleDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    dragging = true;
    track.setPointerCapture(event.pointerId);
    handlePointer(event);
}

function handleUp(event: PointerEvent): void {
    dragging = false;
    if (event.pointerType !== "mouse") hover = null;
}

function handleKeydown(event: KeyboardEvent): void {
    const page = Math.max(1, $visibleLines.to - $visibleLines.from);
    const current = $visibleLines.from;
    const target = {
        ArrowUp: current - 1,
        ArrowDown: current + 1,
        PageUp: current - page,
        PageDown: current + page,
        Home: 1,
        End: kinds.length,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    dispatch("navigate", Math.max(1, Math.min(target, kinds.length)));
}

$: scheduleWeave($content);
$: {
    const _colors = [$isDarkTheme, $settings.color, $reducedMotion];
    if (canvas) repaint();
}
$: clothHeight = rows.length * rowHeight;
$: viewTop = offsetOf($visibleLines.from - 1, kinds.length, clothHeight);
$: viewBottom = offsetOf($visibleLines.to, kinds.length, clothHeight);
$: shuttleTop = offsetOf($cursorPosition.line - 0.5, kinds.length, clothHeight);

onMount(() => {
    readPalette();
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(track);
    resize();
    weave($content);
});

onDestroy(() => {
    resizeObserver?.disconnect();
    if (settleTimer) clearTimeout(settleTimer);
    if (frame) cancelAnimationFrame(frame);
});
</script>

<div
	class="weave"
	bind:this={track}
	role="slider"
	aria-label="Document map"
	aria-orientation="vertical"
	aria-controls={controls}
	aria-valuemin={1}
	aria-valuemax={Math.max(kinds.length, 1)}
	aria-valuenow={$visibleLines.from}
	aria-valuetext={describe($visibleLines.from)}
	tabindex="0"
	on:pointerdown={handleDown}
	on:pointermove={handlePointer}
	on:pointerup={handleUp}
	on:pointercancel={handleUp}
	on:pointerleave={() => (hover = null)}
	on:keydown={handleKeydown}
>
	<canvas bind:this={canvas}></canvas>
	<span class="view" style="top: {viewTop}px; height: {Math.max(viewBottom - viewTop, MAX_ROW)}px"></span>
	<span class="shuttle" style="transform: translateY({shuttleTop}px)"></span>
	{#if hover}
		<span class="label" class:after={labelAfter} style="top: {hover.y}px" aria-hidden="true">{hover.label}</span>
	{/if}
</div>

<style>
	.weave {
		position: relative;
		flex: 0 0 var(--weave-width);
		margin: var(--radius-sheet) 0;
		cursor: pointer;
		touch-action: none;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 2px;
	}

	.view {
		position: absolute;
		inset: 0 -4px auto;
		border: 2px solid var(--on-frame);
		border-width: 2px 2px;
		border-radius: var(--radius-small);
		pointer-events: none;
	}

	/* The shuttle rides at the line being written. */
	.shuttle {
		position: absolute;
		top: -0.3125rem;
		left: -0.625rem;
		width: 1.125rem;
		height: 0.625rem;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 2px var(--frame);
		transition: transform var(--glide) var(--ease-spring);
		pointer-events: none;
	}

	.label {
		position: absolute;
		right: calc(100% + 0.75rem);
		z-index: var(--layer-tip);
		width: max-content;
		max-width: 18rem;
		padding: var(--space-1) var(--space-2);
		border-radius: var(--radius-small);
		background: var(--ink);
		color: var(--paper);
		font-size: var(--text-xs);
		font-weight: 600;
		transform: translateY(-50%);
		pointer-events: none;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.label.after {
		right: auto;
		left: calc(100% + 0.75rem);
	}

	@media (max-width: 900px) {
		.weave {
			--weave-width: 1.5rem;

			margin: var(--space-2) var(--space-1) var(--space-2) 0;
		}
	}
</style>
