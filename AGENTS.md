# AGENTS.md - MdLoom

Project-specific instructions for AI assistants working on this codebase.

---

## Project Overview

**MdLoom** is a client-side markdown editor built with SvelteKit 3, Svelte 5, and CodeMirror 6, using the unified/remark/rehype pipeline for rendering. The site is prerendered with `@sveltejs/adapter-static` under the base path `/mdloom` and deployed to GitHub Pages at `https://rezalabs.github.io/mdloom/` by `.github/workflows/pages.yml` on every push to `main`. `ci.yml` runs the checks, and `release.yml` validates a `vX.Y.Z` tag and runs CI on it.

Two names are involved and they differ deliberately: the product is `MdLoom`, and the repository, Pages base path, and every URL are lowercase `mdloom`. GitHub Pages paths are case-sensitive, so the base path in `vite.config.ts`, the absolute URLs in `src/routes/+layout.svelte`, `static/sitemap.xml`, `static/robots.txt`, and the README all have to use the lowercase form.

Package manager: npm. The package is private and is never published to npm.

---

## Commands

| Command                   | Action                                                                  |
| ------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`             | Start the dev server on port 27543 at `/mdloom/`                        |
| `npm run build`           | Build the static site to `./build/`                                     |
| `npm run preview`         | Preview the production build                                            |
| `npm run check`           | `svelte-kit sync`, `svelte-check`, and the service worker `tsc` project |
| `npm run test`            | `vitest run` (node environment, globals)                                |
| `npm run test:watch`      | `vitest` in watch mode                                                  |
| `npm run lint`            | ESLint over the repository                                              |
| `npm run lint:fix`        | ESLint with `--fix`                                                     |
| `npm run lint:style`      | Stylelint over `src/**/*.{css,svelte}`                                  |
| `npm run lint:style:fix`  | Stylelint with `--fix`                                                  |
| `npm run lint:format`     | `biome format .`, check only                                            |
| `npm run lint:format:fix` | `biome format --write .`, excluding Svelte files                        |
| `npm run lint:knip`       | Knip, dead file and unused export detection                             |
| `npm run lint:all`        | Biome, ESLint, Stylelint, then Knip, in sequence                        |

Notes:

- Biome formats JS, TS, JSON, CSS, and YAML, all at 4-space indentation, so the workflow files under `.github/workflows` are YAML with 4-space indentation by design.
- The dev service worker caches Vite modules cache-first. After many HMR edits, unregister the service worker and restart the dev server to avoid stale or divergent modules.

---

## Code Standards

### Language & Config

- TypeScript with `strict: true`, `checkJs: true`, `skipLibCheck: true`; `$app/tsconfig` supplies `moduleResolution: "bundler"`, `verbatimModuleSyntax`, `isolatedModules`, and `allowImportingTsExtensions`, so type-only imports need `import type`.
- All SvelteKit configuration lives in the `sveltekit(...)` plugin options in `vite.config.ts`.
- `vite.config.ts` also holds the Vitest configuration, the dev server port, and the CSP.
- Import from `src/lib` through the `#lib` subpath alias declared in the `imports` field of `package.json`, with an explicit module extension: `#lib/utils/linter.js`, `#lib/types/index.js`, `#lib/components/Editor.svelte`.
- Config files (`*.config.js`, `*.config.ts`) are ignored by ESLint and Biome.
- `app.d.ts` holds ambient type declarations; `app.css` holds the design system.

### Design System

- The app is a loom: a painted frame (`--frame`) holding sheets of paper (`--paper`, `--sheet`), with the document woven between them in `--thread-*` colors. Stitches mean state: running stitch is focus, a sewn patch is "on", a cross-stitch is "done". New UI uses these meanings or none.
- Colors, spacing, type sizes, radii, and motion come from tokens in `src/app.css` where a token exists. Fixed samples of the four dyes in `SettingsPanel.svelte` and the standalone exported HTML carry their own literals.
- A new color name goes in `COLORS` in `src/lib/types/index.ts`, and needs a light and a dark block in `app.css` that pass WCAG AA contrast.
- Shared controls are classes in `app.css`: `frame-btn` on the frame; `btn`, `icon-btn`, `chip`, `field`, `switch`, `key` on paper. A surface sets `on-frame` or `on-paper`, which picks a visible focus color.
- Motion uses `--snap`, `--glide`, or `--weave`. Setting `data-motion="reduced"` zeroes all three and stops keyframes; canvas code reads the `reducedMotion` store.
- Layout stacks at 900px. The same number appears in component media queries and in `STACKED_QUERY` in `+page.svelte`; change them together.
- Prefer an action with undo (`changeWithUndo`, `notify`) over a confirmation. `askToConfirm` is for what cannot be undone. Do not use `alert` or `confirm`.
- The inline script in `app.html` applies saved appearance before first paint. Keep its attributes in sync with `+layout.svelte`.

### Persistence

- The open document lives in localStorage, because it can be written while the tab closes. Every save also mirrors it into the IndexedDB library (`src/lib/stores/library.ts`), which holds all documents.
- Blank or untouched welcome documents with an untitled name are not kept.
- Changing an object store needs a version bump and an upgrade path in `src/lib/utils/library-db.ts`.

### SvelteKit Rules

- Static adapter, no server-side routes, and `export const prerender = true` in `src/routes/+page.js`.
- `paths.base` is `/mdloom` and `paths.relative` is `false`. Relative asset paths would break the `404.html` fallback, which is served for unknown paths.
- CSP lives under `csp` in the `sveltekit(...)` options and is emitted as a meta tag on prerendered pages, with `unsafe-inline` on `script-src` for SvelteKit's init script. It allows no other origin: fonts are bundled through `@fontsource-variable` packages. Keep it in sync when adding external scripts or network calls. `connect-src` is `'self'` only, so `fetch()` on a `data:` URL fails.
- The application modules are `$app/env` for `browser`, `building`, `dev`, and `version`, and `$app/paths`, which exports `asset()` and `resolve()` for anything that needs the base path.
- The service worker is `src/service-worker/index.ts`, which reads `$app/manifest`, `$app/env`, and `$app/service-worker`. It is its own TypeScript project through `src/service-worker/tsconfig.json`, excluded from the root `tsconfig.json`, and SvelteKit registers it automatically.
- Components are written in Svelte 5 legacy mode: `export let`, `createEventDispatcher`, `<slot>`, and `$:` reactive statements. Do not mix in runes without converting the whole component.

### Linting & Formatting

- **Always run `npm run lint:all` before declaring done**
- Biome is **formatting only** (`linter.enabled: false`, `assist.enabled: false`); do not use it for linting.
- ESLint handles JS/TS/Svelte linting; Stylelint handles CSS/Svelte linting.
- `.svelte` files are excluded from Biome and are formatted by ESLint `--fix` and Stylelint `--fix`.
- Knip catches dead code; run it after removing exports or files.
- Do not add `eslint-disable` or `stylelint-disable` comments without a documented reason.
- Pre-commit: simple-git-hooks runs lint-staged, which applies Biome then ESLint or Stylelint to staged files.

### Testing

- Test files are co-located with source as `src/**/*.test.ts`.
- Vitest runs with `environment: "node"` and `globals: true`, and resolves `#lib` imports through Vite.
- Run `npm run test` after code changes; `npm run test:watch` for TDD.

### TypeScript

- `strict: true` means no implicit `any` and strict null checks.
- `checkJs: true` type-checks JS files too.
- `skipLibCheck: true` means third-party type issues are not yours to fix.
- Every new function has an explicit return type.
- Never use `any` or a type assertion to bypass strict mode.

### Pre-commit Hooks

- simple-git-hooks with lint-staged handles pre-commit formatting and linting. `npm install` installs the hook through the `prepare` script, and `npm run prepare` reinstalls it when `.git/hooks/pre-commit` is missing.
- Do not bypass with `--no-verify` unless explicitly instructed.

### Key Libraries (read source before modifying)

- **CodeMirror 6**: `@codemirror/view`, `@codemirror/state`, `@codemirror/lang-markdown`, `@codemirror/lint`, `@codemirror/search`, `@codemirror/commands`, `@codemirror/autocomplete`, `@codemirror/language`, `@codemirror/language-data`
- **Markdown processing**: `unified`, `remark-parse`, `remark-frontmatter`, `remark-gfm`, `remark-emoji`, `remark-math`, `remark-rehype`, `rehype-highlight`, `rehype-katex`, `rehype-raw`, `rehype-sanitize`, `rehype-stringify`
- **Stores**: `src/lib/stores/editor.ts`, `library.ts`, `settings.ts`, `theme.ts`, `motion.ts`, `notices.ts`, `confirm.ts`

---

## Before Any Change

1. Read the target file and every file that imports from or is imported by it.
2. Check `knip.config.ts` before removing an export or a file.
3. Check `vite.config.ts` for the adapter, base path, prerender, and CSP constraints.
4. If a change touches the base path, a URL, or the CSP, update every place listed in Project Overview in the same change.

---

## Post-Task Validation

Run these commands in order after making changes:

```bash
npm run check     # Type-check, including the service worker project
npm run lint:all  # Biome, ESLint, Stylelint, Knip
npm run test      # Vitest
npm run build     # Production build
```

If any step fails, fix it before declaring done. Do not skip steps.

---

## Behavior Rules

- **All output must be complete.** No stubs, no placeholders, no truncated code.
- **No disposable scratch files.** Remove temporary files immediately after use.
- **Never edit** `node_modules/`, `build/`, `.svelte-kit/`, `dist/`, or lockfiles by hand.
- **Check `git status` before destructive refactors**; uncommitted work is a constraint.
- **When in doubt, read the file.** Assumptions about code structure are not acceptable.
