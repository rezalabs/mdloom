<script lang="ts">
import { get } from "svelte/store";
import Icon from "#lib/components/Icon.svelte";
import { isDarkTheme, themeMode } from "#lib/stores/theme.js";
import { tooltip } from "#lib/utils/tooltip.js";

function toggle(): void {
    // Switch to the explicit opposite of the resolved theme, leaving "system" mode.
    themeMode.set(get(isDarkTheme) ? "light" : "dark");
}

$: label = `Switch to ${$isDarkTheme ? "light" : "dark"} mode`;
</script>

<button class="frame-btn" on:click={toggle} aria-label={label} use:tooltip={{ label }}>
	<Icon name={$isDarkTheme ? "sun" : "moon"} />
</button>
