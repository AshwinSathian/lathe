// Builds real fixtures: photos with EXIF and GPS, and PDFs with text, images and forms.
// photo.heic is committed, because only macOS can create one without shipping an encoder.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
const dir = "tests/fixtures";
export default async function setup() {
  mkdirSync(dir, { recursive: true });
  await office();
  if (existsSync(`${dir}/form.pdf`)) return;
  const W = 900, H = 600;
  const svg = (a: string, b: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="300" cy="280" r="150" fill="#fff" opacity=".85"/><rect x="520" y="150" width="240" height="300" fill="#123"/><text x="60" y="540" font-family="Arial" font-size="64" fill="#fff">Hello Lathe 2026</text></svg>`);
  const photo = sharp(svg("#d33", "#26a"));
  await photo.clone().jpeg({ quality: 92 }).withExif({ IFD0: { Make: "LatheCam", Model: "T1" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "9/1 58/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "76/1 17/1 0/1" } }).toFile(`${dir}/photo.jpg`);
  await sharp(svg("#2a7", "#fc3")).jpeg({ quality: 90 }).toFile(`${dir}/photo2.jpg`);
  await photo.clone().png().toFile(`${dir}/photo.png`);
  await photo.clone().webp().toFile(`${dir}/photo.webp`);
  await photo.clone().avif().toFile(`${dir}/photo.avif`);
  await photo.clone().tiff().toFile(`${dir}/photo.tiff`);
  await photo.clone().gif().toFile(`${dir}/photo.gif`);
  await sharp(svg("#111", "#999"), { animated: false }).resize(200).png().toFile(`${dir}/small.png`);
  writeFileSync(`${dir}/logo.svg`, `<?xml version="1.0"?><!-- editor junk --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><metadata>junk</metadata><script>alert(1)</script><g><circle cx="60.00000" cy="60.00000" r="50.0000" fill="#ff0000"/></g></svg>`);

  const base = async (n: number, label: string) => {
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), j = await d.embedJpg(await sharp(svg("#d33", "#26a")).jpeg({ quality: 95 }).toBuffer());
    d.setTitle("Secret title"); d.setAuthor("Hidden Author");
    for (let i = 0; i < n; i++) { const p = d.addPage([595, 842]); p.drawText(`${label} page ${i + 1} TOPSECRET`, { x: 60, y: 760, size: 22, font: f }); p.drawImage(j, { x: 60, y: 300, width: 450, height: 300 }); p.drawRectangle({ x: 60, y: 200, width: 100, height: 40, color: rgb(.1, .4, .8) }); }
    return d;
  };
  writeFileSync(`${dir}/a.pdf`, await (await base(5, "Alpha")).save());
  writeFileSync(`${dir}/b.pdf`, await (await base(2, "Bravo")).save());
  const rot = await base(1, "Rotated"); rot.getPage(0).setRotation((await import("pdf-lib")).degrees(90)); writeFileSync(`${dir}/rotated.pdf`, await rot.save());
  const blank = await base(2, "Blanks"); blank.insertPage(1, [595, 842]); writeFileSync(`${dir}/blank.pdf`, await blank.save());
  const fm = await PDFDocument.create(), pg = fm.addPage([595, 842]), form = fm.getForm(), tf = form.createTextField("full.name"); tf.addToPage(pg, { x: 60, y: 700, width: 300, height: 30 }); form.createCheckBox("agree").addToPage(pg, { x: 60, y: 650, width: 20, height: 20 });
  writeFileSync(`${dir}/form.pdf`, await fm.save());
  writeFileSync(`${dir}/notes.md`, "# Title\n\nSome **bold** and *italic* with `code` and a [link](https://example.com).\n\n- one\n- two\n\n> quote\n\n```\ncode block\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n");
}

// Word and Excel files written by hand, so each feature the converters claim has a known input.
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (list: [string, string, string, string?][]) => `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target, mode]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${mode ? ` TargetMode="${mode}"` : ""}/>`).join("")}</Relationships>`;
export const wordDoc = (body: string, extra: Record<string, string> = {}) => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": enc(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    "_rels/.rels": enc(rels([["rId1", "officeDocument", "word/document.xml"]])),
    "word/_rels/document.xml.rels": enc(rels([["rS", "styles", "styles.xml"], ["rN", "numbering", "numbering.xml"], ["rF", "footnotes", "footnotes.xml"], ["rFt", "footer", "footer1.xml"], ["rImg", "image", "media/pic.png"], ["rLink", "hyperlink", "https://example.com/q", "External"]])),
    "word/document.xml": enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}</w:body></w:document>`),
    "word/styles.xml": enc(`<?xml version="1.0"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria"/><w:b/><w:sz w:val="32"/><w:color w:val="2F5496"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Heading1"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:sz w:val="26"/></w:rPr></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr></w:style></w:styles>`),
    "word/numbering.xml": enc(`<?xml version="1.0"?><w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl><w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%2)"/><w:pPr><w:ind w:left="1440" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val=""/><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol"/></w:rPr><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`),
    "word/footnotes.xml": enc(`<?xml version="1.0"?><w:footnotes ${W}><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1"><w:p><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> Figures are unaudited.</w:t></w:r></w:p></w:footnote></w:footnotes>`),
    "word/footer1.xml": enc(`<?xml version="1.0"?><w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t xml:space="preserve">Page </w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple><w:r><w:t xml:space="preserve"> of </w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>9</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`),
    ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, enc(v)])),
  };
  return files;
};
const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
const r = (t: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${t}</w:t></w:r>`;
export const WORD_BODY = [
  p(r("Quarterly report"), `<w:pStyle w:val="Heading1"/>`),
  p(r("Revenue", "<w:b/>") + r(" grew in every region, ") + r("mostly", "<w:i/>") + r(" in the café segment (€5m). See ") + `<w:hyperlink r:id="rLink"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t>the dashboard</w:t></w:r></w:hyperlink>` + r(".") + `<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="1"/></w:r>`),
  p(`<w:ins w:id="1" w:author="A"><w:r><w:t>Inserted sentence.</w:t></w:r></w:ins><w:del w:id="2" w:author="A"><w:r><w:delText>Deleted sentence.</w:delText></w:r></w:del>` + r(" Visible text.") + r("Hidden words", "<w:vanish/>")),
  p(r("First step"), `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>`),
  p(r("Nested step"), `<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>`),
  p(r("Second step"), `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>`),
  p(r("A bullet point"), `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>`),
  `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="3000"/></w:tblGrid>` + [["Region", "Sales"], ["North", "42"], ["South", "17"]].map((row, i) => `<w:tr>${i ? "" : `<w:trPr><w:tblHeader/></w:trPr>`}${row.map((c) => `<w:tc><w:tcPr><w:tcW w:w="3000" w:type="dxa"/></w:tcPr>${p(r(c, i ? "" : "<w:b/>"))}</w:tc>`).join("")}</w:tr>`).join("") + `</w:tbl>`,
  p(`<w:r><w:drawing><wp:inline><wp:extent cx="1270000" cy="635000"/><wp:docPr id="1" name="Picture 1"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:blipFill><a:blip r:embed="rImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`),
  p(r("Leader") + `<w:r><w:tab/></w:r>` + r("7"), `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs>`),
  p(`<w:r><w:br w:type="page"/></w:r>`),
  p(r("Appendix"), `<w:pStyle w:val="Heading2"/>`),
  p(r("Closing words.")),
  `<w:sectPr><w:footerReference w:type="default" r:id="rFt"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708"/></w:sectPr>`,
].join("");

const SHEET_NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
export const workbook = (sheet1: string) => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const sheet = (data: string, extra = "") => `<?xml version="1.0"?><worksheet ${SHEET_NS}>${extra}<sheetData>${data}</sheetData></worksheet>`;
  return {
    "[Content_Types].xml": enc(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>`),
    "_rels/.rels": enc(rels([["rId1", "officeDocument", "xl/workbook.xml"]])),
    "xl/workbook.xml": enc(`<?xml version="1.0"?><workbook ${SHEET_NS}><sheets><sheet name="Sales" sheetId="1" r:id="rS1"/><sheet name="Secret" sheetId="2" state="hidden" r:id="rS2"/><sheet name="Notes" sheetId="3" r:id="rS3"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": enc(rels([["rS1", "worksheet", "worksheets/sheet1.xml"], ["rS2", "worksheet", "worksheets/sheet2.xml"], ["rS3", "worksheet", "worksheets/sheet3.xml"], ["rSS", "sharedStrings", "sharedStrings.xml"], ["rSt", "styles", "styles.xml"]])),
    "xl/sharedStrings.xml": enc(`<?xml version="1.0"?><sst ${SHEET_NS}><si><t>Item</t></si><si><t>Date</t></si><si><t>Share</t></si><si><t>Price</t></si><si><r><t>Wid</t></r><r><rPr><b/></rPr><t>get</t></r></si><si><t>Second sheet</t></si><si><t>hidden value</t></si></sst>`),
    "xl/styles.xml": enc(`<?xml version="1.0"?><styleSheet ${SHEET_NS}><numFmts count="2"><numFmt numFmtId="164" formatCode="[$€-407]#,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="2"><font><sz val="11"/></font><font><b/><sz val="11"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/></patternFill></fill></fills><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0"/><xf numFmtId="14" fontId="0" fillId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="2" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0"/></cellXfs></styleSheet>`),
    "xl/worksheets/sheet1.xml": enc(sheet(sheet1, `<cols><col min="5" max="5" hidden="1" width="9"/></cols>`)),
    "xl/worksheets/sheet2.xml": enc(sheet(`<row r="1"><c r="A1" t="s"><v>6</v></c></row>`)),
    "xl/worksheets/sheet3.xml": enc(sheet(`<row r="1"><c r="A1" t="s"><v>5</v></c></row>`)),
  };
};
export const SHEET_ROWS = `<row r="1"><c r="A1" t="s" s="4"><v>0</v></c><c r="B1" t="s" s="4"><v>1</v></c><c r="C1" t="s" s="4"><v>2</v></c><c r="D1" t="s" s="4"><v>3</v></c><c r="E1" t="inlineStr"><is><t>Hidden column</t></is></c></row>`
  + `<row r="2"><c r="A2" t="s"><v>4</v></c><c r="B2" s="1"><v>44927</v></c><c r="C2" s="2"><v>0.256</v></c><c r="D2" s="3"><v>1234.5</v></c></row>`
  + `<row r="3"><c r="A3" t="inlineStr"><is><t>Gadget</t></is></c><c r="B3" t="b"><v>1</v></c><c r="C3"><f>SUM(C1:C2)</f></c><c r="D3" t="e"><v>#DIV/0!</v></c></row>`
  + Array.from({ length: 150 }, (_, i) => `<row r="${i + 4}"><c r="A${i + 4}" t="inlineStr"><is><t>Row ${i + 4}</t></is></c><c r="D${i + 4}"><v>${i}</v></c></row>`).join("");

async function office() {
  const { zipSync } = await import("fflate");
  const small = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#2a7" } }).png().toBuffer();
  writeFileSync(`${dir}/doc.docx`, zipSync({ ...wordDoc(WORD_BODY), "word/media/pic.png": new Uint8Array(small) }));
  writeFileSync(`${dir}/sheet.xlsx`, zipSync(workbook(SHEET_ROWS)));
  writeFileSync(`${dir}/table.csv`, 'name;amount;note\n"Smith, J";1.5;"said ""hi"""\nLee;-20;\n');
}

/** Where an A4 sheet's corners land in a W × H photo from a 26 mm-equivalent phone camera, tilted and turned. */
export function a4(W: number, H: number, tilt: number, yaw: number, roll: number, dist = 0.36): [number, number][] {
  const f = 0.75 * Math.max(W, H);
  return [[-0.105, -0.1485], [0.105, -0.1485], [0.105, 0.1485], [-0.105, 0.1485]].map(([x, y]): [number, number] => {
    let X = x, Y = y * Math.cos(tilt), Z = dist + y * Math.sin(tilt);
    [X, Z] = [X * Math.cos(yaw) + (Z - dist) * Math.sin(yaw), dist - X * Math.sin(yaw) + (Z - dist) * Math.cos(yaw)];
    [X, Y] = [X * Math.cos(roll) - Y * Math.sin(roll), X * Math.sin(roll) + Y * Math.cos(roll)];
    return [W / 2 + (f * X) / Z, H / 2 + (f * Y) / Z];
  });
}
