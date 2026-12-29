<script lang="ts">
import { createEventDispatcher } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import Logo from "#lib/components/Logo.svelte";
import ThemeToggle from "#lib/components/ThemeToggle.svelte";
import {
    fileName,
    isDirty,
    lastSaved,
    lintSummary,
    showCommandPalette,
    showExportModal,
    showFrontmatterEditor,
    showLintPanel,
    showSearchReplace,
    showSettingsPanel,
    showSidebar,
    viewMode,
} from "#lib/stores/editor.js";
import type { ViewMode } from "#lib/types/index.js";
import type { IconName } from "#lib/utils/icons.js";
import { roving } from "#lib/utils/roving.js";
import { tooltip } from "#lib/utils/tooltip.js";

/** Briefly true after an explicit save, so the button itself confirms it. */
export let justSaved = false;

const dispatch = createEventDispatcher<{
    newDocument: undefined;
    openFile: undefined;
    saveFile: undefined;
    rename: string;
    toggleSearch: undefined;
}>();

const VIEW_MODES: { mode: ViewMode; label: string; name: string; icon: IconName }[] = [
    { mode: "editor", label: "editor only", name: "Write", icon: "view-editor" },
    { mode: "split", label: "split view", name: "Both", icon: "view-split" },
    { mode: "preview", label: "preview only", name: "Read", icon: "view-preview" },
];

function commitName(event: Event & { currentTarget: HTMLInputElement }): void {
    dispatch("rename", event.currentTarget.value);
    // An unusable name is refused; show the one still in effect.
    event.currentTarget.value = $fileName;
}

function handleNameKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    if (event.key === "Enter") {
        event.currentTarget.blur();
    } else if (event.key === "Escape") {
        event.currentTarget.value = $fileName;
        event.currentTarget.blur();
    }
}

$: savedTime =
    $lastSaved !== null
        ? new Date($lastSaved).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";
$: saveState = $isDirty ? "Unsaved changes" : savedTime ? `Saved ${savedTime}` : "";
$: issues = `${$lintSummary.total} ${$lintSummary.total === 1 ? "issue" : "issues"}`;
</script>

<header class="header on-frame">
	<div class="document">
		<button
			class="frame-btn"
			aria-label="Documents and outline"
			aria-expanded={$showSidebar}
			on:click={() => showSidebar.update((v) => !v)}
			use:tooltip={{ label: "Documents and outline", shortcut: "Ctrl+\\" }}
		>
			<Icon name="documents" />
		</button>
		<div class="brand">
			<Logo stitched={!$isDirty} />
			<h1 class="brand-name">MdLoom</h1>
		</div>
		<div class="name-field">
			<!-- The hidden copy gives the field the width of its text. -->
			<span class="name-size" aria-hidden="true">{$fileName}</span>
			<input
				class="name"
				type="text"
				aria-label="File name"
				spellcheck="false"
				autocomplete="off"
				value={$fileName}
				on:focus={(e) => e.currentTarget.select()}
				on:change={commitName}
				on:keydown={handleNameKeydown}
			/>
		</div>
		<span class="save-state" class:dirty={$isDirty}>{saveState}</span>
	</div>

	<div class="tools-row">
		<div class="tools">
			<button
				class="frame-btn"
				aria-label="Search and replace"
				aria-expanded={$showSearchReplace}
				on:click={() => dispatch("toggleSearch")}
				use:tooltip={{ label: "Find and replace", shortcut: "Ctrl+H" }}
			>
				<Icon name="search" />
			</button>
			<button
				class="frame-btn"
				aria-label="Edit frontmatter"
				aria-expanded={$showFrontmatterEditor}
				on:click={() => showFrontmatterEditor.update((v) => !v)}
				use:tooltip={{ label: "Frontmatter" }}
			>
				<Icon name="frontmatter" />
			</button>
			<button
				class="frame-btn"
				aria-label="Lint results, {issues}"
				aria-expanded={$showLintPanel}
				on:click={() => showLintPanel.update((v) => !v)}
				use:tooltip={{ label: `Checks: ${issues}` }}
			>
				<Icon name="checks" />
				{#if $lintSummary.total > 0}
					<span class="count" class:errors={$lintSummary.errors > 0}>{$lintSummary.total}</span>
				{/if}
			</button>
		</div>

		<div class="views" role="toolbar" aria-label="View" use:roving>
			{#each VIEW_MODES as view (view.mode)}
				<button
					class="frame-btn"
					aria-label="{view.name}, {view.label}"
					aria-pressed={$viewMode === view.mode}
					on:click={() => viewMode.set(view.mode)}
					use:tooltip={{ label: `${view.name}: ${view.label}` }}
				>
					<Icon name={view.icon} />
					<span class="view-word">{view.name}</span>
				</button>
			{/each}
		</div>

		<div class="app-tools">
			<button
				class="frame-btn"
				aria-label="All commands"
				on:click={() => showCommandPalette.set(true)}
				use:tooltip={{ label: "All commands", shortcut: "F1" }}
			>
				<Icon name="command" />
			</button>
			<ThemeToggle />
			<button
				class="frame-btn"
				aria-label="Open settings"
				on:click={() => showSettingsPanel.set(true)}
				use:tooltip={{ label: "Settings" }}
			>
				<Icon name="settings" />
			</button>
		</div>
	</div>

	<div class="files">
		<button class="frame-btn" on:click={() => dispatch("newDocument")} aria-label="New document" use:tooltip={{ label: "New document" }}>
			<Icon name="new" />
		</button>
		<button class="frame-btn" on:click={() => dispatch("openFile")} aria-label="Open file" use:tooltip={{ label: "Open file", shortcut: "Ctrl+O" }}>
			<Icon name="open" />
		</button>
		<button class="frame-btn" on:click={() => dispatch("saveFile")} aria-label="Save file" use:tooltip={{ label: "Save in this browser", shortcut: "Ctrl+S" }}>
			<Icon name={justSaved ? "check" : "save"} />
		</button>
		<button class="frame-btn frame-btn-main" on:click={() => showExportModal.set(true)} aria-label="Export document">
			<Icon name="export" />
			<span class="export-word">Export</span>
		</button>
	</div>
</header>

<style>
	.header {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-2) var(--space-3);
		flex-shrink: 0;
	}

	.document {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex: 1;
		min-width: 0;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex-shrink: 0;
	}

	.brand-name {
		font-size: var(--text-lg);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1;
	}

	.name-field {
		position: relative;
		min-width: 4rem;
		max-width: 20rem;
		margin-left: var(--space-3);
		font-size: var(--text-md);
		font-weight: 500;
	}

	.name-size {
		display: block;
		height: var(--control);
		padding: 0 var(--space-3);
		overflow: hidden;
		white-space: pre;
		visibility: hidden;
	}

	.name {
		position: absolute;
		inset: 0;
		width: 100%;
		padding: 0 var(--space-2);
		border: 1px solid transparent;
		border-bottom: 1px dashed var(--on-frame-soft);
		border-radius: var(--radius-small);
		background: transparent;
		color: var(--on-frame);
		text-overflow: ellipsis;
	}

	.name:hover {
		background: var(--frame-lift);
	}

	.name:focus {
		background: var(--sheet);
		color: var(--ink);
	}

	.save-state {
		color: var(--on-frame-soft);
		font-size: var(--text-xs);
		white-space: nowrap;
	}

	.save-state.dirty {
		color: var(--highlight);
	}

	.files,
	.tools,
	.views,
	.app-tools {
		display: flex;
		align-items: center;
		gap: 2px;
		flex-shrink: 0;
	}

	/* On wide screens the second-row group joins the header row as plain flex items. */
	.tools-row {
		display: contents;
	}

	.views {
		padding: 2px;
		border-radius: calc(var(--radius-control) + 2px);
		background: var(--frame-deep);
	}

	.frame-btn-main {
		margin-left: var(--space-1);
	}

	.count {
		min-width: 1.125rem;
		padding: 0.125rem 0.25rem;
		border-radius: var(--radius-round);
		background: var(--highlight);
		color: var(--on-highlight);
		font-size: var(--text-xs);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		text-align: center;
	}

	.count.errors {
		background: var(--danger-wash);
		color: var(--danger);
	}

	/* Words give way to icons before the file name does. */
	@media (max-width: 1180px) {
		.header {
			gap: var(--space-2);
		}

		.view-word,
		.export-word {
			display: none;
		}

		.frame-btn-main {
			padding: 0 var(--space-2);
		}
	}

	@media (max-width: 900px) {
		.header {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas:
				"document files"
				"groups groups";
			gap: var(--space-1) var(--space-2);
			padding: var(--space-2);
		}

		.document {
			grid-area: document;
		}

		/* The file actions stay beside the name instead of covering it. */
		.files {
			grid-area: files;
		}

		.tools-row {
			display: flex;
			grid-area: groups;
			align-items: center;
			gap: 2px;
			min-width: 0;
		}

		.brand-name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.name-field {
			flex: 0 1 auto;
			margin-left: 0;
		}

		.views {
			margin-right: auto;
		}
	}

	@media (max-width: 480px) {
		/* The half-sewn X in the mark and the status bar still say "unsaved". */
		.save-state {
			display: none;
		}

		.brand {
			display: none;
		}

		.document {
			flex-basis: 40%;
		}
	}

	/* Nine buttons share the second row; narrower ones, and a count that overlaps its
	   icon instead of widening it, keep them there. */
	@media (max-width: 400px) {
		.header {
			column-gap: var(--space-1);
		}

		.header :global(.frame-btn) {
			min-width: 2.125rem;
			padding: 0 var(--space-1);
		}

		.count {
			position: absolute;
			top: 0;
			right: 0;
		}
	}

	@media (max-width: 359px) {
		.header :global(.frame-btn) {
			min-width: 1.875rem;
			gap: 0;
		}
	}
</style>
