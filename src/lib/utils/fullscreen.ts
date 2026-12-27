import { isFullscreen } from "#lib/stores/editor.js";

/** Enters or leaves browser fullscreen. Refusals (unsupported, not permitted) change nothing. */
export async function toggleFullscreen(): Promise<void> {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch {
        // The state below reports whatever the browser actually did.
    }
    isFullscreen.set(document.fullscreenElement !== null);
}
