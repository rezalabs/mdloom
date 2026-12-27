<script lang="ts">
import { onDestroy, tick } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import { content, documentData, showFrontmatterEditor } from "#lib/stores/editor.js";
import { changeWithUndo } from "#lib/stores/notices.js";
import {
    formatFieldValue,
    isEditableFieldValue,
    removeFrontmatterField,
    setFrontmatterField,
} from "#lib/utils/frontmatter.js";

let newKey = "";
let newValue = "";
let keyField: HTMLInputElement;
let applyTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSource: string | null = null;
const FM_DEBOUNCE_MS = 300;

$: frontmatter = { ...$documentData.frontmatter };

function cancelPendingApply(): void {
    if (applyTimer) {
        clearTimeout(applyTimer);
        applyTimer = null;
    }
}

/** Applies the pending field edit instead of discarding it. */
function flushPendingApply(): void {
    cancelPendingApply();
    if (pendingSource !== null) {
        const source = pendingSource;
        pendingSource = null;
        content.set(source);
    }
}

function updateField(key: string, value: string): void {
    scheduleApply(setFrontmatterField(pendingSource ?? $content, key, value));
}

function removeField(key: string): void {
    flushPendingApply();
    changeWithUndo(removeFrontmatterField($content, key), `Removed "${key}".`);
}

function addField(): void {
    if (!newKey.trim()) return;
    flushPendingApply();
    content.set(setFrontmatterField($content, newKey.trim(), newValue));
    newKey = "";
    newValue = "";
    // Ready for the next field without reaching for the pointer.
    tick().then(() => keyField?.focus());
}

function scheduleApply(source: string): void {
    pendingSource = source;
    cancelPendingApply();
    applyTimer = setTimeout(flushPendingApply, FM_DEBOUNCE_MS);
}

function close(): void {
    flushPendingApply();
    showFrontmatterEditor.set(false);
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
        event.preventDefault();
        close();
    }
}

function handleAddKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") addField();
}

onDestroy(() => {
    flushPendingApply();
});
</script>

{#if $showFrontmatterEditor}
	<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
	<section class="panel on-paper" aria-label="Frontmatter editor" on:keydown={handleKeydown}>
		<div class="panel-head">
			<h2 class="panel-title">Frontmatter</h2>
			<button class="icon-btn" on:click={close} aria-label="Close frontmatter editor">
				<Icon name="close" />
			</button>
		</div>

		<div class="body">
			{#if $documentData.frontmatterError}
				<p class="error" role="alert">
					The YAML at the top of this document has a mistake, so its fields can't be edited
					here. Fix it in the editor and they'll come back.
				</p>
			{:else}
				{#if Object.keys(frontmatter).length === 0}
					<p class="empty">
						No fields yet. Site generators read these for titles, dates, and tags.
					</p>
				{:else}
					<div class="fields">
						{#each Object.entries(frontmatter) as [key, value] (key)}
							<div class="entry">
								<label class="key-name" for="fm-{key}">{key}</label>
								<input
									id="fm-{key}"
									class="field field-code"
									type="text"
									value={formatFieldValue(value)}
									disabled={!isEditableFieldValue(value)}
									title={isEditableFieldValue(value) ? undefined : "Nested values are read-only here. Edit them in the markdown source."}
									on:change={(e) => updateField(key, e.currentTarget.value)}
								/>
								<button class="icon-btn" aria-label="Remove {key}" on:click={() => removeField(key)}>
									<Icon name="trash" />
								</button>
							</div>
						{/each}
					</div>
				{/if}

				<div class="add">
					<input
						class="field field-code add-key"
						type="text"
						placeholder="Field name"
						aria-label="New frontmatter key"
						bind:this={keyField}
						bind:value={newKey}
						on:keydown={handleAddKeydown}
					/>
					<input
						class="field field-code"
						type="text"
						placeholder="Value"
						aria-label="New frontmatter value"
						bind:value={newValue}
						on:keydown={handleAddKeydown}
					/>
					<button class="btn btn-main" on:click={addField} disabled={!newKey.trim()}>
						Add field
					</button>
				</div>
			{/if}
		</div>
	</section>
{/if}

<style>
	.body {
		max-height: 38vh;
		padding: var(--space-1) var(--space-4) var(--space-4);
		overflow-y: auto;
	}

	.empty {
		margin-bottom: var(--space-3);
		color: var(--ink-soft);
	}

	.error {
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--danger);
		border-radius: var(--radius-control);
		background: var(--danger-wash);
		color: var(--danger);
	}

	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: var(--space-2) var(--space-5);
		margin-bottom: var(--space-4);
	}

	.entry {
		display: grid;
		grid-template-columns: minmax(4.5rem, 7rem) 1fr auto;
		align-items: center;
		gap: var(--space-2);
	}

	.key-name {
		color: var(--primary);
		font-size: var(--text-sm);
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.entry .icon-btn:hover {
		background: var(--danger-wash);
		color: var(--danger);
	}

	.add {
		display: flex;
		gap: var(--space-2);
		padding-top: var(--space-3);
		border-top: 1px dashed var(--rule-strong);
	}

	.add-key {
		flex: 0 0 30%;
	}

	.add .btn {
		flex-shrink: 0;
	}

	@media (max-width: 480px) {
		.add {
			flex-wrap: wrap;
		}

		.add .field {
			flex: 1 1 40%;
		}

		.add .btn {
			flex: 1 1 100%;
		}
	}
</style>
