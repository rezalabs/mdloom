<script lang="ts">
import { createEventDispatcher, onDestroy, tick } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import { content, searchPattern, showSearchReplace } from "#lib/stores/editor.js";
import { changeWithUndo } from "#lib/stores/notices.js";
import { replaceNextFrom } from "#lib/utils/replace.js";
import {
    buildReplacement,
    buildSearchPattern,
    findMatches,
    MAX_MATCHES,
    type SearchQuery,
    stepMatch,
    type TextRange,
} from "#lib/utils/search.js";
import { tooltip } from "#lib/utils/tooltip.js";

/** Reads the editor's selection, where each step starts from. */
export let getSelection: () => TextRange;

const dispatch = createEventDispatcher<{ select: TextRange[]; close: undefined }>();

let query: SearchQuery = { term: "", caseSensitive: false, regex: false, wholeWord: false };
let replaceTerm = "";
let searchField: HTMLInputElement;
let replaceOffset = 0;
let current = -1;

/** Puts the cursor in the search field, with the given text if there is any worth finding. */
export async function begin(selected: string): Promise<void> {
    // A selection spanning lines is a passage, not a search term.
    if (selected && !selected.includes("\n")) query.term = selected;
    await tick();
    searchField?.select();
    searchField?.focus();
}

/** Selects the next or previous match, wrapping at the ends of the document. */
export function step(direction: "next" | "previous"): void {
    const { from, to } = getSelection();
    current = stepMatch(matches, direction === "next" ? to : from, direction);
    if (current !== -1) dispatch("select", [matches[current]]);
}

function selectAll(): void {
    dispatch("select", matches);
}

function replaceAll(): void {
    if (!pattern || matches.length === 0) return;
    const count = matches.length;
    const updated = $content.replace(pattern, buildReplacement(query, replaceTerm));
    changeWithUndo(updated, `Replaced ${count} ${count === 1 ? "match" : "matches"}.`);
    replaceOffset = 0;
}

function replaceNext(): void {
    if (!pattern) return;
    const result = replaceNextFrom(
        $content,
        pattern,
        buildReplacement(query, replaceTerm),
        replaceOffset,
    );
    if (!result) return;
    replaceOffset = result.offset;
    content.set(result.content);
    const upcoming = findMatches(result.content, pattern);
    current = stepMatch(upcoming, result.offset, "next");
    const target = upcoming[current];
    // After the editor has taken the new text, so the position means the same thing there.
    if (target) tick().then(() => dispatch("select", [target]));
}

function close(): void {
    showSearchReplace.set(false);
    dispatch("close");
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
        event.preventDefault();
        close();
    }
}

function handleSearchKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
        event.preventDefault();
        step(event.shiftKey ? "previous" : "next");
    }
}

function handleReplaceKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
        event.preventDefault();
        replaceNext();
    }
}

$: pattern = buildSearchPattern(query, true);
$: matches = $showSearchReplace ? findMatches($content, pattern) : [];
$: searchPattern.set($showSearchReplace ? pattern : null);
$: invalid = query.term !== "" && pattern === null;

// A new search term or option restarts stepping and replacement from the document top.
$: {
    const _query = query;
    replaceOffset = 0;
    current = -1;
}

$: total = matches.length >= MAX_MATCHES ? `${MAX_MATCHES}+` : String(matches.length);
$: countLabel =
    current >= 0 && current < matches.length
        ? `${current + 1} of ${total}`
        : `${total} ${matches.length === 1 ? "match" : "matches"}`;

onDestroy(() => {
    searchPattern.set(null);
});
</script>

{#if $showSearchReplace}
	<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
	<div
		class="panel on-paper search"
		role="search"
		aria-label="Search and replace"
		on:keydown={handleKeydown}
	>
		<div class="row">
			<input
				class="field field-code"
				type="text"
				placeholder="Find"
				bind:this={searchField}
				bind:value={query.term}
				on:keydown={handleSearchKeydown}
				aria-label="Search text"
				aria-invalid={invalid}
				aria-describedby="match-count"
			/>
			<span id="match-count" class="count" class:invalid aria-live="polite">
				{#if invalid}
					Not a valid pattern
				{:else if query.term}
					{countLabel}
				{/if}
			</span>
			<div class="set options">
				<button class="chip" aria-pressed={query.caseSensitive} aria-label="Case sensitive" on:click={() => (query.caseSensitive = !query.caseSensitive)} use:tooltip={{ label: "Match case" }}>
					<span aria-hidden="true">Aa</span>
				</button>
				<button class="chip" aria-pressed={query.wholeWord} aria-label="Whole word" on:click={() => (query.wholeWord = !query.wholeWord)} use:tooltip={{ label: "Whole words only" }}>
					<span class="word"></span>
				</button>
				<button class="chip" aria-pressed={query.regex} aria-label="Regular expression" on:click={() => (query.regex = !query.regex)} use:tooltip={{ label: "Regular expression" }}>
					<span aria-hidden="true">.*</span>
				</button>
			</div>
			<div class="set steps">
				<button class="icon-btn" disabled={matches.length === 0} on:click={() => step("previous")} aria-label="Previous match" use:tooltip={{ label: "Previous match", shortcut: "Shift+Enter" }}>
					<Icon name="up" />
				</button>
				<button class="icon-btn" disabled={matches.length === 0} on:click={() => step("next")} aria-label="Next match" use:tooltip={{ label: "Next match", shortcut: "Enter" }}>
					<Icon name="down" />
				</button>
				<button class="icon-btn close" on:click={close} aria-label="Close search">
					<Icon name="close" />
				</button>
			</div>
		</div>

		<div class="row replace">
			<input
				class="field field-code"
				type="text"
				placeholder="Replace with"
				bind:value={replaceTerm}
				on:keydown={handleReplaceKeydown}
				aria-label="Replace text"
			/>
			<div class="set">
				<button class="btn" on:click={replaceNext} disabled={matches.length === 0} aria-label="Replace next occurrence">
					Replace
				</button>
				<button class="btn" on:click={replaceAll} disabled={matches.length === 0} aria-label="Replace all occurrences">
					Replace all
				</button>
				<button class="btn" on:click={selectAll} disabled={matches.length === 0} aria-label="Select all matches" use:tooltip={{ label: "Edit every match at once" }}>
					Select all
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.search {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3);
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--space-2) var(--space-3);
	}

	.row .field {
		flex: 1 1 10rem;
	}

	.count {
		min-width: 5.5rem;
		color: var(--ink-soft);
		font-size: var(--text-xs);
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	.invalid {
		color: var(--danger);
		font-weight: 600;
	}

	.set {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		flex-shrink: 0;
	}

	.icon-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}

	/* A picture of a word with its edges marked, so it stays out of the button's name. */
	.word::before {
		content: "ab";
	}

	.word {
		border-bottom: 2px solid currentColor;
		line-height: 1;
	}

	@media (max-width: 700px) {
		.row {
			flex-wrap: wrap;
		}

		.steps {
			order: 1;
		}

		.count {
			order: 2;
			margin-right: auto;
			text-align: left;
		}

		.options {
			order: 3;
		}

		.replace .field {
			flex-basis: 100%;
		}

		.replace .btn {
			flex: 1;
		}

		.replace .set {
			flex: 1;
		}
	}
</style>
