<script lang="ts">
import { createEventDispatcher, onDestroy } from "svelte";
import Dialog from "#lib/components/Dialog.svelte";
import Icon from "#lib/components/Icon.svelte";
import { content, fileName, showExportModal } from "#lib/stores/editor.js";
import { notify } from "#lib/stores/notices.js";
import {
    copyHtmlToClipboard,
    copyRichText,
    EXPORT_FORMATS,
    exportDocument,
    renderHtmlForExport,
} from "#lib/utils/export.js";

const dispatch = createEventDispatcher<{ print: undefined }>();

type CopyKind = "rich" | "html" | "markdown";

const COPIES: { kind: CopyKind; label: string; hint: string }[] = [
    { kind: "rich", label: "Copy as rich text", hint: "For email, Word, or Google Docs" },
    { kind: "html", label: "Copy HTML", hint: "The markup alone, without styles" },
    { kind: "markdown", label: "Copy Markdown", hint: "The source, exactly as written" },
];

const FORMAT_HINTS: Record<string, string> = {
    html: "One styled page that works offline",
    md: "The source file",
    txt: "Words only, no markup",
};

const RESULT_MS = 2400;

let exporting: string | null = null;
let result: { kind: CopyKind; ok: boolean } | null = null;
let resultTimer: ReturnType<typeof setTimeout> | null = null;

async function handleExport(formatId: string): Promise<void> {
    if (exporting) return;
    exporting = formatId;
    try {
        // Render fresh from the current content: the preview store may be stale
        // (debounced) or absent entirely in editor-only mode.
        let html = "";
        let katexCss = "";
        if (formatId === "html") {
            html = await renderHtmlForExport($content);
            // Lazy-loaded so the embedded fonts stay out of the initial bundle.
            // A font load failure must not block the export, so the document
            // falls back to the CDN stylesheet and the failure is reported.
            try {
                const { buildKatexCssForExport } = await import("#lib/utils/katex-embed.js");
                katexCss = await buildKatexCssForExport();
            } catch (error) {
                console.error("KaTeX font embedding failed; export falls back to the CDN stylesheet:", error);
            }
        }
        exportDocument(formatId, $content, html, $fileName, katexCss);
        const format = EXPORT_FORMATS.find((entry) => entry.id === formatId);
        notify(`Exported ${$fileName.replace(/\.\w+$/, "")}${format?.extension ?? ""}.`);
        showExportModal.set(false);
    } catch (error) {
        console.error("Export failed:", error);
        notify("The export didn't work. Copying the Markdown below still will.", { tone: "error" });
    } finally {
        exporting = null;
    }
}

async function handleCopy(kind: CopyKind): Promise<void> {
    if (resultTimer) clearTimeout(resultTimer);
    try {
        if (kind === "markdown") {
            await navigator.clipboard.writeText($content);
        } else {
            const html = await renderHtmlForExport($content);
            await (kind === "rich" ? copyRichText(html, $content) : copyHtmlToClipboard(html));
        }
        result = { kind, ok: true };
    } catch (_error) {
        result = { kind, ok: false };
    }
    resultTimer = setTimeout(() => (result = null), RESULT_MS);
}

function close(): void {
    showExportModal.set(false);
}

function handlePrint(): void {
    close();
    dispatch("print");
}

onDestroy(() => {
    if (resultTimer) clearTimeout(resultTimer);
});
</script>

<Dialog open={$showExportModal} title="Export document" on:close={close}>
	<div class="body">
		<h3 class="group">Download</h3>
		<ul class="options">
			{#each EXPORT_FORMATS as format (format.id)}
				<li>
					<button class="option" disabled={exporting !== null} aria-busy={exporting === format.id} on:click={() => handleExport(format.id)}>
						<span class="label">{exporting === format.id ? "Preparing..." : format.label}</span>
						<span class="hint">{FORMAT_HINTS[format.id]}</span>
					</button>
				</li>
			{/each}
			<li>
				<button class="option" on:click={handlePrint}>
					<span class="label">Print or save as PDF</span>
					<span class="hint">Opens your browser's print window</span>
				</button>
			</li>
		</ul>

		<h3 class="group">Copy</h3>
		<ul class="options">
			{#each COPIES as copy (copy.kind)}
				<li>
					<button class="option" on:click={() => handleCopy(copy.kind)}>
						<span class="label">{copy.label}</span>
						{#if result?.kind === copy.kind}
							<span class="hint" class:done={result.ok} class:failed={!result.ok}>
								<Icon name={result.ok ? "check" : "error"} />
								{result.ok ? "Copied" : "Blocked by the browser. Try again"}
							</span>
						{:else}
							<span class="hint">{copy.hint}</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
		<p class="visually-hidden" role="status">
			{result ? (result.ok ? "Copied" : "Copy failed. Try again") : ""}
		</p>
	</div>
</Dialog>

<style>
	.body {
		padding: 0 var(--space-5) var(--space-5);
	}

	.group {
		margin: var(--space-3) 0 var(--space-1);
		color: var(--ink-soft);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.options {
		list-style: none;
		border-top: 1px solid var(--rule);
	}

	.options li {
		border-bottom: 1px solid var(--rule);
	}

	.option {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 var(--space-4);
		width: 100%;
		min-height: 2.75rem;
		padding: var(--space-2);
		border-radius: var(--radius-small);
		text-align: left;
		transition:
			background-color var(--snap) linear,
			padding var(--glide) var(--ease-pull);
	}

	.option:hover:not(:disabled) {
		padding-left: var(--space-4);
		background: var(--primary-wash);
	}

	.option:focus-visible {
		outline-offset: -2px;
	}

	.option:disabled {
		cursor: progress;
	}

	.label {
		font-weight: 700;
	}

	.hint {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}

	.done { color: var(--primary); font-weight: 600; }
	.failed { color: var(--danger); font-weight: 600; }
</style>
