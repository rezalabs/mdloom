import type { Action } from "svelte/action";
import { formatShortcut, usesCommandKey } from "#lib/utils/keys.js";

export interface TooltipContent {
    label: string;
    shortcut?: string;
}

/** Long enough that crossing the toolbar stays quiet, short enough that pausing gets an answer. */
const SHOW_DELAY_MS = 350;
/** Keeps the tip clear of its target and the window's edge. */
const GAP_PX = 8;

let tip: HTMLDivElement | null = null;
let showTimer: ReturnType<typeof setTimeout> | undefined;

function hide(): void {
    clearTimeout(showTimer);
    tip?.remove();
    tip = null;
}

function show(target: HTMLElement, content: TooltipContent): void {
    hide();
    tip = document.createElement("div");
    tip.className = "tip";
    // The target already carries this text as its accessible name.
    tip.setAttribute("aria-hidden", "true");
    tip.append(content.label);
    if (content.shortcut) {
        const key = document.createElement("kbd");
        key.textContent = formatShortcut(content.shortcut, usesCommandKey(navigator.platform));
        tip.append(key);
    }
    // Inside an open dialog the tip must join it, or the dialog would cover it.
    (target.closest("dialog") ?? document.body).append(tip);

    const box = target.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    const below = box.bottom + GAP_PX + height <= window.innerHeight;
    const left = box.left + box.width / 2 - width / 2;
    tip.style.top = `${below ? box.bottom + GAP_PX : box.top - GAP_PX - height}px`;
    tip.style.left = `${Math.max(GAP_PX, Math.min(left, window.innerWidth - width - GAP_PX))}px`;
}

/** Shows a control's name and shortcut when the pointer rests on it or the keyboard reaches it. */
export const tooltip: Action<HTMLElement, TooltipContent> = (node, initial) => {
    let content = initial;

    const onEnter = (event: PointerEvent): void => {
        if (event.pointerType === "touch") return;
        clearTimeout(showTimer);
        showTimer = setTimeout(() => show(node, content), SHOW_DELAY_MS);
    };
    const onFocus = (): void => {
        if (node.matches(":focus-visible")) show(node, content);
    };
    const onKeydown = (event: KeyboardEvent): void => {
        if (event.key === "Escape") hide();
    };

    node.addEventListener("pointerenter", onEnter);
    node.addEventListener("pointerleave", hide);
    node.addEventListener("pointerdown", hide);
    node.addEventListener("focus", onFocus);
    node.addEventListener("blur", hide);
    node.addEventListener("keydown", onKeydown);

    return {
        update(next): void {
            content = next;
        },
        destroy(): void {
            hide();
            node.removeEventListener("pointerenter", onEnter);
            node.removeEventListener("pointerleave", hide);
            node.removeEventListener("pointerdown", hide);
            node.removeEventListener("focus", onFocus);
            node.removeEventListener("blur", hide);
            node.removeEventListener("keydown", onKeydown);
        },
    };
};
