<script lang="ts">
import { tick } from "svelte";
import Dialog from "#lib/components/Dialog.svelte";
import Icon from "#lib/components/Icon.svelte";
import { showCommandPalette } from "#lib/stores/editor.js";
import type { Command } from "#lib/types/index.js";
import { rankByQuery } from "#lib/utils/fuzzy.js";
import { toIconName } from "#lib/utils/icons.js";
import { formatShortcut, usesCommandKey } from "#lib/utils/keys.js";

export let commands: Command[];

/** More results than this means the query needs another letter, not a longer list. */
const MAX_RESULTS = 50;

let query = "";
let selected = 0;
let field: HTMLInputElement;
let list: HTMLUListElement;
let mac = false;

function run(command: Command): void {
    showCommandPalette.set(false);
    // After the dialog has handed focus back, so a command can move it somewhere else.
    tick().then(() => command.run());
}

function move(target: number): void {
    if (results.length === 0) return;
    selected = (target + results.length) % results.length;
    tick().then(() => {
        list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
    });
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") move(selected + 1);
    else if (event.key === "ArrowUp") move(selected - 1);
    else if (event.key === "Enter") {
        if (results[selected]) run(results[selected]);
    } else return;
    event.preventDefault();
}

$: if ($showCommandPalette) {
    query = "";
    mac = usesCommandKey(navigator.platform);
}
$: results = rankByQuery(
    commands,
    query,
    (command) => command.label,
    (command) => `${command.group} ${command.keywords ?? ""}`,
).slice(0, MAX_RESULTS);
$: {
    const _query = query;
    selected = 0;
}
</script>

<Dialog
	open={$showCommandPalette}
	title="All commands"
	bare
	wide
	on:close={() => showCommandPalette.set(false)}
>
	<div class="search">
		<Icon name="search" />
		<input
			class="query"
			type="text"
			role="combobox"
			placeholder="Find a command, heading, or document"
			aria-label="Find a command, heading, or document"
			aria-expanded="true"
			aria-controls="command-list"
			aria-activedescendant={results[selected] ? `command-${results[selected].id}` : undefined}
			autocomplete="off"
			spellcheck="false"
			bind:this={field}
			bind:value={query}
			on:keydown={handleKeydown}
		/>
	</div>
	<ul class="results" id="command-list" role="listbox" aria-label="Commands" bind:this={list}>
		{#each results as command, index (command.id)}
			<!-- The combobox keeps focus and handles the keys; options answer to the pointer. -->
			<!-- svelte-ignore a11y-click-events-have-key-events -->
			<li
				id="command-{command.id}"
				class="result"
				role="option"
				aria-selected={index === selected}
				on:click={() => run(command)}
				on:pointermove={() => (selected = index)}
			>
				<Icon name={toIconName(command.icon)} />
				<span class="label">{command.label}</span>
				<span class="group">{command.group}</span>
				{#if command.shortcut}
					<kbd class="key">{formatShortcut(command.shortcut, mac)}</kbd>
				{/if}
			</li>
		{/each}
	</ul>
	{#if results.length === 0}
		<p class="none" role="status">Nothing matches "{query}". Try a shorter word.</p>
	{/if}
</Dialog>

<style>
	.search {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--rule);
		background: var(--paper);
	}

	.query {
		flex: 1;
		min-width: 0;
		min-height: var(--control);
		border: 0;
		background: none;
		color: var(--ink);
		font-size: var(--text-lg);
	}

	/* The caret and the highlighted row already show where typing goes. */
	.query:focus-visible {
		outline: none;
	}

	.query::placeholder {
		color: var(--ink-soft);
		opacity: 1;
	}

	.results {
		height: min(26rem, 60dvh);
		padding: var(--space-2);
		list-style: none;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.result {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 2.5rem;
		padding: var(--space-1) var(--space-3);
		border-radius: var(--radius-control);
		cursor: pointer;
	}

	.result[aria-selected="true"] {
		background: var(--primary);
		color: var(--on-primary);
	}

	.label {
		flex: 1;
		min-width: 0;
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.group {
		color: var(--ink-soft);
		font-size: var(--text-xs);
	}

	.result[aria-selected="true"] .group {
		color: inherit;
	}

	.none {
		position: absolute;
		inset: 5rem 0 auto;
		padding: var(--space-5);
		color: var(--ink-soft);
		text-align: center;
	}

	/* No keyboard to press them on. */
	@media (hover: none) and (pointer: coarse) {
		.key {
			display: none;
		}
	}

	@media (max-width: 480px) {
		.group {
			display: none;
		}
	}
</style>
