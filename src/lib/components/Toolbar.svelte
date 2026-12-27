<script lang="ts">
import { createEventDispatcher } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import { activeFormats, undoState, viewMode } from "#lib/stores/editor.js";
import type { ToolbarAction } from "#lib/types/index.js";
import { toIconName } from "#lib/utils/icons.js";
import { roving } from "#lib/utils/roving.js";
import { TOOLBAR_ACTIONS } from "#lib/utils/shortcuts.js";
import { tooltip } from "#lib/utils/tooltip.js";

const dispatch = createEventDispatcher<{
    action: ToolbarAction;
    undo: undefined;
    redo: undefined;
    focusMode: undefined;
}>();

const GROUPS = [
    ["heading-1", "heading-2", "heading-3"],
    ["bold", "italic", "strikethrough", "code-inline"],
    ["unordered-list", "ordered-list", "task-list"],
    ["link", "image", "math-inline", "math-block"],
    ["code-block", "blockquote", "horizontal-rule", "table"],
].map((ids) => TOOLBAR_ACTIONS.filter((action) => ids.includes(action.id)));

/** Actions the cursor can be "inside" of; the rest insert something and have no on state. */
const STATEFUL = new Set([
    ...["heading-1", "heading-2", "heading-3", "bold", "italic", "strikethrough"],
    ...["code-inline", "unordered-list", "ordered-list", "task-list", "blockquote"],
]);

// With no source on screen there is nothing to format.
$: reading = $viewMode === "preview";
</script>

<section class="bar on-frame" aria-label="Formatting">
	<div class="toolbar" role="toolbar" aria-label="Editor toolbar" use:roving>
		<div class="group">
			<button class="frame-btn" disabled={reading || !$undoState.canUndo} on:click={() => dispatch("undo")} aria-label="Undo" use:tooltip={{ label: "Undo", shortcut: "Ctrl+Z" }}>
				<Icon name="undo" />
			</button>
			<button class="frame-btn" disabled={reading || !$undoState.canRedo} on:click={() => dispatch("redo")} aria-label="Redo" use:tooltip={{ label: "Redo", shortcut: "Ctrl+Y" }}>
				<Icon name="redo" />
			</button>
		</div>
		{#each GROUPS as group}
			<div class="group">
				{#each group as action (action.id)}
					<button
						class="frame-btn"
						disabled={reading}
						aria-label={action.label}
						aria-pressed={STATEFUL.has(action.id) ? $activeFormats.has(action.id) : undefined}
						on:click={() => dispatch("action", action)}
						use:tooltip={{ label: action.label, shortcut: action.shortcut }}
					>
						<Icon name={toIconName(action.id)} />
					</button>
				{/each}
			</div>
		{/each}
	</div>
	<button class="frame-btn focus-btn" disabled={reading} on:click={() => dispatch("focusMode")} aria-label="Focus mode" use:tooltip={{ label: "Focus mode", shortcut: "Ctrl+Shift+F" }}>
		<Icon name="focus" />
	</button>
</section>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 0 var(--space-3) var(--space-2);
		flex-shrink: 0;
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		flex: 1;
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}

	.group {
		display: flex;
		gap: 2px;
		flex-shrink: 0;
	}

	/* The bar clips what it scrolls, so focus is drawn inside the buttons. */
	.toolbar .frame-btn:focus-visible {
		outline-offset: -3px;
	}

	.toolbar .frame-btn[aria-pressed="true"]:focus-visible {
		outline-color: var(--frame-deep);
	}

	/* Within reach of a thumb, right above the status bar. */
	@media (max-width: 900px) {
		.bar {
			order: 5;
			padding: var(--space-1) var(--space-2);
		}

		.toolbar {
			gap: var(--space-3);
			mask-image: linear-gradient(90deg, #000 calc(100% - 1.75rem), transparent);
			padding-right: 1.75rem;
		}
	}
</style>
