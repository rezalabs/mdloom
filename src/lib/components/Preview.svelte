<script lang="ts">
import { createEventDispatcher, onDestroy, onMount, tick } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import { content, renderedHtml, viewMode, visibleLines } from "#lib/stores/editor.js";
import { notify } from "#lib/stores/notices.js";
import { settings } from "#lib/stores/settings.js";
import { countFrontmatterLines, parseFrontmatter } from "#lib/utils/frontmatter.js";
import { cancelPendingRender, renderMarkdownDebounced } from "#lib/utils/markdown.js";
import { lineToTop, type ScrollAnchor, topToLine } from "#lib/utils/scroll-map.js";
import { STARTERS, type Starter } from "#lib/utils/starters.js";

const dispatch = createEventDispatcher<{
    toggleTask: number;
    openLink: string;
    start: Starter;
    scroll: { line: number; atEnd: boolean };
    rendered: undefined;
}>();

const COPIED_MS = 1600;
const RENDER_DELAY_MS = 150;

let wrapper: HTMLDivElement;
let isRendering = false;
let hasRendered = false;
let bodyIsEmpty = false;
let lineCount = 1;
let scrollFrame = 0;
/** Measured lazily and dropped whenever layout may have moved. */
let anchors: ScrollAnchor[] | null = null;
let resizeObserver: ResizeObserver | null = null;

/** Renders the document body through the debounced pipeline and tracks the pending state. */
function scheduleRender(source: string): void {
    const { content: body } = parseFrontmatter(source);
    const lineOffset = countFrontmatterLines(source, body);
    lineCount = source.split("\n").length;
    bodyIsEmpty = body.trim() === "";
    isRendering = true;
    renderMarkdownDebounced(
        body,
        (html) => {
            const focusedTask = document.activeElement?.getAttribute("data-task-line");
            renderedHtml.set(html);
            hasRendered = true;
            isRendering = false;
            anchors = null;
            tick().then(() => {
                // Rendering replaces the checkbox that was just ticked; hand focus to its successor.
                if (focusedTask) {
                    wrapper
                        ?.querySelector<HTMLElement>(`[data-task-line="${focusedTask}"]`)
                        ?.focus({ preventScroll: true });
                }
                dispatch("rendered");
                reportScroll();
            });
        },
        RENDER_DELAY_MS,
        { lineOffset },
    );
}

function measureAnchors(): ScrollAnchor[] {
    if (anchors) return anchors;
    const origin = wrapper.getBoundingClientRect().top - wrapper.scrollTop;
    const measured: ScrollAnchor[] = [{ line: 1, top: 0 }];
    for (const element of wrapper.querySelectorAll("[data-line]")) {
        const line = Number(element.getAttribute("data-line"));
        const top = element.getBoundingClientRect().top - origin;
        const last = measured[measured.length - 1];
        if (line > last.line && top >= last.top) measured.push({ line, top });
    }
    measured.push({ line: lineCount + 1, top: wrapper.scrollHeight });
    anchors = measured;
    return measured;
}

function reportScroll(): void {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (!wrapper) return;
        const { scrollTop, clientHeight, scrollHeight } = wrapper;
        const map = measureAnchors();
        const line = topToLine(map, scrollTop);
        // With the editor hidden, the map follows the page being read instead.
        if ($viewMode === "preview") {
            visibleLines.set({
                from: Math.max(1, Math.floor(line)),
                to: Math.min(lineCount, Math.floor(topToLine(map, scrollTop + clientHeight))),
            });
        }
        dispatch("scroll", { line, atEnd: scrollTop + clientHeight >= scrollHeight - 1 });
    });
}

/** Scrolls so a (fractional) source line sits at the top of the preview. */
export function alignToLine(line: number, atEnd = false): void {
    if (!wrapper) return;
    wrapper.scrollTop = atEnd ? wrapper.scrollHeight : lineToTop(measureAnchors(), line);
}

async function copyCode(button: HTMLButtonElement): Promise<void> {
    const code = button.parentElement?.querySelector("code")?.textContent ?? "";
    try {
        await navigator.clipboard.writeText(code);
        button.textContent = "Copied";
        setTimeout(() => (button.textContent = "Copy"), COPIED_MS);
    } catch {
        notify("The browser blocked copying. Select the code and copy it by hand.", {
            tone: "error",
        });
    }
}

function handleClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;

    const button = event.target.closest("button.copy-code");
    if (button instanceof HTMLButtonElement) {
        copyCode(button);
        return;
    }

    const href = event.target.closest("a")?.getAttribute("href");
    // Web links open in a new tab and #links scroll; anything else would leave the app.
    if (href && !/^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(href)) {
        event.preventDefault();
        dispatch("openLink", href);
    }
}

function handleChange(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    const line = event.target.dataset.taskLine;
    if (line) dispatch("toggleTask", Number(line));
}

/** Replaces an image that cannot be shown with an explanation, instead of a broken icon. */
function handleMediaError(event: Event): void {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const note = document.createElement("span");
    note.className = "missing-image";
    const source = image.getAttribute("src") ?? "";
    const isRemote = /^(?:https?:)?\/\//i.test(source);
    const name = document.createElement("strong");
    name.textContent = image.alt || "Image";
    note.append(
        name,
        isRemote
            ? "Not loaded here: MdLoom never contacts other sites. It will show in your exported file."
            : "Not found from here. It will show wherever the document sits beside this file.",
    );
    const address = document.createElement("code");
    address.textContent = source;
    note.append(address);
    image.replaceWith(note);
    anchors = null;
}

/** Load and error events on images do not bubble, so they are caught on the way down. */
function watchMedia(node: HTMLElement): { destroy: () => void } {
    const remeasure = (): void => {
        anchors = null;
    };
    node.addEventListener("error", handleMediaError, true);
    node.addEventListener("load", remeasure, true);
    return {
        destroy(): void {
            node.removeEventListener("error", handleMediaError, true);
            node.removeEventListener("load", remeasure, true);
        },
    };
}

$: scheduleRender($content);

$: {
    const _type = [$settings.previewFontSize, $settings.previewFont];
    anchors = null;
}

onMount(() => {
    resizeObserver = new ResizeObserver(() => {
        anchors = null;
        reportScroll();
    });
    resizeObserver.observe(wrapper);
});

onDestroy(() => {
    cancelPendingRender();
    resizeObserver?.disconnect();
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
});
</script>

<!-- svelte-ignore a11y-no-noninteractive-tabindex -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<div
	class="preview-wrapper"
	bind:this={wrapper}
	style="font-size: {$settings.previewFontSize}px"
	on:scroll={reportScroll}
	on:click={handleClick}
	on:change={handleChange}
	use:watchMedia
	tabindex="0"
	role="region"
	aria-label="Rendered document"
>
	{#if hasRendered && bodyIsEmpty}
		<div class="empty">
			<h2 class="empty-title">Nothing on the loom yet</h2>
			<p>Start typing, drop a file anywhere, or begin from one of these.</p>
			<ul class="starters">
				{#each STARTERS as starter (starter.id)}
					<li>
						<button class="starter" on:click={() => dispatch("start", starter)}>
							<span class="starter-name">{starter.label}</span>
							<span class="starter-hint">{starter.hint}</span>
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{:else if hasRendered}
		<article
			class="preview-content font-{$settings.previewFont}"
			aria-busy={isRendering}
		>
			{@html $renderedHtml}
		</article>
	{:else}
		<div class="skeleton" role="img" aria-label="Rendering preview">
			<Icon name="view-preview" />
		</div>
	{/if}
</div>

<style>
	.preview-wrapper {
		width: 100%;
		height: 100%;
		overflow: hidden auto;
		padding: var(--space-5) clamp(1rem, 4%, 3rem) 30vh;
		color: var(--ink);
	}

	.preview-wrapper:focus-visible {
		outline-offset: -4px;
	}

	.skeleton {
		display: grid;
		place-items: center;
		height: 60%;
		color: var(--rule);
	}

	.skeleton :global(.icon) {
		width: 4rem;
		height: 4rem;
	}

	.empty {
		max-width: 30rem;
		margin: 8vh auto 0;
		font-size: var(--text-md);
		color: var(--ink-soft);
	}

	.empty-title {
		margin-bottom: var(--space-2);
		font-size: var(--text-xl);
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.15;
		color: var(--ink);
	}

	.starters {
		margin-top: var(--space-5);
		list-style: none;
		border-top: 1px solid var(--rule);
	}

	.starters li {
		border-bottom: 1px solid var(--rule);
	}

	.starter {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0 var(--space-4);
		width: 100%;
		padding: var(--space-3) var(--space-2);
		border-radius: var(--radius-small);
		text-align: left;
		transition: background-color var(--snap) linear, padding var(--glide) var(--ease-pull);
	}

	.starter:hover {
		background: var(--primary-wash);
		padding-left: var(--space-4);
	}

	.starter-name {
		font-weight: 700;
		color: var(--primary);
	}

	/* ---------- The document ---------- */

	.preview-content {
		max-width: var(--measure);
		margin: 0 auto;
		font-family: var(--font-serif);
		line-height: 1.7;
		overflow-wrap: break-word;
	}

	.font-sans {
		font-family: var(--font-ui);
		line-height: 1.6;
	}

	.font-legible {
		font-family: var(--font-legible);
		line-height: 1.65;
	}

	.preview-content :global(h1),
	.preview-content :global(h2),
	.preview-content :global(h3),
	.preview-content :global(h4),
	.preview-content :global(h5),
	.preview-content :global(h6) {
		margin: 1.9em 0 0.5em;
		font-family: var(--font-ui);
		font-weight: 750;
		line-height: 1.18;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	/* One line of running stitch under the title. */
	.preview-content :global(h1) {
		padding-bottom: 0.3em;
		font-size: 2.4em;
		font-weight: 800;
		letter-spacing: -0.035em;
		background: repeating-linear-gradient(
				90deg,
				var(--accent) 0 0.35em,
				transparent 0.35em 0.55em
			)
			left bottom / 100% 3px no-repeat;
	}

	.preview-content :global(h2) { font-size: 1.65em; letter-spacing: -0.025em; }
	.preview-content :global(h3) { font-size: 1.3em; }
	.preview-content :global(h4) { font-size: 1.1em; }
	.preview-content :global(h5) { font-size: 1em; }
	.preview-content :global(h6) { font-size: 0.9em; color: var(--ink-soft); }

	.preview-content :global(p) {
		margin: 1em 0;
	}

	.preview-content :global(a) {
		color: var(--accent-ink);
		text-decoration-line: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.18em;
		border-radius: 2px;
	}

	.preview-content :global(a:hover) {
		text-decoration-style: dashed;
		text-decoration-thickness: 2px;
	}

	.preview-content :global(del) {
		color: var(--ink-soft);
	}

	.preview-content :global(blockquote) {
		margin: 1.5em 0;
		padding: 0.1em 0 0.1em 1.25em;
		border-left: 3px dashed var(--accent);
		font-style: italic;
	}

	.preview-content :global(.code-block) {
		position: relative;
		margin: 1.5em 0;
	}

	.preview-content :global(pre) {
		padding: 1em 1.2em;
		border-radius: var(--radius-control);
		background: var(--paper-sunk);
		overflow-x: auto;
		line-height: 1.55;
	}

	.preview-content :global(code) {
		font-family: var(--font-mono);
		font-size: 0.86em;
	}

	/* highlight.js themes bring their own box; the block above already is one. */
	.preview-content :global(pre code.hljs) {
		padding: 0;
		background: none;
	}

	.preview-content :global(:not(pre) > code) {
		padding: 0.12em 0.35em;
		border-radius: var(--radius-small);
		background: var(--paper-sunk);
	}

	.preview-content :global(.copy-code) {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		padding: var(--space-1) var(--space-2);
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius-small);
		background: var(--sheet);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: var(--text-xs);
		font-weight: 600;
		opacity: 0;
		transition: opacity var(--snap) linear;
	}

	.preview-content :global(.code-block:hover .copy-code),
	.preview-content :global(.copy-code:focus-visible) {
		opacity: 1;
	}

	.preview-content :global(.copy-code:hover) {
		background: var(--primary-wash);
	}

	.preview-content :global(table) {
		display: block;
		width: max-content;
		max-width: 100%;
		margin: 1.5em 0;
		border-collapse: collapse;
		font-size: 0.95em;
		overflow-x: auto;
	}

	.preview-content :global(th),
	.preview-content :global(td) {
		padding: 0.45em 1.25em 0.45em 0;
		border-bottom: 1px solid var(--rule);
		text-align: left;
		vertical-align: top;
	}

	.preview-content :global(th) {
		border-bottom: 2px solid var(--ink);
		font-family: var(--font-ui);
		font-weight: 700;
	}

	.preview-content :global([align="right"]) { text-align: right; }
	.preview-content :global([align="center"]) { text-align: center; }

	.preview-content :global(img) {
		max-width: 100%;
		height: auto;
		border-radius: var(--radius-control);
	}

	.preview-content :global(.missing-image) {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3) var(--space-4);
		border: 2px dashed var(--rule-strong);
		border-radius: var(--radius-control);
		color: var(--ink-soft);
		font-family: var(--font-ui);
		font-size: var(--text-sm);
		line-height: 1.45;
	}

	.preview-content :global(.missing-image strong) {
		color: var(--ink);
	}

	.preview-content :global(.missing-image code) {
		padding: 0;
		background: none;
		overflow-wrap: anywhere;
	}

	/* A divider is three cross-stitches, the same stitch as in the logo. */
	.preview-content :global(hr) {
		height: 1rem;
		margin: 2.5rem auto;
		border: 0;
		background:
			linear-gradient(45deg, transparent 44%, var(--accent) 44% 56%, transparent 56%),
			linear-gradient(-45deg, transparent 44%, var(--accent) 44% 56%, transparent 56%);
		background-size: 1rem 1rem;
		background-repeat: round;
		width: 3rem;
	}

	.preview-content :global(ul),
	.preview-content :global(ol) {
		margin: 1em 0;
		padding-left: 1.6em;
	}

	.preview-content :global(li) {
		margin: 0.35em 0;
	}

	.preview-content :global(li::marker) {
		color: var(--accent-ink);
		font-family: var(--font-ui);
	}

	.preview-content :global(li > ul),
	.preview-content :global(li > ol) {
		margin: 0.25em 0;
	}

	.preview-content :global(.contains-task-list) {
		padding-left: 0;
		list-style: none;
	}

	.preview-content :global(.contains-task-list .contains-task-list) {
		padding-left: 1.8em;
	}

	/* Ticking a task sews an X into its box, one stroke after the other. */
	.preview-content :global(input[type="checkbox"]) {
		appearance: none;
		display: inline-block;
		width: 1.2em;
		height: 1.2em;
		margin-right: 0.5em;
		border: 2px solid var(--rule-strong);
		border-radius: var(--radius-small);
		background:
			linear-gradient(45deg, transparent 42%, var(--on-primary) 42% 58%, transparent 58%) center /
				0 0 no-repeat,
			linear-gradient(-45deg, transparent 42%, var(--on-primary) 42% 58%, transparent 58%) center /
				0 0 no-repeat;
		vertical-align: -0.22em;
		cursor: pointer;
		transition:
			background-size var(--glide) var(--ease-spring),
			background-color var(--snap) linear;
	}

	.preview-content :global(input[type="checkbox"]:hover) {
		border-color: var(--primary);
	}

	.preview-content :global(input[type="checkbox"]:checked) {
		border-color: var(--primary);
		background-color: var(--primary);
		background-size: 70% 70%, 70% 70%;
	}

	.preview-content :global(.katex-display) {
		margin: 1.5em 0;
		padding: 0.25em 0;
		overflow: auto hidden;
	}

	.preview-content :global(.render-error) {
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--danger);
		border-radius: var(--radius-control);
		background: var(--danger-wash);
		color: var(--danger);
		font-family: var(--font-ui);
	}

	.preview-content :global(.footnotes) {
		margin-top: 3rem;
		padding-top: 1rem;
		border-top: 1px solid var(--rule);
		font-size: 0.9em;
	}

	.preview-content > :global(:first-child) {
		margin-top: 0;
	}

	/* Without hover there is nothing to reveal the button, so it stays in view. */
	@media (hover: none) {
		.preview-content :global(.copy-code) {
			opacity: 1;
		}
	}

	@media print {
		.preview-content :global(.copy-code) {
			display: none;
		}
	}
</style>
