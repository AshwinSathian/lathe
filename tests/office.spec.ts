// Word, Excel and CSV conversion: each claim on the tool pages has a check here.
import { readFileSync } from "node:fs";
import { PDFDocument, PDFName, PDFDict, PDFArray } from "pdf-lib";
import { unzipSync, zipSync } from "fflate";
import { test, expect, type Page } from "./fixture";
import { wordDoc, WORD_BODY, workbook, SHEET_ROWS } from "./setup";

const F = (n: string) => `tests/fixtures/${n}`;
type Res = { alert: string; outs: { name: string; type: string; note?: string; text?: string; b64?: string }[] };
async function run(page: Page, id: string, file: any, params: object = {}): Promise<Res> {
  await page.goto(`/${id}`);
  await page.locator("#stage input[type=file]").first().setInputFiles(file);
  await expect(page.locator("#stage .tray:not(.intake)")).toBeVisible();
  await page.evaluate((x) => Object.assign((window as any).__lathe.params, x), params);
  const go = page.locator("#panel > .btn").first();
  await expect(go).toBeEnabled({ timeout: 20_000 }); await go.click();
  await expect(page.locator("#panel .results h2, #panel .alert").first()).toBeVisible({ timeout: 60_000 });
  return {
    alert: (await page.locator("#panel .alert").allTextContents()).join(""),
    outs: await page.evaluate(() => (window as any).__lathe.outs.map((o: any) => { let s = ""; if (o.bytes) for (let i = 0; i < o.bytes.length; i += 32768) s += String.fromCharCode(...o.bytes.subarray(i, i + 32768)); return { name: o.name, type: o.type, note: o.note, text: o.text, b64: o.bytes ? btoa(s) : undefined }; })),
  };
}
const buf = (o: { b64?: string }) => Buffer.from(o.b64, "base64");
/** Text per page, read by PDF.js: a second reader, independent of pdf-lib, which wrote the file. */
const pages = async (page: Page, b64: string) => (await expect(page.locator("#stage canvas").first()).toBeVisible({ timeout: 20_000 }), page.evaluate(async (b64) => {
  const pdfjs: any = await import(/* @vite-ignore */ (performance.getEntriesByType("resource") as any[]).map((r) => r.name).find((n) => /\/pdf[-.][^/]*\.js$/.test(n) && !/worker/.test(n)) ?? "");
  while (!pdfjs.GlobalWorkerOptions.workerSrc) await new Promise((r) => setTimeout(r, 20)); // the app sets it just after the module loads
  const d = await pdfjs.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise, out: string[] = [];
  for (let i = 1; i <= d.numPages; i++) out.push((await (await d.getPage(i)).getTextContent()).items.map((x: any) => x.str).join(" ").replace(/\s+/g, " "));
  return out;
}, b64));
const docx = (body: string, media = true) => ({ name: "t.docx", mimeType: "application/octet-stream", buffer: Buffer.from(zipSync({ ...wordDoc(body), ...(media ? { "word/media/pic.png": unzipSync(new Uint8Array(readFileSync(F("doc.docx"))))["word/media/pic.png"] } : {}) })) });

test("Word to PDF sets text, lists, tables, footnotes, footers and links", async ({ page }) => {
  const r = await run(page, "word-to-pdf", F("doc.docx"));
  expect(r.alert).toBe("");
  const [o] = r.outs, text = await pages(page, o.b64);
  expect(text).toHaveLength(2);
  const [one, two] = text;
  expect(one).toContain("Quarterly report");
  expect(one).toContain("café segment (€5m)");
  expect(one).toMatch(/1\. First step/); expect(one).toMatch(/a\) Nested step/); expect(one).toMatch(/2\. Second step/); expect(one).toContain("• A bullet point");
  expect(one).toMatch(/Region Sales North 42 South 17/);
  expect(one).toContain("Inserted sentence."); expect(one).not.toContain("Deleted sentence"); expect(one).not.toContain("Hidden words");
  expect(one).toMatch(/Leader \.{5,} 7/);
  expect(one).toContain("Page 1 of 2"); expect(two).toContain("Page 2 of 2");
  expect(two).toContain("Appendix"); expect(two).toContain("Figures are unaudited.");
  expect(o.note).toMatch(/2 pages/); expect(o.note).toMatch(/deleted tracked changes/); expect(o.note).toMatch(/hidden text/);
  const d = await PDFDocument.load(buf(o));
  expect(Math.round(d.getPage(0).getWidth())).toBe(595); // A4, from the document's section
  const outline = d.catalog.lookup(PDFName.of("Outlines"), PDFDict), titles: string[] = [];
  for (let n = outline.lookup(PDFName.of("First"), PDFDict); n; n = n.lookupMaybe(PDFName.of("Next"), PDFDict)) titles.push((n.lookup(PDFName.of("Title")) as any).decodeText());
  expect(titles).toEqual(["Quarterly report", "Appendix"]);
  const annots = d.getPage(0).node.Annots() as PDFArray, uris = annots.asArray().map((a) => ((d.context.lookup(a) as PDFDict).lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI")) as any).decodeText());
  expect(uris).toContain("https://example.com/q");
  expect(buf(o).includes("/Subtype /Image")).toBe(true);
});

test("Word to PDF can set the page size", async ({ page }) => {
  const r = await run(page, "word-to-pdf", F("doc.docx"), { size: "letter" });
  expect(Math.round((await PDFDocument.load(buf(r.outs[0]))).getPage(0).getWidth())).toBe(612);
});

test("Word to PDF refuses characters the fonts lack, and names them", async ({ page }) => {
  const r = await run(page, "word-to-pdf", docx(`<w:p><w:r><w:t>Hello 你好</w:t></w:r></w:p>`));
  expect(r.alert).toMatch(/你 好/); expect(r.outs).toHaveLength(0);
});

test("Word to PDF explains an old or password-protected file", async ({ page }) => {
  const ole = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(504)]);
  const r = await run(page, "word-to-pdf", { name: "old.docx", mimeType: "application/octet-stream", buffer: ole });
  expect(r.alert).toMatch(/password protected or in the old \.doc format/);
  const junk = await run(page, "word-to-pdf", { name: "junk.docx", mimeType: "application/octet-stream", buffer: Buffer.from("not a zip at all") });
  expect(junk.alert).toMatch(/not a Word file, or it is damaged/);
});

test("Word to PDF keeps a table row taller than a page instead of cutting it", async ({ page }) => {
  const long = Array.from({ length: 90 }, (_, i) => `<w:p><w:r><w:t>Cell line ${i + 1}</w:t></w:r></w:p>`).join("");
  const r = await run(page, "word-to-pdf", docx(`<w:tbl><w:tblGrid><w:gridCol w:w="4000"/></w:tblGrid><w:tr><w:tc>${long}</w:tc></w:tr></w:tbl>`, false));
  const text = (await pages(page, r.outs[0].b64)).join(" ");
  expect(text).toContain("Cell line 1 "); expect(text).toContain("Cell line 90");
  expect(r.outs[0].note).toMatch(/rows taller than a page/);
});

test("Word to PDF reads a long document across many pages", async ({ page }) => {
  const body = Array.from({ length: 400 }, (_, i) => `<w:p><w:r><w:t>Paragraph ${i + 1} with enough words to wrap across the column at least once on every page.</w:t></w:r></w:p>`).join("");
  const r = await run(page, "word-to-pdf", docx(body + WORD_BODY.split("<w:sectPr>")[1].replace(/^/, "<w:sectPr>")));
  const text = await pages(page, r.outs[0].b64);
  expect(text.length).toBeGreaterThan(10);
  expect(text.join(" ")).toContain("Paragraph 400 with");
  expect(text[text.length - 1]).toContain(`Page ${text.length} of ${text.length}`);
});

test("Word to Markdown writes headings, emphasis, lists, tables, links and footnotes", async ({ page }) => {
  const r = await run(page, "word-to-markdown", F("doc.docx"));
  expect(r.alert).toBe("");
  const [o] = r.outs, files = unzipSync(new Uint8Array(buf(o))), md = new TextDecoder().decode(files["doc.md"]);
  expect(Object.keys(files)).toContain("media/doc-1.png");
  expect(md).toContain("# Quarterly report");
  expect(md).toContain("**Revenue** grew in every region, *mostly* in the café segment");
  expect(md).toContain("[the dashboard](https://example.com/q)");
  expect(md).toMatch(/^1\. First step\n {2}1\. Nested step\n1\. Second step\n- A bullet point$/m);
  expect(md).toContain("| Region | Sales |\n| --- | --- |\n| North | 42 |");
  expect(md).toContain("![](media/doc-1.png)");
  expect(md).toMatch(/\[\^1\][\s\S]*\[\^1\]: Figures are unaudited\./);
  expect(md).toContain("## Appendix");
  expect(md).not.toContain("Deleted sentence");
});

test("Excel to PDF keeps number formats, skips hidden parts and repeats the header", async ({ page }) => {
  const r = await run(page, "excel-to-pdf", F("sheet.xlsx"));
  expect(r.alert).toBe("");
  const [o] = r.outs, text = await pages(page, o.b64), all = text.join(" ");
  expect(all).toContain("2023-01-01"); expect(all).toContain("25.6%"); expect(all).toContain("€1,234.50"); expect(all).toContain("TRUE"); expect(all).toContain("#DIV/0!");
  expect(all).toContain("Widget"); expect(all).toContain("Row 153"); expect(all).toContain("Second sheet");
  expect(all).not.toContain("hidden value"); expect(all).not.toContain("Hidden column");
  expect(text[1]).toMatch(/^Item Date Share Price/);
  expect(o.note).toMatch(/hidden sheets \(Secret\)/); expect(o.note).toMatch(/1 formula result/);
  const d = await PDFDocument.load(buf(o)), outline = d.catalog.lookup(PDFName.of("Outlines"), PDFDict);
  expect(outline.lookup(PDFName.of("Count"))).toBeTruthy();
});

test("Excel to PDF turns a wide sheet landscape and splits columns that still do not fit", async ({ page }) => {
  const cols = Array.from({ length: 40 }, (_, i) => String.fromCharCode(65 + (i % 26)).repeat(i < 26 ? 1 : 2));
  const row = (n: number) => `<row r="${n}">${cols.map((c, i) => `<c r="${c}${n}" t="inlineStr"><is><t>Column ${i + 1} value</t></is></c>`).join("")}</row>`;
  const wide = zipSync(workbook([1, 2, 3].map(row).join("")));
  const r = await run(page, "excel-to-pdf", { name: "wide.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(wide) });
  const d = await PDFDocument.load(buf(r.outs[0])), p0 = d.getPage(0);
  expect(p0.getWidth()).toBeGreaterThan(p0.getHeight());
  expect(d.getPageCount()).toBeGreaterThan(2);
  expect((await pages(page, r.outs[0].b64)).join(" ")).toContain("Column 40 value");
});

test("CSV to PDF reads quoted fields and semicolons", async ({ page }) => {
  const r = await run(page, "excel-to-pdf", F("table.csv"));
  expect(r.alert).toBe("");
  const t = (await pages(page, r.outs[0].b64)).join(" ");
  expect(t).toContain("Smith, J"); expect(t).toContain('said "hi"'); expect(t).toContain("-20");
});

test("Excel to PDF keeps a sheet with empty rows, and states hidden rows", async ({ page }) => {
  const gap = zipSync(workbook(`<row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c></row><row r="2" hidden="1"><c r="A2" t="inlineStr"><is><t>Concealed</t></is></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>After the gap</t></is></c><c r="B4" s="0"><v>0.5</v></c></row>`));
  const r = await run(page, "excel-to-pdf", { name: "gap.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(gap) });
  const t = (await pages(page, r.outs[0].b64)).join(" ");
  expect(t).toContain("Name"); expect(t).toContain("After the gap"); expect(t).not.toContain("Concealed");
  expect(r.outs[0].note).toMatch(/hidden rows and columns/);
});

test("CSV to PDF continues a cell taller than a page, and picks the separator from every line", async ({ page }) => {
  const long = Array.from({ length: 900 }, (_, i) => `word${i}`).join(" ");
  const r = await run(page, "excel-to-pdf", { name: "long.csv", mimeType: "text/csv", buffer: Buffer.from(`Produkt;Menge, Stück;Preis, EUR\nApfel;3;1,50\nText;"${long}";x\n`) });
  const t = (await pages(page, r.outs[0].b64)).join(" ");
  expect(t).toContain("1,50"); expect(t).toContain("word0 "); expect(t).toContain("word899");
  const sheetName = await run(page, "excel-to-pdf", { name: "отчёт.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") });
  expect(sheetName.alert).toMatch(/cannot show these characters/);
});

test("Word to Markdown keeps text that only looks like Markdown, and real superscripts", async ({ page }) => {
  const body = `<w:p><w:r><w:t>1. Introduction</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve"># not a heading</w:t></w:r></w:p><w:p><w:r><w:t>Area in m</w:t></w:r><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>1</w:t></w:r><w:r><w:t>.</w:t></w:r><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="1"/></w:r></w:p>`;
  const r = await run(page, "word-to-markdown", docx(body, false));
  const md = r.outs[0].text;
  expect(md).toContain("1\\. Introduction"); expect(md).toContain("\\# not a heading");
  expect(md).toContain("Area in m1.[^1]");
});

test("Interleave puts front and back scans in page order", async ({ page }) => {
  const order = async (reverse: boolean) => {
    const r = await run(page, "alternate-pdf", [F("a.pdf"), F("b.pdf")], { reverse });
    return (await pages(page, r.outs[0].b64)).map((t) => t.match(/(Alpha|Bravo) page (\d)/).slice(1).join(" "));
  };
  expect(await order(false)).toEqual(["Alpha 1", "Bravo 1", "Alpha 2", "Bravo 2", "Alpha 3", "Alpha 4", "Alpha 5"]);
  expect(await order(true)).toEqual(["Alpha 1", "Bravo 2", "Alpha 2", "Bravo 1", "Alpha 3", "Alpha 4", "Alpha 5"]);
});

test("a dropped Word file is offered the Word tools", async ({ page }) => {
  await page.goto("/");
  await page.locator("#home-input").setInputFiles(F("doc.docx"));
  await expect(page.locator("#route .chip").first()).toHaveText("Word to PDF");
});
