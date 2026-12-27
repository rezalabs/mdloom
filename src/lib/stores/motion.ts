import { derived, writable } from "svelte/store";
import { settings } from "#lib/stores/settings.js";

const motionQuery =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

const systemReducesMotion = writable<boolean>(motionQuery?.matches ?? false);

motionQuery?.addEventListener("change", (event) => {
    systemReducesMotion.set(event.matches);
});

/** True when either the operating system or the app's own setting asks for less motion. */
export const reducedMotion = derived(
    [settings, systemReducesMotion],
    ([$settings, $system]) => $settings.reduceMotion || $system,
);
