// Word and Excel files, read and typeset on this device. DOCX and XLSX are zipped XML, so no Office install or server is needed.
import { unzipSync } from "fflate";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { Say, bytesOf, eachFile as each, stem, zipOut, type Ctx, type Finding, type In, type Run as Tool } from "./core";
import { encode, load as loadImage, sniff } from "./codecs";
import { SIZES, addOutline, listChars, safeUri, saved, unsupported } from "./pdf";

/* XML */
export interface X { n: string; a: Record<string, string>; c: (X | string)[] }
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const cp = (n: number) => (n > 8 && n <= 0x10ffff && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : "");
const unent = (s: string) => (s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === "#" ? cp(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m)) : s);
/** Reads Office XML. Only the five built-in entities expand, so a crafted file cannot pull in anything else. */
export function xml(src: string): X {
  const root: X = { n: "", a: {}, c: [] }, stack = [root];
  for (const m of src.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (m[1] != null) top.c.push(m[1]);
    else if (m[2]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].n === m[2]) { stack.length = i; break; } }
    else if (m[3]) {
      const a: Record<string, string> = {};
      for (const [, k, d, s] of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[k] = unent(d ?? s);
      const e: X = { n: m[3], a, c: [] }; top.c.push(e);
      if (!m[5]) { if (stack.length > 250) throw new Say("This file is nested too deeply to read."); stack.push(e); }
    } else if (m[6]) top.c.push(unent(m[6]));
  }
  return root;
}
const isEl = (k: X | string): k is X => typeof k !== "string";
const kids = (x: X | undefined, n?: string) => (x ? x.c.filter((k): k is X => isEl(k) && (!n || k.n === n)) : []);
const kid = (x: X | undefined, n: string) => x?.c.find((k): k is X => isEl(k) && k.n === n);
const path = (x: X | undefined, ...ns: string[]) => ns.reduce((a, n) => kid(a, n), x);
const txt = (x: X | undefined): string => (x ? x.c.map((k) => (isEl(k) ? txt(k) : k)).join("") : "");
/** Every element with this name at any depth, without looking inside a match. */
const all = (x: X | undefined, n: string, o: X[] = []) => { for (const k of kids(x)) { if (k.n === n) o.push(k); else all(k, n, o); } return o; };
const val = (x: X | undefined) => x?.a["w:val"];
const num = (v: string | undefined) => (v == null || v === "" || isNaN(+v) ? undefined : +v);
const on = (x: X | undefined) => (x ? !["0", "false", "off", "none"].includes(x.a["w:val"] ?? x.a.val ?? "1") : undefined);

/* The package */
type Zip = Record<string, Uint8Array>;
function unpack(f: In, bytes: Uint8Array, what: string): Zip {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Say(`${f.name} is password protected or in the old ${what === "Word" ? ".doc" : ".xls"} format. Open it in ${what === "Word" ? "Word" : "Excel"} and save it as ${what === "Word" ? ".docx" : ".xlsx"} without a password first.`);
  let total = 0;
  try {
    return unzipSync(bytes, { filter: (e) => { total += e.originalSize; if (total > 400 * 1048576) throw new Say(`${f.name} unpacks to more than 400 MB, which is too large to convert here.`); return true; } });
  } catch (e) { if (e instanceof Say) throw e; throw new Say(`${f.name} is not a ${what} file, or it is damaged.`); }
}
const part = (z: Zip, p: string) => {
  if (!z[p]) return undefined;
  if (z[p].length > 64 * 1048576) throw new Say("One part of this file is over 64 MB of text, which is too large to convert here.");
  return xml(new TextDecoder().decode(z[p]));
};
const resolve = (dir: string, t: string) => { const o: string[] = []; for (const s of (t.startsWith("/") ? t.slice(1) : dir + t).split("/")) if (s === "..") o.pop(); else if (s && s !== ".") o.push(s); return o.join("/"); };
type Rel = { target: string; external: boolean; type: string };
function rels(z: Zip, p: string) {
  const dir = p.slice(0, p.lastIndexOf("/") + 1), m = new Map<string, Rel>();
  for (const r of all(part(z, `${dir}_rels/${p.slice(dir.length)}.rels`), "Relationship")) m.set(r.a.Id, { external: r.a.TargetMode === "External", target: r.a.TargetMode === "External" ? r.a.Target : resolve(dir, r.a.Target ?? ""), type: r.a.Type ?? "" });
  return m;
}
const mainPart = (z: Zip, f: In, what: string) => {
  const t = [...rels(z, "").values()].find((r) => /\/officeDocument$/.test(r.type))?.target;
  if (!t || !z[t]) throw new Say(`${f.name} is not a ${what} file, or it is damaged.`);
  return t;
};
/** Characters that are invisible or only a hint for line breaking. */
const clean = (t: string) => t.replace(/[\u00ad\u200b\u2060\ufeff]/g, "").replace(/\u2011/g, "-").replace(/[\r\n\t\u2028\u2029]/g, " ").normalize("NFC");
/** Largest and smallest without spreading, which overflows the stack on big sheets. */
const most = (a: number[], d = 0) => a.reduce((m, v) => (v > m ? v : m), a.length ? -Infinity : d);
const least = (a: number[]) => a.reduce((m, v) => (v < m ? v : m), Infinity);
/** Joiners only shape scripts the standard fonts cannot show, so a PDF drops them. */
const unjoin = (t: string) => t.replace(/[\u200c\u200d]/g, "");
const hex = (h: string) => { const n = parseInt(h, 16); return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/* Word: the model */
type Fam = "sans" | "serif" | "mono";
interface RP { b?: boolean; i?: boolean; u?: boolean; s?: boolean; size?: number; color?: string; fam?: Fam; caps?: boolean; hide?: boolean; va?: string; bg?: string }
interface Img { key?: string; w: number; h: number }
interface Run { t?: string; rp: RP; href?: string; tab?: boolean; br?: "line" | "page"; img?: Img; field?: "page" | "pages"; gap?: boolean; note?: boolean }
interface Tab { pos: number; align: string; leader?: string }
interface PP { align?: string; indL?: number; indR?: number; first?: number; before?: number; after?: number; line?: number; rule?: string; level?: number; numId?: string; ilvl?: number; breakBefore?: boolean; keepNext?: boolean; shade?: string; tabs?: Tab[]; contextual?: boolean; top?: boolean; bottom?: boolean; style?: string }
interface Para { k: "p"; pp: PP; rp: RP; runs: Run[]; label?: { t: string; rp: RP; suff: string; bullet: boolean } }
interface Cell { blocks: Block[]; span: number; shade?: string; merge?: "start" | "cont"; blank?: boolean }
interface Table { k: "t"; cols: number[]; rows: { cells: Cell[]; header: boolean; min?: number }[]; borders: boolean }
type Block = Para | Table;
interface HF { header?: Block[]; footer?: Block[]; firstHeader?: Block[]; firstFooter?: Block[] }
interface Sect { w: number; h: number; top: number; right: number; bottom: number; left: number; head: number; foot: number; titlePg: boolean; cont: boolean; start?: number; hf: HF; blocks: Block[] }
interface Doc { sects: Sect[]; notes: Block[][]; images: Map<string, Uint8Array>; title: string; lost: Set<string>; tab: number; pagesInBody: boolean }

const family = (name = ""): Fam => /mono|courier|consolas|menlo|monaco|code|console|fixedsys/i.test(name) ? "mono"
  : !/sans/i.test(name) && /times|georgia|garamond|cambria|book|serif|palatino|baskerville|minion|caslon|century|didot|bodoni|constantia|perpetua|rockwell|calisto|bell mt|goudy|charter|merriweather|lora|playfair|batang|mincho|song/i.test(name) ? "serif" : "sans";
const HL: Record<string, string> = { yellow: "ffff00", green: "00ff00", cyan: "00ffff", magenta: "ff00ff", blue: "0000ff", red: "ff0000", darkBlue: "000080", darkCyan: "008080", darkGreen: "008000", darkMagenta: "800080", darkRed: "800000", darkYellow: "808000", darkGray: "808080", lightGray: "c0c0c0", black: "000000" };
const fill = (s?: X) => { const v = s?.a["w:fill"]; return v && /^[0-9a-f]{6}$/i.test(v) && v.toLowerCase() !== "ffffff" ? v : undefined; };
const roman = (n: number) => { let s = ""; for (const [k, r] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as [number, string][]) while (n >= k) { s += r; n -= k; } return s; };
const letter = (n: number) => String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26));
const counter = (n: number, f: string) => ({ lowerRoman: roman(n), upperRoman: roman(n).toUpperCase(), lowerLetter: letter(n), upperLetter: letter(n).toUpperCase(), decimalZero: String(n).padStart(2, "0"), none: "", bullet: "" })[f] ?? String(n);
/** List markers drawn from symbol fonts or outside the standard fonts. They carry no meaning beyond "bullet". */
const bulletGlyph = (t: string) => t.replace(/[\uf000-\uf0ff\u25a0-\u25ff\u2022\u2043\u2219\u2023\u27a2\u2713\u2714\u2756\u2794\u2192]/g, "•");

function readWord(f: In, z: Zip): Doc {
  const main = mainPart(z, f, "Word"), lost = new Set<string>(), images = new Map<string, Uint8Array>();
  const theme = (() => { const t = [...rels(z, main).values()].find((r) => /\/theme$/.test(r.type)), x = t && part(z, t.target); return { major: all(all(x, "a:majorFont")[0], "a:latin")[0]?.a.typeface, minor: all(all(x, "a:minorFont")[0], "a:latin")[0]?.a.typeface }; })();
  const readRP = (r?: X): RP => {
    const o: RP = {}; if (!r) return o;
    const t = (n: string, k: keyof RP) => { const v = on(kid(r, n)); if (v !== undefined) (o as any)[k] = v; };
    t("w:b", "b"); t("w:i", "i"); t("w:vanish", "hide"); t("w:caps", "caps"); t("w:smallCaps", "caps"); t("w:strike", "s"); if (on(kid(r, "w:dstrike"))) o.s = true;
    const u = kid(r, "w:u"); if (u) o.u = !["none", "0", "false"].includes(val(u) ?? "single");
    const sz = num(val(kid(r, "w:sz"))); if (sz) o.size = sz / 2;
    const c = val(kid(r, "w:color")); if (c && /^[0-9a-f]{6}$/i.test(c)) o.color = c; else if (c === "auto") o.color = "000000";
    const va = val(kid(r, "w:vertAlign")); if (va) o.va = va === "superscript" ? "sup" : va === "subscript" ? "sub" : "";
    const hl = val(kid(r, "w:highlight")); if (hl) o.bg = HL[hl] ?? "";
    const sh = fill(kid(r, "w:shd")); if (sh) o.bg = sh;
    const fo = kid(r, "w:rFonts");
    if (fo) { const th = fo.a["w:asciiTheme"] ?? fo.a["w:hAnsiTheme"], name = fo.a["w:ascii"] ?? fo.a["w:hAnsi"] ?? (th ? (/^major/.test(th) ? theme.major : theme.minor) : undefined); if (name) o.fam = family(name); }
    return o;
  };
  const readPP = (p?: X): PP => {
    const o: PP = {}; if (!p) return o;
    const ind = kid(p, "w:ind"), sp = kid(p, "w:spacing"), jc = val(kid(p, "w:jc")), np = kid(p, "w:numPr"), bd = kid(p, "w:pBdr");
    if (jc) o.align = ["both", "distribute", "lowKashida", "mediumKashida", "highKashida", "thaiDistribute"].includes(jc) ? "both" : jc === "center" ? "center" : jc === "right" || jc === "end" ? "right" : "left";
    if (ind) {
      const l = num(ind.a["w:left"] ?? ind.a["w:start"]), r = num(ind.a["w:right"] ?? ind.a["w:end"]), h = num(ind.a["w:hanging"]), fl = num(ind.a["w:firstLine"] ?? ind.a["w:first-line"]);
      if (l != null) o.indL = l / 20; if (r != null) o.indR = r / 20; if (h != null) o.first = -h / 20; else if (fl != null) o.first = fl / 20;
    }
    if (sp) { const b = num(sp.a["w:before"]), a = num(sp.a["w:after"]), l = num(sp.a["w:line"]); if (b != null) o.before = b / 20; if (a != null) o.after = a / 20; if (l != null) { o.line = l; o.rule = sp.a["w:lineRule"] ?? "auto"; } }
    const ol = num(val(kid(p, "w:outlineLvl"))); if (ol != null && ol < 9) o.level = ol + 1;
    if (np) { const id = val(kid(np, "w:numId")), lv = num(val(kid(np, "w:ilvl"))); if (id != null) o.numId = id; if (lv != null) o.ilvl = lv; }
    const pb = on(kid(p, "w:pageBreakBefore")); if (pb !== undefined) o.breakBefore = pb;
    const kn = on(kid(p, "w:keepNext")); if (kn !== undefined) o.keepNext = kn;
    const cs = on(kid(p, "w:contextualSpacing")); if (cs !== undefined) o.contextual = cs;
    const sh = fill(kid(p, "w:shd")); if (sh) o.shade = sh;
    const line = (n: string) => { const v = val(kid(bd, n)); return v ? !["nil", "none"].includes(v) : undefined; };
    if (bd) { o.top = line("w:top"); o.bottom = line("w:bottom"); }
    const tabs = kids(kid(p, "w:tabs"), "w:tab");
    if (tabs.length) o.tabs = tabs.map((t) => ({ pos: (num(t.a["w:pos"]) ?? 0) / 20, align: val(t) ?? "left", leader: ["dot", "hyphen", "underscore", "middleDot"].includes(t.a["w:leader"]) ? t.a["w:leader"] : undefined }));
    return o;
  };
  const mergePP = (a: PP, b: PP): PP => {
    const tabs = [...(a.tabs ?? []), ...(b.tabs ?? [])], cleared = new Set(tabs.filter((t) => t.align === "clear").map((t) => t.pos));
    return { ...a, ...b, tabs: tabs.filter((t) => !cleared.has(t.pos)).sort((x, y) => x.pos - y.pos) };
  };

  // Styles
  const sx = part(z, [...rels(z, main).values()].find((r) => /\/styles$/.test(r.type))?.target ?? "word/styles.xml");
  const styles = new Map(all(sx, "w:style").map((s) => [s.a["w:styleId"], s]));
  const defRP = readRP(path(sx, "w:styles", "w:docDefaults", "w:rPrDefault", "w:rPr")), defPP = readPP(path(sx, "w:styles", "w:docDefaults", "w:pPrDefault", "w:pPr"));
  const dflt = (type: string) => all(sx, "w:style").find((s) => s.a["w:type"] === type && on({ n: "", a: { "w:val": s.a["w:default"] ?? "0" }, c: [] }))?.a["w:styleId"];
  const defPara = dflt("paragraph"), defTable = dflt("table");
  const chain = <T,>(id: string, read: (s: X) => T, merge: (a: T, b: T) => T, empty: T, depth = 0): T => {
    const s = styles.get(id); if (!s || depth > 12) return empty;
    const based = val(kid(s, "w:basedOn"));
    return merge(based ? chain(based, read, merge, empty, depth + 1) : empty, read(s));
  };
  const memo = <T,>(fn: (id: string) => T) => { const m = new Map<string, T>(); return (id: string) => (m.has(id) ? m.get(id) : (m.set(id, fn(id)), m.get(id))); };
  const sRP = memo((id) => chain<RP>(id, (s) => readRP(kid(s, "w:rPr")), (a, b) => ({ ...a, ...b }), {}));
  const sPP = memo((id) => chain<PP>(id, (s) => {
    const o = readPP(kid(s, "w:pPr")), name = (val(kid(s, "w:name")) ?? "").toLowerCase(), h = name.match(/^heading ([1-9])$/);
    if (h) o.level = +h[1]; else if (name === "title") o.level = 1;
    return o;
  }, mergePP, {}));
  const tableBorders = memo((id) => chain<boolean>(id, (s) => { const b = path(s, "w:tblPr", "w:tblBorders"); return b ? kids(b).some((x) => !["nil", "none"].includes(val(x) ?? "nil")) : undefined; }, (a, b) => b ?? a, undefined));

  // Numbering
  const nx = part(z, [...rels(z, main).values()].find((r) => /\/numbering$/.test(r.type))?.target ?? "");
  const abstracts = new Map(all(nx, "w:abstractNum").map((a) => [a.a["w:abstractNumId"], a]));
  const nums = new Map(all(nx, "w:num").map((n) => [n.a["w:numId"], n]));
  const counters = new Map<string, number[]>();
  const levelOf = (numId: string, ilvl: number) => {
    const n = nums.get(numId), abs = abstracts.get(val(kid(n, "w:abstractNumId")));
    const style = val(kid(abs, "w:numStyleLink")), linked = style ? all(sx, "w:style").find((s) => s.a["w:styleId"] === style) : undefined;
    const viaStyle = linked && val(path(linked, "w:pPr", "w:numPr", "w:numId"));
    const base = viaStyle && viaStyle !== numId ? abstracts.get(val(kid(nums.get(viaStyle), "w:abstractNumId"))) : abs;
    const over = kids(n, "w:lvlOverride").find((o) => +o.a["w:ilvl"] === ilvl);
    const lvl = kid(over, "w:lvl") ?? kids(base, "w:lvl").find((l) => +l.a["w:ilvl"] === ilvl);
    return { lvl, start: num(val(kid(over, "w:startOverride"))) ?? num(val(kid(lvl, "w:start"))) ?? 1, lvls: kids(base, "w:lvl") };
  };
  const label = (numId: string, ilvl: number) => {
    const { lvl, start, lvls } = levelOf(numId, ilvl); if (!lvl) return null;
    const c = counters.get(numId) ?? [];
    c[ilvl] = c[ilvl] == null ? start : c[ilvl] + 1;
    for (let k = ilvl + 1; k < 9; k++) c[k] = undefined;
    counters.set(numId, c);
    const fmt = val(kid(lvl, "w:numFmt")) ?? "decimal", text = val(kid(lvl, "w:lvlText")) ?? "";
    const t = fmt === "bullet" ? bulletGlyph(text) : text.replace(/%([1-9])/g, (_, k) => {
      const i = +k - 1, l = lvls.find((x) => +x.a["w:ilvl"] === i) ?? lvl;
      return counter(c[i] ?? levelOf(numId, i).start, i === ilvl ? fmt : val(kid(l, "w:numFmt")) ?? "decimal");
    });
    return { t: clean(t), pp: readPP(kid(lvl, "w:pPr")), rp: readRP(kid(lvl, "w:rPr")), suff: val(kid(lvl, "w:suff")) ?? "tab", bullet: fmt === "bullet" };
  };

  // Content
  let rel = new Map<string, Rel>(), noteNo = "", pagesInBody = false, inBody = true;
  const notes: { kind: string; id: string; n: string }[] = [];
  let fld = { depth: 0, instr: "", mode: "", hide: false, href: undefined as string | undefined };
  const fieldKind = (ins: string) => (/^\s*PAGE\b/i.test(ins) ? "page" : /^\s*(NUMPAGES|SECTIONPAGES)\b/i.test(ins) ? "pages" : undefined);
  const fieldLink = (ins: string) => { const m = ins.match(/^\s*HYPERLINK\s+(?!\\l)"([^"]+)"/i); return m?.[1]; };
  const picture = (rid: string, w: number, h: number): Img => {
    const r = rel.get(rid);
    if (!r || r.external || !z[r.target]) { lost.add(r?.external ? "linked pictures, because Lathe never fetches anything from the internet" : "pictures missing from the file"); return { w, h }; }
    images.set(r.target, z[r.target]);
    return { key: r.target, w, h };
  };
  const drawing = (d: X, rp: RP, out: Run[], extra: Block[]) => {
    const box = kid(d, "wp:inline") ?? kid(d, "wp:anchor"); if (!box) return;
    const ext = kid(box, "wp:extent"), w = (num(ext?.a.cx) ?? 0) / 12700, h = (num(ext?.a.cy) ?? 0) / 12700;
    const tx = all(box, "w:txbxContent");
    if (tx.length) { for (const t of tx) extra.push(...blocks(t)); lost.add("text box positions, so their text follows the paragraph they are anchored to"); return; }
    const blips = all(box, "a:blip");
    if (!blips.length) { lost.add(all(box, "c:chart").length ? "charts" : "drawn shapes and SmartArt"); return; }
    if (box.n === "wp:anchor") lost.add("floating picture positions, so those pictures sit in line with the text");
    if (blips.length > 1) lost.add("grouped pictures beyond the first in each group");
    out.push({ img: picture(blips[0].a["r:embed"] ?? blips[0].a["r:link"], w, h), rp });
  };
  const vml = (x: X, rp: RP, out: Run[], extra: Block[]) => {
    const tx = all(x, "w:txbxContent");
    if (tx.length) { for (const t of tx) extra.push(...blocks(t)); lost.add("text box positions, so their text follows the paragraph they are anchored to"); return; }
    const im = all(x, "v:imagedata")[0]; if (!im) { lost.add("drawn shapes and SmartArt"); return; }
    const st = (all(x, "v:shape")[0] ?? all(x, "v:rect")[0])?.a.style ?? "";
    const len = (k: string) => { const m = st.match(new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([\\d.]+)\\s*(pt|in|px|cm|mm)?`, "i")); return m ? +m[1] * ({ pt: 1, in: 72, px: 0.75, cm: 28.35, mm: 2.835 }[(m[2] ?? "px").toLowerCase()] ?? 1) : 0; };
    out.push({ img: picture(im.a["r:id"], len("width") || 96, len("height") || 96), rp });
  };
  const SYMBOLS: Record<number, string> = { 0xb7: "•", 0xa7: "•", 0x6c: "•", 0xd8: "•", 0xfc: "•", 0x2d: "-", 0xae: "®", 0xd3: "©", 0xd4: "™" };
  const run = (r: X, base: RP, out: Run[], extra: Block[], href?: string) => {
    const rPr = kid(r, "w:rPr"), rs = val(kid(rPr, "w:rStyle")), rp: RP = { ...base, ...(rs ? sRP(rs) : {}), ...readRP(rPr) };
    for (const k of kids(r)) {
      if (rp.hide && k.n !== "w:fldChar" && k.n !== "w:instrText") { if (txt(k).trim()) lost.add("hidden text, which Word does not print either"); continue; }
      const link = fld.href ?? href;
      switch (k.n) {
        case "w:t": if (fld.mode !== "instr" && !fld.hide) out.push({ t: clean(txt(k)), rp, href: link }); break;
        case "w:tab": out.push({ tab: true, rp, href: link }); break;
        case "w:br": out.push({ br: k.a["w:type"] === "page" ? "page" : "line", rp }); break;
        case "w:cr": out.push({ br: "line", rp }); break;
        case "w:noBreakHyphen": out.push({ t: "-", rp, href: link }); break;
        case "w:sym": { const c = parseInt(k.a["w:char"] ?? "", 16), t = c >= 0xf000 ? SYMBOLS[c - 0xf000] : cp(c); if (t) out.push({ t, rp }); else lost.add("symbols from Symbol or Wingdings fonts"); break; }
        case "w:fldChar": {
          const t = k.a["w:fldCharType"];
          if (t === "begin") { if (++fld.depth === 1) fld = { depth: 1, instr: "", mode: "instr", hide: false, href: undefined }; }
          else if ((t === "separate" || t === "end") && fld.depth === 1 && fld.mode === "instr") {
            const kind = fieldKind(fld.instr);
            if (kind) { out.push({ field: kind, rp }); if (kind === "pages" && inBody) pagesInBody = true; }
            fld.mode = "result"; fld.hide = !!kind; fld.href = fieldLink(fld.instr);
          }
          if (t === "end" && --fld.depth <= 0) fld = { depth: 0, instr: "", mode: "", hide: false, href: undefined };
          break;
        }
        case "w:instrText": if (fld.depth === 1 && fld.mode === "instr") fld.instr += txt(k); break;
        case "w:drawing": drawing(k, rp, out, extra); break;
        case "w:pict": case "w:object": vml(k, rp, out, extra); break;
        case "mc:AlternateContent": { const pick = kid(k, "mc:Choice") ?? kid(k, "mc:Fallback"); if (pick) run({ n: "w:r", a: {}, c: [...(rPr ? [rPr] : []), ...pick.c] }, base, out, extra, href); break; }
        case "w:footnoteReference": case "w:endnoteReference": {
          const kind = k.n === "w:footnoteReference" ? "foot" : "end", same = notes.filter((x) => x.kind === kind), n = kind === "foot" ? String(same.length + 1) : roman(same.length + 1);
          notes.push({ kind, id: k.a["w:id"], n }); out.push({ t: n, rp: { ...rp, va: "sup" }, note: true }); break;
        }
        case "w:footnoteRef": case "w:endnoteRef": out.push({ t: noteNo, rp: { ...rp, va: "sup" }, note: true }); break;
        case "w:commentReference": lost.add("comments"); break;
      }
    }
  };
  const inline = (x: X, base: RP, out: Run[], extra: Block[], href?: string) => {
    for (const k of kids(x)) switch (k.n) {
      case "w:r": run(k, base, out, extra, href); break;
      case "w:hyperlink": { const r = rel.get(k.a["r:id"]); inline(k, base, out, extra, r?.external ? r.target : href); break; }
      case "w:ins": case "w:moveTo": case "w:smartTag": case "w:customXml": case "w:bdo": case "w:dir": case "w:sdt": case "w:sdtContent": inline(k, base, out, extra, href); break;
      case "w:fldSimple": {
        const ins = k.a["w:instr"] ?? "", kind = fieldKind(ins);
        if (kind) { out.push({ field: kind, rp: base }); if (kind === "pages" && inBody) pagesInBody = true; } else inline(k, base, out, extra, fieldLink(ins) ?? href);
        break;
      }
      case "w:ruby": inline(kid(k, "w:rubyBase") ?? k, base, out, extra, href); if (txt(kid(k, "w:rt")).trim()) lost.add("ruby annotations above characters"); break;
      case "w:del": case "w:moveFrom": if (all(k, "w:delText").length || all(k, "w:t").length) lost.add("deleted tracked changes, as the document is shown with its changes accepted"); break;
      case "m:oMathPara": case "m:oMath": out.push({ t: clean(all(k, "m:t").map(txt).join(" ")), rp: base }); lost.add("equation layout, so equations are set as plain text"); break;
      case "mc:AlternateContent": { const pick = kid(k, "mc:Choice") ?? kid(k, "mc:Fallback"); if (pick) inline(pick, base, out, extra, href); break; }
    }
  };
  const para = (p: X, out: Block[]) => {
    const pPr = kid(p, "w:pPr"), sid = val(kid(pPr, "w:pStyle")) ?? defPara, direct = readPP(pPr);
    let pp = mergePP(defPP, sid ? sPP(sid) : {});
    const numId = direct.numId ?? pp.numId, ilvl = direct.ilvl ?? pp.ilvl ?? 0, L = numId && numId !== "0" ? label(numId, ilvl) : null;
    if (L) pp = mergePP(pp, L.pp);
    pp = { ...mergePP(pp, direct), style: sid };
    const rp: RP = { ...defRP, ...(sid ? sRP(sid) : {}) }, runs: Run[] = [], extra: Block[] = [];
    inline(p, rp, runs, extra);
    const mark = readRP(kid(pPr, "w:rPr"));
    out.push({ k: "p", pp, rp: mark.size ? { ...rp, size: mark.size } : rp, runs, label: L ? { t: L.t, rp: { ...rp, ...L.rp, u: false, s: false, hide: false }, suff: L.suff, bullet: L.bullet } : undefined }, ...extra);
  };
  const flat = (x: X, n: string): X[] => kids(x).flatMap((k) => (k.n === n ? [k] : ["w:sdt", "w:sdtContent", "w:customXml"].includes(k.n) ? flat(k, n) : []));
  const table = (t: X): Table => {
    const tPr = kid(t, "w:tblPr"), ts = val(kid(tPr, "w:tblStyle")) ?? defTable, direct = kid(tPr, "w:tblBorders");
    const borders = direct ? kids(direct).some((b) => !["nil", "none"].includes(val(b) ?? "nil")) : !!(ts && tableBorders(ts));
    const rows = flat(t, "w:tr").map((tr) => {
      const trPr = kid(tr, "w:trPr"), ht = kid(trPr, "w:trHeight"), before = num(val(kid(trPr, "w:gridBefore"))) ?? 0;
      const cells: Cell[] = flat(tr, "w:tc").map((tc) => {
        const tcPr = kid(tc, "w:tcPr"), vm = kid(tcPr, "w:vMerge");
        return { blocks: blocks(tc), span: num(val(kid(tcPr, "w:gridSpan"))) ?? 1, shade: fill(kid(tcPr, "w:shd")), merge: vm ? (val(vm) === "restart" ? "start" : "cont") : undefined };
      });
      if (before) cells.unshift({ blocks: [], span: before, blank: true });
      return { cells, header: !!on(kid(trPr, "w:tblHeader")), min: ht ? (num(ht.a["w:val"]) ?? 0) / 20 : undefined };
    });
    return { k: "t", cols: kids(kid(t, "w:tblGrid"), "w:gridCol").map((g) => (num(g.a["w:w"]) ?? 0) / 20), rows, borders };
  };
  const blocks = (x: X): Block[] => {
    const out: Block[] = [];
    for (const k of kids(x)) {
      if (k.n === "w:p") para(k, out);
      else if (k.n === "w:tbl") out.push(table(k));
      else if (["w:sdt", "w:sdtContent", "w:customXml", "w:ins", "w:moveTo"].includes(k.n)) out.push(...blocks(k));
      else if (k.n === "w:altChunk") lost.add("embedded HTML or RTF sections");
    }
    return out;
  };
  const partBlocks = (target: string, root: string) => {
    const keep = rel; rel = rels(z, target);
    try { return blocks(kid(part(z, target), root)); } finally { rel = keep; }
  };

  // Sections
  rel = rels(z, main);
  const mainRel = rel, docX = part(z, main), body = path(docX, "w:document", "w:body");
  if (!body) throw new Say(`${f.name} is not a Word document, or it is damaged.`);
  const sects: Sect[] = []; let cur: Block[] = [], hf: HF = {};
  const hfPart = (sp: X, kind: "header" | "footer", type: string) => {
    const ref = kids(sp, `w:${kind}Reference`).find((r) => (r.a["w:type"] ?? "default") === type), r = ref && mainRel.get(ref.a["r:id"]);
    if (!r || !z[r.target]) return undefined;
    inBody = false; try { return partBlocks(r.target, kind === "header" ? "w:hdr" : "w:ftr"); } finally { inBody = true; }
  };
  const section = (sp: X | undefined, bs: Block[]) => {
    const sz = kid(sp, "w:pgSz"), mar = kid(sp, "w:pgMar"), g = (k: string, d: number) => (num(mar?.a[k]) ?? d) / 20;
    if (sp) hf = { header: hfPart(sp, "header", "default") ?? hf.header, footer: hfPart(sp, "footer", "default") ?? hf.footer, firstHeader: hfPart(sp, "header", "first") ?? hf.firstHeader, firstFooter: hfPart(sp, "footer", "first") ?? hf.firstFooter };
    if ((num(kid(sp, "w:cols")?.a["w:num"]) ?? 1) > 1) lost.add("multi-column layout, so columns are set as one");
    return { w: (num(sz?.a["w:w"]) ?? 12240) / 20, h: (num(sz?.a["w:h"]) ?? 15840) / 20, top: Math.abs(g("w:top", 1440)), right: g("w:right", 1440), bottom: Math.abs(g("w:bottom", 1440)), left: g("w:left", 1440), head: g("w:header", 720), foot: g("w:footer", 720), titlePg: !!on(kid(sp, "w:titlePg")), cont: val(kid(sp, "w:type")) === "continuous", start: num(kid(sp, "w:pgNumType")?.a["w:start"]), hf, blocks: bs };
  };
  for (const k of kids(body)) {
    if (k.n === "w:sectPr") continue;
    cur.push(...blocks({ n: "", a: {}, c: [k] }));
    const sp = k.n === "w:p" ? path(k, "w:pPr", "w:sectPr") : undefined;
    if (sp) { sects.push(section(sp, cur)); cur = []; }
  }
  sects.push(section(kid(body, "w:sectPr"), cur));

  // Notes print after the text, in the order they are referenced.
  const noteBlocks: Block[][] = [];
  for (const kind of ["foot", "end"]) {
    const r = [...mainRel.values()].find((x) => x.type.endsWith(kind === "foot" ? "/footnotes" : "/endnotes"));
    const els = r && all(part(z, r.target), kind === "foot" ? "w:footnote" : "w:endnote");
    for (const n of notes.filter((x) => x.kind === kind)) {
      const e = els?.find((x) => x.a["w:id"] === n.id); if (!e) continue;
      noteNo = n.n; inBody = false;
      const keep = rel; rel = rels(z, r.target);
      try { noteBlocks.push(blocks(e)); } finally { rel = keep; inBody = true; }
    }
  }
  const title = txt(all(part(z, "docProps/core.xml"), "dc:title")[0]).trim();
  const tab = (num(val(all(part(z, "word/settings.xml"), "w:defaultTabStop")[0])) ?? 720) / 20;
  return { sects, notes: noteBlocks, images, title, lost, tab: tab > 0 ? tab : 36, pagesInBody };
}

/* Word: typesetting */
const STD = {
  sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  mono: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};
async function fontSet(doc: PDFDocument) {
  const F: Record<string, PDFFont[]> = {};
  for (const [k, v] of Object.entries(STD)) F[k] = await Promise.all(v.map((n) => doc.embedFont(n)));
  return (rp: RP) => F[rp.fam ?? "sans"][(rp.b ? 1 : 0) + (rp.i ? 2 : 0)];
}
const sizeOf = (rp: RP) => rp.size ?? 10;
/** Every piece of text the PDF will draw, so characters the standard fonts lack are refused before any work. */
function textOf(d: Doc) {
  const o: string[] = [];
  const walk = (bs: Block[]) => { for (const b of bs) if (b.k === "p") { if (b.label) o.push(b.label.t); for (const r of b.runs) if (r.t) o.push(unjoin(r.rp.caps ? r.t.toUpperCase() : r.t)); } else for (const row of b.rows) for (const c of row.cells) walk(c.blocks); };
  for (const s of d.sects) { walk(s.blocks); for (const x of Object.values(s.hf)) if (x) walk(x); }
  d.notes.forEach(walk);
  return o.join("");
}

interface Tok { t?: string; w: number; size: number; base: number; font?: PDFFont; r: Run; space?: boolean; tab?: boolean; img?: Img; br?: "line" | "page" }
interface Line { items: { k: Tok; x: number; lead?: [number, number, string] }[]; h: number; base: number; end: number; tabs: boolean; spaces: number; page: boolean; last: boolean }

async function wordPdf(d: Doc, p: any, ctx: Ctx, total: number) {
  const doc = await PDFDocument.create(), fontOf = await fontSet(doc), pics = new Map<string, PDFImage>();
  if (d.title) doc.setTitle(d.title);
  let n = 0;
  for (const [key, bytes] of d.images) {
    ctx.progress(0.1 + (0.4 * n++) / d.images.size, "Placing pictures");
    const kind = sniff(bytes);
    try { pics.set(key, kind === "jpeg" ? await doc.embedJpg(bytes) : kind === "png" ? await doc.embedPng(bytes) : await doc.embedPng(await encode(await loadImage({ id: `docx:${key}:${bytes.length}`, name: key, type: "", size: bytes.length, blob: new Blob([bytes as BlobPart]) }, { ...ctx, preview: false }), "png"))); }
    catch { d.lost.add(`pictures in formats Lathe cannot read (${key.split(".").pop()?.toUpperCase()}), shown as empty boxes`); }
  }
  const tokens = (runs: Run[], pg: number, max: { w: number; h: number }): Tok[] => runs.flatMap((r): Tok[] => {
    const s0 = sizeOf(r.rp);
    if (r.br) return [{ w: 0, size: s0, base: 0, r, br: r.br }];
    if (r.tab) return [{ w: 0, size: s0, base: 0, r, tab: true }];
    if (r.gap) return [{ t: " ", w: fontOf(r.rp).widthOfTextAtSize(" ", s0), size: s0, base: 0, font: fontOf(r.rp), r, space: true }];
    if (r.img) { const k = Math.min(1, max.w / (r.img.w || 1), max.h / (r.img.h || 1)); return [{ w: r.img.w * k, size: r.img.h * k, base: 0, r, img: { ...r.img, w: r.img.w * k, h: r.img.h * k } }]; }
    let t = r.field === "page" ? String(pg) : r.field === "pages" ? String(total || "") : unjoin(r.t ?? "");
    if (r.rp.caps) t = t.toUpperCase();
    const small = r.rp.va === "sup" || r.rp.va === "sub", s = small ? s0 * 0.65 : s0, base = r.rp.va === "sup" ? s0 * 0.33 : r.rp.va === "sub" ? -s0 * 0.14 : 0, font = fontOf(r.rp);
    return t.split(/( +)/).filter(Boolean).map((x) => ({ t: x, w: font.widthOfTextAtSize(x, s), size: s, base, font, r, space: x.trim() === "" }));
  });

  /** Breaks a paragraph into lines no wider than width. x positions are from the text column's left edge. */
  const lines = (para: Para, width: number, pg: number, maxH: number): Line[] => {
    // An indent wider than the column, such as a deep list in a narrow cell, keeps some room for text.
    const pp = para.pp, L = Math.max(0, Math.min(pp.indL ?? 0, width * 0.6)), R = Math.max(L + width * 0.3, width - (pp.indR ?? 0)), first = Math.max(pp.first ?? 0, -L);
    const lead: Run[] = para.label ? [{ t: para.label.t, rp: para.label.rp }, ...(para.label.suff === "tab" ? [{ tab: true, rp: para.label.rp }] : para.label.suff === "space" ? [{ gap: true, rp: para.label.rp }] : [])] : [];
    const toks = tokens([...lead, ...para.runs], pg, { w: Math.max(20, R - L), h: maxH });
    const stops = (pp.tabs ?? []).filter((t) => t.align !== "clear" && t.align !== "bar");
    const out: Line[] = []; let items: Line["items"] = [], x = L + first, tabs = false;
    const flush = (page = false, last = false) => {
      while (items.length && items[items.length - 1].k.space) items.pop();
      const texts = items.filter((i) => !i.k.img && !i.k.tab), size = Math.max(...texts.map((i) => i.k.size + Math.max(0, i.k.base)), 0) || sizeOf(para.rp);
      const imgH = Math.max(0, ...items.filter((i) => i.k.img).map((i) => i.k.size)), desc = size * 0.24;
      const mult = (pp.rule ?? "auto") === "auto" ? (pp.line ?? 240) / 240 : 1, natural = Math.max(size * 1.17 * mult, imgH + desc);
      const h = pp.rule === "exact" ? (imgH ? Math.max((pp.line ?? 240) / 20, natural) : (pp.line ?? 240) / 20) : pp.rule === "atLeast" ? Math.max(natural, (pp.line ?? 240) / 20) : natural;
      const lastItem = items[items.length - 1];
      out.push({ items, h, base: h - desc, end: lastItem ? lastItem.x + lastItem.k.w : x, tabs, spaces: items.filter((i) => i.k.space).length, page, last });
      items = []; x = L; tabs = false;
    };
    for (let i = 0; i < toks.length; i++) {
      const k = toks[i];
      if (k.br) { flush(k.br === "page", true); continue; }
      if (k.tab) {
        const custom = stops.find((s) => s.pos > x + 0.5), implicit = first < 0 && L > x + 0.5 ? L : undefined;
        const s = custom && (implicit == null || custom.pos < implicit) ? custom : { pos: implicit ?? (Math.floor(x / d.tab + 1e-6) + 1) * d.tab, align: "left", leader: undefined };
        if (s.pos > R) { items.push({ k: { ...k, w: 4, space: true }, x }); x += 4; continue; }
        let seg = 0; for (let j = i + 1; j < toks.length && !toks[j].tab && !toks[j].br; j++) seg += toks[j].w;
        const nx = Math.max(x, s.align === "right" || s.align === "end" ? s.pos - seg : s.align === "center" ? s.pos - seg / 2 : s.pos);
        items.push({ k, x, lead: s.leader ? [x, nx, s.leader] : undefined }); x = nx; tabs = true; continue;
      }
      if (k.space) { if (items.length || !out.length) { items.push({ k, x }); x += k.w; } continue; }
      let j = i, cw = 0; while (j < toks.length && !toks[j].space && !toks[j].tab && !toks[j].br) cw += toks[j++].w;
      if (x + cw > R + 0.01 && items.some((it) => !it.k.space)) flush();
      for (let q = i; q < j; q++) {
        const t = toks[q];
        if (x + t.w > R + 0.01 && t.t && t.t.length > 1) {
          // A word wider than the whole column is split, so nothing runs off the page.
          let piece = "";
          for (const ch of t.t) {
            const nw = t.font.widthOfTextAtSize(piece + ch, t.size);
            if (piece && x + nw > R) { const w = t.font.widthOfTextAtSize(piece, t.size); items.push({ k: { ...t, t: piece, w }, x }); flush(); piece = ""; }
            piece += ch;
          }
          if (piece) { const w = t.font.widthOfTextAtSize(piece, t.size); items.push({ k: { ...t, t: piece, w }, x }); x += w; }
          continue;
        }
        if (x + t.w > R + 0.01 && items.some((it) => !it.k.space)) flush();
        items.push({ k: t, x }); x += t.w;
      }
      i = j - 1;
    }
    flush(false, true);
    for (const ln of out) {
      if (ln.tabs) continue;
      const free = R - ln.end;
      if (pp.align === "center" || pp.align === "right") { const dx = pp.align === "center" ? free / 2 : free; for (const it of ln.items) it.x += dx; }
      else if (pp.align === "both" && !ln.last && ln.spaces && free > 0) { let n = 0; const add = free / ln.spaces; for (const it of ln.items) { it.x += n * add; if (it.k.space) n++; } }
    }
    return out;
  };

  let page: PDFPage;
  const drawLine = (ln: Line, x0: number, top: number) => {
    const by = top - ln.base, ink = (r: Run) => (r.rp.color ? hex(r.rp.color) : rgb(0, 0, 0));
    for (const { k, x } of ln.items) if (k.r.rp.bg && !k.img && k.t) page.drawRectangle({ x: x0 + x, y: by - k.size * 0.24 + k.base, width: k.w, height: k.size * 1.17, color: hex(k.r.rp.bg) });
    for (const { k, x, lead } of ln.items) {
      if (lead) {
        const f = fontOf(k.r.rp), ch = { dot: ".", middleDot: ".", hyphen: "-", underscore: "_" }[lead[2]] ?? ".", cw = f.widthOfTextAtSize(ch, k.size), count = Math.floor((lead[1] - lead[0] - 4) / cw);
        if (count > 0) page.drawText(ch.repeat(count), { x: x0 + lead[1] - 2 - count * cw, y: by, size: k.size, font: f, color: ink(k.r) });
      }
      if (k.img) {
        const im = k.img.key && pics.get(k.img.key);
        if (im) page.drawImage(im, { x: x0 + x, y: by, width: k.img.w, height: k.img.h });
        else page.drawRectangle({ x: x0 + x, y: by, width: k.img.w, height: k.img.h, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.5 });
      } else if (k.t && !k.space) page.drawText(k.t, { x: x0 + x, y: by + k.base, size: k.size, font: k.font, color: ink(k.r) });
      if (k.t && (k.r.rp.u || k.r.rp.s)) {
        const y = by + k.base + (k.r.rp.s ? k.size * 0.3 : -k.size * 0.12);
        page.drawLine({ start: { x: x0 + x, y }, end: { x: x0 + x + k.w, y }, thickness: Math.max(0.5, k.size / 18), color: ink(k.r) });
      }
      const uri = k.r.href && k.t && !k.space ? safeUri(k.r.href) : null;
      if (uri) page.node.addAnnot(doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x0 + x, by - k.size * 0.24, x0 + x + k.w, by + k.size * 0.9], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: uri } })));
    }
  };

  // Tables
  const PAD = 5.4;
  type Row = { cells: (Cell & { x: number; w: number; h: number; below: boolean })[]; h: number; header: boolean; borders: boolean };
  const prepare = (t: Table, width: number, pg: number): Row[] => {
    const n = Math.max(1, t.cols.length, ...t.rows.map((r) => r.cells.reduce((a, c) => a + c.span, 0)));
    let cols = t.cols.length === n && t.cols.every((c) => c > 0) ? [...t.cols] : Array(n).fill(width / n);
    const sum = cols.reduce((a, c) => a + c, 0); if (sum > width) cols = cols.map((c) => (c * width) / sum);
    const xs = cols.map((_, i) => cols.slice(0, i).reduce((a, c) => a + c, 0));
    const rows = t.rows.map((r) => {
      let ci = 0;
      const cells = r.cells.map((c) => {
        const x = xs[Math.min(ci, n - 1)], w = cols.slice(ci, ci + c.span).reduce((a, v) => a + v, 0) || cols[n - 1]; ci += c.span;
        return { ...c, x, w, h: c.merge === "cont" || c.blank ? 0 : stack(c.blocks, 0, 0, w - 2 * PAD, pg, false) + 4, below: false };
      });
      return { cells, h: Math.max(r.min ?? 0, 8, ...cells.map((c) => c.h)), header: r.header, borders: t.borders };
    });
    rows.forEach((r, i) => r.cells.forEach((c) => (c.below = !!rows[i + 1]?.cells.some((o) => o.merge === "cont" && Math.abs(o.x - c.x) < 0.5))));
    return rows;
  };
  const drawRow = (r: Row, x0: number, top: number, pg: number) => {
    for (const c of r.cells) {
      if (c.blank) continue;
      if (c.shade) page.drawRectangle({ x: x0 + c.x, y: top - r.h, width: c.w, height: r.h, color: hex(c.shade) });
      if (c.merge !== "cont") stack(c.blocks, x0 + c.x + PAD, top - 2, c.w - 2 * PAD, pg, true);
      if (r.borders) {
        const L = (a: [number, number], b: [number, number]) => page.drawLine({ start: { x: x0 + a[0], y: a[1] }, end: { x: x0 + b[0], y: b[1] }, thickness: 0.5, color: rgb(0.25, 0.25, 0.25) });
        if (c.merge !== "cont") L([c.x, top], [c.x + c.w, top]);
        if (!c.below) L([c.x, top - r.h], [c.x + c.w, top - r.h]);
        L([c.x, top], [c.x, top - r.h]); L([c.x + c.w, top], [c.x + c.w, top - r.h]);
      }
    }
  };
  /** Lays blocks out in a fixed box, for table cells, headers and footers. Returns the height used. */
  function stack(bs: Block[], x0: number, top: number, width: number, pg: number, draw: boolean): number {
    let y = top;
    for (const b of bs) {
      if (b.k === "t") { for (const r of prepare(b, width, pg)) { if (draw) drawRow(r, x0, y, pg); y -= r.h; } continue; }
      y -= b.pp.before ?? 0;
      for (const ln of lines(b, width, pg, 2000)) { if (draw) { if (b.pp.shade) page.drawRectangle({ x: x0 + (b.pp.indL ?? 0), y: y - ln.h, width: width - (b.pp.indL ?? 0) - (b.pp.indR ?? 0), height: ln.h, color: hex(b.pp.shade) }); drawLine(ln, x0, y); } y -= ln.h; }
      y -= b.pp.after ?? 0;
    }
    return top - y;
  }

  // The body flows across pages.
  type PageInfo = { page: PDFPage; s: Sect; no: number; first: boolean };
  const pages: PageInfo[] = [], marks: { title: string; page: number }[] = [];
  let S: Sect, y = 0, atTop = true, prev: { style?: string; after: number; contextual?: boolean } = { after: 0 }, startNext: number | undefined;
  const geo = (s: Sect) => {
    if (p.size === "doc" || !SIZES[p.size]) return s;
    const [a, b] = SIZES[p.size], land = s.w > s.h;
    return { ...s, w: land ? b : a, h: land ? a : b };
  };
  const newPage = (first = false) => {
    page = doc.addPage([S.w, S.h]);
    const no = startNext ?? (pages.length ? pages[pages.length - 1].no + 1 : 1); startNext = undefined;
    pages.push({ page, s: S, no, first }); y = S.h - S.top; atTop = true;
    ctx.progress(0.5 + Math.min(0.4, pages.length / 400), `Setting page ${pages.length}`);
  };
  const contentH = () => S.h - S.top - S.bottom;
  const flowPara = (b: Para, x0: number, width: number) => {
    const ls = lines(b, width, pages[pages.length - 1].no, contentH());
    if (b.pp.breakBefore && !atTop) newPage();
    let before = b.pp.before ?? 0;
    if (b.pp.contextual && prev.style === b.pp.style) { y += prev.contextual ? prev.after : 0; before = 0; }
    if (!atTop) y -= before;
    const tall = ls.reduce((a, l) => a + l.h, 0);
    if (b.pp.keepNext && !atTop && y - tall - sizeOf(b.rp) * 2.5 < S.bottom && tall < contentH() / 2) newPage();
    if (b.pp.level && pages.length) { const title = b.runs.map((r) => r.t ?? "").join("").trim(); if (title) marks.push({ title: title.slice(0, 200), page: pages.length - 1 }); }
    if (b.pp.top && !atTop) page.drawLine({ start: { x: x0 + (b.pp.indL ?? 0), y }, end: { x: x0 + width - (b.pp.indR ?? 0), y }, thickness: 0.6, color: rgb(0.3, 0.3, 0.3) });
    for (const ln of ls) {
      if (y - ln.h < S.bottom - 0.5 && !atTop) newPage();
      if (b.pp.shade) page.drawRectangle({ x: x0 + (b.pp.indL ?? 0), y: y - ln.h, width: width - (b.pp.indL ?? 0) - (b.pp.indR ?? 0), height: ln.h, color: hex(b.pp.shade) });
      drawLine(ln, x0, y); y -= ln.h; atTop = false;
      if (ln.page) newPage();
    }
    if (b.pp.bottom) page.drawLine({ start: { x: x0 + (b.pp.indL ?? 0), y: y - 2 }, end: { x: x0 + width - (b.pp.indR ?? 0), y: y - 2 }, thickness: 0.6, color: rgb(0.3, 0.3, 0.3) });
    y -= b.pp.after ?? 0;
    prev = { style: b.pp.style, after: b.pp.after ?? 0, contextual: b.pp.contextual };
  };
  const flowTable = (t: Table, x0: number, width: number) => {
    const rows = prepare(t, width, pages[pages.length - 1].no), heads: Row[] = [];
    for (const r of rows) { if (r.header && heads.length === rows.indexOf(r)) heads.push(r); }
    for (const r of rows) {
      if (y - r.h < S.bottom && !atTop) { newPage(); if (!heads.includes(r)) for (const h of heads) { drawRow(h, x0, y, pages[pages.length - 1].no); y -= h.h; } }
      if (r.h > contentH() || y - r.h < S.bottom - 0.5) {
        // A row taller than a page would be cut off, so its cells are set one after another instead.
        d.lost.add("the table layout of rows taller than a page, whose cells are set one after another");
        for (const c of r.cells) for (const b of c.blocks) flow(b, x0 + c.x + PAD, c.w - 2 * PAD);
        continue;
      }
      drawRow(r, x0, y, pages[pages.length - 1].no); y -= r.h; atTop = false;
    }
    y -= 4; prev = { after: 0 };
  };
  const flow = (b: Block, x0: number, width: number) => (b.k === "p" ? flowPara(b, x0, width) : flowTable(b, x0, width));

  d.sects.forEach((s, i) => {
    const was = S; S = geo(s);
    if (s.start != null) startNext = s.start;
    if (!i || !s.cont || S.w !== was.w || S.h !== was.h) newPage(true);
    else if (s.start != null) startNext = undefined;
    for (const b of s.blocks) flow(b, S.left, S.w - S.left - S.right);
  });
  if (d.notes.length) {
    const x0 = S.left, width = S.w - S.left - S.right;
    if (y - 30 < S.bottom) newPage(); else y -= 12;
    page.drawLine({ start: { x: x0, y }, end: { x: x0 + 144, y }, thickness: 0.5, color: rgb(0.3, 0.3, 0.3) }); y -= 6; atTop = false;
    for (const bs of d.notes) for (const b of bs) flow(b, x0, width);
  }

  // Headers and footers, now that every page and the page count are known.
  total = pages.length;
  for (const pi of pages) {
    page = pi.page; const s = geo(pi.s), width = s.w - s.left - s.right, first = pi.first && s.titlePg;
    const head = first ? s.hf.firstHeader : s.hf.header, foot = first ? s.hf.firstFooter : s.hf.footer;
    if (head?.length) stack(head, s.left, s.h - s.head, width, pi.no, true);
    if (foot?.length) { const h = stack(foot, s.left, 0, width, pi.no, false); stack(foot, s.left, s.foot + h, width, pi.no, true); }
  }
  if (marks.length) addOutline(doc, marks);
  return { doc, count: pages.length };
}

/* Word: Markdown */
function wordMarkdown(d: Doc, base: string) {
  const media: { name: string; bytes: Uint8Array }[] = [], named = new Map<string, string>();
  const esc = (t: string) => t.replace(/([\\`*_[\]<>|])/g, "\\$1");
  const wrap = (s: string, m: string) => { const [, a, core, z] = s.match(/^(\s*)([\s\S]*?)(\s*)$/); return core ? `${a}${m}${core}${m}${z}` : s; };
  const inlineMd = (runs: Run[]) => {
    let out = "";
    for (let i = 0; i < runs.length;) {
      const r = runs[i];
      if (r.img) {
        if (r.img.key && d.images.has(r.img.key)) { if (!named.has(r.img.key)) { const nm = `media/${base}-${named.size + 1}.${r.img.key.split(".").pop()}`; named.set(r.img.key, nm); media.push({ name: nm, bytes: d.images.get(r.img.key) }); } out += `![](${named.get(r.img.key)})`; }
        i++; continue;
      }
      if (r.br) { out += r.br === "line" ? "  \n" : "\n\n"; i++; continue; }
      if (r.field) { i++; continue; }
      if (r.note) { out += `[^${r.t}]`; i++; continue; }
      // Runs with the same emphasis and link are joined, so markers are not repeated mid-word.
      let j = i, t = "";
      while (j < runs.length && !runs[j].img && !runs[j].br && !runs[j].field && !!runs[j].rp.b === !!r.rp.b && !!runs[j].rp.i === !!r.rp.i && !!runs[j].rp.s === !!r.rp.s && runs[j].href === r.href && runs[j].rp.va === r.rp.va) { t += runs[j].tab ? " " : esc(runs[j].t ?? ""); j++; }
      if (r.rp.b) t = wrap(t, "**"); if (r.rp.i) t = wrap(t, "*"); if (r.rp.s) t = wrap(t, "~~");
      out += r.href && safeUri(r.href) && t.trim() ? `[${t}](${r.href.replace(/[()\s]/g, encodeURIComponent)})` : t;
      i = Math.max(j, i + 1);
    }
    return out.trim();
  };
  // Headings and header cells are bold already, so their own emphasis would only add markers.
  const plain = (runs: Run[]) => runs.map((r) => ({ ...r, rp: { ...r.rp, b: false } }));
  const cellText = (bs: Block[], head = false): string => bs.map((b) => (b.k === "p" ? inlineMd(head ? plain(b.runs) : b.runs) : b.rows.map((r) => r.cells.map((c) => cellText(c.blocks)).join(" ")).join(" "))).filter(Boolean).join("<br>").replace(/\n/g, " ");
  const md = (bs: Block[]): string[] => bs.flatMap((b): string[] => {
    if (b.k === "t") {
      const rows = b.rows.map((r, ri) => r.cells.flatMap((c) => Array(c.span).fill(c.merge === "cont" ? "" : cellText(c.blocks, !ri)).map((v, i) => (i ? "" : v))));
      const n = Math.max(1, ...rows.map((r) => r.length)), line = (r: string[]) => `| ${Array.from({ length: n }, (_, i) => r[i] ?? "").join(" | ")} |`;
      return rows.length ? [[line(rows[0]), `|${" --- |".repeat(n)}`, ...rows.slice(1).map(line)].join("\n")] : [];
    }
    const text = inlineMd(b.pp.level ? plain(b.runs) : b.runs);
    if (!text && !b.label) return [];
    if (b.pp.level) return [`${"#".repeat(Math.min(6, b.pp.level))} ${text.replace(/\s*\n\s*/g, " ")}`];
    // Text that only looks like Markdown structure stays text.
    const safe = text.replace(/^([#>+-])(?=\s)/, "\\$1").replace(/^(\d+)([.)])(?=\s)/, "$1\\$2");
    if (b.label) return [`${"  ".repeat(b.pp.ilvl ?? 0)}${b.label.bullet || !b.label.t ? "-" : "1."} ${safe}`];
    return [safe];
  });
  const notes = d.notes.map((bs) => { const first = bs.find((b) => b.k === "p") as Para; const n = first?.runs.find((r) => r.note)?.t ?? ""; return { n, bs }; });
  const body = d.sects.flatMap((s) => md(s.blocks));
  // Consecutive list items stay together, everything else is a paragraph of its own.
  const joined = body.reduce((a, s, i) => a + (i ? (/^\s*(-|1\.) /.test(s) && /^\s*(-|1\.) /.test(body[i - 1]) ? "\n" : "\n\n") : "") + s, "");
  const tail = notes.map(({ n, bs }) => `[^${n}]: ${md(bs).join(" ").replace(/^\[\^[^\]]+\]\s*/, "")}`).join("\n");
  return { text: `${joined}${tail ? `\n\n${tail}` : ""}\n`, media };
}

/* Excel */
const BUILTIN: Record<number, string> = { 0: "General", 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00", 12: "General", 13: "General", 14: "yyyy-mm-dd", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "yyyy-mm-dd h:mm", 37: "#,##0 ;(#,##0)", 38: "#,##0 ;(#,##0)", 39: "#,##0.00;(#,##0.00)", 40: "#,##0.00;(#,##0.00)", 45: "mm:ss", 46: "[h]:mm:ss", 47: "mm:ss.0", 48: "##0.0E+0", 49: "@" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const general = (v: number) => (Number.isInteger(v) && Math.abs(v) < 1e15 ? String(v) : String(+v.toPrecision(10)));
/** Formats a number the way Excel's number format code would show it, for the codes spreadsheets commonly use. */
export function formatCell(v: number, code: string, date1904 = false): string {
  if (!code || /^general$/i.test(code) || code === "@") return general(v);
  const secs: string[] = []; let cur = "", q = false;
  for (let i = 0; i < code.length; i++) { const ch = code[i]; if (ch === '"') q = !q; if (ch === "\\" && !q) { cur += ch + (code[++i] ?? ""); continue; } if (ch === ";" && !q) { secs.push(cur); cur = ""; } else cur += ch; }
  secs.push(cur);
  let sec = secs[0], sign = "";
  if (v < 0 && secs[1] != null && secs[1] !== "") { sec = secs[1]; v = -v; } else if (v === 0 && secs[2] != null && secs[2] !== "") sec = secs[2]; else if (v < 0) { sign = "-"; v = -v; }
  if (/^general$/i.test(sec.trim())) return sign + general(v);
  // [h], [m] and [s] count elapsed time, so a duration can pass 24 hours.
  const elapsed = (sec.match(/\[(h+|m+|s+)\]/i)?.[1] ?? "")[0]?.toLowerCase();
  sec = sec.replace(/\[(h+|m+|s+)\]/gi, "$1");
  // Literals: quoted text, escaped characters, currency tags. Colours, conditions, padding and fill go.
  const parts: { lit?: string; code?: string }[] = [];
  for (const m of sec.matchAll(/"([^"]*)"|\\(.)|\[\$([^\]-]*)[^\]]*\]|\[[^\]]*\]|_.|\*.|([^"\\[_*]+)/g)) {
    if (m[1] != null) parts.push({ lit: m[1] }); else if (m[2] != null) parts.push({ lit: m[2] }); else if (m[3] != null) parts.push({ lit: m[3] });
    else if (m[0].startsWith("_")) parts.push({ lit: " " }); else if (m[4] != null) parts.push({ code: m[4] });
  }
  const body = parts.map((p) => p.code ?? "").join("");
  if (/[ydhs]|m/i.test(body.replace(/am\/pm|a\/p/gi, "")) && !/[0#?]/.test(body.replace(/\.0+/, ""))) {
    const t = new Date(Math.round((v - (date1904 ? -1462 : v < 60 ? 25568 : 25569)) * 864e5)), h = t.getUTCHours(), ampm = /am\/pm|a\/p/i.test(body);
    const toks: { c?: string; l?: string }[] = parts.flatMap((p): { c?: string; l?: string }[] => (p.code ? [...p.code.matchAll(/yyyy|yy|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|am\/pm|a\/p|\.0+|./gi)].map((x) => ({ c: x[0] })) : [{ l: p.lit }]));
    const kinds = toks.map((x) => x.c?.toLowerCase() ?? "");
    return sign + toks.map((x, i) => {
      if (x.c == null) return x.l;
      const c = kinds[i], before = kinds.slice(0, i).reverse().find((k) => /^[ydhsm]/.test(k)), after = kinds.slice(i + 1).find((k) => /^[ydhsm]/.test(k));
      const minute = /^mm?$/.test(c) && (/^h/.test(before ?? "") || /^s/.test(after ?? ""));
      const p2 = (n: number) => String(n).padStart(2, "0");
      const total = (unit: number, len: number) => String(Math.floor(v * unit + 1e-9)).padStart(len, "0");
      if (elapsed === "h" && /^h+$/.test(c)) return total(24, c.length);
      if (elapsed === "m" && /^m+$/.test(c)) return total(1440, c.length);
      if (elapsed === "s" && /^s+$/.test(c)) return total(86400, c.length);
      switch (minute ? `min${c.length}` : c) {
        case "yyyy": return String(t.getUTCFullYear()); case "yy": return p2(t.getUTCFullYear() % 100);
        case "mmmmm": return MONTHS[t.getUTCMonth()][0]; case "mmmm": return MONTHS[t.getUTCMonth()]; case "mmm": return MONTHS[t.getUTCMonth()].slice(0, 3); case "mm": return p2(t.getUTCMonth() + 1); case "m": return String(t.getUTCMonth() + 1);
        case "min2": return p2(t.getUTCMinutes()); case "min1": return String(t.getUTCMinutes());
        case "dddd": return DAYS[t.getUTCDay()]; case "ddd": return DAYS[t.getUTCDay()].slice(0, 3); case "dd": return p2(t.getUTCDate()); case "d": return String(t.getUTCDate());
        case "hh": return p2(ampm ? h % 12 || 12 : h); case "h": return String(ampm ? h % 12 || 12 : h);
        case "ss": return p2(t.getUTCSeconds()); case "s": return String(t.getUTCSeconds());
        case "am/pm": return h < 12 ? "AM" : "PM"; case "a/p": return h < 12 ? "A" : "P";
        default: return c.startsWith(".0") ? (t.getUTCMilliseconds() / 1000).toFixed(c.length - 1).slice(1) : x.c;
      }
    }).join("");
  }
  const pct = (body.match(/%/g) ?? []).length; v *= 100 ** pct;
  const sci = body.match(/([0#?.,]+)[eE]([+-])([0#]+)/);
  const fixed = sci ? sci[1] : (body.match(/[0#?][0#?,]*(?:\.[0#?]*)?|\.[0#?]+/) ?? [""])[0];
  if (!fixed && !sci) return sign + parts.map((p) => p.lit ?? p.code ?? "").join("").replace(/%/g, "");
  const dec = (fixed.split(".")[1] ?? "").replace(/[^0#?]/g, "").length, group = /[0#?],[0#?]/.test(fixed);
  v /= 1000 ** (fixed.match(/,+$/)?.[0].length ?? 0); // A trailing comma shows thousands.
  let n: string;
  if (sci) { const e = v ? Math.floor(Math.log10(v)) : 0; n = `${(v / 10 ** e).toFixed(dec)}E${e < 0 ? "-" : "+"}${String(Math.abs(e)).padStart(sci[3].length, "0")}`; }
  else {
    n = v.toFixed(dec);
    if (group) { const [a, b] = n.split("."); n = a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b ? `.${b}` : ""); }
    if (!fixed.split(".")[0].includes("0") && /^0(\.|$)/.test(n)) n = n.slice(1);
  }
  // Only the first run of placeholders is replaced; any other code text is kept as written.
  let done = false;
  const pattern = sci ? sci[0] : fixed;
  return sign + parts.map((p) => {
    if (p.lit != null) return p.lit;
    let c = p.code.replace(/%/g, "\u0000");
    if (!done && c.includes(pattern)) { c = c.replace(pattern, n); done = true; }
    return c.replace(/[#?]/g, "").replace(/\u0000/g, "%");
  }).join("").trim();
}

interface XCell { t: string; num: boolean; b?: boolean; fill?: string; align?: string; span?: number }
interface Sheet { name: string; rows: XCell[][]; widths: number[] }
function readXlsx(f: In, z: Zip) {
  const main = mainPart(z, f, "Excel"), wr = rels(z, main), wb = part(z, main), lost = new Set<string>();
  const date1904 = ["1", "true"].includes(all(wb, "workbookPr")[0]?.a.date1904);
  const sstPath = [...wr.values()].find((r) => /\/sharedStrings$/.test(r.type))?.target, stPath = [...wr.values()].find((r) => /\/styles$/.test(r.type))?.target;
  const rich = (x: X) => (kid(x, "t") ? txt(kid(x, "t")) : kids(x, "r").map((r) => txt(kid(r, "t"))).join(""));
  const sst = all(sstPath ? part(z, sstPath) : undefined, "si").map(rich);
  const st = stPath ? part(z, stPath) : undefined, custom = new Map(all(st, "numFmt").map((n) => [+n.a.numFmtId, n.a.formatCode]));
  const fonts = kids(all(st, "fonts")[0], "font").map((x) => !!on(kid(x, "b")));
  const fills = kids(all(st, "fills")[0], "fill").map((x) => { const pf = kid(x, "patternFill"), c = kid(pf, "fgColor")?.a.rgb; return pf?.a.patternType === "solid" && c && /^[0-9a-f]{8}$/i.test(c) && !/ffffff$/i.test(c) ? c.slice(2) : undefined; });
  const xfs = kids(all(st, "cellXfs")[0], "xf").map((x) => ({ fmt: +(x.a.numFmtId ?? 0), b: fonts[+(x.a.fontId ?? 0)], fill: fills[+(x.a.fillId ?? 0)], align: kid(x, "alignment")?.a.horizontal }));
  const col = (ref: string) => { let n = 0; for (const ch of ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? "A") n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  let missing = 0;
  const sheets: Sheet[] = [], hidden: string[] = [];
  for (const s of kids(kid(kid(wb, "workbook"), "sheets"), "sheet")) {
    if (s.a.state === "hidden" || s.a.state === "veryHidden") { hidden.push(s.a.name); continue; }
    const target = wr.get(s.a["r:id"])?.target, x = target && part(z, target), ws = kid(x, "worksheet");
    if (!ws) { if (x) lost.add("chart sheets"); continue; }
    const hideCol = new Set<number>(), width = new Map<number, number>();
    for (const c of kids(kid(ws, "cols"), "col")) for (let i = +c.a.min - 1; i < Math.min(+c.a.max, 16384); i++) { if (on({ n: "", a: { val: c.a.hidden ?? "0" }, c: [] })) hideCol.add(i); if (c.a.width) width.set(i, +c.a.width); }
    const grid: XCell[][] = []; let rowNo = -1;
    for (const r of kids(kid(ws, "sheetData"), "row")) {
      rowNo = r.a.r ? +r.a.r - 1 : rowNo + 1;
      if (["1", "true"].includes(r.a.hidden)) { if (kids(r, "c").length) lost.add("hidden rows and columns, which Excel does not print either"); continue; }
      const row: XCell[] = []; let colNo = -1;
      for (const c of kids(r, "c")) {
        colNo = c.a.r ? col(c.a.r) : colNo + 1;
        if (hideCol.has(colNo) || colNo > 16383) { if (kid(c, "v") || kid(c, "is")) lost.add("hidden rows and columns, which Excel does not print either"); continue; }
        const t = c.a.t, v = txt(kid(c, "v")), xf = xfs[+(c.a.s ?? 0)] ?? { fmt: 0, b: false, fill: undefined, align: undefined };
        let text = "", isNum = false;
        if (t === "s") text = sst[+v] ?? ""; else if (t === "inlineStr") text = rich(kid(c, "is") ?? { n: "", a: {}, c: [] }); else if (t === "str" || t === "e" || t === "d") text = v;
        else if (t === "b") text = v === "1" ? "TRUE" : "FALSE";
        else if (v !== "") { isNum = true; text = formatCell(+v, custom.get(xf.fmt) ?? BUILTIN[xf.fmt] ?? "General", date1904); }
        if (kid(c, "f") && v === "") missing++;
        if (text || xf.fill) row[colNo] = { t: clean(text), num: isNum, b: xf.b, fill: xf.fill, align: xf.align ?? (t === "b" || t === "e" ? "center" : isNum ? "right" : undefined) };
      }
      grid[rowNo] = row;
    }
    for (const m of kids(kid(ws, "mergeCells"), "mergeCell")) {
      const [a, b] = (m.a.ref ?? "").split(":"); if (!a || !b) continue;
      const r0 = +a.replace(/^[A-Z]+/i, "") - 1, c0 = col(a), c1 = col(b);
      if (grid[r0]?.[c0]) grid[r0][c0].span = c1 - c0 + 1;
      if (+b.replace(/^[A-Z]+/i, "") - 1 > r0) lost.add("cells merged across rows, which show their text in the top row");
    }
    if (kid(ws, "drawing")) lost.add("charts and pictures placed on sheets");
    if (kid(ws, "conditionalFormatting")) lost.add("conditional formatting");
    const used = Array.from(grid, (r) => r ?? []);
    const cols = used.flatMap((r) => r.flatMap((c, i) => (c && (c.t || c.fill) ? [i] : [])));
    const rowsUsed = used.flatMap((r, i) => (r.some((c) => c && (c.t || c.fill)) ? [i] : []));
    if (!cols.length) continue;
    const c0 = least(cols), c1 = most(cols), r0 = least(rowsUsed), r1 = most(rowsUsed);
    const keep = Array.from({ length: c1 - c0 + 1 }, (_, i) => c0 + i).filter((i) => !hideCol.has(i));
    sheets.push({ name: s.a.name ?? `Sheet ${sheets.length + 1}`, rows: used.slice(r0, r1 + 1).map((r) => keep.map((i) => r[i])), widths: keep.map((i) => width.get(i) ?? 0) });
  }
  if (hidden.length) lost.add(`hidden sheets (${hidden.join(", ")})`);
  if (missing) lost.add(`${missing} formula result${missing === 1 ? "" : "s"} the file was saved without, so those cells are empty. Open and save it in Excel to fill them in`);
  return { sheets, lost };
}
function readCsv(f: In, bytes: Uint8Array): Sheet {
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
  text = text.replace(/^\ufeff/, "");
  // The separator is the one that splits the first lines into the same number of fields, outside quotes.
  const sample = text.slice(0, 65536).split(/\r?\n/).filter((l) => l.trim()).slice(0, 20).map((l) => l.replace(/"[^"]*"/g, ""));
  const score = (s: string) => { const n = sample.map((l) => l.split(s).length - 1); return n[0] > 0 && n.every((x) => x === n[0]) ? 1000 + n[0] : n[0] ?? 0; };
  const sep = /\.tsv$/i.test(f.name) ? "\t" : [";", ",", "\t", "|"].reduce((a, b) => (score(b) > score(a) ? b : a));
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"' && cell === "") q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  while (rows.length && rows[rows.length - 1].every((c) => !c.trim())) rows.pop();
  const numeric = (s: string) => s.length < 40 && /^[-+(]?[$€£¥]?\s?\d[\d,. ]*%?\)?$/.test(s.trim());
  return { name: stem(f.name), rows: rows.map((r) => r.map((t) => ({ t: clean(t), num: numeric(t), align: numeric(t) ? "right" : undefined }))), widths: [] };
}

async function sheetsPdf(sheets: Sheet[], p: any, ctx: Ctx) {
  const doc = await PDFDocument.create(), [R, B] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);
  const missing = unsupported(R, sheets.flatMap((s) => [s.name, ...s.rows.flatMap((r) => r.map((c) => c?.t ?? ""))]).join(""));
  if (missing.length) throw new Say(`The PDF fonts here cannot show these characters, so no file was made: ${listChars(missing)}`);
  const [A, Bs] = SIZES[p.size] ?? SIZES.a4, M = 36, BASE = 9, marks: { title: string; page: number }[] = [], footers: { page: PDFPage; name: string }[] = [];
  for (let si = 0; si < sheets.length; si++) {
    const s = sheets[si], n = most(s.rows.map((r) => r.length));
    ctx.progress(si / sheets.length, `Setting ${s.name}`);
    // Natural widths: Excel's own where set, widened for numbers that would otherwise show ###, and capped.
    const natural = Array.from({ length: n }, (_, i) => {
      const fit = most(s.rows.map((r) => { const c = r[i]; return c && !c.span ? (c.b ? B : R).widthOfTextAtSize(c.t, BASE) + 6 : 0; }));
      const nums = most(s.rows.map((r) => (r[i]?.num ? R.widthOfTextAtSize(r[i].t, BASE) + 6 : 0)));
      return Math.max(24, nums, s.widths[i] ? Math.min(s.widths[i] * 5.3, 300) : Math.min(fit, 220));
    });
    const sum = natural.reduce((a, b) => a + b, 0), land = p.orient === "landscape" || (p.orient === "auto" && sum > A - 2 * M);
    const [W, H] = land ? [Bs, A] : [A, Bs], avail = W - 2 * M, k = Math.max(0.6, Math.min(1, avail / sum)), size = BASE * k;
    const widths = natural.map((w) => Math.min(w * k, avail));
    // Columns that still do not fit go on following pages, as a spreadsheet prints them.
    const bands: number[][] = []; let band: number[] = [], used = 0;
    widths.forEach((w, i) => { if (band.length && used + w > avail) { bands.push(band); band = []; used = 0; } band.push(i); used += w; });
    if (band.length) bands.push(band);
    const wrap = (t: string, font: PDFFont, w: number) => {
      const out: string[] = []; let cur = "";
      for (const word of t.split(/\s+/).filter(Boolean)) {
        const pieces: string[] = []; let piece = "";
        for (const ch of word) { if (piece && font.widthOfTextAtSize(piece + ch, size) > w) { pieces.push(piece); piece = ""; } piece += ch; }
        pieces.push(piece);
        for (const pc of pieces) { const next = cur ? `${cur} ${pc}` : pc; if (cur && font.widthOfTextAtSize(next, size) > w) { out.push(cur); cur = pc; } else cur = next; }
      }
      return cur ? [...out, cur] : out.length ? out : [""];
    };
    for (const cols of bands) {
      const xs = cols.map((_, i) => M + cols.slice(0, i).reduce((a, c) => a + widths[c], 0)), lead = size * 1.2;
      let page: PDFPage, y = 0, repeating = false;
      const start = (first: boolean) => {
        page = doc.addPage([W, H]); footers.push({ page, name: s.name }); y = H - M;
        if (first && cols === bands[0]) { marks.push({ title: s.name, page: doc.getPageCount() - 1 }); if (sheets.length > 1) { page.drawText(s.name, { x: M, y: y - 11, size: 11, font: B }); y -= 20; } }
        if (!first && p.repeat && s.rows.length > 1 && !repeating) { repeating = true; drawRow(s.rows[0]); repeating = false; }
      };
      function drawRow(r: XCell[], pre?: string[][]) {
        const cells = cols.map((c, i) => {
          const cell = r[c]; if (!cell) return { lines: [] as string[], cell, w: widths[c] };
          let w = widths[c]; for (let k2 = 1; k2 < (cell.span ?? 1) && cols[i + k2] != null; k2++) w += widths[cols[i + k2]];
          return { lines: pre ? pre[i] : wrap(cell.t, cell.b ? B : R, w - 6), cell, w };
        });
        const h = Math.max(1, ...cells.map((c) => c.lines.length)) * lead + 4;
        if (y - h < M + 14 && !repeating && y < H - M - 30) start(false);
        if (h > y - M - 14 && !repeating) {
          // A cell taller than a page continues on the next one, so none of its text falls off the edge.
          const fit = Math.max(1, Math.floor((y - M - 18) / lead));
          drawRow(r, cells.map((c) => c.lines.slice(0, fit)));
          const rest = cells.map((c) => c.lines.slice(fit));
          if (rest.some((l) => l.length)) { start(false); drawRow(r.map((c) => c && { ...c, fill: undefined }), rest); }
          return;
        }
        cells.forEach(({ lines, cell, w }, i) => {
          const x = xs[i];
          if (cell?.fill) page.drawRectangle({ x, y: y - h, width: w, height: h, color: hex(cell.fill) });
          if (p.grid) page.drawRectangle({ x, y: y - h, width: widths[cols[i]], height: h, borderColor: rgb(0.78, 0.78, 0.78), borderWidth: 0.4 });
          lines.forEach((l, li) => {
            const font = cell.b ? B : R, tw = font.widthOfTextAtSize(l, size), ax = cell.align === "right" ? x + w - 3 - tw : cell.align === "center" || cell.align === "centerContinuous" ? x + (w - tw) / 2 : x + 3;
            page.drawText(l, { x: ax, y: y - 2 - size - li * lead, size, font, color: rgb(0.08, 0.08, 0.08) });
          });
        });
        y -= h;
      }
      start(true);
      for (const r of s.rows) drawRow(r);
    }
  }
  return { doc, marks, footers };
}

/* Tools */
const wordFile = async (f: In) => readWord(f, unpack(f, await bytesOf(f), "Word"));
const lostNote = (lost: Set<string>) => (lost.size ? `Not kept: ${[...lost].join("; ")}.` : "");
export const officeTools: Record<string, Tool> = {
  "word-to-pdf": (files, p, ctx) => each(files, ctx, async (f) => {
    ctx.progress(0.05, "Reading the document");
    const d = await wordFile(f), probe = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica), missing = unsupported(probe, textOf(d));
    if (missing.length) throw new Say(`${f.name} uses characters the standard PDF fonts cannot show, so no file was made: ${listChars(missing)}. Lathe can convert documents in Western European languages.`);
    let r = await wordPdf(d, p, ctx, 0);
    if (d.pagesInBody) r = await wordPdf(d, p, ctx, r.count);
    return { name: `${stem(f.name)}.pdf`, type: "application/pdf", bytes: await saved(r.doc), note: [`${r.count} page${r.count === 1 ? "" : "s"}.`, lostNote(d.lost)].filter(Boolean).join(" ") };
  }),
  "word-to-markdown": (files, p, ctx) => each(files, ctx, async (f) => {
    const d = await wordFile(f), { text, media } = wordMarkdown(d, stem(f.name)), lost = new Set([...d.lost].filter((x) => !/^(floating|text box)/.test(x)));
    const note = lostNote(lost);
    if (!media.length) return { name: `${stem(f.name)}.md`, type: "text/markdown", text, note };
    return { ...zipOut(`${stem(f.name)}-markdown.zip`, [{ name: `${stem(f.name)}.md`, bytes: new TextEncoder().encode(text) }, ...media]), note: [`${media.length} picture${media.length === 1 ? "" : "s"} in the media folder.`, note].filter(Boolean).join(" ") };
  }),
  "excel-to-pdf": (files, p, ctx) => each(files, ctx, async (f) => {
    const bytes = await bytesOf(f), csv = /\.(csv|tsv|txt)$/i.test(f.name) || f.type === "text/csv";
    const { sheets, lost } = csv ? { sheets: [readCsv(f, bytes)], lost: new Set<string>() } : readXlsx(f, unpack(f, bytes, "Excel"));
    if (!sheets.length || sheets.every((s) => !s.rows.length)) throw new Say(`${f.name} has no cells with content to print.`);
    const { doc, marks, footers } = await sheetsPdf(sheets.filter((s) => s.rows.length), p, ctx);
    const font = await doc.embedFont(StandardFonts.Helvetica), total = doc.getPageCount();
    footers.forEach(({ page, name }, i) => { const t = `${name}  ·  ${i + 1} of ${total}`; page.drawText(t, { x: (page.getWidth() - font.widthOfTextAtSize(t, 7.5)) / 2, y: 18, size: 7.5, font, color: rgb(0.45, 0.45, 0.45) }); });
    if (marks.length > 1) addOutline(doc, marks);
    return { name: `${stem(f.name)}.pdf`, type: "application/pdf", bytes: await saved(doc), note: [`${sheets.length} sheet${sheets.length === 1 ? "" : "s"} on ${total} page${total === 1 ? "" : "s"}.`, lostNote(lost)].filter(Boolean).join(" ") };
  }),
};

/* Check before sharing */
const escXml = (s: string, attr = false) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(attr ? /"/g : /$^/, "&quot;");
/** Writes back what xml() read. Comments and processing instructions are dropped, which Word does not need. */
export const serialize = (x: X): string => x.c.map((k) => (typeof k === "string" ? escXml(k) : `<${k.n}${Object.entries(k.a).map(([a, v]) => ` ${a}="${escXml(v, true)}"`).join("")}${k.c.length ? `>${serialize(k)}</${k.n}>` : "/>"}`)).join("");
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
/** Removes elements by name at any depth. Unwraps those in `unwrap`, keeping what they hold. Returns how many it touched. */
function prune(x: X, drop: (k: X) => boolean, unwrap = new Set<string>()): number {
  let n = 0; const next: (X | string)[] = [];
  for (const k of x.c) {
    if (typeof k === "string") { next.push(k); continue; }
    if (drop(k)) { n++; continue; }
    n += prune(k, drop, unwrap);
    if (unwrap.has(k.n)) { n++; next.push(...k.c); } else next.push(k);
  }
  x.c = next;
  return n;
}
/** Drops session IDs from every element, which otherwise tie paragraphs to the editing sessions that wrote them. */
const unRsid = (x: X): void => { for (const k of Object.keys(x.a)) if (/^w:rsid/.test(k)) delete x.a[k]; for (const c of x.c) if (typeof c !== "string") unRsid(c); };
const authorsOf = (els: X[]) => [...new Set(els.map((e) => e.a["w:author"]).filter(Boolean))];
const named = (list: string[]) => (list.length ? ` by ${list.slice(0, 4).join(", ")}${list.length > 4 ? ` and ${list.length - 4} more` : ""}` : "");
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const CHANGE_MARKS = new Set(["w:rPrChange", "w:pPrChange", "w:sectPrChange", "w:tblPrChange", "w:trPrChange", "w:tcPrChange", "w:tblGridChange", "w:numberingChange"]);
const COMMENT_MARKS = new Set(["w:commentRangeStart", "w:commentRangeEnd", "w:commentReference"]);
const hiddenRun = (k: X) => k.n === "w:r" && on(path(k, "w:rPr", "w:vanish")) === true;

/** Finds what a Word file would share beyond its visible text, and returns a copy without it. */
export async function docxCheck(f: In, deepImage: (name: string, bytes: Uint8Array) => Promise<{ findings: Finding[]; bytes?: Uint8Array }>) {
  const bytes = await bytesOf(f), z = unpack(f, bytes, "Word"), main = mainPart(z, f, "Word"), findings: Finding[] = [], enc = new TextEncoder();
  const write = (p: string, x: X) => { z[p] = enc.encode(XML_HEAD + serialize(x)); };
  const dropPart = (p: string) => {
    delete z[p];
    const ct = part(z, "[Content_Types].xml");
    if (ct) { prune(ct, (k) => k.n === "Override" && k.a.PartName === `/${p}`); write("[Content_Types].xml", ct); }
    // Every relationship that points at the part goes too, or Word reports the file as damaged.
    for (const r of Object.keys(z).filter((k) => k.endsWith(".rels"))) {
      const x = part(z, r), dir = r.replace(/_rels\/[^/]+\.rels$/, "");
      if (x && prune(x, (k) => k.n === "Relationship" && k.a.TargetMode !== "External" && resolve(dir, k.a.Target ?? "") === p)) write(r, x);
    }
  };

  // Properties
  const core = part(z, "docProps/core.xml");
  if (core) {
    const fields: [string, string][] = [["dc:creator", "author"], ["cp:lastModifiedBy", "last edited by"], ["dc:title", "title"], ["dc:subject", "subject"], ["dc:description", "comments"], ["cp:keywords", "keywords"], ["cp:category", "category"], ["cp:revision", "revision number"]];
    const set = fields.map(([n, l]) => [l, txt(all(core, n)[0]).trim()]).filter(([, v]) => v);
    if (set.length) {
      findings.push({ level: "fixed", what: "Document properties", detail: set.map(([l, v]) => `${l}: ${v}`).join("; ") });
      prune(core, (k) => fields.some(([n]) => n === k.n)); write("docProps/core.xml", core);
    }
  }
  const app = part(z, "docProps/app.xml");
  if (app) {
    const keys = ["Company", "Manager", "Template", "TotalTime", "HyperlinkBase"], set = keys.map((k) => [k, txt(all(app, k)[0]).trim()]).filter(([k, v]) => v && !(k === "TotalTime" && v === "0") && !(k === "Template" && /^Normal\.dotm?$/i.test(v)));
    if (set.length) {
      findings.push({ level: "fixed", what: "Application properties", detail: set.map(([k, v]) => (k === "TotalTime" ? `editing time: ${v} minutes` : `${k.toLowerCase()}: ${v}`)).join("; ") });
      prune(app, (k) => keys.includes(k.n)); write("docProps/app.xml", app);
    }
  }
  if (z["docProps/custom.xml"]) {
    const props = all(part(z, "docProps/custom.xml"), "property").map((p) => `${p.a.name}: ${txt(p).trim()}`);
    findings.push({ level: "fixed", what: "Custom properties", detail: props.slice(0, 6).join("; ") || undefined });
    dropPart("docProps/custom.xml");
  }

  // The body, headers, footers and notes
  const textParts = Object.keys(z).filter((k) => /^word\/(glossary\/)?(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(k) || k === main);
  let ins = 0, del = 0, fmt = 0, hidden = 0, anchors = 0; const changeAuthors = new Set<string>(), hiddenText: string[] = [];
  for (const p of new Set(textParts)) {
    const x = part(z, p); if (!x) continue;
    const insEls = [...all(x, "w:ins"), ...all(x, "w:moveTo")], delEls = [...all(x, "w:del"), ...all(x, "w:moveFrom")];
    for (const a of authorsOf([...insEls, ...delEls])) changeAuthors.add(a);
    ins += insEls.length; del += delEls.length;
    for (const h of all(x, "w:r").filter(hiddenRun)) hiddenText.push(txt(h));
    // Accept every tracked change: deletions go, insertions stay as ordinary text, formatting changes keep their result.
    fmt += prune(x, (k) => CHANGE_MARKS.has(k.n));
    prune(x, (k) => k.n === "w:del" || k.n === "w:moveFrom" || k.n === "w:moveFromRangeStart" || k.n === "w:moveFromRangeEnd" || k.n === "w:moveToRangeStart" || k.n === "w:moveToRangeEnd", new Set(["w:ins", "w:moveTo"]));
    hidden += prune(x, hiddenRun);
    anchors += prune(x, (k) => COMMENT_MARKS.has(k.n));
    unRsid(x);
    write(p, x);
  }
  if (ins || del || fmt) findings.push({ level: "fixed", what: "Tracked changes", detail: `${[ins && plural(ins, "insertion"), del && plural(del, "deletion"), fmt && plural(fmt, "formatting change")].filter(Boolean).join(", ")}${named([...changeAuthors])}. The copy accepts them all, so deleted text is gone and inserted text stays.` });
  const commentParts = Object.keys(z).filter((k) => /^word\/(glossary\/)?(comments|commentsExtended|commentsIds|commentsExtensible|people)\.xml$/.test(k));
  const commentEls = commentParts.filter((k) => /comments\.xml$/.test(k)).flatMap((k) => all(part(z, k), "w:comment"));
  if (commentEls.length || anchors) {
    findings.push({ level: "fixed", what: "Comments", detail: `${plural(commentEls.length, "comment")}${named(authorsOf(commentEls))}.` });
    commentParts.forEach(dropPart);
  }
  if (hidden) findings.push({ level: "fixed", what: "Hidden text", detail: `${plural(hidden, "passage")} formatted as hidden: “${hiddenText.join(" ").replace(/\s+/g, " ").trim().slice(0, 80)}”` });

  // Settings: an attached template's path often names the author's computer account.
  const settings = part(z, "word/settings.xml");
  if (settings) {
    const sRels = rels(z, "word/settings.xml"), tpl = all(settings, "w:attachedTemplate")[0], target = tpl && sRels.get(tpl.a["r:id"])?.target;
    if (tpl) {
      findings.push({ level: "fixed", what: "Template location", detail: target ? `The file records where its template was: ${target}` : "The file records the template it was made from." });
      prune(settings, (k) => k.n === "w:attachedTemplate");
      const rx = part(z, "word/_rels/settings.xml.rels"); if (rx && prune(rx, (k) => k.a.Id === tpl.a["r:id"])) write("word/_rels/settings.xml.rels", rx);
    }
    const rsids = all(settings, "w:rsid").length;
    if (rsids > 1) { findings.push({ level: "fixed", what: "Editing session IDs", detail: `${rsids} IDs that can link this file to other documents edited in the same sessions.` }); prune(settings, (k) => k.n === "w:rsids"); }
    write("word/settings.xml", settings);
  }
  const custom = Object.keys(z).filter((k) => /^customXml\/item\d+\.xml$/.test(k));
  if (custom.length) findings.push({ level: "kept", what: "Custom XML data", detail: `${plural(custom.length, "data part")} used by templates or document management systems. Lathe keeps them, because removing them can break the document.` });

  // Embedded files and pictures
  const embedded = Object.keys(z).filter((k) => /^word\/(glossary\/)?embeddings\//.test(k));
  if (embedded.length) findings.push({ level: "needs", what: "Embedded files", detail: `${embedded.map((k) => k.split("/").pop()).join(", ")}. An embedded spreadsheet or document carries all of its own data, not just what shows on the page. Delete the object in Word, or paste it as a picture.` });
  // A saved preview of the first page, which can show text as it was before tracked changes were accepted.
  const thumbs = Object.keys(z).filter((k) => /^docProps\/thumbnail\.\w+$/i.test(k));
  if (thumbs.length) { findings.push({ level: "fixed", what: "Saved preview picture", detail: "A picture of the first page, saved when the file was last saved." }); thumbs.forEach(dropPart); }
  for (const k of Object.keys(z).filter((k) => /\/media\/[^/]+$/.test(k))) {
    const r = await deepImage(k.split("/").pop(), z[k]);
    for (const x of r.findings) findings.push({ ...x, what: `Picture ${k.split("/").pop()}: ${x.what}` });
    if (r.bytes) z[k] = r.bytes;
  }
  const { zipSync } = await import("fflate");
  return { findings, bytes: zipSync(Object.fromEntries(Object.entries(z).map(([k, v]) => [k, [v, { level: 6 }]]))) as Uint8Array };
}
