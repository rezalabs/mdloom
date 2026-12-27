<script lang="ts">
import { createEventDispatcher } from "svelte";
import Dialog from "#lib/components/Dialog.svelte";
import { showSettingsPanel } from "#lib/stores/editor.js";
import { settings } from "#lib/stores/settings.js";
import { themeMode } from "#lib/stores/theme.js";
import {
    COLORS,
    type EditorSettings,
    PREVIEW_FONTS,
    type PreviewFont,
    type ThemeMode,
} from "#lib/types/index.js";

const dispatch = createEventDispatcher<{ clearData: undefined }>();

type NumberKey = "fontSize" | "tabSize" | "previewFontSize" | "autoSaveInterval";
type SwitchKey = {
    [K in keyof EditorSettings]: EditorSettings[K] extends boolean ? K : never;
}[keyof EditorSettings];

const THEMES: { value: ThemeMode; label: string }[] = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "Match system" },
];

const FONT_LABELS: Record<PreviewFont, string> = {
    serif: "Serif",
    sans: "Sans serif",
    legible: "Extra legible",
};

const WRITING_SWITCHES: { key: SwitchKey; label: string }[] = [
    { key: "lineNumbers", label: "Line numbers" },
    { key: "lineWrapping", label: "Wrap long lines" },
    { key: "highlightActiveLine", label: "Highlight active line" },
    { key: "bracketMatching", label: "Match brackets" },
    { key: "spellCheck", label: "Spell check" },
    { key: "lintEnabled", label: "Check markdown as you write" },
];

function updateSetting<K extends keyof EditorSettings>(key: K, value: EditorSettings[K]): void {
    settings.update((s) => ({ ...s, [key]: value }));
}

/** Applies a typed number within its limits, and shows what was actually applied. */
function commitNumber(event: Event & { currentTarget: HTMLInputElement }, key: NumberKey, unit = 1): void {
    const field = event.currentTarget;
    const value = Number.parseInt(field.value, 10);
    if (!Number.isNaN(value)) {
        const clamped = Math.min(Number(field.max), Math.max(Number(field.min), value));
        updateSetting(key, clamped * unit);
    }
    field.value = String($settings[key] / unit);
}

function close(): void {
    showSettingsPanel.set(false);
}
</script>

<Dialog open={$showSettingsPanel} title="Settings" on:close={close}>
	<div class="body">
		<section class="group">
			<h3 class="group-title">Appearance</h3>
			<fieldset class="choice">
				<legend>Theme</legend>
				<div class="options">
					{#each THEMES as theme (theme.value)}
						<label class="option">
							<input class="visually-hidden" type="radio" name="theme" value={theme.value} checked={$themeMode === theme.value} on:change={() => themeMode.set(theme.value)} />
							<span class="pill">{theme.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			<fieldset class="choice">
				<legend>Color</legend>
				<div class="options">
					{#each COLORS as color (color)}
						<label class="option">
							<input class="visually-hidden" type="radio" name="color" value={color} checked={$settings.color === color} on:change={() => updateSetting("color", color)} />
							<span class="pill dye"><span class="dot {color}"></span>{color}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			<label class="row">
				<span>Show the document map</span>
				<input class="switch" type="checkbox" checked={$settings.showWeave} on:change={(e) => updateSetting("showWeave", e.currentTarget.checked)} />
			</label>
			<label class="row">
				<span>Reduce motion</span>
				<input class="switch" type="checkbox" checked={$settings.reduceMotion} on:change={(e) => updateSetting("reduceMotion", e.currentTarget.checked)} />
			</label>
		</section>

		<section class="group">
			<h3 class="group-title">Writing</h3>
			<label class="row">
				<span>Editor text size</span>
				<input class="field number" type="number" min="10" max="28" value={$settings.fontSize} on:change={(e) => commitNumber(e, "fontSize")} />
			</label>
			<label class="row">
				<span>Tab size</span>
				<input class="field number" type="number" min="1" max="8" value={$settings.tabSize} on:change={(e) => commitNumber(e, "tabSize")} />
			</label>
			{#each WRITING_SWITCHES as entry (entry.key)}
				<label class="row">
					<span>{entry.label}</span>
					<input class="switch" type="checkbox" checked={$settings[entry.key]} on:change={(e) => updateSetting(entry.key, e.currentTarget.checked)} />
				</label>
			{/each}
		</section>

		<section class="group">
			<h3 class="group-title">Preview</h3>
			<fieldset class="choice">
				<legend>Typeface</legend>
				<div class="options">
					{#each PREVIEW_FONTS as font (font)}
						<label class="option">
							<input class="visually-hidden" type="radio" name="preview-font" value={font} checked={$settings.previewFont === font} on:change={() => updateSetting("previewFont", font)} />
							<span class="pill sample-{font}">{FONT_LABELS[font]}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			<label class="row">
				<span>Preview text size</span>
				<input class="field number" type="number" min="12" max="24" value={$settings.previewFontSize} on:change={(e) => commitNumber(e, "previewFontSize")} />
			</label>
			<label class="row">
				<span>Scroll both panes together</span>
				<input class="switch" type="checkbox" checked={$settings.syncScroll} on:change={(e) => updateSetting("syncScroll", e.currentTarget.checked)} />
			</label>
		</section>

		<section class="group">
			<h3 class="group-title">Saving</h3>
			<label class="row">
				<span>Save automatically</span>
				<input class="switch" type="checkbox" checked={$settings.autoSave} on:change={(e) => updateSetting("autoSave", e.currentTarget.checked)} />
			</label>
			<label class="row">
				<span>Seconds between saves</span>
				<input class="field number" type="number" min="1" max="60" disabled={!$settings.autoSave} value={$settings.autoSaveInterval / 1000} on:change={(e) => commitNumber(e, "autoSaveInterval", 1000)} />
			</label>
			<p class="note">
				Documents and settings stay in this browser. Nothing is uploaded.
			</p>
			<button class="btn btn-danger clear" on:click={() => dispatch("clearData")}>
				Clear all saved data
			</button>
		</section>
	</div>
</Dialog>

<style>
	.body {
		padding: 0 var(--space-5) var(--space-5);
	}

	.group + .group {
		margin-top: var(--space-5);
	}

	.group-title {
		padding-bottom: var(--space-1);
		border-bottom: 1px dashed var(--rule-strong);
		font-size: var(--text-md);
		font-weight: 700;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		min-height: 2.75rem;
		border-bottom: 1px solid var(--rule);
		cursor: pointer;
	}

	.number {
		width: 4.5rem;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.choice {
		padding: 0 0 var(--space-3);
		border: 0;
		border-bottom: 1px solid var(--rule);
	}

	.choice legend {
		padding: var(--space-2) 0 0;
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	.option {
		position: relative;
		cursor: pointer;
	}

	.pill {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--control);
		padding: 0 var(--space-3);
		border: 1px solid var(--rule-strong);
		border-radius: var(--radius-control);
		background: var(--sheet);
		font-size: var(--text-sm);
		font-weight: 600;
		transition: background-color var(--snap) linear;
	}

	.pill:hover {
		background: var(--primary-wash);
	}

	.option input:checked + .pill {
		border-color: var(--primary);
		background: var(--primary);
		color: var(--on-primary);
	}

	.option input:focus-visible + .pill {
		outline: 2px dashed var(--focus);
		outline-offset: 2px;
	}

	.dye {
		text-transform: capitalize;
	}

	.dot {
		width: 1rem;
		height: 1rem;
		border: 2px solid var(--sheet);
		border-radius: 50%;
		box-shadow: 0 0 0 1px var(--rule-strong);
	}

	/* Fixed samples of each dye: they must not change with the color in use. */
	.forest { background: linear-gradient(135deg, #2d5016 50%, #d97756 50%); }
	.indigo { background: linear-gradient(135deg, #2b3a80 50%, #ffa552 50%); }
	.madder { background: linear-gradient(135deg, #842a33 50%, #2f9b8c 50%); }
	.heather { background: linear-gradient(135deg, #573d70 50%, #bfdc80 50%); }

	.sample-serif { font-family: var(--font-serif); }
	.sample-legible { font-family: var(--font-legible); }

	.note {
		padding: var(--space-3) 0;
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	.clear {
		width: 100%;
	}
</style>
