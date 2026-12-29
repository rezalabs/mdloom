# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.2] - 2026-12-30

### Fixed

- Keep file actions and the save state clear of the document name on narrow screens.
- Apply document templates to a blank draft without losing its custom name, and label template actions that create a new document.
- Preserve Unicode letters in heading ids so anchor links scroll in the preview and exported HTML.
- Exclude Markdown list markers and task checkboxes from word counts.

## [0.1.1] - 2026-12-27

### Fixed

- GitHub Actions checks and release validation run on the supported Ubuntu 24.04 runner.

## [0.1.0] - 2026-12-27

First release.

### Added

- CodeMirror 6 editor with markdown syntax highlighting, bracket matching, line numbers, autocompletion for fenced code blocks, and an optional spell checker
- Formatting buttons and shortcuts that toggle, apply to every selected line, and show what is active at the cursor, with undo and redo
- Live preview through the unified/remark/rehype pipeline with GitHub Flavored Markdown, KaTeX math, emoji shortcodes, and highlight.js code highlighting
- Tickable tasks and copy buttons on code blocks in the preview, and links between library documents
- Split, editor-only, and preview-only view modes, with a divider adjustable by pointer, touch, or keyboard, and synchronized scrolling
- Document map woven from the source, one thread per line, that scrolls both panes
- Document library in IndexedDB, with rename, duplicate, delete with undo, and filtering
- Markdown linting with 10 rules, shown in the editor gutter, a checks panel, and the status bar, with one-click fixes for five of them
- YAML frontmatter panel that preserves comments, key order, and nested maps, with flat fields editable and nested values read-only
- Search and replace with next and previous, live highlighting, whole-word, case-sensitive, and regular expression matching, and selecting every match
- Command palette and shortcut sheet
- Outline that follows your place in the document and jumps to any heading
- Document statistics for word count, character count, lines, paragraphs, reading time, and selected words
- Export to HTML, Markdown, plain text, or PDF, and copying as rich text, HTML, or Markdown, with exported HTML embedding the KaTeX stylesheet and fonts
- Focus mode, fullscreen, and document starters
- Light, dark, and match-system themes in four colors, a choice of preview typeface, and a reduced motion setting
- Layout for small screens with stacked panes and a thumb-reach toolbar
- File opening by picker and by drag and drop, with type and size validation
- Auto-save to localStorage with the last saved time on screen and a notice when a save fails
- Offline support through a service worker, with an offline indicator
- Bundled fonts, so the app requests nothing from other sites
- Deployment to GitHub Pages through GitHub Actions

[Unreleased]: https://github.com/rezalabs/mdloom/compare/v0.1.2...HEAD

[0.1.2]: https://github.com/rezalabs/mdloom/tree/v0.1.2

[0.1.1]: https://github.com/rezalabs/mdloom/tree/v0.1.1

[0.1.0]: https://github.com/rezalabs/mdloom/tree/v0.1.0
