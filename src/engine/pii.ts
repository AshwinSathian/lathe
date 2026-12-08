// Finds personal data in plain text. Pure functions, so they run the same on a page's text layer, OCR output or a test.

export const KINDS = [
  ["email", "Email addresses", "Email address"],
  ["phone", "Phone numbers", "Phone number"],
  ["card", "Payment card numbers", "Payment card number"],
  ["iban", "IBANs", "IBAN"],
  ["ssn", "US Social Security numbers", "US Social Security number"],
  ["nino", "UK National Insurance numbers", "UK National Insurance number"],
  ["aadhaar", "Aadhaar numbers", "Aadhaar number"],
  ["pan", "Indian PAN numbers", "Indian PAN number"],
  ["ip", "IP addresses", "IP address"],
  ["date", "Dates", "Date"],
] as const;
export type Kind = (typeof KINDS)[number][0] | "term";
export interface Hit { kind: Kind; start: number; end: number; text: string }

const digits = (s: string) => s.replace(/\D/g, "");

export function luhn(num: string) {
  let sum = 0;
  for (let i = 0; i < num.length; i++) { let d = +num[num.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; }
  return num.length > 0 && sum % 10 === 0;
}
export function ibanValid(raw: string) {
  const s = raw.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  let rem = 0;
  for (const ch of s.slice(4) + s.slice(0, 4)) { const v = ch >= "A" ? String(ch.charCodeAt(0) - 55) : ch; for (const d of v) rem = (rem * 10 + +d) % 97; }
  return rem === 1;
}
// Verhoeff, the checksum Aadhaar numbers carry in their last digit.
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export function verhoeff(num: string) {
  let c = 0;
  for (let i = 0; i < num.length; i++) c = VD[c][VP[i % 8][+num[num.length - 1 - i]]];
  return c === 0;
}

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
// Dates and addresses that have the shape of a phone number, when their own category is switched off.
const NOT_PHONE = /^(?:\d{4}[.-]\d{2}[.-]\d{2}|\d{1,2}[.-]\d{1,2}[.-]\d{2,4}|\d{1,3}(?:\.\d{1,3}){3})$/;
type Rule ={ kind: Kind; re: RegExp; ok?: (m: string) => boolean; trim?: (m: string) => string };
// Order is priority: when two matches overlap, the earlier rule keeps the text. Checksummed rules come first.
const RULES: Rule[] = [
  { kind: "email", re: /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi },
  { kind: "iban", re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/g, trim: (m) => { for (let s = m; s.replace(/\s/g, "").length >= 15; s = s.replace(/ ?[A-Z0-9]$/, "")) if (ibanValid(s)) return s; return ""; } },
  { kind: "card", re: /\b\d(?:[ -]?\d){12,18}\b/g, ok: (m) => { const d = digits(m); return d.length >= 13 && d.length <= 19 && luhn(d); } },
  { kind: "aadhaar", re: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g, ok: (m) => verhoeff(digits(m)) },
  { kind: "ssn", re: /\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g },
  { kind: "nino", re: /\b(?![DFIQUV])[A-CEGHJ-PR-TW-Z](?![DFIOQUV])[A-CEGHJ-NPR-TW-Z] ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/g, ok: (m) => !/^(BG|GB|NK|KN|TN|NT|ZZ)/.test(m) },
  { kind: "pan", re: /\b[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]\b/g },
  { kind: "ip", re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { kind: "date", re: new RegExp(`\\b(?:\\d{1,2}[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)? (?:${MONTHS})\\.?,? \\d{4}|(?:${MONTHS})\\.? \\d{1,2}(?:st|nd|rd|th)?,? \\d{4})\\b`, "gi") },
  // Last, so a card or ID number is named as what it is rather than as a phone number.
  { kind: "phone", re: /(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,5}\)[ .-]?)?\d(?:[ .-]?\d){6,14}/g, ok: (m) => { const d = digits(m); return d.length >= 8 && d.length <= (m.trim().startsWith("+") ? 15 : 13) && !/^(\d)\1+$/.test(d) && !NOT_PHONE.test(m.trim()); } },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Splits what a person typed into search terms: one per line or comma. */
export const parseTerms = (raw: string) => [...new Set((raw ?? "").split(/[\n,]/).map((x) => x.trim()).filter((x) => x.length >= 2))];

export function findSensitive(text: string, kinds: Iterable<string>, terms: string[] = []): Hit[] {
  const want = new Set(kinds), found: Hit[] = [];
  for (const t of terms) {
    const edge = (c: string) => (/\w/.test(c) ? "\\b" : "");
    const re = new RegExp(`${edge(t[0])}${escape(t)}${edge(t[t.length - 1])}`, "gi");
    for (const m of text.matchAll(re)) found.push({ kind: "term", start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  for (const r of RULES) {
    if (!want.has(r.kind)) continue;
    const re = new RegExp(r.re.source, r.re.flags);
    for (let m: RegExpExecArray; (m = re.exec(text)); ) {
      const s = r.trim ? r.trim(m[0]) : m[0];
      // A trimmed match gives back the rest of its text, which can start the next match.
      if (r.trim) re.lastIndex = m.index + Math.max(1, s.length);
      if (!s || (r.ok && !r.ok(s))) continue;
      found.push({ kind: r.kind, start: m.index, end: m.index + s.length, text: s });
    }
  }
  // Terms first, then rules in priority order. Overlapping matches join into one, named by the first, so nothing is half covered.
  const kept: Hit[] = [];
  for (const h of found) {
    const k = kept.find((x) => h.start < x.end && x.start < h.end);
    if (!k) { kept.push({ ...h }); continue; }
    k.start = Math.min(k.start, h.start); k.end = Math.max(k.end, h.end); k.text = text.slice(k.start, k.end);
  }
  return kept.sort((a, b) => a.start - b.start);
}

export const labelOf = (k: Kind, one = false) => (k === "term" ? (one ? "Search term" : "Your search terms") : KINDS.find(([id]) => id === k)[one ? 2 : 1]);
