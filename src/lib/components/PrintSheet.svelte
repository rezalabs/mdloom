<script lang="ts">
import { get } from "svelte/store";
import { tick } from "svelte";
import { content, renderedHtml, viewMode } from "#lib/stores/editor.js";
import { settings } from "#lib/stores/settings.js";
import { renderHtmlForExport } from "#lib/utils/export.js";
import { parseFrontmatter } from "#lib/utils/frontmatter.js";

let html = "";
let plain = "";

/** Prints the document itself, freshly rendered, whatever the screen is showing. */
export async function print(): Promise<void> {
    html = await renderHtmlForExport(get(content));
    await tick();
    window.print();
}

/** Covers printing from the browser's own menu, which allows no time to render. */
function prepare(): void {
    if (html) return;
    if (get(viewMode) !== "editor") html = get(renderedHtml);
    else plain = parseFrontmatter(get(content)).content;
}

function clear(): void {
    html = "";
    plain = "";
}
</script>

<svelte:window on:beforeprint={prepare} on:afterprint={clear} />

<!-- Holds a second copy of the document only while printing. -->
<div class="print-sheet">
	{#if html}
		<article class="print-content font-{$settings.previewFont}">{@html html}</article>
	{:else if plain}
		<pre class="print-plain">{plain}</pre>
	{/if}
</div>

<style>
	.print-sheet {
		display: none;
	}

	@media print {
		.print-sheet {
			display: block;
			font-size: 11pt;
			color: var(--ink);
		}

		.print-content {
			font-family: var(--font-serif);
			line-height: 1.55;
		}

		.font-sans {
			font-family: var(--font-ui);
		}

		.font-legible {
			font-family: var(--font-legible);
		}

		.print-plain {
			font-family: var(--font-mono);
			font-size: 9.5pt;
			white-space: pre-wrap;
		}

		.print-content :global(h1),
		.print-content :global(h2),
		.print-content :global(h3),
		.print-content :global(h4),
		.print-content :global(h5),
		.print-content :global(h6) {
			margin: 1.5em 0 0.4em;
			font-family: var(--font-ui);
			line-height: 1.2;
			break-after: avoid;
		}

		.print-content :global(p),
		.print-content :global(ul),
		.print-content :global(ol),
		.print-content :global(table),
		.print-content :global(pre),
		.print-content :global(blockquote) {
			margin: 0.8em 0;
		}

		.print-content :global(ul),
		.print-content :global(ol) {
			padding-left: 1.6em;
		}

		.print-content :global(pre) {
			padding: 0.8em 1em;
			background: var(--paper-sunk);
			white-space: pre-wrap;
		}

		.print-content :global(code) {
			font-family: var(--font-mono);
			font-size: 0.88em;
		}

		.print-content :global(pre),
		.print-content :global(blockquote),
		.print-content :global(tr),
		.print-content :global(img),
		.print-content :global(.katex-display) {
			break-inside: avoid;
		}

		.print-content :global(blockquote) {
			padding-left: 1em;
			border-left: 2pt solid var(--rule-strong);
			font-style: italic;
		}

		.print-content :global(table) {
			border-collapse: collapse;
		}

		.print-content :global(th),
		.print-content :global(td) {
			padding: 0.35em 1em 0.35em 0;
			border-bottom: 0.5pt solid var(--rule-strong);
			text-align: left;
		}

		.print-content :global(img) {
			max-width: 100%;
		}

		.print-content :global(.copy-code) {
			display: none;
		}
	}
</style>
