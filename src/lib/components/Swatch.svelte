<script lang="ts">
import { decodeSwatch, encodeSwatch } from "#lib/utils/threads.js";

/** Condensed threads as stored with a document, or live text to condense. */
export let swatch = "";
export let source: string | null = null;

$: rows = decodeSwatch(source === null ? swatch : encodeSwatch(source));
</script>

<!-- Every document weaves differently, so its cloth is easier to spot than its name. -->
<span class="swatch" aria-hidden="true">
	{#each rows as kind}
		<span class="thread" style="background-color: var(--thread-{kind})"></span>
	{/each}
</span>

<style>
	.swatch {
		position: relative;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		width: 2.25rem;
		height: 2.75rem;
		border-radius: var(--radius-small);
		background: var(--frame);
		overflow: hidden;
	}

	.thread {
		flex: 0 1 0.3125rem;
		border-bottom: 1px solid var(--frame);
	}

	/* The warp, laid over every other thread. */
	.swatch::after {
		content: "";
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 5px,
			color-mix(in sRGB, var(--frame) 45%, transparent) 5px 7px
		);
	}
</style>
