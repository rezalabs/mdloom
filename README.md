# MdLoom

[![CI](https://github.com/rezalabs/mdloom/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rezalabs/mdloom/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/github/license/rezalabs/mdloom)](./LICENSE)

MdLoom is a markdown editor that runs entirely in your browser. It pairs a CodeMirror 6 editor with a live preview, adds markdown linting and a frontmatter panel, and keeps every document on your own machine: no server, no account, no upload.

Open [rezalabs.github.io/mdloom](https://rezalabs.github.io/mdloom/) and start writing, or run it yourself with the steps below. Everything works on first load with no configuration.

![MdLoom showing the markdown editor beside the live preview](./static/screenshot.png)

## Features

- **Editor** powered by CodeMirror 6 with markdown syntax highlighting, bracket matching, line numbers, and autocompletion for fenced code blocks
- **Live preview** rendered through the unified/remark/rehype pipeline with GitHub Flavored Markdown, KaTeX math, emoji shortcodes, and highlight.js code highlighting that follows the active light or dark theme
- **Markdown linting** with 10 rules covering heading structure, heading and line length, trailing spaces, consecutive blank lines, empty links, bare URLs, and list marker consistency; five of them can be fixed with one click
- **YAML frontmatter** parsed with a full YAML parser, so comments, key order, and nested maps survive editing; flat fields are editable in a panel, and nested values stay read-only there
- **Document library** that keeps every document you write or open in this browser: rename, duplicate, delete with undo, and switch between them. Opening or starting a document never replaces another
- **Document map**: a strip woven from the document itself, one thread per line, colored by what the line is. Click, drag, or use the arrow keys to move through the text
- **Synchronized scrolling** between the editor and the preview, in both directions
- **Command palette** (`F1`) for every action, heading, and document, and a shortcut sheet
- **Search and replace** with next and previous, live highlighting, select all, whole-word, case-sensitive, and regular expression matching
- **Export** to HTML, Markdown, plain text, or PDF through the print window, or copy as rich text, HTML, or Markdown. Exported HTML embeds the KaTeX stylesheet and fonts, so math renders offline; if font embedding fails, the export links KaTeX's stylesheet from the jsDelivr CDN instead
- **Document statistics** for word count, character count, lines, paragraphs, and reading time
- **Outline** that follows your place in the document and jumps to any heading, including duplicate, setext, and emoji headings
- **Interactive preview**: tick task lists and copy code blocks where you read them, and follow links between documents in the library
- **Focus mode** that hides the interface and dims everything but the paragraph being written
- **Starters** for a README, meeting notes, a blog post, and a to-do list
- **Light, dark, and match-system themes** that follow operating system preference changes live, in four colors: forest, indigo, madder, and heather
- **Comfort settings** for the preview typeface (including Atkinson Hyperlegible Next) and reduced motion
- **File opening** by picker or drag and drop for `.md`, `.markdown`, `.txt`, and `.text` files up to 5 MB, several at a time
- **Auto-save** to localStorage at an interval you choose
- **Offline support** through a service worker

## Requirements

Node.js 22.22.1 or later and npm. A current browser with JavaScript, localStorage, and IndexedDB enabled; offline support additionally needs service worker support.

## Installation

```bash
git clone https://github.com/rezalabs/mdloom.git
cd mdloom
npm install
```

## Usage

```bash
npm run dev
```

Open `http://localhost:27543/mdloom/` in your browser.

To build for production and preview the result:

```bash
npm run build
npm run preview
```

Open `http://localhost:31007/mdloom/` to view the production build.

The build is written to `build/` and can be served from any static file server under the `/mdloom/` path. That base path is set in `vite.config.ts`; to deploy under a different path, change it there and update the absolute URLs in `src/routes/+layout.svelte`, `static/sitemap.xml`, and `static/robots.txt`.

## Keyboard Shortcuts

| Shortcut                     | Action                    |
| ---------------------------- | ------------------------- |
| `Ctrl+B`                     | Bold                      |
| `Ctrl+I`                     | Italic                    |
| `Ctrl+E`                     | Inline code               |
| `Ctrl+K`                     | Insert link               |
| `Ctrl+Shift+K`               | Code block                |
| `Ctrl+Shift+S`               | Strikethrough             |
| `Ctrl+Shift+Q`               | Blockquote                |
| `Ctrl+1`, `Ctrl+2`, `Ctrl+3` | Heading 1, 2, 3           |
| `Ctrl+Z`, `Ctrl+Y`           | Undo, redo                |
| `Ctrl+S`                     | Save                      |
| `Ctrl+O`                     | Open file                 |
| `Ctrl+P`                     | Print or save as PDF      |
| `Ctrl+F`                     | Search                    |
| `Ctrl+H`                     | Toggle search and replace |
| `Ctrl+\`                     | Toggle the sidebar        |
| `Ctrl+Shift+F`               | Focus mode                |
| `F1`, `Ctrl+Shift+P`         | All commands              |
| `F11`                        | Toggle fullscreen         |

On macOS, use `Cmd` in place of `Ctrl`. Many browsers reserve `Ctrl+1` to `Ctrl+3` for switching tabs; `Ctrl+Alt+1` to `Ctrl+Alt+3` do the same job there.

## Configuration

MdLoom works out of the box and has no config files. Everything is set in the Settings panel, opened with the gear button in the toolbar:

- **Appearance:** light, dark, or match system preference; color; document map on or off; reduced motion
- **Writing:** font size, tab size, line numbers, line wrapping, active line highlight, bracket matching, spell check, and linting on or off
- **Preview:** typeface, font size, and synchronized scrolling
- **Saving:** auto-save on or off, the auto-save interval in seconds, from 1 to 60, and clearing all saved data

Settings, the open document, and the pane split are stored in localStorage and restored on the next visit; the document library is stored in IndexedDB. The header shows the last saved time, and a failed save reports itself on screen.

## Privacy

MdLoom has no server, no accounts, no cookies, and no telemetry or analytics. The app makes no network request beyond loading its own files: fonts ship with it, and the CSP in `vite.config.ts` blocks everything else. The open document, settings, file name, and pane split are stored in your browser's localStorage under keys prefixed `mdloom:`, and the document library in an IndexedDB database named `mdloom`. Clearing site data, or the Settings panel's **Clear all saved data** button, removes them.

Because of that policy, the preview does not load images from other sites. It shows each one's description and address instead, and the image appears in exported files.

One deliberate exception reaches outside the page: an exported HTML file embeds its own styles and KaTeX fonts, but if font embedding fails, that file links the KaTeX stylesheet from the jsDelivr CDN and loads it when opened. Remote images in a document also load when an exported file is opened.

## Technology Stack

| Layer        | Technology                                                         |
| ------------ | ------------------------------------------------------------------ |
| Framework    | [SvelteKit](https://svelte.dev/docs/kit) 3 with the static adapter |
| Editor       | [CodeMirror](https://codemirror.net/) 6                            |
| Markdown     | [unified](https://unifiedjs.com/) with remark and rehype           |
| Math         | [KaTeX](https://katex.org/)                                        |
| Highlighting | [highlight.js](https://highlightjs.org/) through rehype-highlight  |
| TypeScript   | Strict mode (`strict: true`)                                       |
| Linting      | ESLint, Stylelint, Biome (formatting only), Knip                   |
| Testing      | Vitest                                                             |
| CI/CD        | GitHub Actions, deployed to GitHub Pages                           |

## Project Structure

```text
src/
├── lib/
│   ├── components/     # Svelte UI components
│   ├── stores/         # Svelte stores: editor, library, settings, theme, motion, notices, confirm
│   ├── types/          # TypeScript type definitions
│   └── utils/          # Utility modules
├── routes/
│   ├── +layout.svelte  # Root layout (theme, metadata)
│   ├── +page.js        # Page-level prerender config
│   └── +page.svelte    # Main application page
├── service-worker/     # Offline caching worker and its TypeScript project
├── app.css             # Design system: tokens, shared controls, print
├── app.d.ts            # Ambient type declarations
└── app.html            # HTML shell
```

Imports from `src/lib` use the `#lib` subpath alias declared in `package.json`.

## Third-Party Notices

Bundled dependencies keep their own licenses: the Bricolage Grotesque, JetBrains Mono, Lora, and Atkinson Hyperlegible Next typefaces are under the SIL Open Font License 1.1; CodeMirror, KaTeX, the unified/remark/rehype packages, yaml, and the remaining bundled packages are under MIT, ISC, BSD 2-Clause, or BSD 3-Clause licenses. Every bundled package and its full license notice is listed in [`static/THIRD_PARTY_NOTICES.txt`](./static/THIRD_PARTY_NOTICES.txt).

## Development Process

This project is built by [RezaLabs](https://rezalabs.com) with heavy assistance from large language models. Architecture, implementation, tests, and documentation are drafted through iterative prompting, and RezaLabs reviews every change before it lands.

- RezaLabs reviews and approves every commit and every release. AI proposes changes, and RezaLabs accepts, rejects, or rewrites them.
- RezaLabs owns every result. A defect is a failure of review, and RezaLabs fixes it as its own.
- The goal is deliberate: to show what AI-assisted engineering produces when it is held to strict standards of correctness, testing, and documentation.

## Contributing

RezaLabs does not accept outside contributions to this project. Pull requests, issues, and discussions are turned off.

Report security vulnerabilities privately as described in [`SECURITY.md`](./SECURITY.md).

## Support

If this project saves you time, you can support its continued development on [Ko-fi](https://ko-fi.com/rezalabs).

## License

MIT License: see [`LICENSE`](./LICENSE).

Copyright (c) 2026 RezaLabs
