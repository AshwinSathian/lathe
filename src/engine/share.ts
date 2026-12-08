// Check before sharing: what a file would give away beyond what it shows, and a copy without it.
import { Say, bytesOf, eachFile as each, stem, type Ctx, type Finding, type In, type Out, type Run } from "./core";
import { load, sniff, stripJpeg } from "./codecs";
import { findSensitive, KINDS, labelOf } from "./pii";

const DOCX_T = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const isPdf = (f: In) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isDocx = (f: In) => f.type === DOCX_T || /\.docx$/i.test(f.name);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const fmtDate = (v: unknown) => (v instanceof Date && !isNaN(+v) ? v.toISOString().slice(0, 16).replace("T", " ") : String(v));
const pick = (m: Record<string, any>, keys: string[]) => keys.map((k) => [k, m[k]] as const).filter(([, v]) => v != null && String(v).trim() !== "" && !(typeof v === "object" && !(v instanceof Date) && !Array.isArray(v)));

/** What a picture's metadata says, and, when asked, what it shows. */
async function imageFindings(name: string, bytes: Uint8Array, deep: boolean, ctx: Ctx): Promise<Finding[]> {
  const exifr = (await import("exifr/dist/full.esm.mjs")).default, out: Finding[] = [];
  const m = await exifr.parse(bytes, { tiff: true, exif: true, gps: true, xmp: true, iptc: true, mergeOutput: true }).catch(() => null);
  if (m) {
    const place = pick(m, ["City", "Sublocation", "ProvinceState", "Country", "CountryName", "Location"]).map(([, v]) => v);
    if (m.latitude != null) out.push({ level: "fixed", what: "Where it was taken", detail: `GPS ${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}${place.length ? ` (${place.join(", ")})` : ""}. That is usually close enough to find a home.` });
    else if (place.length) out.push({ level: "fixed", what: "Place names", detail: place.join(", ") });
    const serials = pick(m, ["BodySerialNumber", "SerialNumber", "CameraSerialNumber", "InternalSerialNumber", "LensSerialNumber", "ImageUniqueID"]);
    const camera = pick(m, ["Make", "Model", "LensModel"]).map(([, v]) => v).join(" ");
    if (camera || serials.length) out.push({ level: "fixed", what: "Camera", detail: [camera, ...serials.map(([k, v]) => `${k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} ${v}`)].filter(Boolean).join("; ") + (serials.length ? ". A serial number links every photo from the same camera." : "") });
    const people = pick(m, ["Artist", "Copyright", "OwnerName", "CameraOwnerName", "Byline", "Credit", "creator", "Rights"]).map(([, v]) => (Array.isArray(v) ? v.join(", ") : v));
    if (people.length) out.push({ level: "fixed", what: "Names", detail: [...new Set(people)].join("; ") });
    const when = pick(m, ["DateTimeOriginal", "CreateDate", "DateCreated"])[0];
    if (when) out.push({ level: "fixed", what: "When it was taken", detail: fmtDate(when[1]) });
    const sw = pick(m, ["Software", "CreatorTool", "HostComputer"]).map(([, v]) => v);
    if (sw.length) out.push({ level: "fixed", what: "Software and device", detail: [...new Set(sw)].join("; ") });
    const thumb = await exifr.thumbnail(bytes).catch(() => null);
    if (thumb?.length) out.push({ level: "fixed", what: "Hidden thumbnail", detail: "A small copy of the picture is stored inside it. It can show the picture as it was before it was cropped or edited." });
    const shown = new Set(["latitude", "longitude"]);
    const rest = Object.keys(m).filter((k) => !shown.has(k)).length;
    if (!out.length && rest) out.push({ level: "fixed", what: "Other metadata", detail: plural(rest, "field") });
  }
  if (deep) {
    ctx.progress(0.5, `Looking at ${name}`);
    const pic = await load({ id: `share-${name}-${bytes.length}`, name, type: "", size: bytes.length, blob: new Blob([bytes as BlobPart]) }, { ...ctx, preview: false });
    const faces = await ctx.main<unknown[]>("faces", { bitmap: await createImageBitmap(pic), confidence: 0.5 });
    if (faces.length) out.push({ level: "needs", what: "Faces", detail: `${plural(faces.length, "face")} found. A detector can miss faces, so look as well.`, tool: "blur-faces" });
    const { text } = await ctx.main<{ text: string }>("ocr", { bitmap: await createImageBitmap(pic), lang: "eng" });
    const words = text.replace(/\s+/g, " ").trim(), hits = findSensitive(words, KINDS.map(([k]) => k));
    if (hits.length) out.push({ level: "needs", what: "Personal details in the picture", detail: `${[...new Set(hits.map((h) => labelOf(h.kind)))].join(", ")}: “${hits.map((h) => h.text).join("”, “").slice(0, 120)}”. Cover them before sharing.`, tool: "censor-image" });
    else if (words.replace(/\W/g, "").length >= 12) out.push({ level: "kept", what: "Readable text", detail: `“${words.slice(0, 120)}${words.length > 120 ? "…" : ""}”. Check it is meant to be seen.`, tool: "censor-image" });
  }
  return out;
}

/** Pictures inside a Word file keep their format: metadata comes out without re-encoding, or the finding is left to the person. */
async function strippedPicture(name: string, bytes: Uint8Array, ctx: Ctx) {
  const findings = await imageFindings(name, bytes, false, ctx), fmt = sniff(bytes);
  if (!findings.length) return { findings };
  const clean = fmt === "jpeg" ? stripJpeg(bytes) : fmt === "png" ? (await import("./image")).stripPng(bytes) : null;
  if (clean) return { findings, bytes: clean };
  return { findings: findings.map((x) => ({ ...x, level: "needs" as const, detail: `${x.detail ?? ""} Lathe cannot remove it from this kind of picture inside a Word file. Replace the picture with a cleaned copy.`.trim() })) };
}

const NOT_CHECKED: Record<string, string> = {
  pdf: "What the pages say and show, text hidden under pictures, and what fonts or images reveal about how the file was made.",
  docx: "What the text says, text coloured to match the page or hidden by a style, and what is inside embedded files.",
  image: "What the picture shows, such as reflections, screens or documents in view.",
};
const summary = (fs: Finding[]) => {
  const fixed = fs.filter((x) => x.level === "fixed").length, needs = fs.filter((x) => x.level === "needs").length;
  if (!fs.length) return "Lathe found nothing to remove. It cannot check everything, so look through the file too.";
  return [fixed ? `Removed ${plural(fixed, "thing")} from the copy.` : "", needs ? `${plural(needs, "thing")} ${needs === 1 ? "needs" : "need"} you.` : "", fixed ? "The original is unchanged." : ""].filter(Boolean).join(" ");
};

export const shareTools: Record<string, Run> = {
  "share-check": async (files, p, ctx) => {
    const report: string[] = [];
    const outs = await each(files, ctx, async (f): Promise<Out> => {
      ctx.progress(0.05, `Checking ${f.name}`);
      if (isPdf(f)) {
        const { pdfCheck } = await import("./pdf");
        const r = await pdfCheck(f, p, ctx);
        report.push(lines(f.name, r.findings, "pdf"));
        return { name: `${stem(f.name)}-clean.pdf`, type: "application/pdf", bytes: r.bytes, findings: r.findings, unchecked: NOT_CHECKED.pdf, note: summary(r.findings) };
      }
      if (isDocx(f)) {
        const { docxCheck } = await import("./office");
        const r = await docxCheck(f, (name, b) => strippedPicture(name, b, ctx));
        report.push(lines(f.name, r.findings, "docx"));
        return { name: `${stem(f.name)}-clean.docx`, type: DOCX_T, bytes: r.bytes, findings: r.findings, unchecked: NOT_CHECKED.docx, note: summary(r.findings) };
      }
      const b = await bytesOf(f);
      if (!sniff(b) && !/^image\//.test(f.type)) throw new Say(`${f.name} is not a PDF, Word document or picture.`);
      const findings = await imageFindings(f.name, b, !!p.deep, ctx);
      const { imageTools } = await import("./image");
      const [clean] = await imageTools["remove-metadata"]([f], { quality: 95 }, { ...ctx, preview: false });
      report.push(lines(f.name, findings, "image"));
      return { ...clean, findings, unchecked: NOT_CHECKED.image + (p.deep ? "" : " Turn on looking for faces and text to check those too."), note: summary(findings) };
    });
    if (report.length) outs.push({ name: files.length === 1 ? `${stem(files[0].name)}-sharing-report.txt` : "sharing-report.txt", type: "text/plain", text: report.join("\n\n") });
    return outs;
  },
};

const LEVEL = { fixed: "Removed", needs: "Needs you", kept: "Kept" } as const;
function lines(name: string, fs: Finding[], kind: string) {
  return [`${name}`, summary(fs), ...fs.map((x) => `- ${LEVEL[x.level]}: ${x.what}${x.detail ? `. ${x.detail}` : ""}`), `Not checked: ${NOT_CHECKED[kind]}`].join("\n");
}
export { NOT_CHECKED };
