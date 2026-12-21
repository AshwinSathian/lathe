# Lathe: plan

Lathe is a private image, PDF and video workshop that runs entirely in the browser. Files never leave the tab.

**Intent.** A portfolio piece that pushes what a browser can do (as Wayfarer did), useful to anyone, and discoverable through search and AI answers.

## Decisions

| Area | Decision | Why |
|---|---|---|
| Site | Astro static, one crawlable page per tool, Cloudflare Workers assets | Matches the other projects; each tool is a search landing page |
| App | Vanilla TypeScript islands, one registry drives pages, UI, JSON-LD, sitemap and llms.txt | No framework weight on first paint |
| Tool contract | `{ id, accepts, controls, run }`; one runner gives preview, batch, progress, download | Sixty tools cannot mean sixty UIs |
| Heavy work | Web Workers, engines loaded on first use | First paint carries no WASM |
| Image codecs | jSquash (MozJPEG, WebP, AVIF, JPEG XL, OxiPNG) | Apache-2.0, better output than canvas |
| HEIC read | libheif WASM (LGPL, loaded as a separate unmodified file) | Chrome and Firefox cannot decode HEIC |
| HEIC write | Browser HEVC encoder through WebCodecs plus our own HEIF container writer | Ships no HEVC encoder, so no x265 GPL and no encoder patent exposure. Unsupported browsers get a clear message |
| PDF | pdf-lib (edit), PDF.js (render, text), qpdf WASM (encrypt, decrypt, linearize, repair) | Permissive licences. MuPDF rejected: AGPL |
| AI | Transformers.js with WebGPU, WASM fallback; MediaPipe for faces; Tesseract for OCR | Models download once, need consent, then cache |
| Background model | BiRefNet-lite WebGPU build (MIT) on a GPU, MODNet (Apache-2.0) on CPU, both pinned by revision | Stock BiRefNet fails on WebGPU and exhausts WASM memory. RMBG is non-commercial; imgly and ISNet are AGPL |

## Honest limits, stated in the product

- Removing a PDF password requires that password.
- PDF to Word/Excel is left out: client-side output is poor.
- Redaction rasterises the page so the removed text is really gone.
- AI models are downloaded (never uploaded to); the first use asks first.

## Slices

1. Shell, registry, runner, design system, one image tool and one PDF tool, end to end.
2. Image tools: codecs, geometry, WebGL adjust, batch.
3. PDF tools: structure, security, stamping, conversion.
4. Interactive editors: crop, page organiser, sign, redact.
5. AI tools: background removal, upscale, OCR, face blur.
6. SEO, AEO, GEO: per-tool copy, JSON-LD, sitemap, llms.txt, OG cards.
7. PWA offline, CSP, accessibility, cross-browser test of every tool.

## Done means

Every registered tool runs against a real fixture in an automated browser test and produces a valid output.

## Interface (1.3)

Lathe is laid out as an application window, not a page per tool. The full design, the reviews behind it and the decisions taken are in [superpowers/specs/2026-12-21-native-shell](superpowers/specs/2026-12-21-native-shell/design.md).

| Area | Decision | Why |
|---|---|---|
| Window | Every app page is a `100dvh` grid: toolbar, sidebar, stage, inspector. Panes scroll; the window does not | The action button and the file are always on screen |
| Navigation | Full page loads stay, hidden by prerender and an instant view transition | Per-tool CSP and camera policy need a document load; no router to maintain |
| Open file | Carried to the next tool through the encrypted hand-off, deleted on arrival | Switching tools does not lose the work |
| Phone | Stage on top, settings capped below, the action pinned at the bottom edge; the finder is the tool switcher | Thumb reach; one modal list instead of a drawer |
| Search text | Rendered after the window. In a browser tab it is below the app; installed, it opens from the info button | Search engines still read every tool page |
| Look | Steel palette, system font for chrome, Bricolage for the name and for reading, flat panes, no grain, glass or glow | Native density; brass is kept for the one live thing on screen |
| Motion | Tool switches do not animate. Popovers and results settle in; docs cross-fade | Constant actions get no motion |
