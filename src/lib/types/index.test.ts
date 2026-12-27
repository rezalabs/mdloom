import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./index";

// The only runtime value in this module is DEFAULT_SETTINGS. TypeScript's
// structural checking of the constant below is the compile-time contract for
// the interfaces; this test pins the runtime defaults exactly.
describe("DEFAULT_SETTINGS", () => {
    it("matches the documented default configuration exactly", () => {
        expect(DEFAULT_SETTINGS).toEqual({
            fontSize: 15,
            tabSize: 2,
            lineWrapping: true,
            lineNumbers: true,
            highlightActiveLine: true,
            bracketMatching: true,
            autoSave: true,
            autoSaveInterval: 5000,
            spellCheck: false,
            lintEnabled: true,
            viewMode: "split",
            theme: "system",
            previewFontSize: 16,
            color: "forest",
            previewFont: "serif",
            reduceMotion: false,
            syncScroll: true,
            showWeave: true,
        });
    });
});
