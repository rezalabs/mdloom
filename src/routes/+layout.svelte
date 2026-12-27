<script lang="ts">
import { onMount, tick } from "svelte";
import { asset } from "$app/paths";
import { fileName, isDirty } from "#lib/stores/editor.js";
import { reducedMotion } from "#lib/stores/motion.js";
import { settings } from "#lib/stores/settings.js";
import { isDarkTheme, themeMode } from "#lib/stores/theme.js";
import { loadSettings } from "#lib/utils/storage.js";
// Fonts ship with the app: no request ever leaves for a font host, and they work offline.
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource-variable/jetbrains-mono/wght-italic.css";
import "@fontsource-variable/lora/index.css";
import "@fontsource-variable/lora/wght-italic.css";
import "@fontsource-variable/atkinson-hyperlegible-next/index.css";
import "@fontsource-variable/atkinson-hyperlegible-next/wght-italic.css";
import "katex/dist/katex.min.css";
import githubLightUrl from "highlight.js/styles/github.css?url";
import githubDarkUrl from "highlight.js/styles/github-dark.css?url";
import "../app.css";

/** False until saved settings are in place; until then the script in app.html is in charge. */
let ready = false;

onMount(() => {
    const loadedSettings = loadSettings();
    settings.set(loadedSettings);
    themeMode.set(loadedSettings.theme);
    ready = true;
});

/** Keeps the browser's own chrome in the color of the frame. */
function syncBrowserColor(): void {
    const frame = getComputedStyle(document.documentElement).getPropertyValue("--frame");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", frame);
}

$: if (ready) {
    const root = document.documentElement;
    // The CSS scheme is binary; resolve "system" to the effective theme.
    root.setAttribute("data-theme", $isDarkTheme ? "dark" : "light");
    root.setAttribute("data-color", $settings.color);
    root.setAttribute("data-motion", $reducedMotion ? "reduced" : "full");
    tick().then(syncBrowserColor);
}
</script>

<svelte:head>
	<title>{$fileName}{$isDirty ? " ●" : ""} - MdLoom</title>

	<!-- Search / Social -->
	<link rel="canonical" href="https://rezalabs.github.io/mdloom/" />
	<meta name="description" content="A browser-based markdown editor with live preview, syntax linting, and frontmatter support" />

	<!-- Open Graph -->
	<meta property="og:type" content="website" />
	<meta property="og:title" content="MdLoom" />
	<meta property="og:description" content="A browser-based markdown editor with live preview, syntax linting, frontmatter support, and export." />
	<meta property="og:url" content="https://rezalabs.github.io/mdloom/" />
	<meta property="og:image" content="https://rezalabs.github.io/mdloom/screenshot.png" />

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="MdLoom" />
	<meta name="twitter:description" content="A browser-based markdown editor with live preview, syntax linting, frontmatter support, and export." />
	<meta name="twitter:image" content="https://rezalabs.github.io/mdloom/screenshot.png" />

	<!-- Structured Data -->
	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "WebApplication",
			"name": "MdLoom",
			"url": "https://rezalabs.github.io/mdloom/",
			"description": "A browser-based markdown editor with live preview, syntax linting, and frontmatter support.",
			"applicationCategory": "Editor",
			"operatingSystem": "Any",
			"browserRequirements": "Requires JavaScript",
			"offers": {
				"@type": "Offer",
				"price": "0",
				"priceCurrency": "USD"
			},
			"author": {
				"@type": "Organization",
				"name": "RezaLabs",
				"url": "https://rezalabs.com"
			}
		}
	</script>

	<link rel="manifest" href={asset("manifest.webmanifest")} />

	<!-- Code highlighting, matched to the theme on screen and always light on paper -->
	<link rel="stylesheet" href={githubLightUrl} media={$isDarkTheme ? "print" : "all"} />
	<link rel="stylesheet" href={githubDarkUrl} media={$isDarkTheme ? "screen" : "not all"} />
</svelte:head>

<slot />
