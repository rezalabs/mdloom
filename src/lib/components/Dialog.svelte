<script lang="ts">
import { createEventDispatcher, tick } from "svelte";
import Icon from "#lib/components/Icon.svelte";

export let open: boolean;
export let title: string;
/** Hides the heading bar, for dialogs whose first control already says what they are. */
export let bare = false;
export let wide = false;

const dispatch = createEventDispatcher<{ close: undefined }>();

let element: HTMLDialogElement;

// The native dialog traps focus, handles Escape, and hands focus back when it closes.
$: if (element) update(open);

async function update(shouldOpen: boolean): Promise<void> {
    // Opening waits for the contents, so there is something inside to receive focus.
    if (shouldOpen) await tick();
    if (open && !element.open) element.showModal();
    else if (!open && element.open) element.close();
}

function close(): void {
    dispatch("close");
}

function handleClick(event: MouseEvent): void {
    // The dialog has no padding, so a click on the element itself is a click on the backdrop.
    if (event.target === element) close();
}
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<dialog
	class="dialog on-paper"
	class:wide
	aria-label={title}
	bind:this={element}
	on:cancel|preventDefault={close}
	on:click={handleClick}
>
	{#if open}
		<div class="body">
			{#if !bare}
				<header class="head">
					<h2 class="title">{title}</h2>
					<button class="icon-btn" on:click={close} aria-label="Close {title.toLowerCase()}">
						<Icon name="close" />
					</button>
				</header>
			{/if}
			<slot />
		</div>
	{/if}
</dialog>

<style>
	.dialog {
		width: min(31rem, calc(100vw - 1.5rem));
		max-height: min(44rem, calc(100dvh - 1.5rem));
		margin: auto;
		border: 0;
		border-radius: var(--radius-sheet);
		box-shadow: var(--lift-high);
		overflow: hidden;
	}

	.dialog[open] {
		display: flex;
		animation: dialog-in var(--glide) var(--ease-pull);
	}

	.wide {
		width: min(40rem, calc(100vw - 1.5rem));
	}

	.dialog::backdrop {
		background: color-mix(in sRGB, var(--frame-deep) 65%, transparent);
	}

	.body {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.head {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-3) var(--space-3) var(--space-5);
		background: var(--paper);
	}

	.title {
		font-size: var(--text-lg);
		font-weight: 700;
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	@keyframes dialog-in {
		from {
			opacity: 0;
			transform: translateY(0.75rem) scale(0.98);
		}
	}
</style>
