<script lang="ts">
import { onDestroy, onMount, tick } from "svelte";
import { get } from "svelte/store";
import CommandPalette from "#lib/components/CommandPalette.svelte";
import ConfirmDialog from "#lib/components/ConfirmDialog.svelte";
import Editor from "#lib/components/Editor.svelte";
import ExportModal from "#lib/components/ExportModal.svelte";
import FrontmatterEditor from "#lib/components/FrontmatterEditor.svelte";
import Header from "#lib/components/Header.svelte";
import Icon from "#lib/components/Icon.svelte";
import LintPanel from "#lib/components/LintPanel.svelte";
import Notices from "#lib/components/Notices.svelte";
import Preview from "#lib/components/Preview.svelte";
import PrintSheet from "#lib/components/PrintSheet.svelte";
import SearchReplace from "#lib/components/SearchReplace.svelte";
import SettingsPanel from "#lib/components/SettingsPanel.svelte";
import ShortcutSheet from "#lib/components/ShortcutSheet.svelte";
import Sidebar from "#lib/components/Sidebar.svelte";
import StatusBar from "#lib/components/StatusBar.svelte";
import Toolbar from "#lib/components/Toolbar.svelte";
import Weave from "#lib/components/Weave.svelte";
import { askToConfirm } from "#lib/stores/confirm.js";
import {
    content,
    documentId,
    fileName,
    focusMode,
    isDirty,
    isFullscreen,
    lastSaved,
    outline,
    showCommandPalette,
    showExportModal,
    showFrontmatterEditor,
    showLintPanel,
    showSearchReplace,
    showSettingsPanel,
    showShortcuts,
    showSidebar,
    viewMode,
} from "#lib/stores/editor.js";
import {
    createDocumentId,
    deleteDocument,
    documents,
    emptyLibrary,
    fetchDocument,
    freeName,
    initLibrary,
    keepDocument,
    mirrorCurrent,
    refresh,
} from "#lib/stores/library.js";
import { announcement, notify } from "#lib/stores/notices.js";
import { settings } from "#lib/stores/settings.js";
import { isDarkTheme, themeMode } from "#lib/stores/theme.js";
import {
    type Command,
    DEFAULT_SETTINGS,
    type StoredDocument,
    type ViewMode,
} from "#lib/types/index.js";
import { DEFAULT_FILE_NAME, isUntitled, normalizeFileName } from "#lib/utils/document-names.js";
import { VALID_FILE_EXTENSIONS, validateFileToOpen } from "#lib/utils/file-validation.js";
import { toggleFullscreen } from "#lib/utils/fullscreen.js";
import { TOOLBAR_ACTIONS } from "#lib/utils/shortcuts.js";
import {
    isBlankDraft,
    STARTERS,
    type Starter,
    starterDraftName,
} from "#lib/utils/starters.js";
import {
    clearStorage,
    CONTENT_KEY,
    loadDocumentId,
    loadSettings,
    loadSplitRatio,
    saveContent,
    saveDocumentId,
    saveFileName,
    saveSettings,
    saveSplitRatio,
} from "#lib/utils/storage.js";
import { toggleTaskAtLine } from "#lib/utils/tasks.js";

/** Panes never shrink past the point where a line of text stops being readable. */
const MIN_RATIO = 20;
const MAX_RATIO = 80;
const EVEN_RATIO = 50;
const RATIO_STEP = 2;

/** How long the save button shows its checkmark. */
const SAVED_MARK_MS = 1500;

/** Must match the stacking breakpoint documented in app.css. */
const STACKED_QUERY = "(max-width: 900px)";

const SAVE_FAILED = "Couldn't save: this browser's storage is full or blocked. Export a copy to be safe.";

let editorComponent: Editor;
let previewComponent: Preview | undefined;
let searchPanel: SearchReplace;
let printSheet: PrintSheet;
let panes: HTMLElement;
let autoSaveTimer: ReturnType<typeof setInterval> | null = null;
let savedMarkTimer: ReturnType<typeof setTimeout> | null = null;
let isDragging = false;
let showDropTarget = false;
let splitRatio = EVEN_RATIO;
let stacked = false;
let justSaved = false;
/** Counts explicit saves; each one pulls a thread across the frame. */
let saves = 0;
let mounted = false;

/** The panels that take space from the page, in the order keepNewestPanel receives them. */
const PANELS = [showFrontmatterEditor, showSearchReplace, showLintPanel];
let openPanels = [false, false, false];

/** The pane being scrolled by hand. The other follows it and must not steer it back. */
let leader: "editor" | "preview" = "editor";
let editorTop = { line: 1, atEnd: false };

/* ---------- Saving ---------- */

/** Writes the open document where it survives a reload. Returns false when it could not. */
function persist(): boolean {
    // The id goes first and content last: other tabs react to the content write.
    const saved = [saveDocumentId($documentId), saveFileName($fileName), saveContent($content)];
    if (!saved.every(Boolean)) {
        notify(SAVE_FAILED, { tone: "error" });
        return false;
    }
    isDirty.set(false);
    lastSaved.set(Date.now());
    return true;
}

function handleSave(silent = false): void {
    saveSettings($settings);
    if (!persist()) return;
    mirrorCurrent();
    // Auto-save stays quiet; the header shows the saved state.
    if (silent) return;
    saves += 1;
    justSaved = true;
    announcement.set(`Saved at ${new Date().toLocaleTimeString()}`);
    if (savedMarkTimer) clearTimeout(savedMarkTimer);
    savedMarkTimer = setTimeout(() => (justSaved = false), SAVED_MARK_MS);
}

/* ---------- Documents ---------- */

type OpenDocument = Pick<StoredDocument, "id" | "name" | "content">;

/** Makes sure the open document is in the library, including anything typed while it was written. */
async function keepCurrent(): Promise<boolean> {
    let kept: boolean;
    let seen: string;
    do {
        seen = get(content);
        kept = await mirrorCurrent();
    } while (kept && get(content) !== seen);
    return kept;
}

function show(document: OpenDocument): void {
    documentId.set(document.id);
    fileName.set(document.name);
    content.set(document.content);
    editorComponent.setContent(document.content);
    leader = "editor";
    persist();
    mirrorCurrent();
}

/** Opens a document in place of the current one, which stays in the library. */
async function switchTo(document: OpenDocument): Promise<boolean> {
    const kept = await keepCurrent();
    if (!kept && $content.trim() !== "") {
        const replace = await askToConfirm({
            title: "Replace this document?",
            body: `This browser window can only keep one document, so opening another discards "${$fileName}". Export it first if you need it.`,
            confirmLabel: "Discard and continue",
            cancelLabel: "Keep writing",
        });
        if (!replace) return false;
    }
    show(document);
    return true;
}

async function createDocument(name: string, text: string): Promise<void> {
    const opened = await switchTo({ id: createDocumentId(), name, content: text });
    if (opened && $viewMode === "preview" && text === "") viewMode.set("split");
    await tick();
    editorComponent.focus();
}

async function handleNewDocument(): Promise<void> {
    if ($content.trim() === "" && isUntitled($fileName)) {
        editorComponent.focus();
        notify("This page is already blank.");
        return;
    }
    const previous = $fileName;
    await createDocument(freeName(), "");
    if ($documents.some((entry) => entry.name === previous)) {
        notify(`"${previous}" is safe in Documents.`);
    }
}

async function handleStart(starter: Starter): Promise<void> {
    const text = starter.build(new Date().toLocaleDateString("en-CA"));
    // A blank page takes the starter in place; anything else is kept beside it.
    if (isBlankDraft($content)) {
        const name = starterDraftName($fileName, freeName(starter.fileName));
        if (name !== $fileName) {
            fileName.set(name);
            saveFileName(name);
        }
        content.set(text);
        editorComponent.setContent(text);
        leader = "editor";
        persist();
        mirrorCurrent();
        await tick();
        editorComponent.focus();
        return;
    }
    await createDocument(freeName(starter.fileName), text);
}

async function openStored(id: string): Promise<void> {
    if (id === $documentId) return;
    const document = await fetchDocument(id);
    if (!document) {
        notify("That document couldn't be opened. It may have been deleted in another tab.", {
            tone: "error",
        });
        refresh().catch(() => {});
        return;
    }
    if ((await switchTo(document)) && stacked) showSidebar.set(false);
}

/** Reads a document from the library, or from the screen when it is the open one. */
async function readAny(id: string): Promise<StoredDocument | null> {
    if (id !== $documentId) return fetchDocument(id);
    return { id, name: $fileName, content: $content, updatedAt: Date.now() };
}

async function handleDuplicate(id: string): Promise<void> {
    const original = await readAny(id);
    if (!original) return;
    const name = freeName(original.name);
    const kept = await keepDocument({
        ...original,
        id: createDocumentId(),
        name,
        updatedAt: Date.now(),
    });
    if (kept) notify(`Duplicated as "${name}".`);
    else notify(SAVE_FAILED, { tone: "error" });
}

async function handleDelete(id: string): Promise<void> {
    const removed = await readAny(id);
    if (!removed) return;
    if (id === $documentId) {
        const [next] = $documents.filter((entry) => entry.id !== id);
        const document = next ? await fetchDocument(next.id) : null;
        show(document ?? { id: createDocumentId(), name: DEFAULT_FILE_NAME, content: "" });
    }
    await deleteDocument(id);
    notify(`Deleted "${removed.name}".`, {
        action: {
            label: "Undo",
            run: () => {
                keepDocument(removed);
            },
        },
    });
}

function handleRename(input: string): void {
    const name = normalizeFileName(input);
    if (!name) {
        notify("A document needs a name. Kept the old one.");
        return;
    }
    if (name === $fileName) return;
    fileName.set(name);
    saveDocumentId($documentId);
    saveFileName(name);
    mirrorCurrent();
    announcement.set(`Renamed to ${name}`);
}

async function handleClearData(): Promise<void> {
    const count = $documents.length;
    const what = count > 1 ? `all ${count} documents` : "your document";
    const confirmed = await askToConfirm({
        title: "Clear all saved data?",
        body: `This deletes ${what} from this browser and resets every setting. It can't be undone.`,
        confirmLabel: "Delete everything",
        cancelLabel: "Keep my data",
    });
    if (!confirmed) return;
    clearStorage();
    await emptyLibrary();
    documentId.set(createDocumentId());
    fileName.set(DEFAULT_FILE_NAME);
    content.set("");
    editorComponent.setContent("");
    isDirty.set(false);
    lastSaved.set(null);
    settings.set({ ...DEFAULT_SETTINGS });
    themeMode.set(DEFAULT_SETTINGS.theme);
    viewMode.set(DEFAULT_SETTINGS.viewMode);
    showSettingsPanel.set(false);
    notify("All saved data is gone.");
}

/* ---------- Files ---------- */

/** Opens the first acceptable file and files the rest in the library. */
async function openFiles(files: File[]): Promise<void> {
    const accepted: OpenDocument[] = [];
    for (const file of files) {
        const problem = validateFileToOpen(file.name, file.size, file.type);
        if (problem) {
            notify(problem, { tone: "error" });
            continue;
        }
        try {
            accepted.push({ id: createDocumentId(), name: file.name, content: await file.text() });
        } catch (_error) {
            notify(`Couldn't read "${file.name}". It may have been moved or damaged.`, {
                tone: "error",
            });
        }
    }

    const [first, ...rest] = accepted;
    if (!first) return;
    // Opening the same unchanged file twice should not leave two copies.
    const twin = $documents.find((entry) => entry.name === first.name);
    const existing = twin ? await readAny(twin.id) : null;
    if (existing?.content === first.content) await openStored(existing.id);
    else if (!(await switchTo(first))) return;

    let kept = 0;
    for (const document of rest) {
        if (await keepDocument({ ...document, updatedAt: Date.now() })) kept += 1;
    }
    if (rest.length > 0) {
        notify(`Opened "${first.name}" and added ${kept} more to Documents.`, {
            action: { label: "Show", run: () => showSidebar.set(true) },
        });
    }
}

function handleOpenFile(): void {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = VALID_FILE_EXTENSIONS.join(",");
    input.onchange = () => {
        openFiles([...(input.files ?? [])]);
    };
    input.click();
}

function carriesFiles(event: DragEvent): boolean {
    return event.dataTransfer?.types.includes("Files") ?? false;
}

// These listen on the way down, ahead of the editor, which has its own handling for dropped files.
function handleDragEnter(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    showDropTarget = true;
}

function handleDragLeave(event: DragEvent): void {
    // Only hide when leaving the window, not when crossing between elements inside it.
    if (!event.relatedTarget) showDropTarget = false;
}

function handleDragOver(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}

function handleDrop(event: DragEvent): void {
    showDropTarget = false;
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    openFiles([...(event.dataTransfer?.files ?? [])]);
}

/** Follows a relative link to another document in the library, by file name. */
function handleOpenLink(href: string): void {
    const path = href.split(/[?#]/)[0];
    let name = path.split("/").pop() ?? "";
    try {
        name = decodeURIComponent(name);
    } catch {
        // Not percent-encoded; use it as written.
    }
    const match = $documents.find((entry) => entry.name === name);
    if (match) openStored(match.id);
    else notify(`"${name || href}" isn't in Documents, so there is nothing to open here.`);
}

/* ---------- Moving around ---------- */

function navigateTo(line: number): void {
    if ($viewMode === "preview") {
        previewComponent?.alignToLine(line);
    } else {
        leader = "editor";
        editorComponent.scrollToLine(line);
    }
    if (stacked) showSidebar.set(false);
}

async function handleLintNavigate(line: number): Promise<void> {
    if ($viewMode === "preview") {
        viewMode.set("split");
        await tick();
    }
    leader = "editor";
    editorComponent.scrollToLine(line);
}

function handleMapNavigate(line: number): void {
    if ($viewMode === "preview") {
        previewComponent?.alignToLine(line);
        return;
    }
    leader = "editor";
    editorComponent.alignToLine(line);
}

function followEditor(): void {
    if ($settings.syncScroll && $viewMode === "split" && leader === "editor") {
        previewComponent?.alignToLine(editorTop.line, editorTop.atEnd);
    }
}

function handleEditorScroll(event: CustomEvent<{ line: number; atEnd: boolean }>): void {
    editorTop = event.detail;
    followEditor();
}

function handlePreviewScroll(event: CustomEvent<{ line: number; atEnd: boolean }>): void {
    if ($settings.syncScroll && $viewMode === "split" && leader === "preview") {
        editorComponent.alignToLine(event.detail.line, event.detail.atEnd);
    }
}

async function openSearch(): Promise<void> {
    const selected = editorComponent.getSelectedText();
    // Matches are shown in the source, so there has to be some on screen.
    if ($viewMode === "preview") viewMode.set("split");
    focusMode.set(false);
    showSearchReplace.set(true);
    await tick();
    searchPanel.begin(selected);
}

function toggleSearch(): void {
    if ($showSearchReplace) {
        showSearchReplace.set(false);
        editorComponent.focus();
    } else {
        openSearch();
    }
}

function handleToggleTask(line: number): void {
    const updated = toggleTaskAtLine($content, line);
    if (updated !== null) content.set(updated);
}

/* ---------- Layout ---------- */

function setRatio(ratio: number): void {
    splitRatio = Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}

function startResize(event: PointerEvent & { currentTarget: HTMLElement }): void {
    event.preventDefault();
    isDragging = true;
    event.currentTarget.setPointerCapture(event.pointerId);
}

function moveResize(event: PointerEvent): void {
    if (!isDragging) return;
    const box = panes.getBoundingClientRect();
    const share = stacked
        ? (event.clientY - box.top) / box.height
        : (event.clientX - box.left) / box.width;
    setRatio(share * 100);
}

function endResize(): void {
    if (!isDragging) return;
    isDragging = false;
    saveSplitRatio(splitRatio);
}

function resetRatio(): void {
    setRatio(EVEN_RATIO);
    saveSplitRatio(splitRatio);
}

function handleResizeKeydown(event: KeyboardEvent): void {
    const [shrink, grow] = stacked ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    const target = {
        [shrink]: splitRatio - RATIO_STEP,
        [grow]: splitRatio + RATIO_STEP,
        Home: MIN_RATIO,
        End: MAX_RATIO,
        Enter: EVEN_RATIO,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setRatio(target);
    saveSplitRatio(splitRatio);
}

async function enterFocusMode(): Promise<void> {
    if ($viewMode === "preview") return;
    focusMode.set(true);
    await tick();
    editorComponent.focus();
    announcement.set("Focus mode. Press Escape to leave.");
}

async function leaveFocusMode(): Promise<void> {
    focusMode.set(false);
    await tick();
    editorComponent.focus();
}

/* ---------- Keyboard ---------- */

const KEY_ACTIONS: Record<string, () => void> = {
    "mod+s": () => handleSave(),
    "mod+o": handleOpenFile,
    "mod+h": toggleSearch,
    "mod+f": openSearch,
    "mod+g": () => searchPanel.step("next"),
    "mod+shift+g": () => searchPanel.step("previous"),
    f3: () => searchPanel.step("next"),
    "shift+f3": () => searchPanel.step("previous"),
    "mod+p": () => printSheet.print(),
    "mod+shift+p": () => showCommandPalette.set(true),
    f1: () => showCommandPalette.set(true),
    "mod+\\": () => showSidebar.update((v) => !v),
    "mod+shift+f": () => ($focusMode ? leaveFocusMode() : enterFocusMode()),
    f11: toggleFullscreen,
};

/** Keys that only make sense while the search panel is open. */
const SEARCH_STEP_KEYS = new Set(["mod+g", "mod+shift+g", "f3", "shift+f3"]);

function handleKeydown(event: KeyboardEvent): void {
    // CodeMirror already handled the key (e.g. Mod-s save); do not repeat the effect.
    if (event.defaultPrevented) return;
    // An open dialog owns the keyboard.
    if (document.querySelector("dialog[open]")) return;
    if (event.key === "Escape" && $focusMode) {
        leaveFocusMode();
        return;
    }

    const combo = [
        (event.ctrlKey || event.metaKey) && "mod",
        event.shiftKey && "shift",
        event.altKey && "alt",
        event.key.toLowerCase(),
    ]
        .filter(Boolean)
        .join("+");
    if (SEARCH_STEP_KEYS.has(combo) && !$showSearchReplace) return;
    // Reading: the browser's own find is the one that searches the rendered page.
    if (combo === "mod+f" && $viewMode === "preview") return;
    const action = KEY_ACTIONS[combo];
    if (!action) return;
    event.preventDefault();
    action();
}

/* ---------- Commands ---------- */

function setView(mode: ViewMode): () => void {
    return () => viewMode.set(mode);
}

const BASE_COMMANDS: Command[] = [
    { id: "new", label: "New document", group: "Documents", icon: "new", run: handleNewDocument },
    { id: "open", label: "Open file", group: "Documents", icon: "open", shortcut: "Ctrl+O", run: handleOpenFile },
    { id: "save", label: "Save", group: "Documents", icon: "save", shortcut: "Ctrl+S", run: () => handleSave() },
    { id: "export", label: "Export or copy", group: "Documents", icon: "export", keywords: "download html markdown text rich clipboard", run: () => showExportModal.set(true) },
    { id: "print", label: "Print or save as PDF", group: "Documents", icon: "print", shortcut: "Ctrl+P", run: () => printSheet.print() },
    { id: "duplicate", label: "Duplicate this document", group: "Documents", icon: "copy", run: () => handleDuplicate($documentId) },
    { id: "delete", label: "Delete this document", group: "Documents", icon: "trash", keywords: "remove trash", run: () => handleDelete($documentId) },
    { id: "sidebar", label: "Show documents and outline", group: "View", icon: "documents", shortcut: "Ctrl+\\", keywords: "sidebar contents statistics", run: () => showSidebar.update((v) => !v) },
    { id: "view-editor", label: "Editor only", group: "View", icon: "view-editor", keywords: "write", run: setView("editor") },
    { id: "view-split", label: "Split view", group: "View", icon: "view-split", keywords: "both", run: setView("split") },
    { id: "view-preview", label: "Preview only", group: "View", icon: "view-preview", keywords: "read", run: setView("preview") },
    { id: "focus", label: "Focus mode", group: "View", icon: "focus", shortcut: "Ctrl+Shift+F", keywords: "zen distraction free", run: enterFocusMode },
    { id: "fullscreen", label: "Toggle fullscreen", group: "View", icon: "fullscreen", shortcut: "F11", run: toggleFullscreen },
    { id: "theme", label: "Switch between light and dark", group: "View", icon: "moon", keywords: "theme night", run: () => themeMode.set($isDarkTheme ? "light" : "dark") },
    { id: "search", label: "Find and replace", group: "Tools", icon: "search", shortcut: "Ctrl+H", run: openSearch },
    { id: "frontmatter", label: "Edit frontmatter", group: "Tools", icon: "frontmatter", keywords: "yaml metadata tags title", run: () => showFrontmatterEditor.set(true) },
    { id: "checks", label: "Show checks", group: "Tools", icon: "checks", keywords: "lint issues errors warnings fix", run: () => showLintPanel.set(true) },
    { id: "settings", label: "Settings", group: "Tools", icon: "settings", keywords: "preferences color font size", run: () => showSettingsPanel.set(true) },
    { id: "commands", label: "All commands", group: "Tools", icon: "command", shortcut: "F1", run: () => showCommandPalette.set(true) },
    { id: "shortcuts", label: "Keyboard shortcuts", group: "Tools", icon: "keyboard", keywords: "help keys", run: () => showShortcuts.set(true) },
];

const FORMAT_COMMANDS: Command[] = TOOLBAR_ACTIONS.map((action) => ({
    id: `format-${action.id}`,
    label: action.label,
    group: "Format",
    icon: action.id,
    shortcut: action.shortcut,
    run: () => editorComponent.applyToolbarAction(action),
}));

function starterCommand(starter: Starter, blank: boolean): Command {
    return {
        id: `start-${starter.id}`,
        label: blank
            ? `Apply ${starter.label} template to this draft`
            : `New document from ${starter.label}`,
        group: "Documents",
        icon: "new",
        keywords: `template starter ${starter.hint}`,
        run: () => handleStart(starter),
    };
}

const STATIC_COMMANDS = [...BASE_COMMANDS, ...FORMAT_COMMANDS];

$: paletteCommands = $showCommandPalette
    ? [
          ...STATIC_COMMANDS.filter((command) => command.id !== "commands"),
          ...STARTERS.map((starter) => starterCommand(starter, isBlankDraft($content))),
          ...$documents
              .filter((entry) => entry.id !== $documentId)
              .map((entry) => ({
                  id: `doc-${entry.id}`,
                  label: entry.name,
                  group: "Open document",
                  icon: "documents",
                  run: () => openStored(entry.id),
              })),
          ...$outline.map((heading) => ({
              id: `heading-${heading.id}`,
              label: heading.text,
              group: "Go to heading",
              icon: "heading-1",
              run: () => navigateTo(heading.line),
          })),
      ]
    : [];

/* ---------- Lifecycle ---------- */

function handleBeforeUnload(event: BeforeUnloadEvent): void {
    // Save rather than ask. Only a save that failed is worth stopping for.
    if ($isDirty && !persist()) {
        event.preventDefault();
        event.returnValue = "";
    }
}

/** Flushes unsaved work when the tab is hidden or closed so crashes lose nothing. */
function flushUnsaved(): void {
    if (get(isDirty)) handleSave(true);
}

function handleVisibilityChange(): void {
    if (document.visibilityState === "hidden") flushUnsaved();
}

function handleFullscreenChange(): void {
    isFullscreen.set(document.fullscreenElement !== null);
}

/** Keeps two tabs on the same document from silently overwriting each other. */
function handleStorage(event: StorageEvent): void {
    if (event.key !== CONTENT_KEY || event.newValue === null) return;
    refresh().catch(() => {});
    const theirs = event.newValue;
    if (loadDocumentId() !== $documentId || theirs === $content) return;
    const adopt = (): void => {
        content.set(theirs);
        tick().then(() => isDirty.set(false));
    };
    if (!$isDirty) {
        adopt();
        return;
    }
    notify("This document was also changed in another tab. Saving here keeps your version.", {
        tone: "error",
        action: { label: "Use the other", run: adopt },
    });
}

onMount(() => {
    // Content and file name are restored at store creation, before the editor
    // mounts, so a restored draft never passes through the change pipeline.
    viewMode.set(loadSettings().viewMode);
    splitRatio = loadSplitRatio() ?? EVEN_RATIO;
    if (!$documentId) documentId.set(createDocumentId());
    initLibrary();

    const query = window.matchMedia(STACKED_QUERY);
    const updateStacked = (): void => {
        stacked = query.matches;
    };
    updateStacked();
    query.addEventListener("change", updateStacked);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    // The pre-paint script in app.html chose the starting layout; the app owns it now.
    tick().then(() => document.documentElement.removeAttribute("data-start-view"));
    mounted = true;

    return () => {
        query.removeEventListener("change", updateStacked);
        document.removeEventListener("fullscreenchange", handleFullscreenChange);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
});

onDestroy(() => {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
    if (savedMarkTimer) clearTimeout(savedMarkTimer);
});

// Reactive auto-save: restarts timer when autoSave or interval setting changes.
// Uses get(isDirty) inside the callback to avoid tracking $isDirty as a reactive
// dependency, which would reset the timer on every dirty-state change.
$: autoSaveEvery = $settings.autoSave ? $settings.autoSaveInterval : 0;
$: if (mounted) {
    if (autoSaveTimer) clearInterval(autoSaveTimer);
    autoSaveTimer = autoSaveEvery > 0 ? setInterval(flushUnsaved, autoSaveEvery) : null;
}

// Sync themeMode store into settings when theme changes
$: if (mounted) {
    const currentTheme = $themeMode;
    settings.update((s) => {
        if (s.theme === currentTheme) return s;
        return { ...s, theme: currentTheme };
    });
}

// Sync viewMode store into settings when view mode changes
$: if (mounted) {
    const currentViewMode = $viewMode;
    settings.update((s) => {
        if (s.viewMode === currentViewMode) return s;
        return { ...s, viewMode: currentViewMode };
    });
}

/** On a small screen a second open panel would leave no room for the page itself. */
function keepNewestPanel(...open: boolean[]): void {
    const newest = open.findIndex((isOpen, index) => isOpen && !openPanels[index]);
    openPanels = open;
    if (!stacked || newest === -1) return;
    for (const [index, panel] of PANELS.entries()) {
        if (index !== newest) panel.set(false);
    }
}
$: keepNewestPanel($showFrontmatterEditor, $showSearchReplace, $showLintPanel);

$: showPreview = !$focusMode && $viewMode !== "editor";
$: showSource = $focusMode || $viewMode !== "preview";
$: isSplit = showPreview && showSource;
</script>

<svelte:window
	on:keydown={handleKeydown}
	on:beforeunload={handleBeforeUnload}
	on:pagehide={flushUnsaved}
	on:storage={handleStorage}
/>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
	class="app"
	class:focus={$focusMode}
	on:dragenter|capture={handleDragEnter}
	on:dragleave|capture={handleDragLeave}
	on:dragover|capture={handleDragOver}
	on:drop|capture={handleDrop}
>
	<button class="skip" on:click={() => editorComponent.focus()}>Skip to the editor</button>

	{#if !$focusMode}
		<Header
			{justSaved}
			on:newDocument={handleNewDocument}
			on:openFile={handleOpenFile}
			on:saveFile={() => handleSave()}
			on:rename={(e) => handleRename(e.detail)}
			on:toggleSearch={toggleSearch}
		/>
		<Toolbar
			on:action={(e) => editorComponent.applyToolbarAction(e.detail)}
			on:undo={() => editorComponent.undo()}
			on:redo={() => editorComponent.redo()}
			on:focusMode={enterFocusMode}
		/>
	{/if}

	<div class="save-track" aria-hidden="true">
		{#key saves}
			{#if saves > 0}<span class="save-thread"></span>{/if}
		{/key}
	</div>

	{#if !$focusMode}
		<FrontmatterEditor />
	{/if}
	<SearchReplace
		bind:this={searchPanel}
		getSelection={() => editorComponent.getSelection()}
		on:select={(e) => editorComponent.selectRanges(e.detail)}
		on:close={() => editorComponent.focus()}
	/>

	<main class="desk">
		{#if $showSidebar && !$focusMode}
			<button class="scrim" aria-label="Close sidebar" tabindex="-1" on:click={() => showSidebar.set(false)}></button>
			<div class="sidebar">
				<Sidebar
					on:navigate={(e) => navigateTo(e.detail)}
					on:openDocument={(e) => openStored(e.detail)}
					on:duplicateDocument={(e) => handleDuplicate(e.detail)}
					on:deleteDocument={(e) => handleDelete(e.detail)}
					on:newDocument={handleNewDocument}
				/>
			</div>
		{/if}

		<div class="panes" class:resizing={isDragging} bind:this={panes}>
			<!-- The editor stays mounted while hidden, so its undo history and cursor survive. -->
			<!-- svelte-ignore a11y-no-static-element-interactions -->
			<div
				class="write-side"
				class:alone={!showPreview}
				class:map-only={!showSource}
				style={isSplit ? `flex-basis: ${splitRatio}%` : undefined}
				on:pointerenter={() => (leader = "editor")}
				on:focusin={() => (leader = "editor")}
				on:touchstart|passive={() => (leader = "editor")}
			>
				<section id="editor-pane" class="sheet paper on-paper" aria-label="Markdown editor">
					<Editor bind:this={editorComponent} on:save={() => handleSave()} on:scroll={handleEditorScroll} />
				</section>
				{#if $settings.showWeave && !$focusMode}
					<Weave
						controls={showSource ? "editor-pane" : "preview-pane"}
						labelAfter={!showSource}
						on:navigate={(e) => handleMapNavigate(e.detail)}
					/>
				{/if}
			</div>

			{#if isSplit}
				<!-- svelte-ignore a11y-no-noninteractive-tabindex -->
				<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
				<div
					class="divider"
					on:pointerdown={startResize}
					on:pointermove={moveResize}
					on:pointerup={endResize}
					on:pointercancel={endResize}
					on:dblclick={resetRatio}
					on:keydown={handleResizeKeydown}
					role="separator"
					aria-orientation={stacked ? "horizontal" : "vertical"}
					aria-label="Resize editor and preview panes"
					aria-valuenow={Math.round(splitRatio)}
					aria-valuemin={MIN_RATIO}
					aria-valuemax={MAX_RATIO}
					tabindex="0"
				>
					<span class="grip" aria-hidden="true"></span>
				</div>
			{/if}

			{#if showPreview}
				<section
					id="preview-pane"
					class="preview-side sheet on-paper"
					aria-label="Markdown preview"
					on:pointerenter={() => (leader = "preview")}
					on:focusin={() => (leader = "preview")}
					on:touchstart|passive={() => (leader = "preview")}
				>
					<Preview
						bind:this={previewComponent}
						on:toggleTask={(e) => handleToggleTask(e.detail)}
						on:openLink={(e) => handleOpenLink(e.detail)}
						on:start={(e) => handleStart(e.detail)}
						on:scroll={handlePreviewScroll}
						on:rendered={followEditor}
					/>
				</section>
			{/if}
		</div>
	</main>

	{#if $focusMode}
		<button class="leave-focus btn" on:click={leaveFocusMode}>
			<Icon name="close" />
			Leave focus mode
		</button>
	{:else}
		<LintPanel on:navigate={(e) => handleLintNavigate(e.detail)} />
		<StatusBar />
	{/if}

	{#if showDropTarget}
		<div class="drop" role="status">
			<p class="drop-text">Drop to open</p>
			<p>Markdown or text files, up to 5 MB each</p>
		</div>
	{/if}

	<Notices />
	<ExportModal on:print={() => printSheet.print()} />
	<SettingsPanel on:clearData={handleClearData} />
	<CommandPalette commands={paletteCommands} />
	<ShortcutSheet commands={STATIC_COMMANDS} />
	<ConfirmDialog />
</div>
<PrintSheet bind:this={printSheet} />

<style>
	.app {
		display: flex;
		flex-direction: column;
		height: 100vh;
		height: 100dvh;
		overflow: hidden;
		background: var(--frame);
	}

	.skip {
		position: absolute;
		top: var(--space-2);
		left: var(--space-2);
		z-index: var(--layer-notice);
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-control);
		background: var(--highlight);
		color: var(--on-highlight);
		font-weight: 700;
	}

	.skip:not(:focus) {
		width: 1px;
		height: 1px;
		padding: 0;
		overflow: hidden;
		clip-path: inset(50%);
	}

	/* An explicit save pulls one thread across the frame. The track always takes its space. */
	.save-track {
		height: 3px;
		margin-top: -3px;
		flex-shrink: 0;
		overflow: hidden;
	}

	.save-thread {
		display: block;
		height: 100%;
		background: var(--highlight);
		transform: translateX(-100%);
		animation: pull-thread calc(var(--weave) * 1.4) var(--ease-pull);
	}

	@keyframes pull-thread {
		0% { transform: translateX(-100%); }
		60% { transform: translateX(0); opacity: 1; }
		100% { transform: translateX(0); opacity: 0; }
	}

	.desk {
		position: relative;
		display: flex;
		flex: 1;
		gap: var(--space-2);
		min-height: 0;
		padding: 0 var(--space-2);
	}

	.sidebar {
		flex: 0 0 clamp(16rem, 22vw, 19rem);
		min-height: 0;
		animation: slide-in var(--glide) var(--ease-pull);
	}

	@keyframes slide-in {
		from {
			opacity: 0;
			transform: translateX(-1rem);
		}
	}

	.scrim {
		display: none;
	}

	.panes {
		display: flex;
		flex: 1;
		min-width: 0;
	}

	.resizing {
		cursor: col-resize;
		user-select: none;
	}

	.write-side {
		display: flex;
		flex: 0 0 50%;
		gap: var(--space-3);
		min-width: 0;
		min-height: 0;
	}

	.write-side.alone {
		flex: 1;
	}

	.write-side.map-only {
		flex: 0 0 auto;
		margin-right: var(--space-3);
	}

	.map-only .paper {
		display: none;
	}

	.sheet {
		border-radius: var(--radius-sheet);
		overflow: hidden;
	}

	.paper {
		flex: 1;
		min-width: 0;
	}

	.preview-side {
		flex: 1;
		min-width: 0;
		min-height: 0;
		background: var(--sheet);
	}

	.divider {
		display: grid;
		place-items: center;
		flex: 0 0 var(--space-3);
		cursor: col-resize;
		touch-action: none;
		border-radius: var(--radius-small);

		--focus: var(--highlight);
	}

	.divider:focus-visible {
		outline-offset: -1px;
	}

	.grip {
		width: 5px;
		height: 3rem;
		border-radius: 50%;
		background: var(--on-frame-soft);
		transition:
			height var(--glide) var(--ease-spring),
			background-color var(--snap) linear;
	}

	.divider:hover .grip,
	.resizing .grip,
	.divider:focus-visible .grip {
		height: 5rem;
		background: var(--highlight);
	}

	/* Before the scripts load, show the view this reader left the app in. */
	:global([data-start-view="editor"]) .preview-side,
	:global([data-start-view="editor"]) .divider,
	:global([data-start-view="preview"]) .write-side,
	:global([data-start-view="preview"]) .divider {
		display: none;
	}

	:global([data-start-view="editor"]) .write-side {
		flex: 1;
	}

	.focus .desk {
		padding: var(--space-2);
	}

	.leave-focus {
		position: fixed;
		top: var(--space-4);
		right: var(--space-5);
		opacity: 0.75;
	}

	.leave-focus:hover,
	.leave-focus:focus-visible {
		opacity: 1;
	}

	.drop {
		position: fixed;
		inset: var(--space-3);
		z-index: var(--layer-drop);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		border: 4px dashed var(--highlight);
		border-radius: var(--radius-sheet);
		background: color-mix(in sRGB, var(--frame-deep) 92%, transparent);
		color: var(--on-frame);
		pointer-events: none;
	}

	.drop-text {
		font-size: clamp(2rem, 6vw, 3.5rem);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.1;
	}

	@media (max-width: 900px) {
		.desk {
			order: 1;
		}

		.panes {
			flex-direction: column;
		}

		.resizing,
		.divider {
			cursor: row-resize;
		}

		.write-side {
			gap: var(--space-2);
		}

		.write-side.map-only {
			display: none;
		}

		.grip {
			width: 3rem;
			height: 5px;
		}

		.divider {
			flex-basis: var(--space-4);
		}

		.divider:hover .grip,
		.resizing .grip,
		.divider:focus-visible .grip {
			width: 5rem;
			height: 5px;
		}

		.sidebar {
			position: absolute;
			inset: 0 auto 0 var(--space-2);
			z-index: var(--layer-drawer);
			width: min(20rem, calc(100% - 3.5rem));
			border-radius: var(--radius-sheet);
			box-shadow: var(--lift-high);
		}

		.scrim {
			position: fixed;
			inset: 0;
			z-index: var(--layer-drawer);
			display: block;
			background: color-mix(in sRGB, var(--frame-deep) 60%, transparent);
			cursor: default;
		}
	}

	@media print {
		.app {
			display: none;
		}
	}
</style>
