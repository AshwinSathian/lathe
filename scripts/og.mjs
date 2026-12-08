// Draws the link preview card for every page into dist: the home page, each tool, the docs and the privacy page.
// A card states what the page is and the promise, with nothing that can go stale. It uses the same icon plates as the site.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
import { tools } from "../src/data/tools.ts";
import { docPages } from "../src/data/docs.ts";
import { GLYPHS } from "../src/data/glyphs.ts";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const wrap = (text, max) => { const lines = [""]; for (const w of text.split(" ")) { if (`${lines.at(-1)} ${w}`.trim().length > max && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); } return lines; };
// The largest size at which the title fits the left column in at most three lines.
const fit = (title) => { for (const size of [92, 80, 68, 58]) { const lines = wrap(title, Math.floor(690 / (size * 0.53))); if (lines.length <= (size > 80 ? 2 : 3)) return { size, lines }; } return { size: 52, lines: wrap(title, 25).slice(0, 3) }; };
const clip = (text, max, n) => { const lines = wrap(text, max); return lines.length <= n ? lines : [...lines.slice(0, n - 1), `${lines[n - 1].replace(/[\s,.;:]*$/, "")}…`]; };
const METAL = { steel: ["#6a88c2", "#172a4d"], brass: ["#d6a650", "#5b3608"] };

const plate = (x, y, s, metal, inner, rotate = 0) => {
  const [a, b] = METAL[metal], id = `${metal}${x}${y}`;
  return `<g transform="rotate(${rotate} ${x + s / 2} ${y + s / 2})"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.26}" fill="url(#${id})" filter="url(#drop)"/>
  <rect x="${x + 1.5}" y="${y + 1.5}" width="${s - 3}" height="${s - 3}" rx="${s * 0.26 - 1.5}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>${inner}</g>`;
};
const glyph = (name, x, y, s) => `<g transform="translate(${x + s * 0.22} ${y + s * 0.22}) scale(${(s * 0.56) / 24})" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[name]}</g>`;
const label = (text, x, y, s) => `<text x="${x + s / 2}" y="${y + s / 2 + s * 0.11}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${s * (text.length > 3 ? 0.25 : 0.3)}" font-weight="800" fill="#fff" letter-spacing="2">${esc(text)}</text>`;
const one = (metal, name, text) => (x, y, s) => plate(x, y, s, metal, text ? label(text, x, y, s) : glyph(name, x, y, s));

function card({ kicker, title, sub, art, accent }) {
  const { size, lines } = fit(title), top = lines.length === 3 ? 262 : 272, subY = top + (lines.length - 1) * (size * 1.02) + 70;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs>
  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#c8d7f0" stroke-opacity=".06"/></pattern>
  <radialGradient id="glow" cx="78%" cy="40%" r="50%"><stop offset="0" stop-color="${accent}" stop-opacity=".34"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
  <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55678a"/><stop offset=".38" stop-color="#eef2f7"/><stop offset=".62" stop-color="#7f92b2"/><stop offset="1" stop-color="#1e3155"/></linearGradient>
  <linearGradient id="collar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".4" stop-color="#f3d48e"/><stop offset="1" stop-color="#5b3608"/></linearGradient>
  <linearGradient id="bm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d6f8f"/><stop offset=".32" stop-color="#f4f7fb"/><stop offset=".6" stop-color="#8496b4"/><stop offset="1" stop-color="#1c2f52"/></linearGradient>
  <filter id="drop" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="22" stdDeviation="26" flood-color="#000" flood-opacity=".55"/></filter>
</defs>
<rect width="1200" height="630" fill="#0b111d"/><rect width="1200" height="630" fill="url(#grid)"/><rect width="1200" height="630" fill="url(#glow)"/>
<rect y="566" width="1200" height="64" fill="url(#band)"/><rect x="250" y="560" width="70" height="70" fill="url(#collar)"/><rect x="980" y="560" width="70" height="70" fill="url(#collar)"/>
<g font-family="Helvetica, Arial, sans-serif">
  <g transform="translate(72 64)"><rect width="52" height="52" rx="12" fill="#12203a"/><path d="M6.5 18h9.75l3.25-4.9h13l3.25 4.9h9.75v16.25h-9.75L32.5 39h-13l-3.25-4.75H6.5z" fill="url(#bm)"/><path d="M19.5 13v26M32.5 13v26" stroke="#c99a45" stroke-width="2.4"/></g>
  <text x="140" y="102" font-size="38" font-weight="700" fill="#eef2f7" letter-spacing="-1">Lathe</text>
  <text x="72" y="${top - size - 16}" font-size="26" font-weight="700" fill="#e2b865" letter-spacing="3">${esc(kicker.toUpperCase())}</text>
  ${lines.map((l, i) => `<text x="68" y="${top + i * size * 1.02}" font-size="${size}" font-weight="800" fill="#ffffff" letter-spacing="${-size * 0.03}">${esc(l)}</text>`).join("")}
  ${clip(sub, 52, 2).map((l, i) => `<text x="72" y="${subY + i * 37}" font-size="27" fill="#a9b6cb">${esc(l)}</text>`).join("")}
</g>
${art}
</svg>`;
}
const PROMISE = "Runs in your browser. Your file is never uploaded.";
const draw = async (file, spec) => { mkdirSync(dirname(file), { recursive: true }); await sharp(Buffer.from(card(spec))).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(file); };
const right = (fn) => fn(818, 150, 300);

const jobs = [];
for (const t of tools) {
  const metal = t.kind === "pdf" ? "brass" : "steel", to = t.run === "convert-image" ? t.id.split("-to-")[1].toUpperCase() : "";
  jobs.push(draw(`dist/og/${t.id}.png`, { kicker: `${t.kind === "pdf" ? "PDF" : "Images"} / ${t.group}`, title: t.name, sub: PROMISE, accent: metal === "brass" ? "#c99a45" : "#3d62e0", art: right(one(metal, t.group.toLowerCase(), to)) }));
}
for (const d of docPages) jobs.push(draw(`dist/og/docs/${d.slug}.png`, { kicker: `Docs / ${d.section}`, title: d.title.replace(/^Lathe /, ""), sub: d.description, accent: "#3d62e0", art: right(one(d.section === "Trust and privacy" ? "brass" : "steel", d.section === "Trust and privacy" ? "shield" : d.section === "For developers" ? "code" : "docs")) }));
jobs.push(draw("dist/og/docs.png", { kicker: "Documentation", title: "Guides, privacy and every limit", sub: "How to use Lathe, how it keeps your files on your device, and where its limits are.", accent: "#3d62e0", art: right(one("steel", "docs")) }));
jobs.push(draw("dist/og/privacy.png", { kicker: "Privacy", title: "Your files never leave your device", sub: "No upload endpoint, no analytics, no cookies. Every tool runs in your browser tab.", accent: "#c99a45", art: right(one("brass", "shield")) }));
const fan = plate(800, 104, 170, "steel", glyph("convert", 800, 104, 170), -6) + plate(992, 160, 170, "brass", glyph("security", 992, 160, 170), 5) + plate(880, 318, 170, "steel", glyph("ai", 880, 318, 170), -2);
jobs.push(draw("dist/og.png", { kicker: `${tools.length} free tools`, title: "Image, PDF and video tools that never upload", sub: "Convert, compress, edit, scan and clean files on your own device. No account.", accent: "#3d62e0", art: fan }));
await Promise.all(jobs);
console.log(`Drew ${jobs.length} social cards.`);
