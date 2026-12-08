# Lathe expansion plan

Written 2026-12-08 against v1.1.0 plus the unreleased app shell (64 tools, 86 pages). Not listed in `src/data/docs.ts`, so it is not published. Claims about other projects come from web searches on that date and are marked where unverified.

## The decision in one paragraph

Stop competing on tool count. BentoPDF already ships PDF text editing, a workflow builder and a preflight engine, and upload sites win "X to Y" search on domain authority. Lathe's defensible ground is narrower and stronger: files people are afraid to upload, proof that nothing left the device, and output that says what it lost. Every candidate below is scored against that. The four to build next are a pre-share check, a phone-scan cleaner, a remux-only video privacy slice, and PII detection inside Redact. Each reuses engines Lathe already ships.

## How candidates were judged

Each idea had to survive four attacks:

1. **Is local processing the reason to use it?** If an upload site does it equally well and the file isn't sensitive, Lathe only wins on SEO, which it loses.
2. **Can the output be proved?** Lathe's tests open outputs in independent readers. An idea whose correctness can't be tested that way (PDF/A conformance, legal signatures) carries a claim Lathe can't back.
3. **Does it break a stated promise?** MIT licence with no GPL engines, no network during a job, model downloads only after consent, pinned hashes.
4. **What does the smallest shippable slice look like?** If there isn't one that works end to end in a week or two, it goes later.

## Build next

### 1. Pre-share check (PDF, DOCX, images)

One drop target that answers "what will the recipient be able to see?" and fixes it in one click.

- **PDF:** text under black boxes (fake redaction), hidden OCG layers, incremental updates that keep earlier revisions, embedded files, JavaScript, form values, annotation authors, XMP and Info metadata, and pages wider than their crop box.
- **DOCX:** tracked changes, comments, author and company properties, hidden text, custom XML. `src/engine/office.ts` already parses all of this to convert it, so detection is mostly reporting what it currently drops.
- **Images:** GPS, camera serial numbers, faces, and readable text such as a house number or a screen (OCR plus the face model already shipped).

Why it survives: Inspect PDF and the metadata viewer already find some of this, but they report facts and leave the verdict to the user. "Three things will leak; fix all" is the product. No competitor found frames it this way.

Attack: users may trust a green result too much. Say what isn't checked (pixels that show text, steganography, document content itself) on every pass result, the way Crop already says the cut area stays in the file.

Test: fixtures with each leak, assert the check finds it and that the fixed file no longer contains it when opened by qpdf and PDF.js.

### 2. Scan cleaner: phone photos to a clean, searchable PDF

Detect page edges, correct perspective, deskew, flatten lighting, convert to bilevel or grey, compress, add the OCR text layer, and output one PDF. This is the CamScanner job, and what people scan is IDs, leases, medical letters and payslips, which is exactly the upload they shouldn't make.

Lathe already has the parts: image decode including HEIC, a WebGL pipeline, Tesseract, Images to PDF, and MozJPEG. Missing are edge detection with a homography warp (a few hundred lines of WebGL or plain TypeScript, no model needed for a first version) and adaptive thresholding.

Attack: edge detection fails on cluttered backgrounds. Ship it with draggable corners from day one, so detection is only a starting guess. CCITT G4 or JBIG2 for bilevel pages would shrink files a lot, but JBIG2 encoders are mostly GPL; start with Flate on 1-bit images and measure.

### 3. Video privacy, remux only

iPhone and Android videos carry GPS and device data in the MP4 `udta`/`meta` boxes, and nobody offers a trustworthy local remover. Start with tools that rewrite the container without re-encoding:

- Remove video metadata (location, device, creation date)
- Trim to the nearest keyframe
- Extract the audio track
- Convert between MP4 and MOV, or WebM and MKV, without changing the codec

Without re-encoding, these work in every browser regardless of codec support, run at disk speed, and lose no quality. [Mediabunny](https://mediabunny.dev/) reads and writes MP4, MOV, WebM and MKV from a `Blob` without loading it whole, and replaces the deprecated mp4-muxer and webm-muxer. Check its licence before adopting it (not verified here). Do not use ffmpeg.wasm: it is GPL or LGPL depending on the build, slow, and memory-bound.

Attack: video files are multi-gigabyte. Output must stream to disk through the File System Access API where it exists (Chromium); elsewhere set a size cap and state it in `docs/limits.md`, measured the same way as the existing table.

Re-encoding (compress video, frame-accurate trim, video to GIF from MP4) comes after this slice, through WebCodecs, once encoder support per browser has been measured. Expect AAC and HEVC encode to differ across browsers, as HEVC already does for HEIC export.

### 4. Find sensitive data in Redact

Redact PDF makes the user draw every box. Add a search pass that proposes boxes: email addresses, phone numbers, IBANs, card numbers (Luhn-checked), national ID patterns per country, dates of birth, and any terms the user types. For scanned pages, run on the OCR layer and map word boxes back to page coordinates.

Regular expressions cover most of this without any model, so it works offline and on every browser. Names and addresses need NER; leave that for a later optional model download, under the same consent and hash pinning as background removal.

Attack: a missed match feels like a promise broken. Present results as proposals the user confirms, list each category searched, and never label a page "clean".

## Build later

| Idea | Why it's worth it | What has to be true first |
|---|---|---|
| Verify PDF signatures | People receive signed PDFs and can't tell if they were altered after signing. Verifying needs no secrets | Report "unchanged since signed" and the certificate details. Don't claim the signer is trusted: that needs a trust list Lathe doesn't have |
| Sign with your own certificate (PAdES-B-B) | Removes a limit the README states today | No mature, MIT-compatible browser PAdES library was found. LibPDF signs but does not verify. Timestamping (B-T) needs a call to a TSA, so it must be opt-in like model downloads |
| Saved recipes and folder batches | Process 2,000 photos into an output folder, which upload sites can't do. Chaining already exists | File System Access is Chromium only. Elsewhere, fall back to a ZIP with a stated size limit |
| Camera RAW (DNG, CR3, NEF, ARW) to JPEG or AVIF | Raw files are large and photographers don't upload them | LibRaw in WebAssembly. Check its licence terms (LGPL or CDDL) against shipping in an MIT project, and measure memory on a 45 MP file |
| Lossless JPEG rotate and crop | Rotating a JPEG today re-encodes it. A lossless path fits the "say what you lost" stance | jpegtran in WebAssembly, licence permitting |
| Click-to-select (SAM) | Better background removal on non-portraits and image-region redaction | WebGPU only. Pin the model like the others. Check model licence and size |
| Transcribe audio and video (Whisper) | Interviews, voice notes and medical dictation are sensitive | About 75 to 200 MB of model for tiny or base, per third-party reports. Ship after the video slice so the audio path exists |
| PDF bookmarks, page labels and attachments | Merge and split drop bookmarks and attachments today, and `docs/limits.md` says so. Editing them fixes that loss | pdf-lib's low-level API is enough. Low risk |

## Don't build

- **PDF to Word or Excel.** Already rejected for poor client-side results. Nothing found changes that.
- **PDF/A conversion.** Ghostscript is AGPL, and veraPDF (the validator) is Java with no browser build found. Without validation Lathe would claim conformance it can't test.
- **Editing existing PDF text.** BentoPDF has it, but font subsetting makes it unreliable, and it can't be tested by opening the output in a second reader. Whiteout plus added text covers most real cases.
- **Generative image AI or LLM translation.** Model sizes run to gigabytes, results can't be verified, and nothing about the file's sensitivity makes local processing the reason to use it.
- **More one-click "X to Y" pages** beyond formats Lathe newly supports. Each adds a test and a page for little search value against established sites.

## How to know whether this is the right list

Every priority above comes from reasoning, not usage data. Before building past item 2, pull 90 days of Search Console queries (already set up per `docs/search-setup.md`) and check impressions for "scan to pdf", "remove location from video", "redact" and "remove metadata". If video or scanning queries don't appear at all, move item 3 down. Lathe has no analytics by design, so search data is the only demand signal available without adding tracking.

## Sources

- BentoPDF releases and features: [desktop.bentopdf.com/whats-new](https://desktop.bentopdf.com/whats-new), [releasebot.io](https://releasebot.io/updates/alam00000/bentopdf)
- Mediabunny: [mediabunny.dev](https://mediabunny.dev/), [github.com/Vanilagy/mediabunny](https://github.com/Vanilagy/mediabunny)
- Browser PAdES signing: [LibPDF signatures guide](https://libpdf.documenso.com/docs/guides/signatures)
- PDF/A and Ghostscript licensing: [pdftopdfa on PyPI](https://pypi.org/project/pdftopdfa/)
- Whisper in the browser: [Transformers.js WebGPU guide](https://huggingface.co/docs/transformers.js/guides/webgpu), [offlinetts.com comparison](https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/)
- SAM in the browser: [WebSAM](https://github.com/Xevion/WebSAM)
