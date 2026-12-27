<script lang="ts">
import { onMount } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import {
    cursorPosition,
    isDirty,
    isFullscreen,
    lintSummary,
    selectedWords,
    showLintPanel,
    statistics,
} from "#lib/stores/editor.js";
import { settings } from "#lib/stores/settings.js";
import { toggleFullscreen } from "#lib/utils/fullscreen.js";
import { tooltip } from "#lib/utils/tooltip.js";

let online = true;

onMount(() => {
    online = navigator.onLine;
});

function plural(count: number, noun: string): string {
    return `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"}`;
}

$: checkSummary = [
    $lintSummary.errors > 0 && plural($lintSummary.errors, "error"),
    $lintSummary.warnings > 0 && plural($lintSummary.warnings, "warning"),
    $lintSummary.info > 0 && plural($lintSummary.info, "note"),
]
    .filter(Boolean)
    .join(", ");
</script>

<svelte:window on:online={() => (online = true)} on:offline={() => (online = false)} />

<footer class="status on-frame" aria-label="Editor status bar">
	<div class="side">
		<span class="fact">Ln {$cursorPosition.line}, Col {$cursorPosition.column}</span>
		{#if $isDirty}
			<span class="unsaved">Unsaved</span>
		{/if}
		{#if !online}
			<span class="offline" title="Everything here keeps working without a connection">
				<Icon name="offline" />
				Offline, still working
			</span>
		{/if}
	</div>

	{#if $settings.lintEnabled}
		<button
			class="checks"
			aria-expanded={$showLintPanel}
			on:click={() => showLintPanel.update((v) => !v)}
		>
			<Icon name={$lintSummary.errors > 0 ? "error" : $lintSummary.total > 0 ? "warning" : "check"} />
			{checkSummary || "No issues"}
		</button>
	{/if}

	<div class="side end">
		<span class="fact">
			{#if $selectedWords > 0}
				{$selectedWords.toLocaleString()} of {plural($statistics.words, "word")}
			{:else}
				{plural($statistics.words, "word")}
			{/if}
		</span>
		<span class="fact reading">{$statistics.readingTimeMinutes} min read</span>
		<button
			class="fullscreen"
			aria-label="Toggle fullscreen"
			on:click={toggleFullscreen}
			use:tooltip={{ label: $isFullscreen ? "Leave fullscreen" : "Fullscreen", shortcut: "F11" }}
		>
			<Icon name={$isFullscreen ? "fullscreen-exit" : "fullscreen"} />
		</button>
	</div>
</footer>

<style>
	.status {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		order: 6;
		min-height: 2rem;
		padding: 0 var(--space-3);
		color: var(--on-frame-soft);
		font-size: var(--text-xs);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		flex-shrink: 0;
	}

	.side {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		flex: 1;
		min-width: 0;
	}

	.end {
		justify-content: flex-end;
	}

	.unsaved {
		display: none;
		color: var(--highlight);
	}

	.offline {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		color: var(--highlight);
	}

	.checks,
	.fullscreen {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		min-height: 1.75rem;
		padding: 0 var(--space-2);
		border-radius: var(--radius-small);
		font-weight: 600;
	}

	.checks {
		color: var(--on-frame);
	}

	.checks:hover,
	.fullscreen:hover {
		background: var(--frame-lift);
		color: var(--on-frame);
	}

	.checks:focus-visible,
	.fullscreen:focus-visible {
		outline-offset: -2px;
	}

	.checks :global(.icon),
	.offline :global(.icon),
	.fullscreen :global(.icon) {
		width: 1rem;
		height: 1rem;
	}

	@media (max-width: 600px) {
		.status {
			padding: 0 var(--space-2);
		}

		.side {
			gap: var(--space-2);
		}

		.unsaved {
			display: inline;
		}

		.reading,
		.fullscreen {
			display: none;
		}
	}
</style>
