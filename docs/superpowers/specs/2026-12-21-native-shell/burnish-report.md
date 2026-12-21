# burnish report: Lathe: free image, PDF and video tools that never upload your files

Reviewed 2026-12-21 · 8 screen(s) · 476 surfaces · burnish 1

## Where it stands

*9 surface(s) were stated by the reviewer, not detected.*

Lathe already does much of what the catalogue asks: cross-document transitions, prerendering on intent, a keyboard palette with recents, remembered settings, undo in the page organiser, offline status, reduced-motion handling and a single restrained flourish all measured present. What makes it read as a website is structural, not cosmetic. Tool pages and home are long scrolling documents (1792px and 5187px tall at 1440x900; 2205px and 7560px on a phone) where the four peers opened are one viewport tall; on a phone the action button sits at the bottom edge of the first screen and the Download link lands off screen after a run; results leave only as browser downloads; and the installable app is never offered and ignores the safe areas it asked for. The roadmap starts with the shell (fixed bench window, phone action bar and settings sheet, safe areas, instant tool switches), then the file flow (system save and share, carrying the open file between tools, share target), then home as a launcher, then smaller fixes to search, selects and keyboard hints. Nothing proposed adds a new flourish or a UI framework, and every tool page stays a separate static document. Fix first, outside the roadmap: on Windows and Linux every keyboard hint on the page, including Esc, the arrows, Enter and /, is overwritten with "Ctrl K" (src/app/shell.ts:53).

*That summary was written before the refute pass, which struck p1, p4, p11, p12, p14. The roadmap below is current.*

Already there: 8 foundation, 6 feel, 15 flow, 1 signature.

First three moves: **layout.safe-areas** (s0); **layout.input-capability-queries** (s0); **scroll.contain-inner** (s134, s61).

## House rules

- **navigation and state.** A Lathe work screen is a window, not a document: with a file loaded, the bench fills the viewport and only the rail, the panel and the stage move inside it. Text written for search stays in the page but below or behind the bench, never between the person and the action. *(from p17, p25, p1, p6, p5)* Check this rule: p1 fell in the refute pass.
- **navigation and state.** On a phone the bottom edge belongs to the current tool's action and result. No tab bar or other navigation is placed there; Lathe has one top-level place, the workbench. *(from p18, p12, p3, r59)* Check this rule: p12 fell in the refute pass.
- **navigation and state.** A file the person has opened stays with them: across tools, across Back, and out to the system through Save, Share and incoming shares. Typed text is never carried or stored. *(from p24, p19, p20, p29, p26, p8)*
- **motion.** Switching between tools is instant. Motion is kept for entering a tool from the workbench (the plate) and for a result arriving (the divider sweep); the palette opens without a transition when summoned by keyboard. *(from p10, p9, r45, r50, r44)*
- **emphasis.** Lathe has one flourish, the spindle on the workbench. Nothing else glows, tilts or bursts; the tool screens stay quiet. *(from r46, r42, r54)*
- **feedback and messages.** Messages appear inline beside what they concern, in the panel, the tray or the list; Lathe adds no toast region. A control that cannot act yet does the next useful thing or says what is missing. *(from p7, p8, p15, p30)*
- **forms.** A setting with two to four options shows them all at once; longer lists use a select, native on phones. Settings apply and are remembered as they change; only producing a file is an explicit step. *(from p4, p13)* Check this rule: p4 fell in the refute pass.
- **lists and data.** Finding a tool forgives the query: near-misses and everyday words reach the tool, and an empty result always says so and offers the nearest tools. *(from p16, p15, p30)*
- **loading.** Waits under a second show nothing new; longer jobs keep the determinate meter with Cancel, and report completion in the tab title when the person has looked away. No skeletons: Lathe's pages are static. *(from p27, r44, r51, r52, r43)*
- **keyboard.** Every shortcut is shown on the control it triggers, with the label for the person's platform, and hidden on touch layouts. Hover effects exist only where there is a hovering pointer. *(from p23, p2, p21)*
- **navigation and state.** Install and system integration are offered, not pushed: the install line appears only to someone who has already come back, and platform features (title bar overlay, save dialog, share sheet, share target) are added only with the plain web behaviour left intact beneath them. *(from p28, p21, p19, p20, p29)*

## Roadmap

### 1. Safe areas respected · adopt
- What: `layout.safe-areas`, form `bar-inset` [none]
- Where: [src/styles/global.css:41](src/styles/global.css#L41) (product)
- Because: Lathe's Base.astro sets viewport-fit=cover and the manifest installs it standalone, yet global.css contains no env(safe-area-inset-*) at all, so on a notched phone in landscape or installed, the sticky bar, the rail drawer and any bottom bar sit under the notch and the home indicator.
- Evidence: p.platforms, p.traits
- Cost: effort S; a11y: 2.5.8 targets stay clear of system gestures; risk: low
- Grade: V · tier foundation · refute: stands
- Verify: Installed on an iPhone, landscape and portrait: the bar's controls and the bottom-most control clear the notch and the home indicator.

### 2. Hover styles keyed to input, not width · adopt
- What: `layout.input-capability-queries`, form `gated-hover` [none]
- Where: [src/styles/global.css:149](src/styles/global.css#L149) (product)
- Because: Lathe has 19 hover rules and none is inside a hover media query, and a pointermove listener paints a light on tiles and the bay; on a phone, where the owner wants it to feel native, a tapped tile keeps its lifted hover state until the next tap.
- Evidence: s0.hover_gated, s0.hover_rules, p.input
- Cost: effort S; a11y: none; focus-visible styles stay outside the query; risk: low
- Grade: V · tier foundation · refute: stands
- Verify: On a touch device tap a tile and return with Back: no tile shows the hover lift.

### 3. Contained inner scroll · adopt
- What: `scroll.contain-inner`, form `contain` [none]
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > div:nth-of-type(3)), [src/layouts/Base.astro:66](src/layouts/Base.astro#L66) (u1 #palette-list)
- Because: Lathe's settings panel has its own scrolling controls region (eleven sliders on the photo editor) that measured uncontained, so reaching its end scrolls the whole tool page and carries the stage away mid-adjustment.
- Evidence: s134.contained, p.input, p.platforms
- Cost: effort S; a11y: none; risk: low
- Grade: V · tier foundation · support: limited per webstatus (Chrome 144, Firefox 150, no Safari entry) and MDN, checked 2026-12-20 on webstatus.dev; the basic `contain` value has · refute: stands
- Verify: On adjust-image scroll the controls to the last slider and keep scrolling: the stage stays put.
- Also on s61 (p5): Lathe's palette list scrolls up to 30 results inside a modal dialog and measured uncontained, so a wheel or swipe past its end moves the page behind the palette. Verify: Open the palette on home, scroll the list past its end: the library behind does not move.

### 4. Cross-document view transitions · adapt
- What: `nav.cross-document-transitions`, form `instant` [none], adapted: Tool-to-tool navigation (rail, palette, related links) swaps with no root animation while the bar and rail keep their view-transition names so they hold still. The plate morph stays only for home tile to tool and back, which is entering a tool, not switching.
- Where: [src/styles/global.css:310](src/styles/global.css#L310) (product)
- Because: Lathe already runs a cross-document transition on every navigation: the old page fades out over 140 ms, the new one fades and rises over 220 ms, and the tool plate travels for 520 ms. Switching tool from the rail is the constant path for a repeat user, and there the fade and rise make each switch read as a web page loading instead of a pane changing.
- Evidence: p.frequency, s0.reduced_motion, s0.motion_tokens
- Cost: effort S; a11y: 2.3.3 already honoured: reduced motion turns navigation transitions off (global.css:351); risk: needs a way to tell tool-to-tool from home-to-tool (view-transition types set in pageswap/pagereveal, or a class on the root)
- Grade: V · tier feel · support: cross-document-view-transitions Baseline newly available 2026-12-08 (Chrome 2024-06-11, Safari 2024-12-11, Firefox 2026-12-08), checked 2026 · refute: stands
- Verify: From compress-image click Resize image in the rail: bar and rail do not flicker and the bench content changes with no fade; from home click a tile: the plate still travels to the page head.

### 5. Edge hints only where more content is · adopt
- What: `surface.scrollability-hints`, form `edge-shadow` [micro]
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > div:nth-of-type(3))
- Because: On Lathe's photo editor at 1440x900 the controls region scrolls inside the panel and the last control, Format, is cut off mid-label directly above the Save photo button with nothing showing that more lies below.
- Evidence: s134.contained, p.input
- Cost: effort S; a11y: decorative only; must not cover the focused control (2.4.11); risk: low
- Grade: V · tier feel · support: container scroll-state queries limited (Chrome 144); scroll-driven animations newly available 2026-10-27; checked 2026-12-20 on webstatus.de · refute: stands
- Verify: On adjust-image at 1440x900 a shadow shows at the bottom of the controls until Format is scrolled into view, then disappears.

### 6. Disabled control says why · adapt
- What: `feedback.disabled-says-why`, form `explain-on-press` [none], adapted: Instead of a message, pressing the not-ready button opens the file picker (the same input the stage uses); the button stays focusable with aria-disabled and its accessible description says 'Add a file first'.
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > button)
- Because: On every Lathe tool the action button is greyed out until a file is on the stage, and on a phone it sits a full screen below the drop area, so a person who scrolls to it finds a dead button with nothing saying a file is needed.
- Evidence: p.input, p.traits
- Cost: effort S; a11y: 4.1.2 name, role, state via aria-disabled and aria-describedby; risk: tools that take typed text instead of a file (noInput) keep today's behaviour
- Grade: C · tier feel · refute: unsure
- Verify: On compress-image with no file, tap the action button: the file picker opens; a screen reader reads 'Add a file first'.

### 7. Removed rows collapse, Undo restores in place · adapt
- What: `list.remove-collapse-undo`, form `undo-in-slot` [none], adapted: No toast region is added. An Undo chip takes the removed file's place in the tray until the next action or run, the same way the organiser's Undo delete button already works.
- Where: [src/app/workbench.ts:180](src/app/workbench.ts#L180)
- Because: Lathe's page organiser already offers 'Undo delete', but the file tray under the stage does not: × drops the file at once, and getting it back means finding it on disk again and, on Scan to PDF, redoing its corners and turns.
- Evidence: p.frequency
- Cost: effort S; a11y: 4.1.3 announce 'removed, Undo available' through the existing status region; focus moves to Undo; risk: the removed file's bytes stay in memory until Undo is dismissed
- Grade: S · tier feel · refute: stands
- Verify: On merge-pdf add three files, remove the second, press Undo: it returns in second place with its settings.

### 8. Dialog and popover enter and exit in CSS · adapt
- What: `motion.top-layer-enter-exit`, form `instant` [none], adapted: Keep the existing 220 ms entrance for the pointer route (the Find a tool button); when the open comes from the keyboard shortcut, open and close with no transition.
- Where: [src/layouts/Base.astro:45](src/layouts/Base.astro#L45) (u1 dialog)
- Because: Lathe's palette already fades and scales in with @starting-style over 220 ms, including when it is opened with Cmd/Ctrl+K; a keyboard-opened finder that a weekly user hits to switch tools should be there on the keystroke.
- Evidence: p.frequency
- Cost: effort S; a11y: none; risk: low
- Grade: V · tier feel · support: @starting-style newly available since 2024-08-06; overlay limited (Chromium 117 only), checked 2026-12-20 on webstatus.dev; fallback: entry  · refute: stands
- Verify: Press Cmd/Ctrl+K: the palette is fully drawn in the next frame and typed characters are never dropped; clicking Find a tool still eases in.

### 9. Fixed app window, panes scroll inside · adapt
- What: `shell.app-window`, form `window-then-page` [none], adapted: Both forms, chosen by context. In a browser tab the first viewport is the fixed bench (bar, rail, stage, panel; only rail and panel scroll) and the article stays in the document below it, reached by one labelled 'About this tool' control, because the tool pages are search landing pages and their text must stay. In the installed window (display-mode: standalone) the article and footer leave the layout and open from an Info control instead.
- Where: [src/pages/[tool].astro:34](src/pages/[tool].astro#L34) (product)
- Because: A Lathe tool page is a document with a tool at the top: with a file loaded, compress-image is 1792px tall in a 900px window and 2205px tall on a 390x844 phone, and the bench scrolls away to an 'at a glance' table, a how-to and an FAQ. Squoosh, tldraw, the Photopea app and iLovePDF's tool page all measured exactly one viewport tall. That page scroll is the main reason the product reads as a website.
- Evidence: p.core_verbs, p.traits, p.platforms, l1, l6, l8
- Cost: effort L; a11y: 1.4.10 the panes must reflow at 320px and 400% zoom (fall back to the stacked document when the viewport is too short); 2.4.11 focus not hidden; skip link still reaches main; risk: short viewports and tools with tall on-stage editors; the article must stay crawlable and visible in the tab form
- Grade: V · tier flow · depends on layout.container-queries, scroll.contain-inner · refute: stands
- Verify: With a file loaded on compress-image at 1440x900, wheel over the stage: the bench does not move and the action stays in view; 'About this tool' brings up the article. Installed, document scrollHeight equals innerHeight.

### 10. Primary action pinned to the bottom edge on phones · adopt
- What: `shell.bottom-action-bar`, form `action-bar` [none]
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > button)
- Because: On a 390x844 phone Lathe's action button sits at y=817, at the very bottom edge under the stage and every control, and after a run the Download link lands at y=922, off screen, with the page not scrolled and focus moved with preventScroll; the person presses the button and sees nothing happen. Squoosh keeps size, saving and download in one bar on the bottom edge.
- Evidence: p.core_verbs, p.input, s82.count_in_container, l2
- Cost: effort M; a11y: 2.4.11 scroll-padding so focused controls are not under the bar; 2.5.8 target size; result announced through the existing status region; risk: batch results (several files) need a compact summary in the bar with the list one tap away
- Grade: V · tier flow · depends on layout.safe-areas · refute: stands
- Verify: At 390x844 on compress-image: the action is visible with a file loaded without scrolling, and after the run the same bar shows the new size and a save control without scrolling.

### 11. Save through the system save dialog · adopt
- What: `file.save-picker`, form `save-dialog` [none]
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > button)
- Because: Every Lathe result is a blob download link, so the processed file lands in Downloads under a generated name ('home-narrow-compressed.png') and the person goes to find it; an application asks where to put it.
- Evidence: p.core_verbs, p.platforms
- Cost: effort S; a11y: 4.1.3 announce saved or cancelled; risk: Chromium desktop only today; the download link stays as the route everywhere else and for batches (ZIP)
- Grade: V · tier flow · support: limited (MDN marks showSaveFilePicker limited availability), checked 2026-12-21 on developer.mozilla.org; fallback: a download link · refute: stands
- Verify: In Chrome on desktop, Save on a compress-image result opens the system dialog with the suggested name; in Safari and Firefox the same control downloads the file.

### 12. Hand the result to the system share sheet · adopt
- What: `file.share-sheet`, form `share-button` [none]
- Where: [src/app/editors.ts:88](src/app/editors.ts#L88) (u2 #panel > button)
- Because: On a phone a Lathe result is usually on its way somewhere (a message, mail, Files), and today it is a download the person then has to locate in the browser's downloads list.
- Evidence: p.core_verbs, p.input, p.platforms
- Cost: effort S; a11y: 4.1.3; the control is absent, not disabled, where files cannot be shared; risk: some output types (HEIC, JPEG XL, ZIP) may be refused by canShare and then only Save shows
- Grade: V · tier flow · depends on shell.bottom-action-bar · support: limited (MDN marks navigator.share limited availability), checked 2026-12-21 on developer.mozilla.org; fallback: the download link alone · refute: stands
- Verify: On an iPhone or Android phone, Share on a result opens the system sheet with the file attached.

### 13. Pinch, wheel and keys zoom the canvas · adopt
- What: `gesture.stage-zoom-pan`, form `zoom-pan` [none]
- Where: [src/app/editors.ts:39](src/app/editors.ts#L39)
- Because: Lathe's stage shows the photo or page at fit-to-view only; there is no wheel or pinch handling in src/app, so a person cannot look closely at compression artefacts in the before/after view or check a redaction box covers the text. Squoosh's stage zooms with a typed percentage and +/- over a full-window image.
- Evidence: p.core_verbs, p.input, l3
- Cost: effort L; a11y: 2.5.1 and 2.5.7: +, - and 0 keys and visible buttons give the single-pointer path; 1.4.4; risk: the crop, corner, signature and redaction editors already use one-finger drag, so pan takes two fingers or a held space key there
- Grade: V · tier flow · depends on shell.app-window · refute: stands
- Verify: On compress-image, ctrl+wheel and pinch zoom about the pointer with the divider still usable; 0 returns to fit.

### 14. Typo tolerance and aliases · adopt
- What: `search.typo-tolerance`, form `aliases` [none]
- Where: [src/app/shell.ts:170](src/app/shell.ts#L170) (u1 #lib-filter)
- Because: Picking the right tool is one of Lathe's two core actions, and its palette matches only exact substrings: in this run 'comress' found nothing, 'reduce size', 'make smaller', 'join pdf' and 'bg remove' found nothing, and 'esign' returned two colour tools because it sits inside 'design'.
- Evidence: p.core_verbs, p.audience, p.purpose
- Cost: effort M; a11y: none; risk: an alias list per tool in src/data/tools.ts has to be kept up as tools are added; one-edit matching must rank below exact matches
- Grade: R · tier flow · refute: stands
- Verify: 'comress', 'join pdf', 'make smaller' and 'bg remove' each list the expected tool first; 'esign' lists Sign PDF first.

### 15. Zero-result recovery · adapt
- What: `search.zero-results`, form `corrected-query` [none], adapted: Applied to the palette list rather than the home filter: when nothing matches, the list says so, shows the closest tools by loose match, and ends with a link to request a tool (the repo's tool-request issue form).
- Where: [src/app/shell.ts:170](src/app/shell.ts#L170) (u1 #lib-filter)
- Because: Lathe's home filter already says 'No tool matches that', but the palette, which is the search on every page, shows a blank list: 'comress', 'reduce size', 'make smaller', 'join pdf' and 'bg remove' each returned nothing and no message in this run.
- Evidence: p.purpose, p.audience
- Cost: effort S; a11y: 4.1.3: the result count or 'no match' is announced; combobox aria-activedescendant cleared; risk: low
- Grade: R · tier flow · depends on search.typo-tolerance · refute: stands
- Verify: Type 'comress' in the palette: Compress image and Compress PDF are offered under a 'closest matches' line; type 'zzzz': a no-match line and the request link show.

### 16. Offer install at the right moment · adapt
- What: `pwa.install`, form `after-task` [none], adapted: With no accounts or analytics, 'returning' is read from what Lathe already stores: the offer appears in the result area only once the local recent-tools list holds two or more tools and a run has just finished, as one quiet line with an Install button (the held beforeinstallprompt) or, on iOS, the Add to Home Screen steps. Dismissal is remembered locally. A permanent 'Install Lathe' item also sits in the rail foot.
- Where: [src/app/shell.ts:53](src/app/shell.ts#L53) (product)
- Because: Lathe ships a full manifest (standalone, file handlers, shortcuts, screenshots) and a service worker, and nothing in the interface says it can be installed; the people the owner wants to give an app to never learn there is one.
- Evidence: p.frequency, p.traits
- Cost: effort M; a11y: a real button, not a toast; dismiss is reachable by keyboard; risk: must never show to a first-time search visitor or inside the installed window
- Grade: V · tier flow · support: beforeinstallprompt limited (Chrome 76, Chrome Android 76, Edge 79; no Firefox or Safari), checked 2026-12-20 on webstatus.dev; fallback: br · refute: stands
- Verify: Fresh profile: no offer on the first tool. After using a second tool and finishing a run in Chrome: the line shows, Install opens the browser's install dialog, and dismissing it keeps it away.

### 17. Receive shares from other apps · adopt
- What: `pwa.share-target`, form `files-post` [none]
- Where: [public/manifest.webmanifest:86](public/manifest.webmanifest#L86) (product)
- Because: Lathe's manifest already registers file handlers so a desktop 'Open with' lands on the workbench's routing chips, but on a phone, where a photo or PDF usually starts in another app's share sheet, Lathe is not in the list and the person has to save the file and find it again from Lathe.
- Evidence: p.core_verbs, p.platforms, p.traits
- Cost: effort M; a11y: none beyond the existing routing chips; risk: Android only; the service worker must take the POST, put the files in the existing stash and redirect to home, and nothing may leave the device
- Grade: V · tier flow · support: limited (Chrome 89 desktop, Chrome Android 76, Edge 89; no Safari or Firefox), checked 2026-12-20 on webstatus.dev; fallback: a paste or upl · refute: stands
- Verify: Installed on Android, share a photo from the gallery to Lathe: home opens with 'What should happen to <name>?' and the routing chips.

### 18. Installed window uses the title bar · adopt
- What: `pwa.window-controls-overlay`, form `titlebar` [none]
- Where: [public/manifest.webmanifest:7](public/manifest.webmanifest#L7) (product)
- Because: Installed on desktop, Lathe opens as a standalone window with the system title bar stacked above its own 60px bar, which already holds only the brand, Find, two links and the status pill and has room to be the title bar.
- Evidence: p.traits, p.platforms
- Cost: effort S; a11y: 2.5.8; Find and the links stay no-drag; risk: Chromium desktop only; elsewhere the standalone window is unchanged
- Grade: V · tier flow · support: limited (MDN marks the Window Controls Overlay API limited availability), checked 2026-12-21 on developer.mozilla.org; fallback: the standal · refute: stands
- Verify: Installed from Chrome or Edge with the overlay enabled: Lathe's bar is level with the window controls and dragging its empty area moves the window.

### 19. Shortcut hints where the action lives · adopt · rests on a reviewer-stated fact
- What: `kbd.shortcut-hints`, form `inline-hints` [none]
- Where: [src/app/workbench.ts:614](src/app/workbench.ts#L614)
- Because: Lathe runs the current tool on Cmd/Ctrl+Enter (src/app/workbench.ts:614) and shows that nowhere, while Cmd+K and / are shown on their fields; the action a repeat user presses most is the one whose shortcut is hidden.
- Evidence: s476.shortcuts, p.input
- Cost: effort S; a11y: aria-keyshortcuts on the button; the hint is hidden on touch layouts; risk: the platform label must be set per key, see the Windows label defect
- Grade: V · tier flow · refute: stands
- Verify: On desktop the action button shows ⌘↵ on macOS and Ctrl ↵ on Windows; at 390px no hint shows.

### 20. The URL holds the view state · adopt
- What: `nav.url-as-state`, form `replace-debounced` [none]
- Where: [src/layouts/Base.astro:47](src/layouts/Base.astro#L47) (u1 #images > div > div:nth-of-type(1) > ul)
- Because: On Lathe's home, choosing PDF, typing 'merge' in the filter, opening the tool and pressing Back returned to All with an empty filter and a different scroll position in this run, so the person starts the hunt again each time they come back from a tool.
- Evidence: s44.state_in_url, p.frequency
- Cost: effort S; a11y: none; risk: the query must not collide with ?q= (opens the palette) or ?with= (file hand-off); canonical stays the bare URL
- Grade: V · tier flow · refute: unsure
- Verify: On home choose PDF and type 'merge', open Merge PDF, press Back: PDF is still selected, 'merge' is in the filter and the same tiles show.

### 21. Long jobs run in the background and report back · adapt
- What: `load.long-job-survives`, form `notify-on-done` [none], adapted: No job tray and no notification permission. When a run finishes or fails while the tab is hidden, the document title changes to say so until the tab is seen again, and the installed app sets and then clears its icon flag. Jobs still end if the person navigates away, which the existing leave warning covers.
- Where: [public/sw.js:5](public/sw.js#L5) (u2 body)
- Because: Lathe's slow jobs (a first model download of up to about 141 MB, OCR over a PDF, re-encoding a video) run in the tab, and a person who switches to another tab or app while waiting gets no sign when the result is ready.
- Evidence: p.core_verbs
- Cost: effort S; a11y: title change is read by screen readers on return; the in-page status announcement stays; risk: icon flag is not available in every browser and is skipped where missing; long jobs were not run in this review
- Grade: V · tier flow · refute: stands
- Verify: Start an OCR run, switch tabs: when it finishes the tab title reads 'Done' with the tool name, and reverts on return.

### 22. Recoverable error message · adopt
- What: `status.recoverable-error`, form `request-failure` [none]
- Where: u2 body
- Because: When Lathe's tool index request was held to fail, the page showed nothing: the palette catches the error and draws an empty list (src/app/shell.ts:38), so on a flaky connection 'Find a tool' opens blank and looks broken.
- Evidence: s159.error_generic, s159.error_retry
- Cost: effort S; a11y: 4.1.3 the message is in the list's live region; risk: low; the fetch already resets itself for a retry
- Grade: V · tier flow · refute: stands
- Verify: Block /tools.json and open the palette: it says the tool list could not be loaded and offers Try again; unblock and retry fills the list.

## Off catalogue

### 1. When a file is open on the bench, moving to another tool from the rail, the pale · adapt
- What: When a file is open on the bench, moving to another tool from the rail, the palette or a related link opens that tool with the same file already on its stage., adapted: Reuses the existing stash hand-off (src/app/client.ts stash/unstash, ?with=files) rather than new storage: an in-site link clicked while input files are on the stage stashes the original inputs when the target tool accepts their type and they are under a size limit, and otherwise navigates as today.
- Where: [src/app/shell.ts:155](src/app/shell.ts#L155) (u2 #rail)
- Because: Lathe is a set of single-purpose tools, and a person with a photo open in Compress image who realises they wanted Resize has to pick the file again; the result chips ('Keep going with this result') and the home routing chips already hand files across pages through a short-lived stash, but the rail and the palette, the routes used most, open an empty bench.
- Evidence: p.core_verbs, p.frequency
- Cost: effort M; a11y: announce 'Opened with <file name>' through the status region on arrival; risk: speculation rules prerender links on hover, so the stash must be written on click before navigation as the chips do; storage-full falls back to an empty bench with the existing notice
- Grade: J · tier flow · refute: stands
- Verify: Load a photo in compress-image, click Resize image in the rail: Resize opens with the same photo on its stage. Click Merge PDF: it opens empty.

- Avoid when: Tools that do not accept the file's type (open them empty). Files large enough that copying them delays the navigation. Carrying anything typed, such as a password or redaction terms.

### 2. The home screen is a launcher that fits one viewport: the drop area, recent and  · adapt
- What: The home screen is a launcher that fits one viewport: the drop area, recent and pinned tools, and the tools as a compact grid switched by kind, with descriptions shown on demand., adapted: The catalogue is kept, not deleted, because home carries the tool list for search: in a browser tab the first viewport is the launcher and the full described list, device section and About copy follow below it as today. In the installed window the launcher is the whole screen: the kind switch (All, Images, PDF, Video) pages a compact icon-and-name grid inside it, descriptions appear in the palette and on focus, and the About and device sections move to /docs.
- Where: [src/pages/index.astro:19](src/pages/index.astro#L19) (u1 #bay)
- Because: Lathe's home is 5187px tall on desktop and 7560px on a phone: 92 tool rows each with a sentence of description, a device capability section and a 'What is Lathe?' block. The drop area that routes a file, the thing the page exists for, is the first 300px; the rest is a catalogue, and it is what the owner describes as a website listing tools. The Photopea app opens on a one-screen home with a drop target and sources; its selling page is a separate document.
- Evidence: p.core_verbs, p.audience, p.frequency, l6
- Cost: effort L; a11y: 1.4.10 grid reflows to two columns at 320px; tool names stay visible text, not icon-only (1.1.1, 2.4.4); risk: 92 names must stay scannable in a compact grid; the existing filter and / shortcut must keep working over it
- Grade: J · tier flow · depends on shell.app-window, nav.recents-pins · refute: stands
- Verify: Installed, at 1440x900 and 390x844: home does not scroll as a document, every tool is reachable through the kind switch or filter, and dropping a file still shows the routing chips.

- Avoid when: Removing the tool links or the explanatory copy from the page a search engine reads. Hiding a tool behind more than one tap from home.

## Already there

- `motion.tokens` on s0 (s0.motion_tokens)
- `motion.reduced-motion-complete` on s0 (s0.reduced_motion)
- `surface.color-scheme` on s0 (s0.color_scheme)
- `surface.theme-color-chrome` on s0 (s0.theme_color)
- `type.tabular-nums` on s116, s117, s118, s119, s120, s121, s122, s123, s124, s125, s435 (s116.tabular, s117.tabular, s118.tabular, s119.tabular, s120.tabular, s121.tabular, s122.tabular, s123.tabular, s124.tabular, s125.tabular, s435.tabular)
- `layout.anchor-offset` on s0, s23, s24, s105, s173, s243, s309, s367, s391, s424 (s0.anchor_offset, s23.anchor_offset, s24.anchor_offset, s105.anchor_offset, s173.anchor_offset, s243.anchor_offset, s309.anchor_offset, s367.anchor_offset, s391.anchor_offset, s424.anchor_offset)
- `scroll.contain-inner` on s60 (s60.contained)
- `nav.prerender-on-intent` on s0 (p.platforms)
- `list.reorder-live-slot` on s471 (p.input)
- `motion.css-springs` on s0 (s0.motion_tokens)
- `motion.stage-focus-dim` on s77 (p.platforms)
- `nav.shared-element-expand` on s1 (p.core_verbs)
- `overlay.dialog-light-dismiss` on s77 (p.input)
- `gesture.tracking-1to1` on s474 (p.input)
- `nav.real-links` on s20, s21, s22, s101, s102, s103, s104, s169, s170, s171, s172, s239, s240, s241, s242, s305, s306, s307, s308, s365, s366, s389, s390, s419, s420, s421, s422, s423 (s20.is_anchor, s21.is_anchor, s22.is_anchor, s101.is_anchor, s102.is_anchor, s103.is_anchor, s104.is_anchor, s169.is_anchor, s170.is_anchor, s171.is_anchor, s172.is_anchor, s239.is_anchor, s240.is_anchor, s241.is_anchor, s242.is_anchor, s305.is_anchor, s306.is_anchor, s307.is_anchor, s308.is_anchor, s365.is_anchor, s366.is_anchor, s389.is_anchor, s390.is_anchor, s419.is_anchor, s420.is_anchor, s421.is_anchor, s422.is_anchor, s423.is_anchor)
- `start.teaching-empty` on s472 (p.audience)
- `start.permission-priming` on s0 (p.traits)
- `search.recents` on s19 (p.frequency)
- `kbd.command-palette` on s476 (s476.shortcuts)
- `kbd.single-key-off-switch` on s476 (s476.shortcuts)
- `kbd.layout-aware` on s476 (s476.shortcuts)
- `form.autosave-vs-explicit` on s475 (p.platforms)
- `form.paste-friendly` on s18 (p.audience)
- `form.autocomplete-tokens` on s18 (s18.autocomplete_missing)
- `form.smart-defaults` on s475 (p.frequency)
- `form.textarea-submit` on s235 (p.input)
- `nav.recents-pins` on s0 (p.frequency)
- `nav.remember-last-choice` on s0 (p.frequency)
- `status.offline-queue` on s0 (p.traits)
- `motion.masked-reveal` on s0 (p.core_verbs)

## Considered and rejected

**evidence-thin**
- `type.hierarchy-roles` on s28: Lathe already sets type from --step tokens and the screenshots show one display heading per screen above clearly smaller body and label text; no screen was seen where roles compete.
- `type.line-height-by-size` on s28: Lathe's headings and body read at visibly different leading in the captured screens; nothing seen that this would change.
- `type.tracking-by-size` on s28: Lathe's global.css already carries 19 letter-spacing rules, with the rail's caps labels opened and the display headings tightened in the screenshots.
- `type.three-text-levels` on s33: Lathe has --ink and --soft text tokens and the tool tiles already separate name from description by level; a third level was not seen to be missing.
- `type.balance-pretty` on s25: The absent readings are Lathe's one-word rail and section headings, where balancing changes nothing; the home headline already measures balanced.
- `type.stable-weight` on s21: Lathe's rail marks the current tool with weight 600, but rail items are full-width rows in a column, so no neighbour moves.
- `layout.optical-alignment` on s1: No misaligned icon was seen in Lathe's bar, rail or tiles at the captured sizes.
- `surface.layered-shadows` on s38: Lathe already has --shadow, --lift and --float elevation tokens and the panel and bay show a contact plus ambient shadow in the screenshots.
- `surface.dark-rim-light` on s38: Lathe's dark scheme was not captured in this run, so there is nothing to show its floating panes lack an edge.
- `surface.alpha-borders` on s38: Lathe's borders come from --line and --hair with 19 color-mix uses in global.css; no hard edge was seen on the tinted stage or bay.
- `surface.overscroll-canvas-match` on s0: Lathe's html has no background of its own, so body's --page colour already paints the overscroll canvas, and the bar is a translucent blur over that same colour.
- `surface.banding-avoidance` on s38: No stepped glow or fade was visible on Lathe's bay or capability cards in the light screenshots.
- `gesture.drag-hygiene` on s474: Lathe's crop, corner and mark editors already call setPointerCapture (three sites in src/app/editors.ts) and set touch-action: none on their handles; no stray selection or lost drag was observed.
- `list.no-dead-zones` on s44: Lathe's home tiles are separate cards with an 8px gap by design, not menu rows, and no hover flicker between them was observed.
- `load.interaction-budget` on s0: No interaction timing was measured in this run; Lathe's engines already run in workers (src/app/client.ts) and run() paints 'Working…' in the click's own task, so there is no observed miss to fix.
- `feedback.press-scale` on s1: Lathe's action buttons already scale to .98 on press and its chips and tiles sink (global.css:118, 149, 237); the scan's absent readings are the bar's search field and the home filter segments, and adding a squish to every remaining control is the uniform kit the block warns against.
- `feedback.anti-flicker-guard` on s158: The load the probe held is Lathe's /tools.json for the palette, which shows no indicator at all; there is nothing to delay or hold.
- `list.partial-update` on s44: Lathe's home filter hides tiles in the same frame from data already in the page; there is no wait to show.
- `load.skeleton-layout-true` on s158: Lathe's pages are static HTML; the only held request was the palette's tool index, which fills no visible region.
- `load.progress-perception` on s469: No Lathe job longer than a second was run in this review (the model, OCR and video tools were not exercised), so the meter's pacing on long waits was not seen.
- `surface.press-elevation` on s82: Lathe's action button already measures press feedback and its tiles already rise on hover and settle on press.
- `surface.scroll-edge-shade` on s23: Lathe's bar already has its own translucent blurred background and a hairline bottom border (global.css:41), the case the block excludes.
- `off-catalogue`: Survey v6 (Let a result row be dragged out of the window to the desktop or another app (dragstart with DownloadURL / a File), match): Judged as the scouted block file.drag-out, which cannot be adopted: browser support for dragging a blob out of Lathe's window was not confirmed from the source opened.
- `file.drag-out` on s43: Browser support for dragging a blob out of Lathe's window was not confirmed from the source opened, and Save covers the need.
- `form.validation-timing` on s475: Lathe's settings are sliders, selects and toggles with no invalid state; the one typed value, a colour hex, already reverts when malformed.
- `form.focus-first-error` on s475: Lathe's settings panel has no validation that can fail on submit; where a step is missing (no signature drawn) it already says so beside the action.
- `nav.back-restores` on s0: Whether Lathe's pages are restored from the back/forward cache could not be tested under browser automation; the state that was seen to be lost is covered by nav.url-as-state.
- `load.wait-ladder` on s158: The only held load was Lathe's palette index, which shows nothing by design; job waits already use a determinate meter with Cancel.
- `overlay.back-closes` on s77: Lathe's palette and camera view are native modal dialogs and their behaviour under a phone's back gesture was not tested on a device in this review.

**cost-exceeds-gain**
- `type.text-box-trim` on s1: No off-centre label was seen on Lathe's buttons or chips, so trimming would add a not-yet-baseline property for no visible change.
- `form.field-sizing` on s235: The only textarea the scan reached is the redaction terms box on one Lathe tool, a short list typed once; it is not on the path the owner's goal is about.
- `i18n.locale-format` on s116: Lathe's interface is English only (lang=en) and its live numbers are slider values and file sizes inside English sentences; locale grouping would mix conventions within one line.
- `overlay.invoker-commands` on s77: Lathe's palette is also opened by Cmd/Ctrl+K and by a ?q= address-bar search, so its script stays either way; moving one click handler to an attribute changes nothing a person can feel.
- `feedback.number-roll` on s116: Lathe's live numbers are slider readouts that change many times a second while dragging, which is exactly where the block says not to roll digits.
- `list.empty-transition` on s472: Lathe's stage empties only when the person removes their own last file, which is a reset, not a result worth staging.
- `motion.height-auto` on s62: The disclosures are the groups in the rail of Lathe, opened one after another while hunting for a tool; the block itself leaves lists opened in a row instant, and animating them would slow the path the owner wants snappy.
- `overlay.search-expand` on s19: Finding a tool is one of Lathe's two core actions, and the bar already shows a full 'Find a tool' field at every width; collapsing search to an icon is what the block says not to do where search is a main task.
- `scroll.rubber-band-custom` on s474: Lathe's draggable things are crop handles, page corners and redaction boxes, where a hard stop at the image edge is the precise behaviour.
- `start.contextual-tips` on s0: A Lathe tool is one drop area, a few controls and one button; tips would explain what the labels already say.
- `search.autocomplete` on s19: Lathe has 92 tools and both the home filter and the palette already show matching tools as you type; query suggestions would be a second list over the same small set.
- `search.scope` on s19: Lathe searches one kind of thing, its tools; the field already says 'Find a tool'.
- `pwa.badging` on s0: Lathe has nothing unread or pending to count; the one use, a flag when a hidden job finishes, is covered under load.long-job-survives.
- `overlay.message-routing` on s78: Lathe has no toasts; every message is already inline in the panel or the bar's status pill, so there is no routing to fix.

**native-does-it**
- `overlay.find-in-page-collapsed` on s62: Lathe's rail groups are native details elements (src/layouts/Base.astro:58), which the browser already searches and opens on a match.
- `list.keyboard-navigation` on s44: Lathe's home and rail lists are plain links reached by Tab, and the palette already moves an active-descendant cursor with the arrow keys.

**no-surface**
- `feedback.haptics-semantic`: Named in survey v32, but no surface of the kind it needs was found or added.
- `list.swipe-actions` on s44: Lathe's lists are link tiles to tools and a file tray; none has a per-row action a swipe could stand in for.
- `viz.length-position` on s59: The canvas the scan read as a chart is Lathe's decorative lathe spindle; the product draws no quantities.
- `viz.table-access` on s59: The only canvas on Lathe's home is the decorative spindle, already aria-hidden.
- `load.stale-while-revalidate` on s158: Lathe has no server data to go stale; pages are static and files stay in the tab.
- `fl.particle-burst` on s168: Lathe's checkboxes are settings toggles such as 'keep bookmarks', not completed tasks; there is nothing to celebrate on them.

**frequency**
- `feedback.button-to-progress` on s82: Lathe's run button is pressed on every job, so only a still or micro form is allowed, and the one moving form here is large; most runs also finish under a second (compress-image measured 558 to 617 ms), which the block excludes.
- `feedback.selection-glide` on s21: Lathe's rail is on every tool page and holds 80 links across a full page load; a constant surface takes no motion, and the indicator would have to travel hundreds of pixels.

**conflict**
- `off-catalogue`: Survey v1 (Make the tool page an app window: bar, rail, stage and panel fill exactly 100dvh with inner scroll only in the panel and): Not a second proposal: judged in this packet as the scouted block shell.app-window, which says the same thing.
- `off-catalogue`: Survey v2 (Pin the primary action and the result's Download in a bottom action bar on phones. Measured at 390x844: after a run the ): Not a second proposal: judged in this packet as the scouted block shell.bottom-action-bar.
- `off-catalogue`: Survey v4 (Replace the hamburger drawer with a bottom tab bar (Workbench, Tools, Recent, Find) inside the safe area; the rail stays): Judged as the scouted block nav.bottom-tabs and rejected there: Lathe's tool screens need the bottom edge for the action, and the workbench is its only top-level place.
- `off-catalogue`: Survey v5 (Save like an app: showSaveFilePicker where supported (Save / Save as with a remembered directory), navigator.share({file): Not a second proposal: judged in this packet as the scouted blocks file.save-picker and file.share-sheet.
- `off-catalogue`: Survey v9 (Installed desktop window: display_override window-controls-overlay, with the bar becoming the draggable title bar (app-r): Not a second proposal: judged in this packet as the scouted block pwa.window-controls-overlay.
- `off-catalogue`: Survey v39 (Stage zooms and pans: pinch and two-finger pan on touch, wheel/trackpad and +/-/0 keys on desktop, with a zoom readout, ): Not a second proposal: judged in this packet as the scouted block gesture.stage-zoom-pan.
- `nav.bottom-tabs` on s102: Lathe's tool screens need the bottom edge for the action bar, and the product has one top-level place, the workbench, with 92 tools beneath it; a tab bar would invent destinations. The phone equivalent of the rail is a back-to-workbench control and Find in the bar.

**register**
- `fl.velocity-tilt` on s89: Lathe's balanced register allows one flourish and the home spindle already holds it; the photo editor's sliders are also precise readouts, which the block excludes.

**refuted**
- `layout.container-queries` on s0: Avoid holds: the bench only ever lives in the one main column and the rail's presence is itself set by a viewport query (global.css:81, 1180px; bench at 940px), with no user-collapsible rail or resizable pane, so viewport queries already determine its width and the Verify scenario does not exist.
- `form.customizable-select` on s100: Fit does not match: workbench.ts:53 renders plain native <select>, not a custom listbox, so base-select only restyles in Chromium; the segmented-control half is a different pattern that should be proposed on its own.
- `nav.large-title-collapse` on s105: Avoid holds: a tool page is a dense detail screen, several tool names exceed 15 characters, and the 390px bar is already full (menu, brand, Find a tool, status), while the sticky stage rule (global.css:358) already reclaims the space once the head scrolls off.
- `overlay.sheet-detents` on s468: The product already keeps the photo pinned while sliders scroll under it at phone width (global.css:355-360, .stage:has(.frame) sticky), and the panel is an 11-slider long form, which the Avoid excludes from sheets.
- `start.sample-data` on s0: Avoid holds: visitors arrive from a search with their own file and the first action is a drop that takes seconds, so a sample delays the real thing and adds bundled assets to every tool.

**screened out** (the surface qualifier each needs holds nowhere here): `adaptive.foldables`, `gesture.keyboard-avoidance`, `surface.hue-consistent-neutrals`, `type.proximity-grouping`, `layout.logical-properties`, `feedback.icon-swap-crossfade`, `feedback.sound-restraint`, `motion.interruptible`, `motion.softer-exits`, `nav.directional-transitions`, `overlay.interest-hovercard`, `scroll.pull-to-reveal`, `form.save-status`, `form.forgiving-formats`, `load.degraded-partial`, `nav.peek-split-view`, `overlay.selection-toolbar`, `notif.granular`, `notif.panel`, `trust.all-in-price`

## Ruled out by profile

- `start.checklist`: needs trait:setup
- `start.defaults-postpone`: needs trait:setup
- `status.conflict`: needs trait:multi-user

## Scouted this run

| id | product | point | opened |
|---|---|---|---|
| l1 | Squoosh | The document never scrolls: body overflow is hidden and scroll height equals the viewport (900/900 desktop, 844/844 phone) on the start screen and in the editor. The image fills the whole window and every control floats over it. | [2026-12-21](https://squoosh.app/) |
| l2 | Squoosh | In the editor the output size, the percentage saved and the Download button sit in one bar pinned to the bottom corner on desktop and across the bottom edge on a phone, updating live as settings change; there is no separate run step and no result list. | [2026-12-21](https://squoosh.app/) |
| l3 | Squoosh | On a 390px phone the settings panels collapse to two bottom rows with an expand chevron each; the image stays full screen behind them. The before/after divider turns horizontal on the phone. Zoom has -, a typed percentage and + in a floating control. | [2026-12-21](https://squoosh.app/) |
| l4 | Squoosh | The start screen offers four sample images with their sizes beside the drop target, and says Paste as a peer of Drop. A snackbar reports "Ready to work offline". | [2026-12-21](https://squoosh.app/) |
| l5 | tldraw | The page is one fixed canvas (scroll height equals viewport). On a phone the tool bar is a floating row above the bottom edge with undo, redo, delete and duplicate in a second row over it; the top holds only the name, a menu and one action. | [2026-12-21](https://www.tldraw.com/) |
| l6 | Photopea | The marketing page and the application are separate documents: the landing page scrolls (2780px) and sells; "Start using Photopea" opens a fixed 900/900 window with a desktop menu bar (File, Edit, Image, Layer, Select, Filter, View, Window) and a home panel listing This Device and cloud sources with | [2026-12-21](https://www.photopea.com/) |
| l7 | Stirling-PDF | The app is a fixed-viewport window (900/900, body overflow hidden) with its own manifest. The hosted app asked where to run it and then for a sign-in, so the tool screens were not reached in this run. | [2026-12-21](https://stirling.com/app/) |
| l8 | iLovePDF | The tool page is exactly one viewport tall (900/900, 844/844): a fixed 60px header, one "Select PDF files" button and a fixed footer. The catalogue home scrolls (4976px desktop, 8597px phone) as a grid of tool cards. No explanatory article shares the page with the tool. | [2026-12-21](https://www.ilovepdf.com/merge_pdf) |
- `shell.app-window`: grade V by source host; verdicts: adapt
- `shell.bottom-action-bar`: grade V by source host; verdicts: adopt
- `nav.bottom-tabs`: grade V by source host; verdicts: reject
- `file.save-picker`: grade V by source host; verdicts: adopt
- `file.share-sheet`: grade V by source host; verdicts: adopt
- `pwa.window-controls-overlay`: grade V by source host; verdicts: adopt
- `gesture.stage-zoom-pan`: grade V by source host; verdicts: adopt
- `file.drag-out`: grade V by source host; verdicts: reject

## Fix first

- u2: failed data requests show nothing (WCAG 3.3.1, 4.1.3). A defect, not an upgrade: run loupe for the full defect review.
- u3: failed data requests show nothing (WCAG 3.3.1, 4.1.3). A defect, not an upgrade: run loupe for the full defect review.
- u4 #find-terms · tests/find.spec.ts:93: personal-data field with no autocomplete token (WCAG 1.3.5). A defect, not an upgrade: run loupe for the full defect review.
- u4: failed data requests show nothing (WCAG 3.3.1, 4.1.3). A defect, not an upgrade: run loupe for the full defect review.
- u5: failed data requests show nothing (WCAG 3.3.1, 4.1.3). A defect, not an upgrade: run loupe for the full defect review.
- u8: failed data requests show nothing (WCAG 3.3.1, 4.1.3). A defect, not an upgrade: run loupe for the full defect review.

## Worth checking

- `feedback.selection-glide` on s21: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s22: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s102: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s103: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s104: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s170: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s171: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s172: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s240: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s241: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s242: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s306: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s307: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s308: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s365: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s366: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s389: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s390: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s420: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s421: presence unknown (selection_indicator not measured)
- `feedback.selection-glide` on s423: presence unknown (selection_indicator not measured)
- `overlay.message-routing` on s78: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s79: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s153: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s154: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s155: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s156: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s157: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s159: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s209: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s210: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s211: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s212: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s214: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s280: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s281: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s282: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s283: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s284: presence unknown (toast_errors not measured)
- `overlay.message-routing` on s285: presence unknown (toast_errors not measured)

## Coverage

- Screens: u1 http://localhost:4340/ (driven), u2 http://localhost:4340/adjust-image (driven), u3 http://localhost:4340/merge-pdf (driven), u4 http://localhost:4340/redact-pdf (driven), u5 http://localhost:4340/scan-to-pdf (driven), u6 http://localhost:4340/docs (driven), u7 http://localhost:4340/privacy (driven), u8 http://localhost:4340/convert-image (driven)
- Packets answered: 13
- Changed by the reviewer: s128 frequency occasional → frequent (The stage is where every tool run happens; it is core verb 1.); s129 frequency occasional → frequent (The settings panel holds the run action and the result of every job.); s82 frequency occasional → frequent (The run button is pressed once per job on every tool.); s38 frequency occasional → frequent (The home bay is the drop zone that routes a file to a tool; core verb 2.); profile register utilitarian → balanced (set in the profile step)
- Assumptions: Nobody was available to answer; the profile was supplied by the session that ordered the review. Audience: general public from search for one task, plus repeat users who install the PWA; occasional to weekly. Core verbs: run a tool on the bench; pick the right tool for a file. Register balanced: one signature flourish allowed, and the WebGL spindle on home is it. Ruled out: accounts, a server, analytics, uploads, a single-page app (tool pages carry different CSP and Permissions-Policy headers and are SEO landing pages), and any UI framework (vanilla TS). Owner's goal: it should look and feel like a native application on desktop and phones; a full overhaul is permitted. Removed the engine's multi-user and records traits: there are no accounts and no stored records. The floating dark pill in the screenshots is the Astro dev toolbar, not part of the product.
- Scouting: 8 peers, 8 live patterns. Refute pass: {"stands":23,"falls":5,"unsure":2}.
- Requests held and aborted while probing: 356

## Offer

- Build first: layout.safe-areas (s0). Each roadmap row is a slice that ships and checks alone. Rows run by tier (foundation, flow that feel work depends on, feel, signature), then by the redteam order within a tier; a row lists every surface its proposals share.
- Write `.burnish.md` with this profile, the house rules and the declined items, so the next run starts from them. Say if you want it.
- Copy `scouted-patterns.md` into `.burnish/patterns.md` to keep this run's live patterns for the project.
