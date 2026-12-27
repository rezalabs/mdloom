<script lang="ts">
import Dialog from "#lib/components/Dialog.svelte";
import { showShortcuts } from "#lib/stores/editor.js";
import type { Command } from "#lib/types/index.js";
import { formatShortcut, usesCommandKey } from "#lib/utils/keys.js";

export let commands: Command[];

/** Keys that belong to the editor itself rather than to a command. */
const EDITOR_KEYS: { label: string; shortcut: string }[] = [
    { label: "Select next match of the selection", shortcut: "Ctrl+D" },
    { label: "Go to line", shortcut: "Ctrl+Alt+G" },
    { label: "Move line up or down", shortcut: "Alt+↑ / ↓" },
    { label: "Indent, or outdent with Shift", shortcut: "Tab" },
    { label: "Leave the editor by keyboard", shortcut: "Esc, then Tab" },
];

let mac = false;
$: if ($showShortcuts) mac = usesCommandKey(navigator.platform);

$: groups = [
    ...Map.groupBy(
        commands.filter((command) => command.shortcut),
        (command) => command.group,
    ),
].map(([name, entries]) => ({
    name,
    entries: entries.map(({ label, shortcut = "" }) => ({ label, shortcut })),
}));
</script>

<Dialog
	open={$showShortcuts}
	title="Keyboard shortcuts"
	wide
	on:close={() => showShortcuts.set(false)}
>
	<div class="sheet">
		{#each [...groups, { name: "In the editor", entries: EDITOR_KEYS }] as group (group.name)}
			<section class="group">
				<h3 class="name">{group.name}</h3>
				<dl>
					{#each group.entries as entry (entry.label)}
						<div class="entry">
							<dt>{entry.label}</dt>
							<dd><kbd class="key">{formatShortcut(entry.shortcut, mac)}</kbd></dd>
						</div>
					{/each}
				</dl>
			</section>
		{/each}
		<p class="note">
			Many browsers keep {formatShortcut("Ctrl+1", mac)} to {formatShortcut("Ctrl+3", mac)} for
			switching tabs. {formatShortcut("Ctrl+Alt+1", mac)} to {formatShortcut("Ctrl+Alt+3", mac)}
			always work for headings.
		</p>
	</div>
</Dialog>

<style>
	.sheet {
		padding: 0 var(--space-5) var(--space-5);
		columns: 16rem 2;
		column-gap: var(--space-6);
	}

	.group {
		margin-bottom: var(--space-5);
		break-inside: avoid;
	}

	.name {
		padding-bottom: var(--space-1);
		border-bottom: 1px dashed var(--rule-strong);
		font-size: var(--text-md);
		font-weight: 700;
	}

	.entry {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-1) 0;
		font-size: var(--text-sm);
	}

	.note {
		color: var(--ink-soft);
		font-size: var(--text-sm);
		column-span: all;
	}
</style>
