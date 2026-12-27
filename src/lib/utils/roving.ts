import type { Action } from "svelte/action";

/** Which arrow keys move through a group. */
type Orientation = "horizontal" | "vertical";

/**
 * Makes a toolbar or tab list one stop in the Tab order, with arrow keys moving inside
 * it, so keyboard users are not walked through twenty buttons to reach the page.
 */
export const roving: Action<HTMLElement, Orientation | undefined> = (
    node,
    orientation = "horizontal",
) => {
    const forward = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
    const backward = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";

    const items = (): HTMLButtonElement[] =>
        [...node.querySelectorAll<HTMLButtonElement>("button")].filter((item) => !item.disabled);

    const setStop = (stop: HTMLButtonElement): void => {
        for (const item of node.querySelectorAll("button")) item.tabIndex = item === stop ? 0 : -1;
    };

    const onKeydown = (event: KeyboardEvent): void => {
        const list = items();
        const index = list.findIndex((item) => item === document.activeElement);
        if (index === -1) return;
        const target = {
            [forward]: list[(index + 1) % list.length],
            [backward]: list[(index - 1 + list.length) % list.length],
            Home: list[0],
            End: list[list.length - 1],
        }[event.key];
        if (!target) return;
        event.preventDefault();
        setStop(target);
        target.focus();
    };
    const onFocus = (event: FocusEvent): void => {
        if (event.target instanceof HTMLButtonElement) setStop(event.target);
    };
    /** Keeps the group reachable when its current stop becomes disabled or disappears. */
    const ensureStop = (): void => {
        const list = items();
        // Where exactly one is chosen (a tab, a view), Tab lands on that one.
        const isOn = (item: HTMLElement): boolean =>
            item.ariaSelected === "true" || item.ariaPressed === "true";
        const chosen = list.filter(isOn).length === 1 ? list.find(isOn) : undefined;
        if (list.length > 0 && !list.some((item) => item.tabIndex === 0)) {
            setStop(chosen ?? list[0]);
        }
    };

    for (const item of node.querySelectorAll("button")) item.tabIndex = -1;
    ensureStop();
    const observer = new MutationObserver(ensureStop);
    observer.observe(node, { subtree: true, childList: true, attributeFilter: ["disabled"] });
    node.addEventListener("keydown", onKeydown);
    node.addEventListener("focusin", onFocus);

    return {
        destroy(): void {
            observer.disconnect();
            node.removeEventListener("keydown", onKeydown);
            node.removeEventListener("focusin", onFocus);
        },
    };
};
