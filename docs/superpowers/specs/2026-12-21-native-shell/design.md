# Lathe as an application: design and plan

Date: 2026-12-21. Status: awaiting approval. Nothing here is built.

This document is written so that a fresh session can implement from it without the conversation that produced it. Evidence sits beside it: [loupe-report.md](loupe-report.md) (63 findings), [burnish-report.md](burnish-report.md) and [burnish-roadmap.json](burnish-roadmap.json) (24 upgrade rows with build and verify notes).

## Intent

Lathe reads as a website that lists tools. It should read as an application: on a desktop, a window with a sidebar, a stage and an inspector; on a phone, a single screen with the action under the thumb. It should feel instant. The existing design docs, tokens and layout may be discarded.

## What is wrong today (measured on the dev server, 1440x900 and 390x844)

| # | Fact | Source |
|---|---|---|
| 1 | Home is 5,187 px tall on desktop and 7,560 px on a phone (9 screens), 1,489 words, 174 links. The first tool tile is at y=1056 (desktop) and y=1507 (phone). | own measurement; loupe F1, F10, F53 |
| 2 | Tool pages scroll as documents. "Save photo" is at y=910 in a 900 px window. On a phone the settings panel starts at y=793 of 844 and, with a photo loaded, the action is at y=1370. | own measurement; loupe F8 |
| 3 | Each tool page carries 250 to 336 words of search prose, related links and an 8-link footer in the same scrolling column as the tool, so the tool is a section of an article. The content itself is wanted; its position is the problem. | loupe F58 |
| 4 | Switching tools loses the open file. The new page opens empty and Back returns an empty stage. | loupe F3 |
| 5 | The phone drawer is not modal: no scrim, `main` not inert, body scrolls behind it, 70 links in 30 to 34 px rows. The rail disappears below 1180 px, so a 1100 px laptop gets the phone drawer. | loupe F31, F4 |
| 6 | Results leave only as blob download links. No save picker, share sheet, share target or copy for images. | burnish p19, p20, p29 |
| 7 | Chrome behaves like page text: selectable, default tap highlight, page rubber-band, no pressed states, 19 hover rules not gated on a hovering pointer. | loupe F29, F30, F59; burnish p2 |
| 8 | Nothing handles the installed app: `viewport-fit=cover` with no `env(safe-area-inset-*)`, no `display-mode` rules, no `display_override`, no install offer. | burnish p3, p28, p21 |
| 9 | Decoration sits over content: a noise layer at z-index 100 covers the photo being edited; glass header; pointer-follow glows. | loupe F54, F55 |
| 10 | Tool search is literal: "comress", "join pdf", "make smaller" and "bg remove" return nothing, and an empty result shows a blank list. | burnish p16, p15 |
| 11 | Defects: "Filter tools" placeholder is 4.49:1 (light) and 3.74:1 (dark); a focused tile can sit fully under the sticky library header (WCAG 2.4.11); the page scrolls sideways at 200% text size on a phone; `shell.ts:53` rewrites every `<kbd>` to "Ctrl K" on Windows and Linux; a failed `/tools.json` leaves a silent empty palette. | loupe M1, M2, M3, F42; burnish defects |

Already good, and kept: cross-document view transitions, prerender on hover, the command palette with recents, remembered settings, undo in the page organiser, focus rings, reduced-motion rules, drop and paste, `launchQueue` file handling, the before/after divider.

## Goals

1. A tool screen is one viewport tall. Only panes scroll, never the page, once the app is installed; in a browser tab the first viewport is the whole app.
2. The primary action is always visible, on every tool, at every size.
3. An open file follows the person from tool to tool.
4. A result can be saved to a chosen place, shared, copied or sent to the next tool.
5. Tool-to-tool navigation shows no reload: under 100 ms to the next paint on a prerendered page, no flash, chrome stays put.
6. Installed on desktop or a phone, no element identifies it as a web page.

## Non-goals

- New tools or engine changes.
- A UI framework, a client router, accounts, a server, analytics.
- Custom context menus, a menu bar, tabbed documents, multi-window.
- Haptics (nothing ships on iOS).
- A light/dark toggle; the system setting decides, as now.

## Anti-goals

- Losing search traffic. Every tool keeps its own crawlable URL with its h1, prose, FAQ and JSON-LD in the HTML.
- Weakening privacy. Per-page CSP and Permissions-Policy stay as they are. Nothing typed is stored. A carried file is encrypted and deleted on arrival, as the hand-off is today.
- Looking like macOS, iOS or Material. Native feel comes from behaviour and density, not from borrowed glass.
- Motion on things used constantly.

## Constraints

- Static Astro, vanilla TypeScript, Cloudflare Workers assets.
- `public/_headers` gives `/remove-background` and `/upscale-image` a wider `connect-src` and `/scan-to-pdf` the camera. A policy cannot change without a document load.
- `src/app/workbench.ts` holds one tool's state at module level.
- 268 Playwright tests on chromium, webkit and firefox. Markup they depend on, which must survive unchanged:
  - `#bench`, `#stage`, `#panel`.
  - The run button as a direct child of `#panel` (`#panel > .btn`, 47 references).
  - A real `a[download]` with the text "Download" inside `#panel .results`, which receives focus after a run (17 references).
  - Exactly one `h1` per page (`tests/discovery.spec.ts:48`).
  - Every tool page reachable by a link from another page (`tests/discovery.spec.ts:57-66`); conversion pages are linked only from the "Other conversions" nav in `[tool].astro`.
- `script-src 'self'`: no inline scripts. `src/app/shell.ts` loads as a module at the end of `body`.
- `public/speculation.json` does not prerender URLs with a query string.
- Browser reality, checked 2026-12-21: cross-document view transitions work in Chrome 126, Safari 18.2 and Firefox 162. Prerender is Chromium only (Safari 27.3 prefetches, Firefox does nothing). Window Controls Overlay, `showSaveFilePicker`, file handlers and `launchQueue` are Chromium desktop only. Web Share with files works on iOS, Android and Chrome desktop. Safari 26 and later ignore `theme-color` and tint their bars from the body background or from an element fixed to a screen edge.

## Approaches

**A. Keep full page loads; make each page an app window. Chosen.** Every tool page renders the same fixed shell. Navigation stays a document load, hidden by prerender and view transitions, and the open file is carried through the existing encrypted hand-off. Per-page security headers, SEO pages and `workbench.ts` keep working. Cost: in Safari and Firefox a tool switch is a fast load, not an instant one.

**B. Client router that swaps stage and inspector in place** (loupe's proposal, F26). Truly instant everywhere. Rejected: the three pages with their own CSP or camera policy would need a full load anyway, so there would be two navigation paths; `workbench.ts` would need rewriting as mount and unmount; every tool's tests would be at risk. The two symptoms it fixes (file lost, reload visible) are fixed by A for less.

**C. One app page at `/app` with tool pages left as landing pages.** Rejected: two UIs to maintain, a jump between them for every search visitor, and the stricter CSP for most tools is lost if one page must run them all.

## Design

### 1. The window (all tool pages)

Desktop, 941 px and wider:

```
┌──────────────────────────────────────────────────────────────────┐
│ ▣ Lathe   ⌕ Find a tool  ⌘K        Merge PDF ⓘ       ● On device │  toolbar 44px
├───────────┬──────────────────────────────────────┬───────────────┤
│ Workbench │                                      │ Settings      │
│ Recent    │                                      │  (scrolls)    │
│ IMAGES    │              stage                   │               │
│  Convert  │        (file, preview, editor)       │               │
│  Edit     │                                      │               │
│ PDF       │                                      ├───────────────┤
│  Organise │ ─────────────────────────────────── │ result rows   │
│   Merge ◂ │ file tray: a.pdf  b.pdf  + Add       │ [ Merge PDF ] │  pinned
└───────────┴──────────────────────────────────────┴───────────────┘
  sidebar 232px            flexible                  inspector 320px
```

- `body.app` is a `100dvh` grid with `overflow: hidden`. Sidebar, stage and the inspector's control list each scroll on their own with `overscroll-behavior: contain`.
- The toolbar replaces the 60 px bar and the page head. On a tool page the tool name in the toolbar is the page's `h1`. On home, docs, privacy and 404 the toolbar has no title and the `h1` stays in the page content. The blurb, facts, how-to and FAQ move behind the ⓘ button (see section 3). "Docs" and "Privacy" links leave the toolbar for the sidebar foot.
- The inspector's foot is pinned: progress, result rows and the action button never scroll away. The inspector is `#panel`; its control list is the only part that scrolls, and the run button stays its direct child.
- The sidebar stays visible down to 941 px (today it hides at 1180 px) and collapses to icons on request; the choice is remembered.
- The privacy status keeps its words at every width. Pressing it opens a popover with the four device capability facts that now take a section of the home page.

Phone and narrow windows, 940 px and below:

```
┌──────────────────────────┐
│ ☰  Merge PDF ▾      ⌕  ● │  toolbar, padded by safe-area top
├──────────────────────────┤
│                          │
│          stage           │  takes what the controls leave
│                          │
├──────────────────────────┤
│ a.pdf  b.pdf  + Add      │  file tray
├──────────────────────────┤
│ Settings (scrolls)       │  capped at 40dvh, own scroller
├──────────────────────────┤
│ [ Merge PDF ]   ⤴ Share  │  action bar, padded by safe-area bottom
└──────────────────────────┘
```

- The action bar is not a new element. It is the pinned foot of `#panel`, which on a phone is the bottom region of the window: a capped, scrolling control list above, then progress, results and the run button. It has a solid background, because Safari tints its toolbar from it.
- No tab bar. The bottom edge belongs to the action. Tools are reached from ☰, which opens the tool switcher as a modal full-height `<dialog>` with 48 px rows, a filter field at the top and recents first. The drawer and its non-modal behaviour go. The title is plain text (the `h1`), not a button; ignore the ▾ in the sketch.
- Controls reach 44 px under `@media (pointer: coarse)` through size tokens.

### 2. Home becomes the launcher

One viewport, no headline section:

```
┌───────────┬──────────────────────────────────────────────────────┐
│ sidebar   │  ┌────────────── drop target (spindle) ────────────┐ │
│           │  │  Drop files, paste, or  [Choose files] [Scan]   │ │
│           │  └─────────────────────────────────────────────────┘ │
│           │  Recent     Compress image · Merge PDF · Photo editor│
│           │  Images     Convert · Compress · Resize · Crop · …   │
│           │  PDF        Merge · Split · Compress · Sign · …      │
│           │  Video      Trim · Convert · Remove metadata         │
└───────────┴──────────────────────────────────────────────────────┘
```

- The spindle stays as the one flourish and as the drop target, at a fixed 140 px. It still spins up when a file is over the window.
- Dropping a file shows the routing chips in place, as now.
- The full catalogue is the sidebar and the palette; home shows recents and a hand-picked list per kind, kept as an id array in `src/data/tools.ts`: up to eight for images and PDF, all five for video. The filter field and its sticky header go.
- The `h1` becomes one quiet line above the drop target ("Lathe: files stay on this device"). The "What is Lathe" text, proof points and guide links stay in the HTML below the first viewport in a browser tab and are hidden when installed.
- On a phone: drop target with "Choose files", "Scan with camera" and "Paste", then recents, then the three kinds as rows that open the tool switcher filtered to that kind.

### 3. Search prose without the website

The crawlable content stays in each tool page's HTML, in an element after the window: the facts, how-to, FAQ, and the "Other conversions" and "Related tools" navs, unchanged.

- In a browser tab: the window is exactly the first viewport. The prose and a one-line footer follow below it, reached by scrolling the page or by ⓘ, which scrolls to it. This is the one place the page scrolls.
- Installed (`@media (display-mode: standalone), (display-mode: window-controls-overlay)`): the prose and footer are `display: none` and the body cannot scroll. ⓘ opens the same content in a dialog.

This keeps today's indexed text byte-for-byte available to crawlers. It is a deliberate compromise: a browser tab can still scroll past the app. See "Decisions for the owner".

### 4. Navigation and state

- **File follows the person.** What is carried is the input files, as loaded, not results (results travel by the existing "Keep going" chips) and not marks, crops or settings.
  - Mechanism: `workbench.ts` owns the files, so it adds one capturing `click` listener on `document` for same-origin links to tool pages. With files loaded it prevents the navigation, converts its `In[]` to `File[]`, calls `stash()`, then sets `location.href` to the link plus `?with=files`. The palette stops assigning `location.href` (`shell.ts:47`) and clicks the selected result's anchor instead, so it takes the same path.
  - The destination takes what its `accepts` allows and says in one line what it left behind.
  - Files over a size ceiling (start at 256 MB total; tune by measurement) are not carried, and the tray says so while they are loaded.
  - The `beforeunload` guard stays exactly as it is (`workbench.ts:609`): a running job or unsaved marks still prompt.
  - Back to the source page shows whatever the browser restores; an empty stage is accepted.
  - Trade-off, accepted: a URL with `?with=files` is never prerendered, so a switch with a file loaded is a normal fast load. Goal 5's instant switch applies to switches with an empty stage.
- **No animation between app pages.** Home and tool pages set no root view-transition animation, and the toolbar, sidebar and inspector frame are held by `view-transition-name`, so only the stage changes. This is CSS on the destination page; no script and no transition types. Docs keep the short fade. The tile-to-header "plate" flight is removed with the plates. The palette opens with no transition when summoned by keyboard.
- **Sidebar scroll position** is restored from `sessionStorage` by a small external classic script placed directly after the sidebar markup, so it runs before the sidebar paints, and again on `prerenderingchange`. Open groups already come from the server (`Base.astro:57`).
- **Back** restores the home filter state from the URL.
- **Palette**: typo-tolerant matching and synonyms (compress/shrink/reduce/smaller, merge/join/combine, background/bg), a "no match" row offering the nearest tools, and a retry row when `/tools.json` fails. Fix the `<kbd>` rewrite so only the palette hint changes.

### 5. File out

After a run each result row offers:

- **Download** stays what it is: the filled `a[download]` link in each result row, focused after a run, in every browser.
- **Save as…**, quiet, where `showSaveFilePicker` exists (Chromium desktop), with the suggested name.
- **Share**, quiet, where `navigator.canShare({ files })` is true. On iOS this is how a file reaches Photos.
- **Copy**, quiet, for a single image result where `ClipboardItem` supports its type.
- "Keep going with this result" chips stay.

Receiving shares from other apps (`share_target`) is left out. It needs the service worker to accept a POST and hold the file, but `sw.js:17` ignores non-GET requests, the hand-off key lives in `sessionStorage` which a service worker cannot reach, and any worker-side store would break the "encrypted, deleted on arrival" rule. It is its own design problem.

### 6. Installed app

- Manifest: `display_override: ["window-controls-overlay", "standalone"]`. In overlay mode the toolbar is the title bar: `app-region: drag` on its empty areas, `no-drag` on controls, padded with `env(titlebar-area-x/width)`.
- Safe areas: toolbar pads `env(safe-area-inset-top)`, action bar pads `env(safe-area-inset-bottom)`, sidebar and sheets pad left and right.
- iOS bar tint: body background equals the toolbar colour; the toolbar and the action bar are the edge-fixed elements Safari samples, so both have solid backgrounds. A dialog backdrop must not reach the screen edges on iOS, or it tints the bars.
- Install offer: one quiet row in the sidebar foot, shown after the second visit with a recent tool, using `beforeinstallprompt` where it exists and a two-line instruction on iOS and Safari. Dismissal is remembered.
- A finished job sets the document title while the tab is hidden.

### 7. Chrome hygiene

- `user-select: none` on toolbar, sidebar, labels, buttons and tray; selection stays on results, text output, docs and inputs.
- `-webkit-tap-highlight-color: transparent`, `-webkit-touch-callout: none` on chrome, `touch-action: manipulation` on controls, `overscroll-behavior: none` on the root.
- One pressed style for every pressable thing. Hover styles inside `@media (hover: hover)`.
- `scrollbar-gutter: stable` on pane scrollers.
- A scroll-edge shadow where the inspector's controls are cut off.

### 8. Visual language

Direction: **Steel**, from the loupe report (palette table there; every pair passes contrast and the set is clear of the catalogued template looks). The controls are cut from the logo's steel; brass marks the one live thing on screen.

| Token | Light | Dark | Use |
|---|---|---|---|
| base | #eef1f5 | #0b111d | window |
| surface | #fbfcfd | #131b2b | panes, controls |
| text | #111c30 | #e6ecf5 | |
| muted | #5b6777 | #8a96a8 | secondary text; replaces `--soft` where it failed contrast |
| accent | #1c2f52 | #8496b4 | primary button, selected row |
| live | #785210 | #e2b865 | divider line, progress, focus ring in dark |
| error | #ad2318 | #ff9c90 | always with an icon and words |

- **Type.** Chrome is set in `system-ui`, so it matches the device it runs on. Bricolage stays for the wordmark, the home line and docs headings. Sizes: 13 px controls and 12 px labels on a hovering pointer, 16 px controls on a coarse pointer, tabular figures for every number. A real small scale replaces the 10 sizes loupe counted on the phone home page.
- **Surfaces.** Flat panes divided by one hairline. No grain, no backdrop blur on the toolbar, no pointer-follow glow, no gradient "plates" behind icons: tool icons become single-colour glyphs tinted by kind (steel for images, brass for PDF, green for video). Shadows only on things that float: dialogs, popovers, the dragged page.
- **Shape.** 6 px controls, 10 px panes and dialogs, concentric where nested. The stage keeps its dot grid, without the rounded card around it: it is the window's content area, not a card.
- **Motion.** Tool switch: none. Pane and sheet enter: 120 to 240 ms on the existing ease curve, opacity only under reduced motion. The spring stays for the divider and the dragged page. Entrance staggers on home go.

### 9. Stage and lists

- Wheel and pinch zoom, drag to pan on image and PDF stages, with fit and 100% buttons. Double-click toggles them.
- Merge PDF's tray becomes an ordered list with drag handles and Move up/down buttons, matching its "in any order" claim. Removing a file collapses the row and offers Undo, as the page organiser does.
- The shortcut for run (⌘↵ or Ctrl ↵) is shown on the button on hovering pointers.
- A disabled run button says what is missing and, when pressed with no file, opens the file picker.

## Slices

Each slice ends with something that can be checked in a browser and by a test. Write the test first.

| # | Slice | Done when |
|---|---|---|
| 0 | `tests/shell.spec.ts`: the invariants below, failing. | Tests exist and fail for the right reasons. |
| 1 | Tokens and the window on tool pages, desktop and phone, with chrome hygiene, safe areas and the prose moved under the window. Defects from row 11 fixed here. | On `/merge-pdf` and `/adjust-image` with a file loaded, at 1440x900 and 390x844: the action button is inside the viewport and the window element is exactly `innerHeight` tall. The existing 268 tests pass; the one expected edit is `tests/sw.spec.ts:59`, which names the old home headline. |
| 2 | Home launcher and the status popover. | First tool link is inside the first viewport at both sizes. |
| 3 | Tool switcher dialog, sidebar restore, file carry, palette search fixes. | A photo loaded in `/adjust-image` is present in `/crop-image` after a sidebar click. "comress" and "join pdf" find their tools. The switcher traps focus and closes on Escape. |
| 4 | File out: save picker, share, copy. | Each feature-detected button covered by a test with its API stubbed; the download link unchanged with all three absent. |
| 5 | Installed app: `display_override`, overlay title bar, standalone rules, install row, title on finish, iOS edges. | No automated check exists for installed mode. Done when the owner has run the device checklist below. |
| 6 | Stage zoom and pan, ordered tray with undo, shortcut hints, disabled-button behaviour. | Merge order can be changed by keyboard and by drag. |
| 7 | Docs and privacy pages in the new tokens; regenerate `public/screenshots/*`, OG cards and manifest colours; update `docs/design.md`, `docs/architecture.md`, `docs/device-checklist.md`; CHANGELOG. | `npm run check`, `npm run build`, `npm test` pass. axe run clean on home, a tool page and a doc page at both sizes. |

### Invariants for `tests/shell.spec.ts`

- Tool page, file loaded, 1440x900, 1100x800 and 390x844: run button's bounding box is within the viewport.
- Same sizes: the window element's height equals `innerHeight`, and the stage, sidebar and control list are the scrolling elements, not the window. (Playwright cannot emulate `display-mode`, so the standalone-only rules are on the device checklist.)
- 1100x800: sidebar is visible without pressing anything.
- Phone: with the tool switcher open, `main` is inert and the body does not scroll.
- Every pressable in the toolbar, switcher, tray and action bar is at least 44 px tall in a Chromium context with `hasTouch` and `isMobile` (Chromium only).
- 390 px wide at 200% text size: no horizontal scroll.
- Tool-to-tool navigation with a file loaded: the destination's stage is not empty.
- Crawlable text: each tool page's HTML still contains its h1, "How to use", the FAQ questions and its JSON-LD.

### Device checklist (cannot be automated)

Installed Chromium on desktop: the toolbar is the title bar, drags the window, and its controls still click; no prose or footer; the window does not scroll. Real iPhone (Safari tab and Home Screen app) and real Android phone (Chrome tab and installed): no prose or footer when installed; status bar and home indicator clear of content; Safari toolbar tint matches the action bar; no rubber-band on the window; edge swipe back lands on a painted page; Share delivers a file to Files and Photos; camera scan still works from the installed app. macOS Safari "Add to Dock": plain window, no broken title bar.

## Decisions for the owner

These are calls made in this plan that are yours to overturn.

1. **Browser tab keeps scrollable prose under the app window; the installed app has none.** Safer for search. The alternative, prose only inside the ⓘ dialog everywhere, makes the tab feel as fixed as the installed app but puts indexed text in a closed dialog, and the open Search Console question means the cost is unknown.
2. **No tab bar on phones.** burnish and loupe disagreed; this plan follows burnish: one top-level place, bottom edge for the action.
3. **System font for chrome.** Biggest single lever for native feel, at the cost of Bricolage's character outside the wordmark and docs.
4. **Steel, not Brass, for the action colour.** Brass as an accent collapses with error red for red-green colour vision.
5. **Home shows a short list per kind, not all tools.** The catalogue lives in the sidebar, the switcher and the palette.
6. **The plate flight from tile to tool header is removed**, with the gradient plates it animated.
7. **Download stays the primary button; Save as, Share and Copy are secondary.** Keeps 17 test assertions and one behaviour in every browser. Promoting Share on phones is a later choice.
8. **A tool switch with a file loaded is a normal load, not a prerendered one.** Carrying the file was judged worth more than the instant swap.
9. **This restarts feature work** paused after 1.2.1. `share_target`, from the unbuilt list, is examined and left out (section 5).

## Left to the builder

- Exact grid tracks, the icon-only sidebar's width, and the breakpoint between 900 and 960 px if 941 proves wrong.
- The file-carry size ceiling, by measuring `stash()` time on a 250 MB video.
- Whether the inspector's result rows sit above or inside the pinned foot once several results exist.
- The synonym list for search, and the hand-picked home tools.
- How the camera and other full-screen dialogs meet the iOS edge-tint rule.

## Not verified by this review

- Peer apps were not opened by the loupe run; structural claims about Squoosh, Photopea and Stirling-PDF came from the research agent's memory or secondary sources.
- Nothing was tested on a real phone or an installed app. Safe areas, the iOS tint behaviour and the iOS 27 status-bar blur are from documentation and one blog post.
- Navigation timing was taken on the dev server, not a production build, so goal 5's 100 ms needs a baseline first.
- Dark theme screenshots were not captured in the burnish run.
- No long job was run, so progress behaviour for model downloads, OCR and video was read from source only.
