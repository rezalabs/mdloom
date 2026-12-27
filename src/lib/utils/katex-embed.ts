import katexCssRaw from "katex/dist/katex.min.css?raw";
import amsRegular from "katex/dist/fonts/KaTeX_AMS-Regular.woff2?url";
import caligraphicBold from "katex/dist/fonts/KaTeX_Caligraphic-Bold.woff2?url";
import caligraphicRegular from "katex/dist/fonts/KaTeX_Caligraphic-Regular.woff2?url";
import frakturBold from "katex/dist/fonts/KaTeX_Fraktur-Bold.woff2?url";
import frakturRegular from "katex/dist/fonts/KaTeX_Fraktur-Regular.woff2?url";
import mainBold from "katex/dist/fonts/KaTeX_Main-Bold.woff2?url";
import mainBoldItalic from "katex/dist/fonts/KaTeX_Main-BoldItalic.woff2?url";
import mainItalic from "katex/dist/fonts/KaTeX_Main-Italic.woff2?url";
import mainRegular from "katex/dist/fonts/KaTeX_Main-Regular.woff2?url";
import mathBoldItalic from "katex/dist/fonts/KaTeX_Math-BoldItalic.woff2?url";
import mathItalic from "katex/dist/fonts/KaTeX_Math-Italic.woff2?url";
import sansSerifBold from "katex/dist/fonts/KaTeX_SansSerif-Bold.woff2?url";
import sansSerifItalic from "katex/dist/fonts/KaTeX_SansSerif-Italic.woff2?url";
import sansSerifRegular from "katex/dist/fonts/KaTeX_SansSerif-Regular.woff2?url";
import scriptRegular from "katex/dist/fonts/KaTeX_Script-Regular.woff2?url";
import size1Regular from "katex/dist/fonts/KaTeX_Size1-Regular.woff2?url";
import size2Regular from "katex/dist/fonts/KaTeX_Size2-Regular.woff2?url";
import size3Regular from "katex/dist/fonts/KaTeX_Size3-Regular.woff2?url";
import size4Regular from "katex/dist/fonts/KaTeX_Size4-Regular.woff2?url";
import typewriterRegular from "katex/dist/fonts/KaTeX_Typewriter-Regular.woff2?url";

/** Font file name to build-time asset URL, for the fonts KaTeX's stylesheet declares. */
const WOFF2_FONT_URLS: Record<string, string> = {
    "KaTeX_AMS-Regular.woff2": amsRegular,
    "KaTeX_Caligraphic-Bold.woff2": caligraphicBold,
    "KaTeX_Caligraphic-Regular.woff2": caligraphicRegular,
    "KaTeX_Fraktur-Bold.woff2": frakturBold,
    "KaTeX_Fraktur-Regular.woff2": frakturRegular,
    "KaTeX_Main-Bold.woff2": mainBold,
    "KaTeX_Main-BoldItalic.woff2": mainBoldItalic,
    "KaTeX_Main-Italic.woff2": mainItalic,
    "KaTeX_Main-Regular.woff2": mainRegular,
    "KaTeX_Math-BoldItalic.woff2": mathBoldItalic,
    "KaTeX_Math-Italic.woff2": mathItalic,
    "KaTeX_SansSerif-Bold.woff2": sansSerifBold,
    "KaTeX_SansSerif-Italic.woff2": sansSerifItalic,
    "KaTeX_SansSerif-Regular.woff2": sansSerifRegular,
    "KaTeX_Script-Regular.woff2": scriptRegular,
    "KaTeX_Size1-Regular.woff2": size1Regular,
    "KaTeX_Size2-Regular.woff2": size2Regular,
    "KaTeX_Size3-Regular.woff2": size3Regular,
    "KaTeX_Size4-Regular.woff2": size4Regular,
    "KaTeX_Typewriter-Regular.woff2": typewriterRegular,
};

/** Size of the chunk converted per String.fromCharCode call, well under the argument limit. */
const BASE64_CHUNK_SIZE = 0x8000;

/** Encodes binary bytes as base64. */
function toBase64(bytes: Uint8Array): string {
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + BASE64_CHUNK_SIZE));
    }
    return btoa(binary);
}

/**
 * Rewrites KaTeX CSS font sources to embedded woff2 data URLs so exported HTML
 * renders math offline without contacting a CDN. The woff/ttf fallbacks are
 * dropped because every browser that renders KaTeX HTML supports woff2.
 * Blocks referencing an unknown font are left untouched.
 */
export function embedKatexFonts(css: string, fonts: Record<string, string>): string {
    return css.replace(/src:[^;}]+[;}]/g, (block) => {
        const match = block.match(/url\(fonts\/([^)]+\.woff2)\)\s*format\("woff2"\)/);
        if (!match) return block;
        const dataUrl = fonts[match[1]];
        if (!dataUrl) return block;
        const terminator = block.endsWith(";") ? ";" : "}";
        return `src:url(${dataUrl}) format("woff2")${terminator}`;
    });
}

/**
 * Builds the self-contained KaTeX stylesheet for an export by loading each font
 * the app already serves and embedding it. The fonts are same-origin build
 * assets, so this works offline once the app has loaded.
 * `css` is injectable so tests can supply the real stylesheet, whose build-time
 * `?raw` import is an asset concern verified in the browser.
 */
export async function buildKatexCssForExport(css: string = katexCssRaw): Promise<string> {
    const entries = await Promise.all(
        Object.entries(WOFF2_FONT_URLS).map(
            async ([name, url]) => [name, await loadFontAsDataUrl(name, url)] as const,
        ),
    );
    return embedKatexFonts(css, Object.fromEntries(entries));
}

/**
 * Resolves a font asset URL to a woff2 data URL. The build inlines assets under its
 * size limit as data URLs already, and the page's `connect-src 'self'` policy forbids
 * `fetch()` on them, so those are returned as they are.
 */
export async function loadFontAsDataUrl(name: string, url: string): Promise<string> {
    if (url.startsWith("data:")) return url;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to load KaTeX font ${name} (HTTP ${response.status})`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return `data:font/woff2;base64,${toBase64(bytes)}`;
}
