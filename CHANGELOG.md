# Changelog

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.3.0] - 2026-12-21

### Changed

- Lathe is laid out as an application window. On a computer: a toolbar, a sidebar of every tool, the file in the middle and the settings on the right, with the action button pinned at the bottom of the settings. On a phone: the file on top, the settings below and the action at the bottom edge, under your thumb. Only the panes scroll, so the action button and the file never leave the screen
- Switching tools keeps your file. Open a photo in the photo editor, pick Crop image, and the photo is already there. The file is passed in the same encrypted hand-off results use, and deleted when it arrives
- Switching tools does not flash or animate: the old screen stays until the new one is ready
- The home page is a launcher: a drop target, your recent tools and the common tools for images, PDF and video, in one screen. The full list is in the sidebar and the finder
- On a phone the menu button opens the finder as a full-screen tool switcher, with recent tools first. It replaces the drawer, which did not block the page behind it
- The finder forgives typing slips and understands tasks: "comress", "join pdf", "make smaller" and "bg remove" all find their tool. When nothing matches it says so, and when the tool list cannot load it offers to try again
- A new look: steel greys with brass for the one thing in motion, the system font for controls, flat panes and no grain, glass or glow. Controls are 44 px tall on touch screens, and text inputs are 16 px there, so iPhones do not zoom in
- The "On this device" status opens what this device can do (WebGPU, HEIC export, cores, model space), which used to fill a section of the home page
- Each tool's description, facts and questions sit below the window in a browser tab. In the installed app they open from the info button beside the tool's name
- Installed on a Chromium desktop, the toolbar becomes the window's title bar. The installed app on phones keeps clear of the notch and the home indicator

### Added

- Save as…, Share and Copy beside Download, wherever the browser supports them
- Files can be put in order before merging, and a removed file can be put back with Undo
- Under the action button: what is missing before it can run, and its keyboard shortcut
- A job that finishes while the tab is in the background says so in the tab's title
- The sidebar can be narrowed to icons, and keeps its scroll position between tools
- Install Lathe appears in the sidebar after you have used two tools, where the browser can install it

### Fixed

- Search placeholders met contrast only in one theme
- A focused tool on the home page could be hidden under its sticky header
- Pages scrolled sideways at 200% text size on a phone
- On Windows and Linux every key cap was relabelled "Ctrl K", not only the finder's
- A file the tool cannot open is now named in the message

## [1.2.1] - 2026-12-08

### Changed

- The site title, link previews, install name and description, address-bar search, package description and structured data now say Lathe works on video as well as images and PDFs, and mention document scanning. The installed app gains a Scan to PDF shortcut
- The FAQ answers how to remove the location from a video and whether Scan to PDF sends the camera picture anywhere. The privacy test counts in the FAQ and the verification guide now match the 92 tool pages
- A test fails if a new kind of tool is added without the title, install name and search descriptions naming it

## [1.2.0] - 2026-12-08

### Added

- Check before sharing: drop PDFs, Word files or photos to see what they would give away beyond what shows, and get a cleaned copy. It finds text hidden under boxes or coloured like the page, earlier versions saved inside a PDF, comments, tracked changes, authors, attached files, scripts, hidden layers, template paths, session IDs, photo locations, camera serial numbers and hidden thumbnails. Each finding says whether it was removed or needs you, and the result lists what was not checked
- Video tools: Remove video metadata, Trim video, Extract audio and Change video format. They copy picture and sound into a new file without re-encoding, so quality is unchanged and a 285 MB video takes about a second. Remove video metadata names and removes the recording location (iPhone and Android forms), phone model, date, software and author, and drops GoPro, Apple, drone and camera-motion data tracks, which can hold GPS readings. Trims play from exactly the chosen moment. None of the tools carry metadata over. Check before sharing takes videos too, and videos dropped on the home page or opened with the installed app go to the video tools
- Scan to PDF: turn phone photos of pages into a straight, searchable PDF, or scan with the camera. Lathe finds each page's corners, corrects the angle, works out the paper's real shape from the camera's geometry, evens out shadows and makes the paper white. Black and white pages are stored at one bit per pixel. In the camera view the page is outlined live and photographed once it is held still. Corners can be dragged, with a magnifier, or moved with the keyboard. Only this page may ask for the camera
- Redact PDF can find personal details for you: email addresses, phone and card numbers, IBANs, US, UK and Indian ID numbers, optionally IP addresses and dates, and any words you type. Each match gets a dashed box to check before applying. Card numbers, IBANs and Aadhaar numbers must pass their check digits. Pages that are pictures of text are named, and can be read with OCR first

- Every page has its own link preview card, drawn at build time in the app's style: the home page, all 86 tools, the docs index, each doc and the privacy page. Previews in Slack and similar apps also show two labelled facts, such as whether files are uploaded
- Search Lathe from the browser's address bar. A query opens the tool finder on the workbench, and search engines can use the same address
- The installed app offers shortcuts to five common tools, shows screenshots in its install dialog, and reuses an open window when a file is opened with it
- Structured data now describes Lathe as one application that every tool belongs to, adds the list of tools to the home page and covers the privacy page
- robots.txt states that search indexing and use in AI answers are welcome, and points to llms.txt
- `npm run indexnow` tells Bing and the other IndexNow engines when pages change

### Fixed

- The 404 page declared itself the canonical home page address. It now asks not to be indexed

### Changed

- Lathe now opens as an application. A rail beside every tool lists all of them by group, a search field sits in the top bar, and the bar shows that work happens on this device, or that you are offline
- The home page is a workbench: drop a file anywhere and the likely tools appear, with the most likely one first. Below it are the tools you opened recently, what this browser can do (WebGPU, HEVC encoding, processor cores and free space for models, each checked live), and a library of every tool you can filter by typing or with the / key
- Every tool has an icon plate, steel for images and brass for PDF. The plate travels from the workbench to the tool's page as it opens, in browsers that support it
- Tool pages give the bench the full height of the window, and the find-a-tool dialog shows recent tools first
- The names of the last eight tools you opened are kept in local storage for Recent. No file name or content is kept with them
- Moving between pages cross-fades while the header stays put, and a tool page you point at is prepared in the background so it opens at once, in browsers that support it
- Results, notices and next-step suggestions slide into place, the progress bar shows a passing highlight while work runs, and the find-a-tool dialog fades in and out
- The before and after divider sweeps in from the right the first time a preview appears, and a press on the image while it moves takes hold of it
- Pages in the PDF organiser glide to their new place when moved, deleted or restored, and turn when rotated
- The drop area outlines itself when the pointer is over it
- All of this is skipped when the system asks for reduced motion
- Text never fades in, so it keeps full contrast while it moves into place

### Fixed

- The model download notice stayed on screen after you had agreed to it
- The PDF page organiser showed an Undo delete button before anything was deleted
- The skip link made the page scroll sideways in right-to-left layouts
- The facts table on tool pages overflowed when text was enlarged to 200%

## [1.1.0] - 2026-12-08

### Added

- Word to PDF: reads a DOCX's styles, lists, tables, pictures, links, headers, footers with page numbers, footnotes and sections, and sets them as selectable PDF text with a bookmark per heading
- Word to Markdown: headings, emphasis, nested lists, tables, links and footnotes, with pictures in a media folder
- Excel to PDF: XLSX, CSV and TSV, with number and date formats, bold and fill colours, a repeated header row, landscape and shrink-to-fit for wide sheets, and column bands for sheets wider still
- Interleave PDF pages: combines front and back scans in page order, and can read the backs in reverse
- The home page sends a dropped Word or Excel file to the matching tools, and the installed app opens them

### Fixed

- A Markdown or text file dropped on Markdown to PDF shows its name, where it used to say it could not be read as an image

## [1.0.0] - 2026-11-23

### Added

- Documentation at `/docs`, built from the repo's Markdown: guides, FAQ, measured limits, formats, AI models, comparison and a way to verify the no-upload claim yourself
- A Markdown version of every tool and doc page, `llms-full.txt`, per-tool social cards, a linked structured-data graph and real sitemap dates
- A daily production check, a rollback runbook and a manual device checklist
- Each conversion page explains when to use it and what it loses, and links to related conversions

### Fixed

- A damaged PDF in a page tool now says why it was refused instead of returning silently to the empty screen
- Run stays off until an image has opened, so an unreadable file cannot be submitted
- Passwords that start with a dash or @ now work in Protect PDF
- Engine errors are replaced with plain messages, and expected refusals are no longer written to the console
- Crop states that the cut area is hidden rather than removed, and keep-text redaction is labelled as weaker

### Changed

- The home page animation starts after the page has loaded, so phones respond sooner

## [0.1.9] - 2026-11-22

### Added

- Redaction, signing, crop and page order work from the keyboard, with Add box and Place signature buttons
- Undo for deleted pages in Organise, and Reset all for photo sliders

### Changed

- A finger now scrolls a document. On touch, marks are added with a button and then dragged
- Primary buttons say what they do, such as Apply redactions and Save photo
- Signing states in the panel that it places an image, not a certified signature

### Fixed

- Files can be removed by keyboard, and focus no longer falls to the top of the page after an action
- Controls and redaction marks stay visible and distinct in forced colours
- On a phone, the photo stays in view while you adjust its sliders
- Offline, an unvisited tool says so instead of showing the home page, and the tool finder keeps working
- Opening many PDFs no longer leaves their workers running
- A full browser store explains how to continue instead of doing nothing

## [0.1.8] - 2026-11-22

### Fixed

- Markdown to PDF refuses characters its fonts cannot show and names them, instead of printing `?`
- Markdown to PDF draws strikethrough, wraps table cells and long words, and keeps raw HTML, task boxes, list numbering and footnotes
- OCR PDF keeps accented letters, the euro sign and curly quotes, and names any character it cannot make searchable
- Fill PDF names the field and characters it cannot show
- iPhone Display P3 photos convert to correct sRGB colours
- HEIC files with several images use the primary image
- Conversion states when it drops animation, extra pages or 10- and 16-bit depth
- Oversized images are refused before decoding, with a useful message
- Blur faces starts on the safer solid block and asks you to check the result

## [0.1.7] - 2026-11-22

### Security

- Scripts can no longer load from any CDN, and only Remove background and Upscale image can reach a third-party host
- The worker that holds your files has no third-party network access
- Every model file, the ONNX runtime and OCR data are checked against a pinned SHA-256, including cached copies
- OCR language data is now served by this site

### Fixed

- A failed model download asks for consent again
- Compress PDF no longer inverts or recolours CMYK, spot-colour and `/Decode` images, and sizes each image by where it is drawn
- Resize, N-up and Booklet keep cropped and rotated pages on the sheet, with filled-in form values, and keep hidden layers hidden
- Blank page removal only takes pages with no marks at all, and names them
- Flatten keeps hidden annotations, hidden form fields and hidden layers hidden, and keeps annotations it cannot bake in
- Images to PDF keeps a PNG lossless and a JPEG's colour profile
- Compare finds faint changes and text changes, and states the resolution it checked
- Repair recovers more damaged files and reports the page count

## [0.1.6] - 2026-11-22

### Security

- Delete, extract, split and organise now remove the page the reader shows, even in a PDF with two conflicting page trees
- All four warn when a kept page reuses removed content, and offer Remove securely, which rebuilds the pages as images
- Text replaced in an earlier revision of a PDF no longer survives rotate, watermark, page numbers, crop or flatten
- Sign PDF places the mark on the page the reader shows, even in a PDF with conflicting page trees
- Keep-text redaction flattens a page that shares an annotation or its text with a redacted page
- Images to PDF no longer embeds a photo's GPS, camera or author data, and the metadata wipe removes it from JPEGs already in a PDF
- The metadata wipe removes comment authors and lists what remains in the file
- Typed text such as names, titles and watermarks is no longer stored, and text stored by earlier versions is deleted
- A file passed to the next tool is encrypted in browser storage
- ZIP entries can no longer escape the extraction folder
- Optimise SVG removes active content, foreign HTML and remote references

### Changed

- Tools say when a change invalidates a digital signature, drops permission restrictions, or does not carry over forms, attachments and bookmarks
- Fill and Flatten refuse XFA forms instead of deleting them

### Fixed

- One damaged file no longer loses the rest of a batch. Finished files stay available and failed files are named
- Redaction keeps a page's physical size when the PDF uses UserUnit

## [0.1.5] - 2026-11-22

### Security

- Redaction and signature marks can no longer be applied without being visible. Marks from a previous file are discarded, and a reopened editor shows every mark it will write
- The test hook that exposed passwords and output on `window` is gone for normal visitors
- Each release replaces the engines the service worker cached. Old pages and engines are no longer served from a retained cache

### Added

- Cancel for running jobs
- Check the result at reading size, then go back to editing with your marks intact

### Fixed

- A result from a previous file can no longer appear under a new one
- Changing a setting labels the finished result as out of date
- Files a tool cannot use are named instead of silently ignored
- Removing the last file no longer reloads the page
- Redact, Sign and Organise explain a damaged or locked file instead of showing a blank page

## [0.1.4] - 2026-11-22

### Security

- Redaction flattens every page by default. The setting returns to on for each visit
- Redaction checks follow the real page tree and PDF structure, so forged `/Parent`, `/Type` and ICC entries cannot hide content
- Delete, extract, split and organise remove images that only a removed page draws, and warn when a kept page reuses removed content

### Fixed

- Delete, extract and split no longer refuse PDFs with internal links or standard form fields
- Merge and organise keep links between pages without adding hidden duplicate pages

## [0.1.3] - 2026-11-22

### Security

- Redaction no longer trusts `/Type` labels when deciding what a kept page can reach, so a mislabelled object cannot carry hidden content into the output

## [0.1.2] - 2026-11-22

### Security

- Redaction no longer misses a shared image stored under a resource name such as `/P` or `/Metadata`

## [0.1.1] - 2026-11-22

### Security

- Redaction now compares everything a page can show, including shared content streams, annotation appearances and Type 3 fonts. A kept page that shares any of it is flattened

### Fixed

- Markdown to PDF no longer decodes escaped HTML entities twice
- The face model is checked against its SHA-256 before it is written to disk

## [0.1.0] - 2026-11-22

First public release, with 60 tools and 22 preset format conversions.

### Added

- Image conversion across JPEG, PNG, WebP, AVIF, JPEG XL, HEIC, GIF, TIFF, BMP and ICO
- HEIC export through the browser's HEVC encoder and a HEIF writer in this repository
- PDF merge, split, organise, compress, encrypt, unlock, redact, sign, fill, OCR, compare and inspect
- On-device background removal, 2x upscaling, OCR and face blur
- Live before and after preview, batch processing, tool chaining and offline use
- Docker image for self-hosting
- CPU fallback for photo tools in browsers without WebGL2

### Security

- Removing pages no longer carries them along through links or form fields
- Redaction also flattens kept pages that can reach an image, form or pattern from a redacted page
- Metadata removal drops data between JPEG scans, after the image, and in unknown PNG chunks
- Markdown links accept only web and mail addresses
- Files are stored for a tool handoff only when you choose the next tool

[1.2.1]: https://github.com/AshwinSathian/lathe/releases/tag/v1.2.1
[1.2.0]: https://github.com/AshwinSathian/lathe/releases/tag/v1.2.0
[1.1.0]: https://github.com/AshwinSathian/lathe/releases/tag/v1.1.0
[1.0.0]: https://github.com/AshwinSathian/lathe/releases/tag/v1.0.0
[0.1.9]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.9
[0.1.8]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.8
[0.1.7]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.7
[0.1.6]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.6
[0.1.5]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.5
[0.1.4]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.4
[0.1.3]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.3
[0.1.2]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.2
[0.1.1]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.1
[0.1.0]: https://github.com/AshwinSathian/lathe/releases/tag/v0.1.0
