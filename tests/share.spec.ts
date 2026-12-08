// Check before sharing: each leak is found, the cleaned copy no longer holds it, and visible content is left alone.
import { test, expect, type Page } from "./fixture";
import { PDFDocument, PDFName, PDFRawStream, PDFStream, PDFString, StandardFonts, rgb, decodePDFRawStream } from "pdf-lib";
import { readFileSync } from "node:fs";
import { unzipSync, zipSync } from "fflate";
import { wordDoc, WORD_BODY } from "./setup";

type O = { name: string; type: string; b64: string | null; text?: string; findings?: { level: string; what: string; detail?: string }[] };
async function check(page: Page, files: { name: string; mimeType: string; buffer: Buffer }[], params: object = {}) {
  await page.goto("/share-check");
  await page.locator("#stage input[type=file]").first().setInputFiles(files);
  await expect(page.locator("#stage .tray:not(.intake)")).toBeVisible();
  await page.evaluate((x) => Object.assign((window as any).__lathe.params, x), params);
  await page.locator("#panel > .btn").first().click();
  await expect(page.locator("#panel .results h2, #panel .alert").first()).toBeVisible({ timeout: 120_000 });
  expect(await page.locator("#panel > .alert").allTextContents()).toEqual([]);
  return page.evaluate(() => (window as any).__lathe.outs.map((o: any) => { let s = ""; if (o.bytes) for (let i = 0; i < o.bytes.length; i += 32768) s += String.fromCharCode(...o.bytes.subarray(i, i + 32768)); return { name: o.name, type: o.type, text: o.text, findings: o.findings, b64: o.bytes ? btoa(s) : null }; })) as Promise<O[]>;
}
const buf = (o: O) => Buffer.from(o.b64, "base64");
/** A string in any of the forms a PDF stores it: plain, hex, or UTF-16 hex as pdf-lib writes text strings. */
const holds = (all: string, s: string) => {
  const hex = Buffer.from(s, "latin1").toString("hex"), u16 = Buffer.from(s, "utf16le").swap16().toString("hex"), low = all.toLowerCase();
  return all.includes(s) || low.includes(hex) || low.includes(u16);
};
const pdfText = (page: Page, b: Buffer) => page.evaluate(async (b64) => {
  const pdfjs: any = await import(/* @vite-ignore */ (performance.getEntriesByType("resource") as any[]).map((r) => r.name).find((n) => /\/pdf[-.][^/]*\.js$/.test(n) && !/worker/.test(n)) ?? "");
  while (!pdfjs.GlobalWorkerOptions.workerSrc) await new Promise((r) => setTimeout(r, 20)); // the app sets it just after the module loads
  const d = await pdfjs.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) }).promise; const t: string[] = [];
  for (let i = 1; i <= d.numPages; i++) t.push((await (await d.getPage(i)).getTextContent()).items.map((x: any) => x.str).join(" "));
  return t;
}, b.toString("base64"));
const what = (o: O) => o.findings.map((x) => `${x.level}:${x.what}`);

/** Every string in a PDF, streams decompressed, so a test can prove something is gone from the whole file. */
async function everything(bytes: Buffer) {
  const d = await PDFDocument.load(bytes, { updateMetadata: false }); let s = "";
  for (const [, o] of d.context.enumerateIndirectObjects()) {
    if (o instanceof PDFRawStream) { try { s += Buffer.from(decodePDFRawStream(o).decode()).toString("latin1"); } catch { s += Buffer.from(o.contents).toString("latin1"); } s += o.dict.toString(); }
    else if (o instanceof PDFStream) s += o.dict.toString();
    else s += o.toString();
  }
  return s + bytes.toString("latin1");
}

async function leakyPdf() {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  d.setAuthor("Hidden Author"); d.setCreator("SecretWriter 9"); d.setTitle("Draft: layoffs list");
  const p1 = d.addPage([595, 842]);
  p1.drawText("Public paragraph one", { x: 60, y: 760, size: 14, font: f });
  p1.drawText("WHITEOUT payroll 4411", { x: 60, y: 700, size: 14, font: f, color: rgb(1, 1, 1) });
  p1.drawText("UNDERBOX salary 98000", { x: 60, y: 640, size: 14, font: f });
  p1.drawRectangle({ x: 55, y: 632, width: 220, height: 24, color: rgb(0, 0, 0) });
  const p2 = d.addPage([595, 842]);
  // Small and single-character text must not count as hidden.
  p2.drawText("Visible second page", { x: 60, y: 760, size: 18, font: f });
  p2.drawText("1", { x: 60, y: 700, size: 7, font: f });
  p2.drawText("Fine print at six points.", { x: 60, y: 680, size: 6, font: f });
  await d.attach(Buffer.from("secret attachment body"), "secret-notes.txt", { mimeType: "text/plain" });
  d.addJavaScript("hello", "app.alert('hi')");
  const note = d.context.obj({ Type: "Annot", Subtype: "Text", Rect: [400, 700, 420, 720], Contents: PDFString.of("Check with legal"), T: PDFString.of("Priya Reviewer") });
  p2.node.set(PDFName.of("Annots"), d.context.obj([d.context.register(note)]));
  const first = Buffer.from(await d.save({ useObjectStreams: false }));
  // An incremental update, as an editor appends one: the title is replaced, and the draft title stays in the file.
  const prev = +first.toString("latin1").match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1];
  const num = d.context.largestObjectNumber + 1, root = d.context.trailerInfo.Root.toString();
  const obj = `\n${num} 0 obj\n<< /Title (Q3 plan) /Author (Hidden Author) >>\nendobj\n`;
  const at = first.length + 1, xref = first.length + obj.length;
  const tail = `xref\n0 1\n0000000000 65535 f \n${num} 1\n${String(at).padStart(10, "0")} 00000 n \ntrailer\n<< /Size ${num + 1} /Root ${root} /Info ${num} 0 R /Prev ${prev} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.concat([first, Buffer.from(obj + tail, "latin1")]);
}

test("a PDF's hidden content is found, and the copy no longer holds it", async ({ page }) => {
  const pdf = await leakyPdf();
  const outs = await check(page, [{ name: "leaky.pdf", mimeType: "application/pdf", buffer: pdf }]);
  // One cleaned copy and nothing else: a report file would carry the removed values next to it.
  expect(outs).toHaveLength(1);
  const [clean] = outs, found = what(clean);
  for (const w of ["fixed:Earlier versions", "fixed:Document properties", "fixed:Scripts", "fixed:Attached files", "fixed:Comments and markup", "fixed:Text you cannot see"]) expect(found).toContain(w);
  const hidden = clean.findings.find((x) => x.what === "Text you cannot see");
  expect(hidden.detail).toContain("Page 1 ");
  expect(hidden.detail).not.toMatch(/Pages? 1, 2|Page 2/);
  expect(hidden.detail).toMatch(/WHITEOUT|UNDERBOX/);
  expect(clean.findings.find((x) => x.what === "Comments and markup").detail).toContain("Priya Reviewer");
  // The fixture really holds each of these, so their absence from the copy means something.
  const before = await everything(pdf), all = await everything(buf(clean));
  for (const s of ["layoffs", "Hidden Author", "SecretWriter", "secret-notes", "secret attachment body", "app.alert", "Priya Reviewer", "Check with legal", "/JavaScript"]) { expect(holds(before, s), `fixture holds ${s}`).toBe(true); expect(holds(all, s), s).toBe(false); }
  expect(buf(clean).toString("latin1").match(/%%EOF/g)).toHaveLength(1);
  const [was, now] = [await pdfText(page, pdf), await pdfText(page, buf(clean))];
  expect(was[0]).toContain("WHITEOUT"); expect(was[0]).toContain("UNDERBOX");
  expect(now[0]).not.toContain("WHITEOUT"); expect(now[0]).not.toContain("UNDERBOX");
  // Page 2 had nothing hidden, so it keeps its text, small print included.
  expect(now[1]).toContain("Visible second page"); expect(now[1]).toContain("Fine print");
  await expect(page.locator(".findings li.fixed")).toHaveCount(clean.findings.filter((x) => x.level === "fixed").length);
});

test("with page rebuilding off, hidden text is left for the person and named", async ({ page }) => {
  const [clean] = await check(page, [{ name: "leaky.pdf", mimeType: "application/pdf", buffer: await leakyPdf() }], { flattenHidden: false });
  expect(what(clean)).toContain("needs:Text you cannot see");
  await expect(page.locator(".findings li.needs a[href='/redact-pdf']")).toBeVisible();
});

test("a layer that is off by the default view's base state is found and removed", async ({ page }) => {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), p = d.addPage([300, 200]);
  p.drawText("Shown text", { x: 20, y: 150, size: 12, font: f });
  // Not listed as OFF: hidden only because the base state is OFF and the layer is not listed as ON.
  const ocg = d.context.register(d.context.obj({ Type: "OCG", Name: PDFString.of("Draft notes") }));
  d.catalog.set(PDFName.of("OCProperties"), d.context.obj({ OCGs: [ocg], D: { BaseState: "OFF", ON: [] } }));
  const res = p.node.Resources(), fontKey = (res.lookup(PDFName.of("Font")) as any).keys()[0].asString();
  res.set(PDFName.of("Properties"), d.context.obj({ oc1: ocg }));
  p.node.addContentStream(d.context.register(d.context.stream(`/OC /oc1 BDC BT ${fontKey} 12 Tf 20 80 Td (LAYERSECRET) Tj ET EMC`)));
  const pdf = Buffer.from(await d.save({ useObjectStreams: false }));
  const [clean] = await check(page, [{ name: "layers.pdf", mimeType: "application/pdf", buffer: pdf }]);
  expect(await pdfText(page, pdf)).toEqual([expect.stringContaining("LAYERSECRET")]);
  expect(what(clean)).toContain("fixed:Hidden layers");
  expect(clean.findings.find((x) => x.what === "Hidden layers").detail).toContain("Draft notes");
  // With a hidden layer, every page is rebuilt from what shows, so the layer's text is nowhere in the copy.
  expect(holds(await everything(pdf), "LAYERSECRET")).toBe(true);
  expect(holds(await everything(buf(clean)), "LAYERSECRET")).toBe(false);
});

test("a Word file loses its tracked changes, comments, hidden text, properties and photo location", async ({ page }) => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const base = wordDoc(WORD_BODY.replace("<w:t xml:space=\"preserve\"> Visible text.</w:t>", "<w:t xml:space=\"preserve\"> Visible text.</w:t></w:r><w:commentRangeStart w:id=\"0\"/><w:r><w:commentReference w:id=\"0\"/>"));
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const files: Record<string, Uint8Array> = {
    ...base,
    "docProps/core.xml": enc(`<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>Jane Smith</dc:creator><cp:lastModifiedBy>Raj Patel</cp:lastModifiedBy><cp:revision>14</cp:revision></cp:coreProperties>`),
    "docProps/app.xml": enc(`<?xml version="1.0"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>Acme Secret Labs</Company><TotalTime>312</TotalTime><Template>Normal.dotm</Template></Properties>`),
    "word/comments.xml": enc(`<?xml version="1.0"?><w:comments ${W}><w:comment w:id="0" w:author="Raj Patel"><w:p><w:r><w:t>Do not send this to the client</w:t></w:r></w:p></w:comment></w:comments>`),
    "word/settings.xml": enc(`<?xml version="1.0"?><w:settings ${W}><w:attachedTemplate r:id="rT"/><w:rsids><w:rsidRoot w:val="00A1"/><w:rsid w:val="00A1"/><w:rsid w:val="00B2"/></w:rsids></w:settings>`),
    "word/_rels/settings.xml.rels": enc(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="file:///C:/Users/jsmith/Templates/Board.dotx" TargetMode="External"/></Relationships>`),
    "word/media/photo.jpg": new Uint8Array(readFileSync("tests/fixtures/photo.jpg")),
    "docProps/thumbnail.jpeg": new Uint8Array(readFileSync("tests/fixtures/photo.jpg")),
  };
  const rels = new TextDecoder().decode(files["word/_rels/document.xml.rels"]).replace("</Relationships>", '<Relationship Id="rC" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/><Relationship Id="rSet" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rP" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/photo.jpg"/></Relationships>');
  files["word/_rels/document.xml.rels"] = enc(rels);
  const [clean] = await check(page, [{ name: "board.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from(zipSync(files)) }]);
  const found = what(clean);
  for (const w of ["fixed:Document properties", "fixed:Application properties", "fixed:Tracked changes", "fixed:Comments", "fixed:Hidden text", "fixed:Template location", "fixed:Editing session IDs", "fixed:Picture photo.jpg: Where it was taken", "fixed:Saved preview picture"]) expect(found).toContain(w);
  expect(clean.findings.find((x) => x.what === "Template location").detail).toContain("jsmith");
  const z = unzipSync(new Uint8Array(buf(clean))), t = (p: string) => (z[p] ? new TextDecoder().decode(z[p]) : "");
  expect(t("docProps/core.xml")).not.toContain("Jane Smith"); expect(t("docProps/core.xml")).not.toContain("Raj Patel");
  expect(z["docProps/thumbnail.jpeg"]).toBeUndefined();
  expect(t("docProps/app.xml")).not.toContain("Acme"); expect(z["word/comments.xml"]).toBeUndefined();
  expect(t("word/_rels/document.xml.rels")).not.toContain("comments.xml");
  const doc = t("word/document.xml");
  expect(doc).toContain("Inserted sentence"); expect(doc).not.toContain("Deleted sentence"); expect(doc).not.toContain("Hidden words");
  expect(doc).not.toMatch(/<w:(ins|del|commentReference)\b/); expect(doc).toContain("Visible text.");
  expect(t("word/settings.xml")).not.toContain("attachedTemplate"); expect(t("word/_rels/settings.xml.rels")).not.toContain("jsmith");
  const exifr = (await import("exifr")).default;
  expect((await exifr.gps(Buffer.from(z["word/media/photo.jpg"])).catch(() => null))?.latitude).toBeUndefined();
  // Every part still parses as XML, so Word can open the copy.
  const bad = await page.evaluate((parts) => parts.filter(([, x]) => new DOMParser().parseFromString(x, "application/xml").querySelector("parsererror")).map(([p]) => p), Object.keys(z).filter((p) => /\.(xml|rels)$/.test(p)).map((p) => [p, t(p)]));
  expect(bad).toEqual([]);
});

test("a photo's location and camera are named and removed", async ({ page }) => {
  const [clean] = await check(page, [{ name: "photo.jpg", mimeType: "image/jpeg", buffer: readFileSync("tests/fixtures/photo.jpg") }]);
  expect(what(clean)).toContain("fixed:Where it was taken");
  expect(clean.findings.find((x) => x.what === "Camera").detail).toContain("LatheCam");
  const exifr = (await import("exifr")).default;
  expect(await exifr.gps(buf(clean)).catch(() => undefined)).toBeFalsy();
});

test("a video's location is found and the copy has none", async ({ page }) => {
  const [clean] = await check(page, [{ name: "phone.mov", mimeType: "video/quicktime", buffer: readFileSync("tests/fixtures/phone.mov") }]);
  expect(what(clean)).toEqual(expect.arrayContaining(["fixed:Where it was recorded", "fixed:Phone or camera"]));
  expect(clean.name).toBe("phone-clean.mov");
  expect(buf(clean).includes(Buffer.from("51.5007"))).toBe(false);
  await expect(page.locator(".unchecked")).toContainText("faces, number plates");
});

test("a clean file is not called safe", async ({ page }) => {
  const d = await PDFDocument.create(); d.addPage([200, 200]);
  const [clean] = await check(page, [{ name: "plain.pdf", mimeType: "application/pdf", buffer: Buffer.from(await d.save({ updateFieldAppearances: false })) }]);
  await expect(page.locator(".unchecked")).toContainText("Not checked");
  await expect(page.locator("#panel .results")).not.toContainText(/\bsafe\b|\bclean file\b/i);
  expect(clean.findings.every((x) => x.level !== "needs")).toBe(true);
});
