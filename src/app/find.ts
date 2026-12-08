// Turns matches in a PDF's text into boxes on its pages, for Redact PDF to propose.
import { findSensitive, type Hit } from "../engine/pii";
import { openPdf, ocrWords, renderPage } from "./client";
import type { In } from "../engine/core";

export type Found = { page: number; x: number; y: number; w: number; h: number; kind: Hit["kind"] };
type Piece = { text: string; quad: (t0: number, t1: number) => number[][]; line: number };

const measure = new OffscreenCanvas(1, 1).getContext("2d");
/** How far into a string each character starts, as a share of the whole, using the font the PDF names. */
function offsets(str: string, family: string) {
  measure.font = `100px ${family || "sans-serif"}`;
  const total = measure.measureText(str).width || 1, out = [0];
  for (let i = 1; i <= str.length; i++) out.push(measure.measureText(str.slice(0, i)).width / total);
  return out;
}
const apply = (m: number[], [x, y]: number[]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Every text item on a page, with a way to get the area any part of it covers, in viewport pixels at scale 1. */
async function textPieces(page: any): Promise<Piece[]> {
  const vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent(), pieces: Piece[] = [];
  let line = 0, lastY: number = null;
  for (const it of tc.items as any[]) {
    if (!("str" in it) || !it.str) { if (it.hasEOL) line++; continue; }
    const [a, b, c, d, e, f] = it.transform, len = Math.hypot(a, b) || 1, up = Math.hypot(c, d) || it.height || 1;
    const ux = a / len, uy = b / len, vx = c / up, vy = d / up, w = it.width, offs = offsets(it.str, tc.styles[it.fontName]?.fontFamily);
    // Descenders sit below the baseline, and accents above the font size, so the area reaches past both.
    const quad = (t0: number, t1: number) => {
      const x0 = e + ux * w * offs[t0], y0 = f + uy * w * offs[t0], x1 = e + ux * w * offs[t1], y1 = f + uy * w * offs[t1], lo = -0.28 * up, hi = 1.08 * up;
      return [[x0 + vx * lo, y0 + vy * lo], [x1 + vx * lo, y1 + vy * lo], [x1 + vx * hi, y1 + vy * hi], [x0 + vx * hi, y0 + vy * hi]].map((p) => apply(vp.transform, p));
    };
    if (lastY !== null && Math.abs(f - lastY) > up * 0.5) line++;
    lastY = f;
    pieces.push({ text: it.str, quad, line });
    if (it.hasEOL) line++;
  }
  return pieces;
}

/** Joins pieces into one string and remembers which piece each character came from. */
function joined(pieces: Piece[]) {
  let text = ""; const at: { p: number; i: number }[] = [];
  pieces.forEach((pc, p) => {
    if (p) { const gap = pc.line !== pieces[p - 1].line ? "\n" : " "; text += gap; at.push(null); }
    for (let i = 0; i < pc.text.length; i++) at.push({ p, i });
    text += pc.text;
  });
  return { text, at };
}

/** The boxes a match covers: one per piece it touches, merged along each line. */
function boxesFor(h: Hit, pieces: Piece[], at: { p: number; i: number }[], W: number, H: number, page: number): Found[] {
  const spans = new Map<number, [number, number]>();
  for (let k = h.start; k < h.end; k++) { const a = at[k]; if (!a) continue; const s = spans.get(a.p); spans.set(a.p, s ? [Math.min(s[0], a.i), Math.max(s[1], a.i + 1)] : [a.i, a.i + 1]); }
  const byLine = new Map<number, number[]>();
  for (const [p, [i0, i1]] of spans) {
    const q = pieces[p].quad(i0, i1), xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), r = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], l = pieces[p].line, o = byLine.get(l);
    byLine.set(l, o ? [Math.min(o[0], r[0]), Math.min(o[1], r[1]), Math.max(o[2], r[2]), Math.max(o[3], r[3])] : r);
  }
  // A little margin, because widths come from a stand-in font when the PDF's own is not installed.
  const pad = 1.5;
  return [...byLine.values()].map(([x0, y0, x1, y1]) => {
    const x = Math.max(0, x0 - pad), y = Math.max(0, y0 - pad);
    return { page, kind: h.kind, x: x / W, y: y / H, w: (Math.min(W, x1 + pad) - x) / W, h: (Math.min(H, y1 + pad) - y) / H };
  });
}

export interface Search { kinds: string[]; terms: string[]; scanned: boolean; lang?: string; onPage?: (i: number, n: number) => void }
/** Finds matches on every page. Pages with no text layer are read with OCR when asked to. */
export async function findInPdf(f: In, s: Search) {
  const doc = await openPdf(f.id, f.blob), found: Found[] = [], unread: number[] = [];
  for (let i = 0; i < doc.numPages; i++) {
    s.onPage?.(i, doc.numPages);
    const page = await doc.getPage(i + 1), vp = page.getViewport({ scale: 1 });
    let pieces = await textPieces(page);
    if (!pieces.some((p) => p.text.trim())) {
      if (!s.scanned) { unread.push(i + 1); continue; }
      const k = 200 / 72, c = await renderPage(doc, i, k), words = await ocrWords(await createImageBitmap(c), s.lang ?? "eng");
      let line = 0, last: number = null;
      pieces = words.map((w) => {
        if (last !== null && w.y0 > last) line++;
        last = w.y1 - (w.y1 - w.y0) * 0.5;
        const box = [w.x0 / k, w.y0 / k, w.x1 / k, w.y1 / k];
        return { text: w.text, line, quad: (t0: number, t1: number) => { const n = w.text.length || 1, xa = box[0] + ((box[2] - box[0]) * t0) / n, xb = box[0] + ((box[2] - box[0]) * t1) / n; return [[xa, box[1]], [xb, box[1]], [xb, box[3]], [xa, box[3]]]; } };
      });
    }
    const { text, at } = joined(pieces);
    for (const h of findSensitive(text, s.kinds, s.terms)) found.push(...boxesFor(h, pieces, at, vp.width, vp.height, i));
  }
  return { found, unread };
}
