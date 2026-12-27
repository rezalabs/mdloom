const MAC_SYMBOLS: Record<string, string> = { Ctrl: "⌘", Shift: "⇧", Alt: "⌥" };

/** Reports whether shortcuts should be written the way macOS and iPadOS write them. */
export function usesCommandKey(platform: string): boolean {
    return /mac|iphone|ipad/i.test(platform);
}

/** Writes a "Ctrl+Shift+K" shortcut the way the reader's own keyboard labels it. */
export function formatShortcut(shortcut: string, mac: boolean): string {
    if (!mac) return shortcut;
    return shortcut
        .split("+")
        .map((key) => MAC_SYMBOLS[key] ?? key)
        .join("");
}
