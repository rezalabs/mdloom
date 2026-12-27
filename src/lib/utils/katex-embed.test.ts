import { afterEach, describe, expect, it, vi } from "vitest";
import { buildKatexCssForExport, embedKatexFonts, loadFontAsDataUrl } from "./katex-embed";

/** Every font family KaTeX's stylesheet declares, which the exporter must embed. */
const KATEX_FONT_FILES = [
    "KaTeX_AMS-Regular.woff2",
    "KaTeX_Caligraphic-Bold.woff2",
    "KaTeX_Caligraphic-Regular.woff2",
    "KaTeX_Fraktur-Bold.woff2",
    "KaTeX_Fraktur-Regular.woff2",
    "KaTeX_Main-Bold.woff2",
    "KaTeX_Main-BoldItalic.woff2",
    "KaTeX_Main-Italic.woff2",
    "KaTeX_Main-Regular.woff2",
    "KaTeX_Math-BoldItalic.woff2",
    "KaTeX_Math-Italic.woff2",
    "KaTeX_SansSerif-Bold.woff2",
    "KaTeX_SansSerif-Italic.woff2",
    "KaTeX_SansSerif-Regular.woff2",
    "KaTeX_Script-Regular.woff2",
    "KaTeX_Size1-Regular.woff2",
    "KaTeX_Size2-Regular.woff2",
    "KaTeX_Size3-Regular.woff2",
    "KaTeX_Size4-Regular.woff2",
    "KaTeX_Typewriter-Regular.woff2",
];

/** KaTeX-style stylesheet declaring each woff2 source plus the woff and ttf fallbacks. */
const KATEX_STYLESHEET = `${KATEX_FONT_FILES.map((file) => {
    const stem = file.replace(".woff2", "");
    return `@font-face{font-family:X;src:url(fonts/${file}) format("woff2"),url(fonts/${stem}.woff) format("woff"),url(fonts/${stem}.ttf) format("truetype")}`;
}).join("")}.katex{display:inline-block}`;

describe("embedKatexFonts", () => {
    const fonts = { "KaTeX_Main-Regular.woff2": "data:font/woff2;base64,TEST" };

    it("replaces woff2 sources with embedded data URLs and drops woff/ttf fallbacks", () => {
        const css =
            '@font-face{font-family:KaTeX_Main;src:url(fonts/KaTeX_Main-Regular.woff2) format("woff2"),url(fonts/KaTeX_Main-Regular.woff) format("woff"),url(fonts/KaTeX_Main-Regular.ttf) format("truetype")}';

        expect(embedKatexFonts(css, fonts)).toBe(
            '@font-face{font-family:KaTeX_Main;src:url(data:font/woff2;base64,TEST) format("woff2")}',
        );
    });

    it("handles src blocks terminated by a semicolon", () => {
        const css = 'src:url(fonts/KaTeX_Main-Regular.woff2) format("woff2");font-display:block';

        expect(embedKatexFonts(css, fonts)).toBe(
            'src:url(data:font/woff2;base64,TEST) format("woff2");font-display:block',
        );
    });

    it("leaves blocks without a known font untouched", () => {
        const css = 'src:url(fonts/Unknown.woff2) format("woff2")}';

        expect(embedKatexFonts(css, fonts)).toBe(css);
    });

    it("preserves non-font CSS", () => {
        const css = ".katex{font:normal 1.21em KaTeX_Main}";

        expect(embedKatexFonts(css, fonts)).toBe(css);
    });
});

describe("loadFontAsDataUrl", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("returns an already inlined data URL without a network request", async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
        const inlined = "data:font/woff2;base64,d09GMg==";

        await expect(loadFontAsDataUrl("KaTeX_Size3-Regular.woff2", inlined)).resolves.toBe(
            inlined,
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("fetches and encodes a font served from a URL", async () => {
        const fetchMock = vi.fn(async () => new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32])));
        vi.stubGlobal("fetch", fetchMock);

        await expect(loadFontAsDataUrl("KaTeX_Main-Regular.woff2", "/fonts/a.woff2")).resolves.toBe(
            `data:font/woff2;base64,${btoa("wOF2")}`,
        );
        expect(fetchMock).toHaveBeenCalledWith("/fonts/a.woff2");
    });
});

describe("buildKatexCssForExport", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    /** Serves a small binary body for every font request. */
    function stubFontFetch(): ReturnType<typeof vi.fn> {
        const fetchMock = vi.fn(async () => new Response(new Uint8Array([0x77, 0x4f, 0x46, 0x32])));
        vi.stubGlobal("fetch", fetchMock);
        return fetchMock;
    }

    it("substitutes every declared font with an embedded data URL", async () => {
        const fetchMock = stubFontFetch();

        const css = await buildKatexCssForExport(KATEX_STYLESHEET);

        expect(fetchMock).toHaveBeenCalledTimes(KATEX_FONT_FILES.length);
        expect(css).not.toContain("url(fonts/");
        expect(css).not.toContain('format("woff")');
        expect(css).not.toContain('format("truetype")');
        expect((css.match(/data:font\/woff2;base64,/g) ?? []).length).toBe(KATEX_FONT_FILES.length);
        expect(css).toContain(".katex");
    });

    it("encodes font bytes as valid base64", async () => {
        stubFontFetch();

        const css = await buildKatexCssForExport(KATEX_STYLESHEET);
        const encoded = css.match(/base64,([A-Za-z0-9+/=]+)/)?.[1] ?? "";

        expect(encoded).toBe(btoa("wOF2"));
    });

    it("reports the failing font when a request fails", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response("missing", { status: 404 })),
        );

        await expect(buildKatexCssForExport(KATEX_STYLESHEET)).rejects.toThrow(/HTTP 404/);
    });
});
