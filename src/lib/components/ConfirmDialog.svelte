<script lang="ts">
import Dialog from "#lib/components/Dialog.svelte";
import { confirmRequest } from "#lib/stores/confirm.js";
</script>

<Dialog
	open={$confirmRequest !== null}
	title={$confirmRequest?.title ?? "Confirm"}
	on:close={() => $confirmRequest?.settle(false)}
>
	{#if $confirmRequest}
		<p class="question">{$confirmRequest.body}</p>
		<div class="answers">
			<button class="btn" on:click={() => $confirmRequest?.settle(false)}>
				{$confirmRequest.cancelLabel}
			</button>
			<button class="btn btn-danger" on:click={() => $confirmRequest?.settle(true)}>
				{$confirmRequest.confirmLabel}
			</button>
		</div>
	{/if}
</Dialog>

<style>
	.question {
		padding: 0 var(--space-5);
		color: var(--ink-soft);
	}

	.answers {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-2);
		padding: var(--space-5);
	}
</style>
