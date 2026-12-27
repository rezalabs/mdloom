<script lang="ts">
import Icon from "#lib/components/Icon.svelte";
import {
    announcement,
    dismissNotice,
    holdNotice,
    type Notice,
    notices,
    releaseNotice,
} from "#lib/stores/notices.js";

function act(notice: Notice): void {
    dismissNotice(notice.id);
    notice.action?.run();
}
</script>

<!-- Both regions stay in the page: a live region added along with its text is often not read. -->
<div class="visually-hidden" role="status">{$announcement}</div>
<div class="notices" role="status">
	{#each $notices as notice (notice.id)}
		<!-- svelte-ignore a11y-no-static-element-interactions -->
		<div
			class="notice"
			class:error={notice.tone === "error"}
			on:pointerenter={() => holdNotice(notice.id)}
			on:pointerleave={() => releaseNotice(notice)}
			on:focusin={() => holdNotice(notice.id)}
			on:focusout={() => releaseNotice(notice)}
		>
			<p class="message">{notice.message}</p>
			{#if notice.action}
				<button class="action" on:click={() => act(notice)}>{notice.action.label}</button>
			{/if}
			<button
				class="dismiss"
				on:click={() => dismissNotice(notice.id)}
				aria-label="Dismiss message"
			>
				<Icon name="close" />
			</button>
		</div>
	{/each}
</div>

<style>
	.notices {
		position: fixed;
		inset: auto 0 3.25rem;
		z-index: var(--layer-notice);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-2);
		padding: 0 var(--space-3);
		pointer-events: none;
	}

	.notice {
		--focus: var(--on-highlight);

		display: flex;
		align-items: center;
		gap: var(--space-2);
		max-width: 34rem;
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-4);
		border-radius: var(--radius-control);
		background: var(--highlight);
		color: var(--on-highlight);
		box-shadow:
			inset 0 0 0 1px color-mix(in sRGB, var(--on-highlight) 25%, transparent),
			var(--lift-high);
		font-size: var(--text-sm);
		font-weight: 500;
		pointer-events: auto;
		animation: notice-in var(--glide) var(--ease-spring);
	}

	.error {
		--focus: var(--danger);

		background: var(--danger-wash);
		color: var(--danger);
		box-shadow:
			inset 0 0 0 2px var(--danger),
			var(--lift-high);
	}

	.message {
		padding: var(--space-1) var(--space-1) var(--space-1) 0;
		overflow-wrap: anywhere;
	}

	.action,
	.dismiss {
		flex-shrink: 0;
		min-height: var(--control);
		border-radius: var(--radius-small);
	}

	.action {
		padding: 0 var(--space-3);
		font-weight: 700;
		text-decoration: underline;
		text-decoration-style: dashed;
		text-underline-offset: 0.25em;
	}

	.dismiss {
		display: grid;
		place-items: center;
		width: var(--control);
	}

	.action:hover,
	.dismiss:hover {
		background: color-mix(in sRGB, currentColor 14%, transparent);
	}

	@keyframes notice-in {
		from {
			opacity: 0;
			transform: translateY(0.75rem);
		}
	}

	@media print {
		.notices {
			display: none;
		}
	}
</style>
