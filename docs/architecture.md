# Architecture

Lathe is a static Astro site with one crawlable page per tool. There is no server code. Each page loads a small script, and the heavy engines download only when a tool first needs them.

```mermaid
flowchart LR
  subgraph Tab["Browser tab"]
    UI["Workbench<br/>src/app/workbench.ts"]
    Main["Main-thread jobs<br/>src/app/client.ts"]
    W["Engine worker<br/>src/engine/worker.ts"]
    PJ["PDF.js worker"]
    T["Tesseract worker"]
    UI -- "files, settings" --> W
    W -- "results, progress" --> UI
    W -- "render, OCR, faces" --> Main
    Main --> PJ
    Main --> T
  end
  CDN["jsDelivr, Hugging Face<br/>(two model tools only)"] -. "download after consent" .-> Main
```

## The registry

[`src/data/tools.ts`](../src/data/tools.ts) describes every tool: its name, accepted files, controls and copy. These all read from it:

- the tool pages and their JSON-LD
- the sitemap, `llms.txt` and the command palette
- the settings panel, which is built from the `controls` array
- the test suite, which runs each entry against a real fixture

A conversion page such as `heic-to-jpg` is a registry entry with `run: "convert-image"` and a preset format.

## Running a tool

1. The workbench posts `Blob` references to the worker, so large files are not copied.
2. The worker finds the engine function with the tool's id in `image.ts` or `pdf.ts`.
3. The engine returns files, text or swatches. Buffers are transferred back, not cloned.

Tools marked `live` also run on every setting change. In preview mode, images are capped at 1400 px and the last six decodes are cached, so sliders do not decode the file again.

## Why some jobs run on the main thread

PDF.js manages its own worker and draws to a DOM canvas, and Tesseract and MediaPipe load the same way. The engine worker asks the page to do these jobs over a small message channel and receives an `ImageBitmap` or text back. The page stays responsive because the slow part of each job runs in that library's worker.

MediaPipe is the exception: its detection call runs on the main thread, so face blur can briefly hold up the page.

## HEIC export

Shipping an HEVC encoder would bring in x265's GPL licence and HEVC patent questions. Lathe asks the browser's own encoder for a single keyframe through WebCodecs, then [`src/engine/heif.ts`](../src/engine/heif.ts) writes the HEIF boxes around it. The tests open the output with macOS ImageIO, an independent decoder, and compare pixels.

## AI models

| Task | With WebGPU | Without WebGPU |
|---|---|---|
| Background removal | BiRefNet Lite, 1024 px, 115 MB | MODNet, 7 MB, built for portraits |
| Upscaling | Swin2SR x2, 54 MB | Swin2SR x2 quantised, 22 MB |

Hugging Face model files are pinned to a commit and a SHA-256 in [`src/engine/pins.json`](../src/engine/pins.json). The page fetches each one and the engine worker verifies it, because the worker's CSP allows no third-party host. Cached copies are verified on every read. OCR data and the face model are verified at build. The ONNX Runtime binary is 26 MB, over Cloudflare's 25 MiB limit per file, so it loads from jsDelivr with a subresource integrity check. Its small loader and all OCR language data are served from this site.

## The window

Each page is static HTML. `src/layouts/Base.astro` renders the window (toolbar, sidebar, `main`). Inside `main` the tool fills the first screen, and the page's guide, questions and links follow below it, so `main` scrolls and the page text stays in the HTML for search engines. `src/app/shell.ts` runs the finder, the sidebar, the status popover and the install offer; `src/app/workbench.ts` runs the tool. Moving to another tool is a normal navigation: the browser prerenders it on hover and the view transition holds the old frame until the new one paints. When files are open, `workbench.ts` seals them into the hand-off store before the navigation, and the next tool opens them.
