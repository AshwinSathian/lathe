# Native shell implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Turn every Lathe page into a fixed application window (desktop: toolbar, sidebar, stage, inspector; phone: toolbar, stage, settings, pinned action) without a client router.

**Architecture:** Full page loads stay. `Base.astro` renders a `100dvh` `.window` grid; crawlable prose renders after it in a named `after` slot and is hidden when installed. `workbench.ts` carries loaded files to the next tool through the existing `stash()`. The command palette doubles as the phone tool switcher.

**Tech stack:** Astro 7 static, vanilla TypeScript, CSS, Playwright.

**Spec:** [design.md](../specs/2026-12-21-native-shell/design.md)

## Global constraints

- Must survive: `#bench`, `#stage`, `#panel`; run button as `#panel > .btn`; `#panel .results a[download]` with text "Download", focused after a run; `#panel > .alert`, `#panel > .vh[role=status]`; one `h1` per page; every tool page linked from another page.
- `script-src 'self'`: no inline scripts. An `is:inline src=` file from `public/` is allowed.
- Typed text is never stored. New storage keys must be added to the cleanup regex in `shell.ts`.
- Inputs are 16 px under `pointer: coarse` (iOS zooms smaller inputs on focus).
- Decisions taken at implementation (spec section "Decisions" plus): dark accent is a lighter steel than loupe's `#8496b4`, because that value is within 0.01 OKLab of the disabled colour; the palette is the phone tool switcher; no iOS install instructions; the run shortcut hint sits under the button, not in its name.

## Review focus

1. A file loaded, then a tool link opened with ⌘/Ctrl/middle click: must open a new tab normally, no stash.
2. A carried file the destination does not accept (PDF into an image tool): destination says what it left, does not crash.
3. Text at 200 % on a 390 px phone: no horizontal scroll, run button still reachable.
4. Palette with `/tools.json` failing: shows a retry row, not an empty list.
5. Windows: only the ⌘K hint changes to Ctrl K; Esc, arrows, Enter, `/` stay.

---

### Task 1: Shell invariants test (failing first)

**Files:** Create `tests/shell.spec.ts`.

- [ ] Tests, each across 1440x900, 1100x800, 390x844 where marked:
  - `run button stays in view with a file loaded` (merge-pdf with two PDFs, adjust-image with photo.jpg): `#panel > .btn` `toBeInViewport()`; `.window` height equals `innerHeight` ±1.
  - `sidebar is visible on a small laptop` (1100x800): `#rail` visible.
  - `the phone tool switcher is modal` (390x844): click `.railbtn`; `dialog.palette` open; `main` inert (`document.querySelector('main').closest('[inert]')` or `!document.activeElement` outside dialog); `document.documentElement.scrollHeight` unchanged after `mouse.wheel`.
  - `no sideways scroll at 200% text` (390x844, `document.documentElement.style.fontSize='200%'`): `scrollWidth <= innerWidth`.
  - `a loaded file follows to the next tool`: adjust-image + photo.jpg, click rail link "Crop image" → `.tray .fname` contains `photo.jpg` on `/crop-image`.
  - `modified click does not carry`: same with Meta pressed → current page unchanged, new page opened.
  - `tool pages keep their crawlable text`: request `/merge-pdf` HTML contains `<h1`, `How to use Merge PDF`, `Are my files uploaded?`, `application/ld+json`.
  - `palette forgives typos`: `comress` → first option `Compress image`; `join pdf` → `Merge PDF`; `zzzz` → `.none` row visible.
  - `only the shortcut hint changes on Windows`: init script sets `navigator.platform` to `Win32`; `[data-palette] kbd` text `Ctrl K`; palette footer `kbd` still `↑`.
- [ ] Run `npx playwright test tests/shell.spec.ts --project=chromium`; expect failures.

### Task 2: Tokens and window (slice 1)

**Files:** Modify `src/layouts/Base.astro`, `src/pages/[tool].astro`, `src/pages/index.astro` (h1 only for now), `src/pages/404.astro`, `src/styles/global.css`, `src/app/workbench.ts` (panel wrapper), `src/app/shell.ts` (kbd fix, rail scroll), create `public/rail.js`.

- Base: `<div class="window">` wraps `header.bar`, `nav#rail`, `main`. `<slot name="after" />` and the footer come after `.window`. Tool pages: `<h1 class="bar-title">` in the bar from `tool.name`, plus `ⓘ` link to `#about`. Status becomes `<button popovertarget="device">` with the caps list in `<div id="device" popover>`.
- `[tool].astro`: drop `.head`; bench in default slot; blurb, facts, how-to, FAQ, both navs in `<section id="about" class="below notes">` after the bench, inside `<main>` (as built: a separate slot put the text outside `<main>`, which the discovery test reads).
- workbench: `panel.append(live, settings(extra, controlsHost), consent?, go, hint, prog, notice, msg, results)`; `.settings` scrolls. `go`, `msg`, `live` stay direct children.
- CSS: tokens per spec table with the dark accent change; `system-ui` chrome; 44 px controls under coarse pointer; chrome hygiene block; `@media (display-mode: standalone|window-controls-overlay|fullscreen)` hides `.after, .foot` and locks scroll; safe-area padding; no grain, glass, glows, plates.
- `public/rail.js`: restores `#rail` scrollTop and `body.rail-min` before paint; saves on `pagehide`.
- [ ] `npm run build` then Task 1 viewport tests pass; full suite passes except `tests/sw.spec.ts:59` updated.

### Task 3: Home launcher (slice 2)

**Files:** `src/pages/index.astro`, `src/data/tools.ts` (export `PICKS: Record<Kind, string[]>`), `src/app/shell.ts` (remove library filter code, caps run on popover toggle), CSS.

- First viewport: one-line `h1` ("Lathe: files stay on this device"), spindle drop target at 140 px with Choose files / Paste hint, route chips, Recent, three kind rows from `PICKS`. About text in `after` slot.
- [ ] First `a.tile` in viewport at 1440x900 and 390x844 (add to `tests/shell.spec.ts`).

### Task 4: Navigation (slice 3)

**Files:** `src/app/search.ts` (create: `rank(all: Entry[], q: string): Entry[]`), `src/app/shell.ts`, `src/app/workbench.ts`, Base (data-tool on links), `[tool].astro` navs, CSS for view transitions.

- `rank`: synonym expansion (compress≈shrink≈reduce≈smaller≈size; merge≈join≈combine; background≈bg; remove≈delete≈strip; convert≈to; picture≈photo≈image), word match by substring or edit distance ≤1 for words ≥4 chars.
- Palette: Enter clicks the anchor; empty query lists recents then all tools grouped by kind; no-match row `.none`; fetch failure row with Retry. On phone (`max-width: 940px`) the palette is full height and `.railbtn` opens it.
- workbench: capturing click on `a[data-tool]` with files loaded, unmodified primary click, total ≤ 256 MB → `stash(files as File[])` then `location.href = href + "?with=files"`.
- Root view transition animation none on `.app` pages; docs fade.
- [ ] Task 1 carry, switcher, palette and Windows tests pass.

### Task 5: File out and installed app (slices 4, 5)

**Files:** `src/app/workbench.ts` (`drawResults`), `src/app/shell.ts` (install row), `public/manifest.webmanifest`, CSS.

- Single result: quiet `Save as…` (`showSaveFilePicker`), `Share` (`navigator.canShare({files})`), `Copy` (PNG via `ClipboardItem`). Each hidden when unsupported.
- Manifest `display_override: ["window-controls-overlay", "standalone"]`; bar uses `env(titlebar-area-*)` and `app-region: drag`.
- Install button in rail foot after ≥2 recents on `beforeinstallprompt`; dismissal in `localStorage` `lathe:install` (add to cleanup regex).
- Job finishing while `document.hidden` sets title `Done: <title>` until visible.
- [ ] Test with stubbed `showSaveFilePicker` and `navigator.share` in `tests/shell.spec.ts`: buttons appear and call through; absent APIs → no buttons, Download unchanged.

### Task 6: Stage polish (slice 6)

**Files:** `src/app/workbench.ts`, CSS.

- Merge/multi tray: Move earlier / Move later buttons per file; order of `files` changes. Remove → Undo for 6 s.
- Run hint `⌘↵ to run` under the button on `hover: hover`; "Add a file to start" when disabled for lack of input.
- [ ] Test: two PDFs, Move later on the first, run, result's first page comes from the second file (reuse merge fixture logic from `tests/tools.spec.ts`).

### Task 7: Docs, assets, release (slice 7)

- Docs and privacy in new tokens. Regenerate `public/screenshots/*` (script in scratchpad, Playwright), `npm run build` (OG cards), update `docs/design.md`, `docs/architecture.md` (UI section), `docs/device-checklist.md`, `CHANGELOG.md`, `package.json`/`CITATION.cff` 1.3.0.
- [ ] Ship gates from `docs/releasing.md`; axe via `tests/access.spec.ts` existing; PR, CI, merge, deploy, production smoke, tag.
