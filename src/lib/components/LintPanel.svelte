<script lang="ts">
import { createEventDispatcher } from "svelte";
import Icon from "#lib/components/Icon.svelte";
import { content, lintDiagnostics, showLintPanel } from "#lib/stores/editor.js";
import { changeWithUndo } from "#lib/stores/notices.js";
import { settings } from "#lib/stores/settings.js";
import type { LintDiagnostic } from "#lib/types/index.js";
import { applyLintFix, fixAllLint, isFixable } from "#lib/utils/lint-fix.js";
import { lintMarkdown } from "#lib/utils/linter.js";

const dispatch = createEventDispatcher<{
    navigate: number;
}>();

const SEVERITY_NAMES = { error: "Error", warning: "Warning", info: "Note" } as const;

function fixOne(diagnostic: LintDiagnostic): void {
    changeWithUndo(applyLintFix($content, diagnostic), `Fixed line ${diagnostic.line}.`);
}

function fixAll(): void {
    const fixed = fixAllLint($content);
    const count = $lintDiagnostics.length - lintMarkdown(fixed).length;
    changeWithUndo(fixed, `Fixed ${count} ${count === 1 ? "issue" : "issues"}.`);
}

function close(): void {
    showLintPanel.set(false);
}

function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
        event.preventDefault();
        close();
    }
}

$: entries = $showLintPanel
    ? $lintDiagnostics.map((diagnostic) => ({
          diagnostic,
          fixable: isFixable(diagnostic, $content),
      }))
    : [];
$: fixableCount = entries.filter((entry) => entry.fixable).length;
</script>

{#if $showLintPanel}
	<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
	<section class="panel on-paper lint" aria-label="Lint diagnostics" on:keydown={handleKeydown}>
		<div class="panel-head">
			<h2 class="panel-title">Checks</h2>
			{#if fixableCount > 0}
				<button class="btn btn-main" on:click={fixAll}>
					<Icon name="fix" />
					Fix {fixableCount} automatically
				</button>
			{/if}
			<button class="icon-btn" on:click={close} aria-label="Close checks">
				<Icon name="close" />
			</button>
		</div>

		{#if !$settings.lintEnabled}
			<p class="empty">
				Checks are switched off.
				<button class="btn" on:click={() => settings.update((s) => ({ ...s, lintEnabled: true }))}>
					Turn them on
				</button>
			</p>
		{:else if entries.length === 0}
			<p class="empty clean"><Icon name="check" /> No issues found. Not a loose thread.</p>
		{:else}
			<ul class="list">
				{#each entries as { diagnostic, fixable } (diagnostic.line + ":" + diagnostic.ruleId + ":" + diagnostic.message)}
					<li class="item">
						<button class="go" on:click={() => dispatch("navigate", diagnostic.line)}>
							<span class="severity {diagnostic.severity}">
								<Icon name={diagnostic.severity} />
								<span class="visually-hidden">{SEVERITY_NAMES[diagnostic.severity]},</span>
							</span>
							<span class="line">Line {diagnostic.line}</span>
							<span class="message">{diagnostic.message}</span>
							<span class="rule">{diagnostic.ruleId}</span>
						</button>
						{#if fixable}
							<button class="btn fix" on:click={() => fixOne(diagnostic)} aria-label="Fix line {diagnostic.line}: {diagnostic.message}">
								Fix
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.lint {
		display: flex;
		flex-direction: column;
		max-height: 34vh;
		margin: var(--space-2) var(--space-2) 0;
		order: 4;
	}

	.empty {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-3);
		padding: var(--space-3) var(--space-4) var(--space-5);
		color: var(--ink-soft);
	}

	.clean {
		color: var(--primary);
		font-weight: 600;
	}

	.list {
		list-style: none;
		padding: 0 var(--space-2) var(--space-2);
		overflow-y: auto;
	}

	.item {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		border-top: 1px solid var(--rule);
	}

	.go {
		display: grid;
		grid-template-columns: auto 4.5rem 1fr auto;
		align-items: center;
		gap: var(--space-2);
		flex: 1;
		min-width: 0;
		min-height: var(--control);
		padding: var(--space-1) var(--space-2);
		border-radius: var(--radius-small);
		font-size: var(--text-sm);
		text-align: left;
	}

	.go:hover {
		background: var(--primary-wash);
	}

	.go:focus-visible {
		outline-offset: -2px;
	}

	.severity.error { color: var(--danger); }
	.severity.warning { color: var(--warn-ink); }
	.severity.info { color: var(--ink-soft); }

	.line,
	.rule {
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}

	.message {
		overflow-wrap: anywhere;
	}

	.rule {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
	}

	.fix {
		min-height: 1.75rem;
	}

	@media (max-width: 700px) {
		.go {
			grid-template-columns: auto auto 1fr;
		}

		.rule {
			display: none;
		}
	}
</style>
