<script lang="ts">
import { createEventDispatcher } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import Swatch from "#lib/components/Swatch.svelte";
import {
    content,
    documentData,
    documentId,
    fileName,
    outline,
    showSidebar,
    statistics,
    visibleLines,
} from "#lib/stores/editor.js";
import { documents, libraryAvailable } from "#lib/stores/library.js";
import { formatFieldValue, isEditableFieldValue } from "#lib/utils/frontmatter.js";
import { rankByQuery } from "#lib/utils/fuzzy.js";
import { describeAge } from "#lib/utils/relative-time.js";
import { roving } from "#lib/utils/roving.js";
import { tooltip } from "#lib/utils/tooltip.js";

const dispatch = createEventDispatcher<{
    navigate: number;
    openDocument: string;
    duplicateDocument: string;
    deleteDocument: string;
    newDocument: undefined;
}>();

const TABS = [
    { id: "documents", label: "Documents" },
    { id: "outline", label: "Outline" },
    { id: "details", label: "Details" },
] as const;

/** Below this many documents a filter is more clutter than help. */
const FILTER_THRESHOLD = 7;

/** Ages are worded relative to now, so they need a fresh "now" while the list is open. */
const CLOCK_MS = 30_000;

let tab: (typeof TABS)[number]["id"] = "documents";
let filter = "";
let now = Date.now();

function updateNow(): void {
    now = Date.now();
}

/** Keeps the clock running only while the sidebar exists. */
function clock(_node: HTMLElement): { destroy: () => void } {
    const timer = setInterval(updateNow, CLOCK_MS);
    return { destroy: () => clearInterval(timer) };
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") showSidebar.set(false);
}

function wordLabel(count: number): string {
    return `${count.toLocaleString()} ${count === 1 ? "word" : "words"}`;
}

$: others = $documents.filter((entry) => entry.id !== $documentId);
$: shown = rankByQuery(others, filter, (entry) => entry.name);
$: {
    const _documents = $documents;
    updateNow();
}
/** The last heading at or above the top of the page: the section being read. */
$: activeIndex = $outline.findLastIndex((heading) => heading.line <= $visibleLines.from + 1);
</script>

<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<aside class="sidebar on-paper" aria-label="Document sidebar" on:keydown={handleKeydown} use:clock>
	<div class="tabs" role="tablist" aria-label="Sidebar sections" use:roving>
		{#each TABS as entry (entry.id)}
			<button
				class="tab"
				role="tab"
				id="tab-{entry.id}"
				aria-selected={tab === entry.id}
				aria-controls="sidebar-panel"
				on:click={() => (tab = entry.id)}
			>
				{entry.label}
			</button>
		{/each}
	</div>

	<div class="content" id="sidebar-panel" role="tabpanel" aria-labelledby="tab-{tab}" tabindex="0">
		{#if tab === "documents"}
			<button class="btn new" on:click={() => dispatch("newDocument")}>
				<Icon name="new" />
				New document
			</button>

			{#if !$libraryAvailable}
				<p class="note">
					This browser window can't keep more than one document. A private window or a storage
					setting is the usual reason. Export anything you want to keep.
				</p>
			{/if}

			{#if others.length >= FILTER_THRESHOLD}
				<input
					class="field"
					type="search"
					placeholder="Filter by name"
					aria-label="Filter documents by name"
					bind:value={filter}
				/>
			{/if}

			<ul class="documents">
				<li class="document current" aria-current="true">
					<Swatch source={$content} />
					<span class="document-text">
						<span class="document-name">{$fileName}</span>
						<span class="meta">Open now, {wordLabel($statistics.words)}</span>
					</span>
					<span class="document-actions">
						<button class="icon-btn" aria-label="Duplicate {$fileName}" on:click={() => dispatch("duplicateDocument", $documentId)} use:tooltip={{ label: "Duplicate" }}>
							<Icon name="copy" />
						</button>
						<button class="icon-btn" aria-label="Delete {$fileName}" on:click={() => dispatch("deleteDocument", $documentId)} use:tooltip={{ label: "Delete" }}>
							<Icon name="trash" />
						</button>
					</span>
				</li>
				{#each shown as entry (entry.id)}
					<li class="document">
						<button class="document-open" on:click={() => dispatch("openDocument", entry.id)}>
							<Swatch swatch={entry.swatch} />
							<span class="document-text">
								<span class="document-name">{entry.name}</span>
								<span class="meta">{describeAge(entry.updatedAt, now)}, {wordLabel(entry.words)}</span>
							</span>
						</button>
						<span class="document-actions">
							<button class="icon-btn" aria-label="Duplicate {entry.name}" on:click={() => dispatch("duplicateDocument", entry.id)} use:tooltip={{ label: "Duplicate" }}>
								<Icon name="copy" />
							</button>
							<button class="icon-btn" aria-label="Delete {entry.name}" on:click={() => dispatch("deleteDocument", entry.id)} use:tooltip={{ label: "Delete" }}>
								<Icon name="trash" />
							</button>
						</span>
					</li>
				{/each}
			</ul>

			{#if others.length === 0 && $libraryAvailable}
				<p class="note">
					Every document you write or open is kept here, in this browser only.
				</p>
			{:else if filter && shown.length === 0}
				<p class="note">No document has "{filter}" in its name.</p>
			{/if}
		{:else if tab === "outline"}
			{#if $outline.length === 0}
				<p class="note">
					No headings yet. Start a line with <code>#</code> and it will show up here.
				</p>
			{:else}
				<nav aria-label="Table of contents">
					<ul class="toc">
						{#each $outline as heading, index (heading.id)}
							<li>
								<button
									class="toc-link level-{heading.level}"
									class:active={index === activeIndex}
									aria-current={index === activeIndex ? "location" : undefined}
									on:click={() => dispatch("navigate", heading.line)}
								>
									{heading.text}
								</button>
							</li>
						{/each}
					</ul>
				</nav>
			{/if}
		{:else}
			<h2 class="heading">Statistics</h2>
			<dl class="facts">
				<div><dt>Words</dt><dd>{$statistics.words.toLocaleString()}</dd></div>
				<div><dt>Characters</dt><dd>{$statistics.characters.toLocaleString()}</dd></div>
				<div><dt>Without spaces</dt><dd>{$statistics.charactersNoSpaces.toLocaleString()}</dd></div>
				<div><dt>Lines</dt><dd>{$statistics.lines.toLocaleString()}</dd></div>
				<div><dt>Paragraphs</dt><dd>{$statistics.paragraphs.toLocaleString()}</dd></div>
				<div><dt>Reading time</dt><dd>{$statistics.readingTimeMinutes} min</dd></div>
			</dl>

			{#if Object.keys($documentData.frontmatter).length > 0}
				<h2 class="heading">Frontmatter</h2>
				<dl class="frontmatter">
					{#each Object.entries($documentData.frontmatter) as [key, value]}
						<div>
							<dt>{key}</dt>
							<dd>
								{#if Array.isArray(value) && isEditableFieldValue(value)}
									<span class="tags">
										{#each value as tag}
											<span class="tag">{tag}</span>
										{/each}
									</span>
								{:else if value !== null && typeof value === "object"}
									<pre class="nested">{formatFieldValue(value)}</pre>
								{:else}
									{String(value)}
								{/if}
							</dd>
						</div>
					{/each}
				</dl>
			{/if}
		{/if}
	</div>

	<footer class="credit">
		Made by <a href="https://rezalabs.com" target="_blank" rel="noopener noreferrer">RezaLabs</a>,
		source on <a href="https://github.com/rezalabs/mdloom" target="_blank" rel="noopener noreferrer">GitHub</a>
	</footer>
</aside>

<style>
	.sidebar {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		border-radius: var(--radius-sheet);
		overflow: hidden;
	}

	.tabs {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-2) var(--space-3) 0;
		border-bottom: 1px solid var(--rule);
	}

	.tab {
		flex: 1;
		min-height: var(--control);
		padding: 0 var(--space-1);
		border-bottom: 3px solid transparent;
		color: var(--ink-soft);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.tab:hover {
		color: var(--ink);
	}

	.tab:focus-visible,
	.content:focus-visible {
		outline-offset: -4px;
	}

	/* The chosen tab is underlined in running stitch. */
	.tab[aria-selected="true"] {
		border-bottom: 3px dashed var(--accent);
		color: var(--ink);
	}

	.content {
		flex: 1;
		min-height: 0;
		padding: var(--space-3);
		overflow-y: auto;
	}

	.new {
		width: 100%;
		margin-bottom: var(--space-3);
	}

	.note {
		padding: var(--space-2);
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	.note code {
		font-family: var(--font-mono);
	}

	.documents,
	.toc {
		list-style: none;
	}

	.documents {
		display: flex;
		flex-direction: column;
		gap: 2px;
		margin-top: var(--space-2);
	}

	.document {
		display: flex;
		align-items: center;
		border-radius: var(--radius-control);
	}

	.current {
		gap: var(--space-3);
		padding: var(--space-2) 0 var(--space-2) var(--space-2);
		background: var(--primary-wash);
	}

	.document:not(.current):hover {
		background: var(--paper-sunk);
	}

	.document-open {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex: 1;
		min-width: 0;
		padding: var(--space-2);
		border-radius: var(--radius-control);
		text-align: left;
	}

	.document-open:focus-visible,
	.toc-link:focus-visible {
		outline-offset: -2px;
	}

	.document-text {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}

	.document-name {
		font-size: var(--text-sm);
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.meta {
		color: var(--ink-soft);
		font-size: var(--text-xs);
	}

	.document-actions {
		display: flex;
		padding-right: var(--space-1);
	}

	.toc-link {
		display: block;
		width: 100%;
		padding: var(--space-1) var(--space-2);
		border-radius: var(--radius-small);
		font-size: var(--text-sm);
		line-height: 1.35;
		text-align: left;
		overflow-wrap: anywhere;
	}

	.toc-link:hover {
		background: var(--paper-sunk);
	}

	.toc-link.active {
		background: var(--primary-wash);
		color: var(--primary);
		font-weight: 700;
	}

	.level-1 { font-weight: 700; }
	.level-2 { padding-left: 1.25rem; }
	.level-3 { padding-left: 2rem; }
	.level-4 { padding-left: 2.75rem; }
	.level-5 { padding-left: 3.5rem; }
	.level-6 { padding-left: 4.25rem; }

	.heading {
		margin-bottom: var(--space-2);
		font-size: var(--text-md);
		font-weight: 700;
	}

	.facts,
	.frontmatter {
		margin-bottom: var(--space-5);
		font-size: var(--text-sm);
	}

	.facts div {
		display: flex;
		justify-content: space-between;
		padding: var(--space-1) 0;
		border-bottom: 1px solid var(--rule);
	}

	.facts dt {
		color: var(--ink-soft);
	}

	.facts dd {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.frontmatter div {
		margin-bottom: var(--space-2);
	}

	.frontmatter dt {
		color: var(--primary);
		font-weight: 700;
	}

	.frontmatter dd {
		overflow-wrap: anywhere;
	}

	.nested {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		white-space: pre-wrap;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.tag {
		padding: 0.0625rem var(--space-2);
		border-radius: var(--radius-small);
		background: var(--primary-wash);
		color: var(--primary);
		font-size: var(--text-xs);
		font-weight: 600;
	}

	.credit {
		padding: var(--space-3);
		border-top: 1px solid var(--rule);
		color: var(--ink-soft);
		font-size: var(--text-xs);
		text-align: center;
	}

	.credit a {
		color: inherit;
		font-weight: 600;
		text-underline-offset: 0.2em;
	}

	.credit a:hover {
		color: var(--primary);
	}
</style>
