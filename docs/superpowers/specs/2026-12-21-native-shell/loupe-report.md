# Design review

## Summary

Reviewed: http://localhost:4340/, http://localhost:4340/adjust-image, http://localhost:4340/merge-pdf, http://localhost:4340/scan-to-pdf, http://localhost:4340/docs; the repository (flow, target web).
Lathe's tools work and its machine-shop character is real, but it is built as a document site with a tool on each page, so it scrolls, reloads and explains itself where an application would hold still. The most important change is one persistent 100dvh shell (rail, stage, inspector with a pinned action row; a bottom bar and sheets on phones) that swaps tools without a document load and keeps the open file.

- Assumed: No .loupe.md exists and nobody was available to answer; the profile below was supplied with the request.
- Assumed: Purpose: a free, open-source, installable PWA of about 60 image, PDF and video tools that run on-device; files are never uploaded.
- Assumed: Audience: the general public arriving from search for one task, plus repeat users who install it; used occasionally to weekly.
- Assumed: Brand feeling: a precise machine-shop tool: trustworthy, fast, quiet; privacy is the core promise.
- Assumed: Direction: the owner wants it to look and feel like a native application on desktop and phones, and allows a full visual overhaul.
- Assumed: Peers: Squoosh, Photopea, iLovePDF, Smallpdf, Stirling-PDF, macOS Preview.
- Assumed: The page was reviewed on the Astro dev server; the dark floating toolbar in the screenshots is Astro's, not the product's, and the service worker is not registered in dev.

Run notes: loupe 3.2.0; Vision on: checks that need an image were asked, and the packets listed the screenshots to open; evidence in a temporary folder (evidence.json, review.json, shots/). Measured: 3 failure groups; 61 leads. Steps with no finding: none. States driven on 5 pages: 50 controls clicked, 0 forms submitted empty, 100 requests blocked (only GET and HEAD reach the server).

## Findings

| # | Finding | Where | Impact | Basis | Fix |
|---|---|---|---|---|---|
| M1 | http:\/\/localhost:4340/: Text "Filter tools" measure 4.49:1 rgb(117, 117, 117) on #fbfcfd, 16px, needs 4.5:1 (WCAG 1.4.3) Also: M2, F37, F44, F45, F46, F47, F48, F49 (same check accessibility.target-size). | "Filter tools" (B17) | Blocker | Web (WCAG 1.4.3) | Change the text colour to #737373 (4.61:1 on #fbfcfd) or darker, through the colour token if there is one, and check the dark theme too |
| M2 | http:\/\/localhost:4340/: Text "Filter tools" measure 3.74:1 rgb(117, 117, 117) on #131b2b, 16px, needs 4.5:1 (WCAG 1.4.3) | "Filter tools" (B17) | Blocker | Web (WCAG 1.4.3) | Darken the background behind the text to #000000 or darker (4.55:1 with #757575 text); on a translucent or image backdrop, give the text its own opaque surface in that colour |
| F37 | http:\/\/localhost:4340/: The focus indicator on "/" changes it by only 1.32:1, under the 3:1 a focus indicator needs | "/" (B17) | Major | Web | Give #lib-filter the shared ring: outline: 2px solid var(--act); outline-offset: 2px on the .filter label via :has(input:focus-visible), as .spindle already does. |
| F44 | http:\/\/localhost:4340/: 10 controls, such as "Show tools", are 38x38 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | "Show tools" (header > button:nth-of-type(1)) | Minor | Web | Under @media (pointer: coarse) set min-height and min-width 44px on .railbtn, .find, .seg button, .tray .file, .tray .x (now 28x28) and .btn.small, keeping the drawn size with padding. |
| F45 | http:\/\/localhost:4340/: 15 controls, such as "Lathe", are 86.5x30.2 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | "Lathe" (B1) | Minor | Web | Under @media (pointer: coarse) set .rail a and .rail summary to min-height 48px (now 30px and 34px) and the brand link to 44px tall. |
| F46 | http:\/\/localhost:4340/: "/" is 205.7x38 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | "/" (B17) | Minor | Web | Set the filter field to 44px tall under @media (pointer: coarse). |
| F47 | http:\/\/localhost:4340/adjust-image: 11 controls, such as the first listed, are 320x24 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | #c-exposure | Minor | Web | Give input\[type=range\] a 44px tall hit area under @media (pointer: coarse) (block-size: 44px with the 4px track centred) and add 8px between rows; the 11 sliders are now 24px tall. |
| F48 | http:\/\/localhost:4340/adjust-image: "Format" is 320x40 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | "Format" (P2:B15) | Minor | Web | Set select and text inputs to min-height 44px under @media (pointer: coarse). |
| F49 | http:\/\/localhost:4340/merge-pdf: "Add a bookmark per file" is 38x22 px: WCAG 2.5.8's 24 px is met, the 44 px touch goal is not | "Add a bookmark per file" (P3:B16) | Minor | Web | Make the whole "Add a bookmark per file" row the 48px tall target (the label already wraps the switch); the switch alone is 38x22. |
| M3 | http:\/\/localhost:4340/: Focused control is entirely hidden by fixed or sticky content (WCAG 2.4.11) Also: F38, F43 (same check accessibility.focus-obscured). | "PDF inspector See a PDF's fonts, images, encryption, forms a" (#pdf > div > div:nth-of-type(6) > ul > li:nth-of-type(2) > a) | Blocker | Web (WCAG 2.4.11) | Add scroll-padding-top (on html) equal to the sticky header's height, so a focused control scrolls clear of it |
| F38 | http:\/\/localhost:4340/: "Compare PDFs Highlight what changed between two v…" is partly hidden by fixed or sticky content when focused | "Compare PDFs Highlight what changed between two v…" (#pdf > div > div:nth-of-type(6) > ul > li:nth-of-type(1) > a) | Minor | Web | Add scroll-padding-top: calc(var(--bar) + 72px) on html so focused tiles clear the bar and the sticky "All tools" row; M3 is the same cause. |
| F43 | http:\/\/localhost:4340/adjust-image: 4 controls, such as "Workbench", are partly hidden by fixed or sticky content when focused in a 640 px tall window | "Workbench" (P2:X2, P3:X2, P4:X2) | Minor | Web | Add scroll-padding-top: var(--bar) to .rail so focused rail items are not under the 60px bar. |
| F36 | Below 860px the header status loses its words: ".status span { display: none; }" leaves a green dot in a 6px-padded pill as the only sign of "On this device", the product's core promise, with the wording left in a title attribute that touch cannot open. | src/styles/global.css:54 | Major | Web | On phones replace the dot with a 44x44 button showing a shield icon and the accessible name "On this device: files are never uploaded" that opens a short sheet with the same sentence and the "Verify privacy" link; keep the words visible from 600px up. |
| F42 | http:\/\/localhost:4340/: The page scrolls sideways at 200% text size: page 438px wide at 390px: #rail > a (left edge -214px), #rail > section:nth-of-type(2) (left edge -214px), #rail > section:nth-of-type(3) (left edge -214px), #rail > section:nth-of-type(4) (left edge -214px), #rail > div (left edge -214px) Also: F51, F40, F41, F50, F15 (same check accessibility.text-resize). | #rail > a (left edge -214px) (B5) | Major | Web | At 200% text the off-canvas rail widens the page to 438px. Hide the closed rail with display: none after its exit transition (or contain it with overflow-x: clip on .shell) so it cannot add scroll width. |
| F51 | http:\/\/localhost:4340/docs: "Documentation" overflows its box at 200% text size | "Documentation" (P5:H1) | Major | Web | Let the docs h1 wrap: remove the fixed line box and add overflow-wrap: anywhere so "Documentation" stays inside 358px at 200% text. |
| F40 | http:\/\/localhost:4340/: 45 text elements, such as "Arrange photos into a tidy grid or justified layo…", gets clipped sideways with WCAG text spacing applied | "Arrange photos into a tidy grid or justified layo…" (#images > div > div:nth-of-type(6) > ul > li:nth-of-type(6) > a > span:nth-of-type(2) > small) | Minor | Web | Same change as F15: two-line clamp on tile descriptions. |
| F41 | http:\/\/localhost:4340/: 46 text elements, such as "Arrange photos into a tidy grid or justified layo…", gets clipped sideways at 200% text size | "Arrange photos into a tidy grid or justified layo…" (#images > div > div:nth-of-type(6) > ul > li:nth-of-type(6) > a > span:nth-of-type(2) > small) | Minor | Web | Same change as F15: two-line clamp on tile descriptions. |
| F50 | http:\/\/localhost:4340/: 4 of 349 text elements keep their px size when the browser's default text size is doubled (browser zoom still scales them) | (page) (page) | Minor | Web | Write the four px font sizes (kbd hints and the palette footer) in rem. |
| F15 | Tool descriptions on / are single-line and already cut with an ellipsis in English at 1440px ("Convert iPhone photos from HEIC to JPG in your browser, in batches, with no …"); 49 of them clip when text is 40% longer. | #images > div > div:nth-of-type(6) > ul > li:nth-of-type(6) > a > span:nth-of-type(2) > small | Minor | Research | Shorten each blurb to its first clause for the tile ("iPhone photos to JPG, in batches") and allow two lines with line-clamp: 2. |
| F3 | On /adjust-image with photo.jpg loaded and Exposure moved to 0.1 EV, clicking rail link "Crop image" does a full document navigation with no prompt; /crop-image opens empty, and Back returns to an empty stage (slider value restored, file gone). The beforeunload guard only covers a running job or unsaved redaction boxes. | src/app/workbench.ts:609 | Major | Research | Keep the open file in an in-memory session that outlives tool switches: swap tools inside one document (stage keeps the file, only the panel changes), or stash the current file on every in-app navigation the way the "Keep going with this result" chips already do, and restore it on Back. |
| F4 | From 1024px to 1180px wide the tool rail is hidden off-canvas (measured at 1100x800: .rail at x=-326, visibility hidden) and the only way to it is the 38x38 menu button. Also: F13 (same element). | src/styles/global.css:81 | Major | Research | Move the drawer breakpoint to max-width: 940px (where the bench already stacks) and between 941px and 1180px show the rail at 220px, or as a 56px icon rail that expands on hover or focus. |
| F13 | Layout breakpoints are written in px (1180px, 940px, 860px, 820px, 760px), so a person with a larger default text size keeps the wide three-pane layout with less room per character. | src/styles/global.css:81 | Minor | Research | Write the breakpoints in em: 73.75em, 58.75em, 53.75em, 51.25em, 47.5em. |
| F32 | "Save photo" does not save: pressing it shows "Ready in 105 ms" and a second, smaller button "Download" (90x36) that does. The same two-press pattern applies to "Save image", "Sign and save" and "Save filled PDF". | src/app/workbench.ts:81 | Major | Research | Name the first press for what it does and make the second the save: label the action "Export photo" ("Export image", "Sign PDF", "Fill PDF"), then show "Save to device" as the single filled button. Where showSaveFilePicker exists, let one press of "Save photo" render and open the save dialog; on phones offer "Share" through navigator.share beside it. |
| F54 | A fixed fractal-noise layer at z-index 100 and 4.5% opacity covers the whole viewport, including the photo being edited in Photo editor and the PDF pages in the stage, so the grain is drawn over the person's own image while they judge exposure, grain and colour. | src/styles/global.css:27 | Major | Research | Remove body::before, or limit the texture to chrome surfaces (.bar, .rail) as a background-image so it never sits above .stage. |
| F1 | The installed app's start_url is / (public/manifest.webmanifest:6), and that screen opens on a 57.6px marketing headline "Work on your files without giving them away" and a 20px lede inside a 521px-tall hero. The "All tools" library starts at about y=880 of a 900px window on desktop and at about y=1250 of an 844px window at 390px, after a "What this device can do" card row. The drop zone is in th… | src/pages/index.astro:21 | Major | Taste | On / inside the app shell, remove the h1 and lede from view (keep one visually hidden h1 "Lathe workbench"), move the drop target and the tool library into the first viewport with Recent first, and move the pitch copy to a public /about page or show it only when display-mode is browser and nothing has been used yet. |
| F8 | The tool screen is a scrolling document, not a window: at 1440x900 the page is 1868px tall (2.1 screens) and the primary button "Save photo" sits at y=910-954, below the 900px fold, because .panel is 816px tall starting at y=157. After pressing it the page is scrolled 446px and the image stage is at y=-289, so the result and the picture are not visible together. At 390x844 with a photo loaded the… Also: F6 (same element). | aside#panel | Major | Taste | Make the app shell exactly 100dvh with no document scroll on tool screens: header, then a grid of rail / stage / inspector where only the inspector's control list scrolls, and pin the action row ("Save photo", then "Download") to the bottom of the inspector on desktop and to a fixed bottom bar above the safe area on phones. |
| F6 | After a run the panel shows two filled blue buttons 58px apart: "Save photo" (310x44) and "Download" (90x36). Save photo has already been done, and the smaller one is the next step. | aside#panel | Minor | Research | When a result exists, make "Download" the only filled button at full panel width (44px tall) and restyle "Save photo" as the quiet secondary labelled "Run again". |
| F10 | On / the largest and highest-contrast block is the 57.6px headline plus a 1006x198 rendered metal spindle; the instruction that makes it a control ("Drop files anywhere on this page, click the spindle, or paste.") is 16px grey text under it, and the first tool tile is at y=1056 on a 900px window (y=1507 on an 844px phone screen). | section#bay | Major | Taste | Give the first viewport to the work: a drop target that is labelled inside itself ("Drop a file, or choose one", 20px, with a visible Choose button), Recent tools beside it, and the tool grid starting above y=600 at 1440x900. Keep the spindle only as the drop target's own surface at no more than 120px tall. |
| F26 | Every move between tools is a full document load: after clicking rail link "Split PDF" from /merge-pdf the navigation entry type was "navigate" and a value set on window was gone, at both 1440 and 390 wide (100-126 ms on the local dev server, with a cross-document view transition). The palette and the home filter navigate the same way with location.href. The window chrome is torn down and rebuilt… Also: F5 (same element). | src/app/shell.ts:47 | Major | Taste | Keep one persistent shell document. Tool pages stay as real URLs for search, but inside the app intercept same-origin tool links with the Navigation API (navigation.addEventListener("navigate") + event.intercept), fetch the target's bench markup or tool JSON, swap only the stage and inspector, and keep header, rail, rail scroll position and the open file alive. Fall back to the current full load … |
| F5 | Enter handled with no isComposing check; IME users commit a word and submit by accident, a legacy pattern the platform now replaces (guide ime-safe-enter-submit) (2 elements) | src/app/shell.ts:47, src/app/shell.ts:186 | Minor | Web | Replace it with the platform feature guide ime-safe-enter-submit describes (loupe lookup ime-safe-enter-submit) |
| F27 | Merge PDF says "Combine PDFs in any order", but with a.pdf and b.pdf loaded the tray holds only a select button and a 28x28 remove button per file plus "Add more"; nothing is draggable and there is no move control, so the order is the order of adding. The stage (358x574 at 390 wide) shows page 1 of the selected file only. (reviewer judgement) | src/app/workbench.ts:176 | Major | Taste | For multi-file tools make the stage the ordered list: one row per file (thumbnail, name, page count) with a drag handle and "Move up" / "Move down" buttons (44x44 on touch), and "Add more" as the last row. |
| F31 | The phone tool drawer is not a modal surface: opened at 390x844 it covers x=0-320 of 390 with no scrim (the page is only dimmed by brightness(.85)), main is not inert, body overflow stays visible so the page scrolls behind it, and Tab leaves the drawer into the page underneath. It holds 15 groups and 70 links in 34px and 30px rows. (reviewer judgement) | src/styles/global.css:84 | Major | Taste | Replace the drawer below 940px with a bottom tab bar (Tools, Recent, Find, Help; 56px plus env(safe-area-inset-bottom)) and open the tool list as a full-height sheet built on \<dialog> with showModal(), 48px rows, and the filter field at the top. |
| F52 | Six catalogued tells in five channels sit around the product's own material. Layout: four identical 267x125 cards ("What this device can do") and a three-item proof column under "What is Lathe?". Imagery: a decorative status dot on each of those cards. Type: tracked uppercase 11.8px eyebrows ("IMAGES", "PDF", "VIDEO"). Colour: indigo #2246d2 on slate white, and radial-gradient glows of that indig… | section.device | Major | Taste | Delete the four capability cards from / (show a capability only where it changes something: one line in the inspector of the tool it affects), delete the proof column and the glows, set the eyebrows in sentence case, and keep one curve without overshoot. Let the spindle, the knob and the bench vocabulary carry the identity. |
| F53 | / is shaped like a landing page inside the app shell: headline hero, a 4-up card row, the full catalogue, then a "What is Lathe?" pitch with three claims and a footer of eight links. It is 5187px tall at 1440 and 7560px at 390 (9 phone screens), with 1410 words in main. | section.about | Major | Taste | Split the two jobs. The app's start screen is one window: drop target, Recent, and the tool grid in a pane that scrolls by itself, with no pitch and no footer. The pitch, FAQ and guide links move to a public /about page that search and the docs link to. |
| F57 | The action colour #2246d2 on #fbfcfd is within OKLab 0.007 of the catalogued indigo-on-slate default, while the logo is drawn in steel (#5d6f8f, #f4f7fb, #8496b4, #1c2f52) and the spindle carries brass collars. | page colours | Major | Taste | Take the action colour from the logo's own steel: #1c2f52 for filled buttons, focus rings and the selected rail row in light (white on it is 13.31:1; it is 12.96:1 on #fbfcfd), and the logo's #8496b4 in dark (6.3:1 on #0b111d). Keep the existing --brass (#785210, 6.79:1 on #fbfcfd) for the one live mark per screen: the before/after cut line and progress. |
| F9 | At 390px the sticky "All tools" header wraps to 166px (title, 4-button segment, filter on three rows); with the 60px bar that is 226px, 27% of an 844px screen, held by sticky chrome while scrolling 70 tools. | .lib-head | Minor | Web | At max-width 760px keep only one 48px sticky row (the filter input with the kind segment as a horizontally scrolling chip row inside it), and let the "All tools" title scroll away. |
| F39 | http:\/\/localhost:4340/: 40 text elements, such as "Choose images, PDFs, documents or videos", gets clipped sideways at a 320 px wide window | "Choose images, PDFs, documents or videos" (X9) | Minor | Web | Same change as F15: two-line clamp on tile descriptions; the visually hidden label in the sample is clipped by design. |
| F7 | "Page size" is a native select with 3 options and "Look" one with 5, each costing two taps and hiding the choices; the panel has 310px of width. | aside#panel select | Minor | Research | Render "Page size" as a 3-segment control (the .seg style the home filter already uses) and "Look" as a row of 5 labelled swatches; keep select for Language. |
| F11 | body forces -webkit-font-smoothing: antialiased while light-mode text is #111c30 on #eef1f5, which thins dark text on macOS. Also: F30 (same element). | src/styles/global.css:25 | Minor | Research | Delete "-webkit-font-smoothing: antialiased;" from the body rule, or scope it to the dark scheme block at global.css:15. |
| F30 | overscroll-behavior is auto on html and body (measured on all five pages), so in the installed standalone window the whole interface rubber-bands, and on Android a pull down at the top of a tool reloads the page and drops the loaded file. (reviewer judgement) | src/styles/global.css:25 | Minor | Taste | On body.app set overscroll-behavior: none, and keep overscroll-behavior: contain on the inner scrolling panes (the rail already has it). |
| F12 | Rail group headings "IMAGES", "PDF", "VIDEO" and the format chips ("JPG", "HEIC") render at 11.8px, weight 650, uppercase with 0.08em tracking. | section.rail-kind h2 | Minor | Research | Set them to 12.5px sentence case ("Images", "PDF", "Video") with no tracking, weight 600, colour #4a586f. |
| F21 | "⌘K" asks for Bricolage but .SF NS (1 glyph) came from a system fallback; characters outside ASCII in it: ⌘ Also: F22, F23, F24, F25 (same element). | "⌘K" | Minor | Research | Add the characters to the font subset, or replace them with icons from the page's icon set |
| F22 | "⌘K" asks for Bricolage but .SF NS (1 glyph) came from a system fallback; characters outside ASCII in it: ⌘ | "⌘K" | Minor | Research | Add the characters to the font subset, or replace them with icons from the page's icon set |
| F23 | "⌘K" asks for Bricolage but .SF NS (1 glyph) came from a system fallback; characters outside ASCII in it: ⌘ | "⌘K" | Minor | Research | Add the characters to the font subset, or replace them with icons from the page's icon set |
| F24 | "⌘K" asks for Bricolage but .SF NS (1 glyph) came from a system fallback; characters outside ASCII in it: ⌘ | "⌘K" | Minor | Research | Add the characters to the font subset, or replace them with icons from the page's icon set |
| F25 | "⌘K" asks for Bricolage but .SF NS (1 glyph) came from a system fallback; characters outside ASCII in it: ⌘ | "⌘K" | Minor | Research | Add the characters to the font subset, or replace them with icons from the page's icon set |
| F28 | The command palette, opened with Cmd/Ctrl+K many times a session, plays a 220 ms slide and scale on open and close plus a 200 ms backdrop fade with a 6px blur. | src/styles/global.css:345 | Minor | Research | Remove the translate and scale transition from dialog.palette (open and close instantly) and keep at most an 80 ms opacity fade on the backdrop, with no blur. |
| F33 | The same things carry several names on one screen: the start screen is "Workbench" in the rail and "Lathe home" on the logo; the work area is "the bench" in the how-to steps, "the spindle" on / and "here" in the drop zone; help is "Docs" in the header and footer and "Documentation" in the rail. | src/layouts/Base.astro:53 | Minor | Research | Use one name each: "Workbench" for the start screen (logo aria-label "Lathe workbench"), "the bench" for the drop area everywhere ("Drop files on the bench, or choose them"), and "Help" for the single docs entry. |
| F34 | One screen gives two tool counts: the headline lede and the About block say "92 tools" while the rail foot on the same screen says "Lathe 1.2.1 · 70 tools". 92 counts the format-preset pages (HEIC to JPG and the like) as tools; 70 does not. | src/pages/index.astro:22 | Minor | Research | State one number, the 70 distinct tools, everywhere a person reads it: "70 tools for images, PDFs and video that run on your own device." |
| F35 | Step 3 of every how-to is glued from the tool name: "Select Photo editor and download the result." No control is called "Photo editor"; the button reads "Save photo". On Scan to PDF step 2 reads "Mark up the page or image directly." for a tool whose step is adjusting page corners. | src/pages/\[tool\].astro:19 | Minor | Research | Build the step from the tool's action label: "Press Save photo, then Download." and for scan "Drag a corner if an edge is off." |
| F2 | Docs is reachable from three places on every app screen: header nav ("Docs", Base.astro:47), rail foot ("Documentation", :59) and the footer nav ("Docs", :63). Privacy / Verify privacy repeats the same way. | src/layouts/Base.astro:59 | Minor | Taste | Keep one entry: a single "Help" item in the rail foot that opens docs; delete the header Docs and Privacy links and the footer nav from app screens. |
| F14 | With a file loaded below 940px wide, the stage is sticky under the 60px bar with max-height 44dvh. On a landscape phone (844x390) that is 60 + 172 = 232px, 59% of the height, by the CSS values (not measured in a landscape run). | src/styles/global.css:358 | Minor | Taste | In landscape (max-height: 500px) lay the tool out as two columns, stage left and controls right, each scrolling on its own, and drop the sticky stage. |
| F16 | The page uses 6 font weights (400 x105, 600 x78, 650 x27, 700 x8, 750 x6, 620 x4); 5 easing curves (linear(0 0%, 0.32 8%, 0.76 20%, 1.02 34… x229, ease x163, ease-out x4, ease-in-out x4, cubic-bezier(0.485, -0.05, 0.285, 1.505) x1) Also: F17, F18, F19, F20 (same check visual.value-drift). | page | Minor | Taste | Reduce to three weights (400 body, 600 labels and controls, 700 headings) and two curves (one ease-out for enter and exit, one spring for the drawer and plates); delete 560, 620, 650, 680 and 750. |
| F17 | The page uses 5 font weights (400 x49, 600 x11, 650 x7, 620 x6, 700 x5); 6 easing curves (ease x8, linear(0 0%, 0.32 8%, 0.76 20%, 1.02 34… x4, ease-out x4, ease-in-out x4, cubic-bezier(0.2, 0.8, 0.2, 1) x2, cubic-bezier(0.485, -0.05, 0.285, 1.505) x1); 4 icon sizes (20x20 x4, 18x18 x2, 28x28 x1, 24x24 x1) | page | Minor | Taste | Same change as on /: three weights, two curves. |
| F18 | The page uses 6 easing curves (ease x6, linear(0 0%, 0.32 8%, 0.76 20%, 1.02 34… x4, ease-out x4, ease-in-out x4, cubic-bezier(0.2, 0.8, 0.2, 1) x2, cubic-bezier(0.485, -0.05, 0.285, 1.505) x1); 4 icon sizes (20x20 x4, 18x18 x2, 28x28 x1, 24x24 x1) | page | Minor | Taste | Same change as on /: two easing curves, and one icon size per role (18px in lists, 24px in plates). |
| F19 | The page uses 6 easing curves (ease x18, linear(0 0%, 0.32 8%, 0.76 20%, 1.02 34… x4, ease-out x4, ease-in-out x4, cubic-bezier(0.2, 0.8, 0.2, 1) x2, cubic-bezier(0.485, -0.05, 0.285, 1.505) x1); 4 icon sizes (20x20 x4, 18x18 x2, 28x28 x1, 24x24 x1) | page | Minor | Taste | Same change as on /: two easing curves, one icon size per role. |
| F20 | The page uses 4 easing curves (ease-out x4, ease-in-out x4, ease x2, cubic-bezier(0.485, -0.05, 0.285, 1.505) x1) | page | Minor | Taste | Same change as on /: two easing curves. |
| F29 | Window chrome behaves like page text: computed user-select is auto on .bar, .rail a, .rail summary, .panel label and .panel button, so a drag or a double-click on a control label selects it, and a long press on a phone raises the text selection callout. On the 390px touch run the tap highlight was the browser default rgba(51, 181, 229, 0.4). (reviewer judgement) | src/styles/global.css:64 | Minor | Taste | On .bar, .rail, .panel label, .btn, .seg, .tray and summary set user-select: none and -webkit-tap-highlight-color: transparent, and give each an :active state (background var(--ink) at 10%) so the press is still answered. Leave user-select: text on file names, result text, docs and notices. |
| F55 | The header is a translucent glass bar (78% page colour with blur(18px) saturate(1.4)) and the palette backdrop blurs the page by 6px; after a run at 1440x900 the photo's red and blue bleed through the bar behind "Find a tool". | header.bar | Minor | Taste | Make .bar opaque (background: var(--page)) with the 1px hairline it already has, and drop the backdrop blur from the palette. |
| F56 | The rail group "AI" and its three tools are marked with a sparkle glyph (g-ai), on the same row style as Convert, Edit and Privacy. | src/layouts/Base.astro:57 | Minor | Taste | Name the group for where the work happens, "On-device models", and give it a chip glyph (a square with pins) in the same 1.5px stroke as the other group icons. |
| F58 | Under every tool the app shell carries search-landing prose: "Photo editor at a glance", "How to use Photo editor", four FAQ answers and "Related tools" (250 words on /adjust-image, 336 on /scan-to-pdf), then a footer of eight links that repeat the rail. "Related tools" lists the same seven tools the open rail group already shows. On a 390px phone this is 1500px of the 3159px page. Note: impact lowered from Major to Minor, the most redteam.delete allows. | src/pages/\[tool\].astro:36 | Minor | Taste | Keep the text in the HTML for search but take it out of the working window: put the facts, how-to and FAQ behind one "About this tool" button in the tool header that opens a side sheet (bottom sheet on phones), delete "Related tools" and the footer from app screens, and under @media (display-mode: standalone) do not render the notes at all. |
| F59 | Rail rows, rail group summaries, the kind segment buttons, the header "Find a tool" button and file chips have a hover style but no pressed state; only .btn, .chip, .tile and the slider thumb answer :active. On touch, where hover does not exist, a tap on these gives no response until the next page has loaded. | src/styles/global.css:65 | Minor | Taste | Add one pressed style for every row and control: background color-mix(in srgb, var(--ink) 12%, transparent) on :active with no transition in and 120ms out. |
| F60 | Control heights are literals spread through one 442-line stylesheet: 30px rail links, 34px rail rows and segment buttons, 36px small buttons and file chips, 38px header controls, 40px selects, 44px primary buttons, 24px sliders, 28px remove buttons. The touch-target fixes (F44 and the leads confirmed with it) would each edit a different literal. | src/styles/global.css:236 | Minor | Taste | Add three tokens, --ctl-s: 32px, --ctl: 36px, --ctl-l: 44px, switch every control to one of them, and raise all three under @media (pointer: coarse) to 44px, 44px and 52px. |

## Trust

No trust check was failed in what was seen.

## Kept on purpose

- The spindle canvas on / is the product's own mark and doubles as the drop target (src/pages/index.astro:24); keep it, smaller.
- Bricolage Grotesque as the single face (src/layouts/Base.astro:3).
- The metal slider thumb (src/styles/global.css:230).

## Landscape

Not researched: No peer page was opened in this run; the peer list in the profile (Squoosh, Photopea, iLovePDF, Smallpdf, Stirling-PDF, macOS Preview) was not walked, so no step counts are claimed.

## Distinctiveness

Partly authored: the turned spindle, the machined slider knobs, Bricolage and the bench vocabulary are the product's own, but the first screen surrounds them with six catalogued defaults (indigo on slate, glow gradients, identical capability cards with status dots, tracked uppercase eyebrows, overshoot easing, a landing-page section order).

Template tells measured: backdrop-filter in the content layer (main).

Looked for and not found: a default font stack; a Tailwind or unslop starter ramp; a default shadcn card; indigo or violet gradients; gradient text; glow shadows on a dark page; eyebrow labels; monospace on non-code text; emoji in controls, navigation or headings; transition: all; links told apart by colour alone.

## Directions

### Steel

The controls are cut from the same steel as the logo and the spindle, and brass marks the one live thing on screen (the cut line, progress, focus in dark).

| Role | Light (OKLCH, hex) | Dark (OKLCH, hex) | Pair | Light ratio | Dark ratio |
|---|---|---|---|---|---|
| text | oklch(22.7% 0.042 261.7) #111c30 | oklch(94.1% 0.014 258.3) #e6ecf5 | text on base | 15.04:1 pass | 15.9:1 pass |
| text | oklch(22.7% 0.042 261.7) #111c30 | oklch(94.1% 0.014 258.3) #e6ecf5 | text on surface | 16.59:1 pass | 14.5:1 pass |
| onAccent | oklch(100.0% 0.000 0) #ffffff | oklch(17.8% 0.027 263.5) #0b111d | onAccent on accent | 13.31:1 pass | 6.3:1 pass |
| accent | oklch(30.8% 0.068 261.7) #1c2f52 | oklch(67.0% 0.049 260.6) #8496b4 | accent on base | 11.75:1 pass | 6.3:1 pass |
| focus | oklch(30.8% 0.068 261.7) #1c2f52 | oklch(80.3% 0.113 82.9) #e2b865 | focus on base | 11.75:1 pass | 10.14:1 pass |
| error | oklch(48.7% 0.175 29.6) #ad2318 | oklch(79.1% 0.121 27.5) #ff9c90 | error on base | 6.12:1 pass | 9.36:1 pass |
| focus | oklch(30.8% 0.068 261.7) #1c2f52 | oklch(80.3% 0.113 82.9) #e2b865 | focus on surface | 12.96:1 pass | 9.25:1 pass |
| error | oklch(48.7% 0.175 29.6) #ad2318 | oklch(79.1% 0.121 27.5) #ff9c90 | error on surface | 6.75:1 pass | 8.54:1 pass |
| selected | oklch(54.0% 0.055 261.8) #5d6f8f | oklch(67.0% 0.049 260.6) #8496b4 | selected on base | 4.48:1 pass | 6.3:1 pass |
| disabled | oklch(51.0% 0.029 255.7) #5b6777 | oklch(67.0% 0.030 258.4) #8a96a8 | disabled on base | 5.08:1 (exempt) | 6.3:1 (exempt) |
| disabled | oklch(51.0% 0.029 255.7) #5b6777 | oklch(67.0% 0.030 258.4) #8a96a8 | disabled on surface | 5.6:1 (exempt) | 5.75:1 (exempt) |

error vs accent (light): ΔEOK normal 0.286, protanopia 0.151, deuteranopia 0.262, tritanopia 0.327 (Machado et al. 2009, severity 1.0, linear sRGB).

error vs accent (dark): ΔEOK normal 0.197, protanopia 0.104, deuteranopia 0.177, tritanopia 0.205 (Machado et al. 2009, severity 1.0, linear sRGB).

Nearest catalog combination: shadcn default (white or zinc-950 with a zinc-900 or zinc-50 primary) (first layer), light appearance, OKLab distance 0.116 (base 0.043, accent 0.116): **clear**. Type, radius and hairlines are not checked here.

Type: display Bricolage Grotesque; text Bricolage Grotesque; mono IBM Plex Mono.

Motion: pane swap 120ms cubic-bezier(0.2, 0.8, 0.2, 1) (reduced motion: instant swap, no movement); sheet 240ms cubic-bezier(0.2, 0.8, 0.2, 1) (reduced motion: opacity only, 80ms).

### Brass

Brass, the collar on the spindle and the colour a machinist reads a dial in, becomes the action colour on cool steel-grey surfaces; errors must carry an icon and words because brass and the error red collapse for red-green colour vision.

| Role | Light (OKLCH, hex) | Dark (OKLCH, hex) | Pair | Light ratio | Dark ratio |
|---|---|---|---|---|---|
| text | oklch(22.7% 0.042 261.7) #111c30 | oklch(94.1% 0.014 258.3) #e6ecf5 | text on base | 15.04:1 pass | 15.9:1 pass |
| text | oklch(22.7% 0.042 261.7) #111c30 | oklch(94.1% 0.014 258.3) #e6ecf5 | text on surface | 16.59:1 pass | 14.5:1 pass |
| onAccent | oklch(100.0% 0.000 0) #ffffff | oklch(17.8% 0.027 263.5) #0b111d | onAccent on accent | 6.97:1 pass | 10.14:1 pass |
| accent | oklch(46.9% 0.092 75.3) #785210 | oklch(80.3% 0.113 82.9) #e2b865 | accent on base | 6.15:1 pass | 10.14:1 pass |
| focus | oklch(22.7% 0.042 261.7) #111c30 | oklch(80.3% 0.113 82.9) #e2b865 | focus on base | 15.04:1 pass | 10.14:1 pass |
| error | oklch(48.7% 0.175 29.6) #ad2318 | oklch(79.1% 0.121 27.5) #ff9c90 | error on base | 6.12:1 pass | 9.36:1 pass |
| focus | oklch(22.7% 0.042 261.7) #111c30 | oklch(80.3% 0.113 82.9) #e2b865 | focus on surface | 16.59:1 pass | 9.25:1 pass |
| error | oklch(48.7% 0.175 29.6) #ad2318 | oklch(79.1% 0.121 27.5) #ff9c90 | error on surface | 6.75:1 pass | 8.54:1 pass |
| selected | oklch(46.9% 0.092 75.3) #785210 | oklch(71.4% 0.116 79.7) #c99a45 | selected on base | 6.15:1 pass | 7.37:1 pass |
| disabled | oklch(51.0% 0.029 255.7) #5b6777 | oklch(67.0% 0.030 258.4) #8a96a8 | disabled on base | 5.08:1 (exempt) | 6.3:1 (exempt) |
| disabled | oklch(51.0% 0.029 255.7) #5b6777 | oklch(67.0% 0.030 258.4) #8a96a8 | disabled on surface | 5.6:1 (exempt) | 5.75:1 (exempt) |

error vs accent (light): ΔEOK normal 0.131, protanopia 0.054, deuteranopia 0.028, tritanopia 0.129; **collapses** under protanopia, deuteranopia: add a second cue (icon, text, position) (Machado et al. 2009, severity 1.0, linear sRGB).

error vs accent (dark): ΔEOK normal 0.109, protanopia 0.084, deuteranopia 0.05, tritanopia 0.064; **collapses** under protanopia, deuteranopia, tritanopia: add a second cue (icon, text, position) (Machado et al. 2009, severity 1.0, linear sRGB).

Nearest catalog combination: cyan or neon accent on a dark body (first layer), dark appearance, OKLab distance 0.181 (base 0, accent 0.181): **clear**. Type, radius and hairlines are not checked here.

Type: display Bricolage Grotesque; text Bricolage Grotesque; mono IBM Plex Mono.

Motion: pane swap 120ms cubic-bezier(0.2, 0.8, 0.2, 1) (reduced motion: instant swap, no movement); sheet 240ms cubic-bezier(0.2, 0.8, 0.2, 1) (reduced motion: opacity only, 80ms).


## Type

Families: Bricolage. At 390 px wide, 10 sizes from 9.92 to 36 px; smallest text 9.92 px.
Families: Bricolage. At 390 px wide, 5 sizes from 14 to 36 px; smallest text 14 px.
Families: Bricolage. At 390 px wide, 5 sizes from 14 to 36 px; smallest text 14 px.
Families: Bricolage. At 390 px wide, 5 sizes from 14 to 36 px; smallest text 14 px.
Families: Bricolage. At 390 px wide, 5 sizes from 14 to 36 px; smallest text 14 px.

What rendered:
- control (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- fallback glyphs in "⌘K": asks for Bricolage; .SF NS drew 1
- Bricolage: loaded; x-height 0.783 of cap height; figures proportional by default, tabular available (font-variant-numeric: tabular-nums); renders identically: I/l at 13 px, I/l at 16 px
- control (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- fallback glyphs in "⌘K": asks for Bricolage; .SF NS drew 1
- Bricolage: loaded; x-height 0.783 of cap height; figures proportional by default, tabular available (font-variant-numeric: tabular-nums); renders identically: I/l at 13 px, I/l at 16 px
- heading (13.44px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- control (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- fallback glyphs in "⌘K": asks for Bricolage; .SF NS drew 1
- Bricolage: loaded; x-height 0.783 of cap height; figures proportional by default, tabular available (font-variant-numeric: tabular-nums); renders identically: I/l at 13 px, I/l at 16 px
- heading (13.44px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- control (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- fallback glyphs in "⌘K": asks for Bricolage; .SF NS drew 1
- Bricolage: loaded; x-height 0.783 of cap height; figures proportional by default, tabular available (font-variant-numeric: tabular-nums); renders identically: I/l at 13 px, I/l at 16 px
- heading (36px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- text (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- control (16px): asks for Bricolage, system-ui, sans-serif; rendered with Bricolage Grotesque 96pt ExtraBold
- fallback glyphs in "⌘K": asks for Bricolage; .SF NS drew 1
- Bricolage: loaded; x-height 0.783 of cap height; figures proportional by default, tabular available (font-variant-numeric: tabular-nums); renders identically: I/l at 13 px, I/l at 16 px

## Reworks

1. One persistent application shell. Tool URLs stay for search, but inside the app the document never scrolls and never reloads: a 100dvh grid of rail, stage and inspector on desktop with the action row pinned to the inspector's foot; on phones a stage, a bottom action bar, a bottom navigation bar and…
   - Bar: cluster
   - Evidence: F1, F3, F8, F10, F26, F31, F53, F58
   - Cost: Large: Base.astro layout, the layout half of global.css, navigation in shell.ts, and workbench.ts made re-entrant (it now initialises once per page load from #bench data-tool). The engines and tool r…
   - Unlocks: File kept across tools, primary action always visible, no pitch or footer in the window, instant tool switching, a phone layout with thumb-reach actions.
   - Smallest experiment: Build the shell for /adjust-image and /merge-pdf only, behind a query flag, and time drop-to-saved-file at 1440x900 and 390x844 against the current pages.
2. Control size and state tokens (--ctl-s, --ctl, --ctl-l; one pressed style; one focus ring) applied to every control, raised under pointer: coarse.
   - Bar: system
   - Evidence: F44, F59, F60
   - Cost: Small: global.css only.
   - Unlocks: All 44px touch-target leads and the missing pressed states close in one place.
   - Smallest experiment: Re-run loupe at 390px and count controls under 44px (now 10 to 30 per page).

## Enhancements

- Accept files the way a desktop application does: the manifest already declares file_handlers and shell.ts:86 consumes launchQueue, so add a share_target as well, so a phone's share sheet can send a photo or PDF straight to the bench.
- Give the bench a keyboard map that matches its controls and show it in the palette footer: Cmd/Ctrl+O choose files, Cmd/Ctrl+S save the result, Cmd/Ctrl+Z undo the last setting, \[ and \] previous and next file.
- In the installed desktop window, move B2 "Find a tool" and T1 "On this device" into the title bar with display_override: window-controls-overlay in public/manifest.webmanifest, so the 60px header.bar row goes to the stage.

## Coverage

| Check | Status | Evidence |
|---|---|---|
| Text contrast (1.4.3) | Partly measured | measure and pixels, 390, 820, 1440 px, light and dark; 499 text elements unmeasurable: see Unverified |
| Non-text contrast (1.4.11) | Not checked | no measurement |
| Target size (2.5.8) | Measured | measure, 390, 820, 1440 px |
| Names and roles (4.1.2) | Measured | keyboard walk and aria snapshot |
| Keyboard reach and traps (2.1.1, 2.1.2) | Measured | keyboard walk, 1440 px |
| Focus visible and not obscured (2.4.7, 2.4.11) | Measured | keyboard walk (focus style diff) |
| Reflow at 320 px (1.4.10) | Measured | stress reflow |
| Text spacing (1.4.12) | Measured | stress spacing |
| Text size (1.4.4) | Measured | stress text200 |
| Dark mode | Measured | measure dark scheme, 1440 dark screenshot |
| Reduced motion | Measured | measure reduced-motion combinations |
| Localization: long text, RTL | Measured | stress pseudo and rtl |
| Empty, loading, error, offline | Partly measured | states driven: 50 controls clicked, 0 forms submitted empty; empty data and offline not driven |
| Reading order | Measured | page outline |
| Template tells | Measured | measure defaults |
| Source scan | Source | web_scan.py |

### Measured

Elements per WCAG criterion, all pages (blank: the runner does not count what it checked).

| Criterion | Checked | Failed | Warned | Not measurable |
|---|---|---|---|---|
| 1.4.3 | 599 | 3 | 0 | 88 |
| 1.4.4 | 2097 | 0 | 67 | 0 |
| 1.4.10 | 2084 | 0 | 40 | 0 |
| 1.4.11/2.4.13 | 63 | 0 | 1 | 0 |
| 1.4.12 | 2097 | 0 | 45 | 0 |
| 2.1.2 | 356 | 0 | 0 | 0 |
| 2.4.3 | 356 | 0 | 0 | 0 |
| 2.4.7 | 356 | 0 | 0 | 0 |
| 2.4.11 | 356 | 1 | 0 | 0 |
| 2.4.12 | 356 | 0 | 21 | 0 |
| 2.5.8 | 346 | 0 | 0 | 0 |
| 3.1.1 | 5 | 0 | 0 | 0 |
| 4.1.2 | 356 | 60 | 0 | 0 |

Not answered (no finding, not cleared, step not skipped): visual: visual.line-length, visual.mobile-body; redteam: redteam.peer-gap, redteam.states.

Automated checks find only part of what an accessibility audit finds: a Measured row with no failures says that check passed, not that the product is accessible.

## Unverified

- Not measured: http:\/\/localhost:4340/: pixel budget reached: 208 text rows over images, gradients or layers were left unmeasured
- Not measured: http:\/\/localhost:4340/adjust-image: pixel budget reached: 93 text rows over images, gradients or layers were left unmeasured
- Not measured: http:\/\/localhost:4340/merge-pdf: pixel budget reached: 80 text rows over images, gradients or layers were left unmeasured
- Not measured: http:\/\/localhost:4340/scan-to-pdf: pixel budget reached: 77 text rows over images, gradients or layers were left unmeasured
- Not measured: http:\/\/localhost:4340/docs: pixel budget reached: 68 text rows over images, gradients or layers were left unmeasured
- http:\/\/localhost:4340/: contrast of 202 text elements could not be measured, even from pixels (such as div:nth-of-type(1) > ul > li:nth-of-type(10) > a > span:nth-of-type(2) > small, li:nth-of-type(11) > a > span:nth-of-type(2) > b, li:nth-of-type(11) > a > span:nth-of-type(2) > small): judge them …
- http:\/\/localhost:4340/adjust-image: contrast of 88 text elements could not be measured, even from pixels (such as ol > li:nth-of-type(1), ol > li:nth-of-type(2), ol > li:nth-of-type(3)): judge them by eye or with a colour picker.
- http:\/\/localhost:4340/merge-pdf: contrast of 74 text elements could not be measured, even from pixels (such as div:nth-of-type(2) > dd, div:nth-of-type(3) > dt, div:nth-of-type(3) > dd): judge them by eye or with a colour picker.
- http:\/\/localhost:4340/scan-to-pdf: contrast of 70 text elements could not be measured, even from pixels (such as a:nth-of-type(5), a:nth-of-type(6), a:nth-of-type(7)): judge them by eye or with a colour picker.
- http:\/\/localhost:4340/docs: contrast of 65 text elements could not be measured, even from pixels (such as section:nth-of-type(5) > ul > li:nth-of-type(4) > span, div > span, div > nav > a:nth-of-type(1)): judge them by eye or with a colour picker.
- structure: not recorded after two tries (structure.one-primary at http:\/\/localhost:4340/adjust-image .panel): "After a run the panel shows two filled blue buttons 58px apart: "Save photo" (310x44) and "Download" (90x36). Save photo has already been done, and the smaller one is the next step. Fix: W…
- structure: not recorded after two tries (structure.short-list-select at http:\/\/localhost:4340/scan-to-pdf B18): ""Page size" is a native select with 3 options and "Look" one with 5, each costing two taps and hiding the choices; the panel has 310px of width. Fix: Render "Page size" as a 3-segment co…
- structure: not recorded after two tries (other at http:\/\/localhost:4340/adjust-image B17): "The tool screen is a scrolling document, not a window: at 1440x900 the page is 1868px tall (2.1 screens) and the primary button "Save photo" sits at y=910-954, below the 900px fold, because .panel is 816px t…
- structure: not recorded after two tries: "At 390px the sticky "All tools" header wraps to 166px (title, 4-button segment, filter on three rows); with the 60px bar that is 226px, 27% of an 844px screen, held by sticky chrome while scrolling 70 tools. Fix: At max-width 760px keep on…" Reason: where "…
- M4 disputed by the reviewer: the 15 controls are the rail's \<summary> elements; Chromium exposes each as role DisclosureTriangle with the name "Convert 8" (read from the accessibility tree on /adjust-image), so they are named (was: http:\/\/localhost:4340/: 15 controls are each a focusable img with n…
- M5 disputed by the reviewer: measured against the Astro dev toolbar's pixels; in a dark run the h3 computes to rgb(230, 236, 245) on body rgb(11, 17, 29) (was: http:\/\/localhost:4340/adjust-image: Text "Where are the limits?" measure 1.02:1 rgb(17, 28, 48) on #181a1f, 15.87px, ne…)
- M6 disputed by the reviewer: same as M4, the summaries are named disclosure controls (was: http:\/\/localhost:4340/adjust-image: 15 controls are each a focusable img with no accessible name (WCAG 4.1.2))
- M7 disputed by the reviewer: same as M4, the summaries are named disclosure controls (was: http:\/\/localhost:4340/merge-pdf: 15 controls are each a focusable img with no accessible name (WCAG 4.1.2))
- M8 disputed by the reviewer: same as M4, the summaries are named disclosure controls (was: http:\/\/localhost:4340/scan-to-pdf: 15 controls are each a focusable img with no accessible name (WCAG 4.1.2))
- Engine hint rejected by the reviewer (at header): http:\/\/localhost:4340/: 60px of 900px (25% in total), a legacy pattern the web platform now replaces (Modern Web Guidan… Reason: a 60px app bar at 1440x900 is 6.7% of the window; the cost is the lib-head on phones, recorded under L2
- Engine hint rejected by the reviewer (at src/app/camera.ts:34): a click listener that only opens a dialog or popover; commandfor and command do it without script, a legacy pattern the… Reason: the click listener opens the camera dialog after permission and stream setup, which commandfor cannot do; …
- Engine hint rejected by the reviewer (at src/app/shell.ts:49): click handler that tests the target against the dialog to dismiss it; closedby="any" does it natively (needs a click-ou… Reason: closedby is Chrome and Edge only, so the click-outside handler is the needed fallback
- Engine hint rejected by the reviewer (at src/app/workbench.ts:614): Enter handled with no isComposing check; IME users commit a word and submit by accident, a legacy pattern the platform … Reason: the Enter handler at workbench.ts:614 was not exercised; no IME input reaches it in the screens review…
- Engine hint rejected by the reviewer (at src/engine/pdf.ts:571): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at src/engine/scan.ts:64): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at src/engine/scan.ts:131): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at tests/find.spec.ts:62): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: test code
- Engine hint rejected by the reviewer (at header): http:\/\/localhost:4340/: 60px of 900px (25% in total), a legacy pattern the web platform now replaces (Modern Web Guidan… Reason: a 60px app bar at 1440x900 is 6.7% of the window; the cost is the lib-head on phones, recorded under L2
- Engine hint rejected by the reviewer (at src/app/camera.ts:34): a click listener that only opens a dialog or popover; commandfor and command do it without script, a legacy pattern the… Reason: the click listener opens the camera dialog after permission and stream setup, which commandfor cannot do; …
- Engine hint rejected by the reviewer (at src/app/shell.ts:49): click handler that tests the target against the dialog to dismiss it; closedby="any" does it natively (needs a click-ou… Reason: closedby is Chrome and Edge only, so the click-outside handler is the needed fallback
- Engine hint rejected by the reviewer (at src/app/workbench.ts:614): Enter handled with no isComposing check; IME users commit a word and submit by accident, a legacy pattern the platform … Reason: the Enter handler at workbench.ts:614 was not exercised; no IME input reaches it in the screens review…
- Engine hint rejected by the reviewer (at src/engine/pdf.ts:571): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at src/engine/scan.ts:64): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at src/engine/scan.ts:131): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: engine code style, no effect on people
- Engine hint rejected by the reviewer (at tests/find.spec.ts:62): copy then sort or reverse; toSorted(), toReversed(), a legacy pattern the platform now replaces (guide js) Reason: test code
- Engine hint rejected by the reviewer (at page): 1 element animates layout properties, which re-lay the page every frame: astro-dev-toolbar >>> #dev-toolbar-root (botto… Reason: the element is Astro's dev toolbar, not the product
- Engine hint rejected by the reviewer (at page): 1 element animates layout properties, which re-lay the page every frame: astro-dev-toolbar >>> #dev-toolbar-root (botto… Reason: the element is Astro's dev toolbar, not the product
- Engine hint rejected by the reviewer (at page): 1 element animates layout properties, which re-lay the page every frame: astro-dev-toolbar >>> #dev-toolbar-root (botto… Reason: the element is Astro's dev toolbar, not the product
- Engine hint rejected by the reviewer (at page): 1 element animates layout properties, which re-lay the page every frame: astro-dev-toolbar >>> #dev-toolbar-root (botto… Reason: the element is Astro's dev toolbar, not the product
- Engine hint rejected by the reviewer (at page): 1 element animates layout properties, which re-lay the page every frame: astro-dev-toolbar >>> #dev-toolbar-root (botto… Reason: the element is Astro's dev toolbar, not the product
- Engine hint rejected by the reviewer (at header > button:nth-of-type(1)): http:\/\/localhost:4340/adjust-image: 7 controls, such as "Show tools", are 38x38 px: WCAG 2.5.8's 24 px is met, the 44 p… Reason: same defect and fix as L32
- Engine hint rejected by the reviewer (at P2:B1): http:\/\/localhost:4340/adjust-image: 17 controls, such as "Lathe", are 86.5x30.2 px: WCAG 2.5.8's 24 px is met, the 44 p… Reason: same defect and fix as L33
- Engine hint rejected by the reviewer (at page): http:\/\/localhost:4340/adjust-image: 4 of 195 text elements keep their px size when the browser's default text size is d… Reason: same defect and fix as L35
- Engine hint rejected by the reviewer (at header > button:nth-of-type(1)): http:\/\/localhost:4340/merge-pdf: 6 controls, such as "Show tools", are 38x38 px: WCAG 2.5.8's 24 px is met, the 44 px t… Reason: same defect and fix as L32
- Engine hint rejected by the reviewer (at P3:B1): http:\/\/localhost:4340/merge-pdf: 17 controls, such as "Lathe", are 86.5x30.2 px: WCAG 2.5.8's 24 px is met, the 44 px t… Reason: same defect and fix as L33
- Engine hint rejected by the reviewer (at page): http:\/\/localhost:4340/merge-pdf: 4 of 174 text elements keep their px size when the browser's default text size is doub… Reason: same defect and fix as L35
- Engine hint rejected by the reviewer (at header > button:nth-of-type(1)): http:\/\/localhost:4340/scan-to-pdf: 6 controls, such as "Show tools", are 38x38 px: WCAG 2.5.8's 24 px is met, the 44 px… Reason: same defect and fix as L32
- Engine hint rejected by the reviewer (at P4:B1): http:\/\/localhost:4340/scan-to-pdf: 17 controls, such as "Lathe", are 86.5x30.2 px: WCAG 2.5.8's 24 px is met, the 44 px… Reason: same defect and fix as L33
- Engine hint rejected by the reviewer (at P4:B17): http:\/\/localhost:4340/scan-to-pdf: 3 controls, such as "Look", are 320x40 px: WCAG 2.5.8's 24 px is met, the 44 px touc… Reason: same defect and fix as L42
- Engine hint rejected by the reviewer (at P4:B19): http:\/\/localhost:4340/scan-to-pdf: "Make text searchable (downloads under 3 MB once)" is 38x22 px: WCAG 2.5.8's 24 px i… Reason: same defect and fix as L47
- Engine hint rejected by the reviewer (at page): http:\/\/localhost:4340/scan-to-pdf: 4 of 183 text elements keep their px size when the browser's default text size is do… Reason: same defect and fix as L35
- Engine hint rejected by the reviewer (at P5:B1): http:\/\/localhost:4340/docs: 30 controls, such as "Lathe", are 86.5x30.2 px: WCAG 2.5.8's 24 px is met, the 44 px touch … Reason: same defect and fix as L33
- Engine hint rejected by the reviewer (at P5:B2): http:\/\/localhost:4340/docs: 5 controls, such as "Find a tool ⌘K", are 232.5x38 px: WCAG 2.5.8's 24 px is met, the 44 px… Reason: same defect and fix as L32
- Engine hint rejected by the reviewer (at page): http:\/\/localhost:4340/docs: 4 of 71 text elements keep their px size when the browser's default text size is doubled (b… Reason: same defect and fix as L35
- Engine hint rejected by the reviewer (at page colours): The page's base #fbfcfd and accent #2246d2 match a catalogued default palette: indigo or violet accent on white or slat… Reason: same palette and fix as L59
- Engine hint rejected by the reviewer (at page colours): The page's base #e1e6ed and accent #2246d2 are near a catalogued default palette: indigo or violet accent on white or s… Reason: same palette and fix as L59

## Offer

Fix order (each slice ships and is checked on its own):
1. Measured failures: contrast M1, M2; focus-obscured M3. Check: loupe <url> reports none of these rules.
2. Removals: distinctiveness F54, F52; visual F11; interaction F28. Check: the element or style is gone and nothing else moved.
3. Copy: content F32, F33, F34, F35. Check: read each changed string where it shows.
4. Behaviour and accessibility: accessibility F36, F37, F42, F51, F38, F39, F40, F41, F43, F44, F45, F46, F47, F48, F49, F50; structure F3, F4, F5, F9, F6, F7. Check: repeat the action or the keyboard path the finding names.
5. Craft and look: purpose F1, F2; other F8, F26, F27, F31, F29, F30; visual F10, F12, F13, F15, F21, F22, F23, F24, F25, F14, F16, F17, F18, F19, F20; distinctiveness F53, F57, F55, F56; redteam F58, F59, F60. Check: compare the screenshot before and after.

Guardrails:
- contrast: run `loupe <url> --baseline loupe-baseline.json` in CI (or the Loupe Review action), which fails on a new contrast failure.
- focus-obscured: run `loupe <url> --baseline loupe-baseline.json` in CI (or the Loupe Review action), which fails on a new focus-obscured failure.

Say which groups to fix. Enhancements and reworks need your decision first.
