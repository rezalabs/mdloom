<script lang="ts">
/** The stitch is finished when the document is: unsaved work leaves the X half sewn. */
export let stitched = true;
</script>

<svg class="logo" class:stitched viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	<rect class="cloth" width="32" height="32" rx="7" />
	<path class="letter" d="M6 23V9l6 8 6-8v14" pathLength="1" />
	<path class="stitch" d="M22 16l5 5" pathLength="1" />
	<path class="stitch second" d="M27 16l-5 5" pathLength="1" />
</svg>

<style>
	.logo {
		display: block;
		flex-shrink: 0;
		width: 2rem;
		height: 2rem;
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2.75;
	}

	.cloth {
		fill: var(--on-frame);
	}

	.letter {
		stroke: var(--frame);
	}

	.stitch {
		stroke: var(--accent);
		stroke-dasharray: 1;
		stroke-dashoffset: 0;
		transition: stroke-dashoffset var(--glide) var(--ease-pull);
	}

	.second {
		stroke-dashoffset: 1;
		visibility: hidden;
	}

	.stitched .second {
		stroke-dashoffset: 0;
		visibility: visible;
	}
</style>
