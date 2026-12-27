<script lang="ts">
import { ICONS, type IconName } from "#lib/utils/icons.js";

export let name: IconName;
</script>

<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
	<path d={ICONS[name]} />
</svg>

<style>
	.icon {
		display: block;
		flex-shrink: 0;
		width: 1.25rem;
		height: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
