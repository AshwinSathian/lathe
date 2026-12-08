// Scan to PDF: page edges are found in a photo taken at an angle, the page comes out straight at its true shape,
// text is searchable, corners can be moved by keyboard, and the camera takes a photo by itself once the page is still.
import { test, expect, type Page } from "./fixture";
import { PDFDocument, PDFName, PDFRawStream, PDFNumber } from "pdf-lib";
import sharp from "sharp";
import { a4 } from "./setup";

type Pt = [number, number];
/** A photo of a printed page lying on a desk, lit from one side. */
async function photo(W: number, H: number, c: Pt[], words = "") {
  // Text set in the page's own plane: a projective transform is not expressible in SVG, so lines are placed along the page's sides.
  const along = (t: number, u: number): Pt => { const top = [c[0][0] + (c[1][0] - c[0][0]) * u, c[0][1] + (c[1][1] - c[0][1]) * u], bot = [c[3][0] + (c[2][0] - c[3][0]) * u, c[3][1] + (c[2][1] - c[3][1]) * u]; return [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t]; };
  const rules = Array.from({ length: 10 }, (_, i) => { const t = 0.45 + i * 0.045, [a, b] = [along(t, 0.12), along(t, 0.88)]; return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#333" stroke-width="4"/>`; }).join("");
  const [p, q] = [along(0.2, 0.12), along(0.2, 0.88)], ang = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, size = Math.hypot(q[0] - p[0], q[1] - p[1]) / 9;
  const text = words ? `<text x="${p[0]}" y="${p[1]}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="${size}" fill="#111" transform="rotate(${ang} ${p[0]} ${p[1]})">${words}</text>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0.4"><stop offset="0" stop-color="#f6f3ec"/><stop offset="1" stop-color="#aaa69e"/></linearGradient></defs><rect width="100%" height="100%" fill="#4b3c2e"/><polygon points="${c.map((x) => x.join(",")).join(" ")}" fill="url(#g)"/>${rules}${text}</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

async function open(page: Page, files: { name: string; mimeType: string; buffer: Buffer }[], params: object = {}) {
  await page.goto("/scan-to-pdf");
  await page.locator("#stage input[type=file]").first().setInputFiles(files);
  await expect(page.locator(".frame .qh")).toHaveCount(4);
  await page.evaluate((x) => Object.assign((window as any).__lathe.params, x), params);
}
async function run(page: Page) {
  await page.locator("#panel > .btn").first().click();
  await expect(page.locator("#panel .results h2, #panel .alert").first()).toBeVisible({ timeout: 120_000 });
  expect(await page.locator("#panel > .alert").allTextContents()).toEqual([]);
  const b64 = await page.evaluate(() => { const o = (window as any).__lathe.outs[0]; let s = ""; for (let i = 0; i < o.bytes.length; i += 32768) s += String.fromCharCode(...o.bytes.subarray(i, i + 32768)); return btoa(s); });
  return Buffer.from(b64, "base64");
}
const corners = (page: Page) => page.evaluate(() => Object.values((window as any).__lathe.params.corners)[0] as Pt[]);

test("the page's corners are found in a photo taken at an angle, and the PDF page has A4's shape", async ({ page }) => {
  const W = 1600, H = 1200, c = a4(W, H, 0.45, 0.25, 0.08);
  await open(page, [{ name: "desk.jpg", mimeType: "image/jpeg", buffer: await photo(W, H, c) }], { ocr: false, mode: "bw" });
  const q = await corners(page);
  // Found on the preview, within half a percent of the photo's size.
  for (let i = 0; i < 4; i++) expect(Math.hypot(q[i][0] * W - c[i][0], q[i][1] * H - c[i][1]), `corner ${i}`).toBeLessThan(0.005 * W);
  const d = await PDFDocument.load(await run(page)), { width, height } = d.getPage(0).getSize();
  expect(d.getPageCount()).toBe(1);
  expect(width).toBeCloseTo(595.28, 0); expect(height).toBeCloseTo(841.89, 0);
  // Black and white is stored as a one-bit image, which keeps a page of text small.
  const im = [...d.context.enumerateIndirectObjects()].map(([, o]) => o).find((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype"))?.toString() === "/Image") as PDFRawStream;
  expect((im.dict.get(PDFName.of("BitsPerComponent")) as PDFNumber).asNumber()).toBe(1);
});

test("text in a scanned page can be searched", async ({ page }) => {
  const W = 2000, H = 1500, c = a4(W, H, 0.3, -0.15, -0.05, 0.33);
  await open(page, [{ name: "letter.jpg", mimeType: "image/jpeg", buffer: await photo(W, H, c, "INVOICE 2047") }], { ocr: true, mode: "gray" });
  const pdf = await run(page);
  // The result's preview loads PDF.js, which reads the text back.
  await page.waitForFunction(() => (performance.getEntriesByType("resource") as any[]).some((r) => /\/pdf[-.][^/]*\.js$/.test(r.name) && !/worker/.test(r.name)));
  const text = await page.evaluate(async (b64) => {
    const pdfjs: any = await import(/* @vite-ignore */ (performance.getEntriesByType("resource") as any[]).map((r) => r.name).find((n) => /\/pdf[-.][^/]*\.js$/.test(n) && !/worker/.test(n)) ?? "");
    while (!pdfjs.GlobalWorkerOptions.workerSrc) await new Promise((r) => setTimeout(r, 20)); // the app sets it just after the module loads
    const d = await pdfjs.getDocument({ data: Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)) }).promise;
    return (await (await d.getPage(1)).getTextContent()).items.map((x: any) => x.str).join(" ");
  }, pdf.toString("base64"));
  expect(text).toMatch(/INVOICE/); expect(text).toMatch(/2047/);
});

test("corners move with the keyboard, and a photo with no page is used whole", async ({ page }) => {
  const plain = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#777" } }).jpeg().toBuffer();
  await open(page, [{ name: "wall.jpg", mimeType: "image/jpeg", buffer: plain }], { ocr: false });
  expect(await corners(page)).toEqual([[0, 0], [1, 0], [1, 1], [0, 1]]);
  const tl = page.getByRole("button", { name: /^Top left corner/ });
  await tl.focus(); await page.keyboard.press("Shift+ArrowRight"); await page.keyboard.press("ArrowDown");
  const [x, y] = (await corners(page))[0];
  expect(x).toBeCloseTo(0.02, 3); expect(y).toBeCloseTo(0.004, 3);
  await page.getByRole("button", { name: "Use whole photo" }).click();
  expect((await corners(page))[0]).toEqual([0, 0]);
  // A quarter turn makes the page's left side its top, so the PDF page turns landscape.
  await page.getByRole("button", { name: "Turn page" }).click();
  await expect(page.locator("#panel > .vh[role=status]")).toHaveText(/turned 90 degrees/);
  const d = await PDFDocument.load(await run(page)), { width, height } = d.getPage(0).getSize();
  expect(height / width).toBeCloseTo(800 / 600, 1);
});

test("only Scan to PDF may ask for the camera", async ({ request }) => {
  expect((await request.get("/scan-to-pdf")).headers()["permissions-policy"]).toContain("camera=(self)");
  for (const p of ["/", "/share-check", "/images-to-pdf"]) expect((await request.get(p)).headers()["permissions-policy"], p).toContain("camera=()");
});
