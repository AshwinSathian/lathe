// Ranking for the tool finder. People type what they want done ("make smaller", "join pdf"), a format, or a near miss ("comress").
export type Entry = { id: string; name: string; kind: string; group: string; blurb: string; accepts: string };

// Each word on the left also finds the words on its right.
const SAME: Record<string, string[]> = {
  shrink: ["compress"], reduce: ["compress"], smaller: ["compress"], small: ["compress"], size: ["compress", "resize"], optimize: ["compress", "optimise"], optimise: ["compress", "optimize"],
  join: ["merge"], combine: ["merge"], append: ["merge"], bg: ["background"], cutout: ["background"], transparent: ["background"],
  delete: ["remove"], strip: ["remove"], erase: ["remove"], exif: ["metadata"], gps: ["metadata"], location: ["metadata"],
  picture: ["image"], photo: ["image"], pic: ["image"], jpeg: ["jpg"], iphone: ["heic"], password: ["protect", "unlock"], lock: ["protect"],
  esign: ["sign"], signature: ["sign"], blackout: ["redact"], hide: ["redact", "pixelate", "blur"], censor: ["pixelate", "redact"], text: ["ocr", "text"], scan: ["scan", "ocr"],
  cut: ["trim", "crop", "split"], clip: ["trim"], mp3: ["audio"], sound: ["audio"], rotate: ["rotate", "turn"], flip: ["rotate"], make: [], my: [], a: [], the: [], to: ["to"],
};
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** Edit distance, stopping early once it exceeds one: only single slips are forgiven. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } // swapped letters
    else if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Tools matching every meaningful word of the query, best first. An empty result means nothing matched. */
export function rank(all: Entry[], query: string): Entry[] {
  const q = words(query), asked = q.filter((w) => !(w in SAME && SAME[w].length === 0));
  if (!asked.length) return [];
  const scored = all.map((t) => {
    const name = words(t.name), id = words(t.id), hay = [...name, ...id, ...words(t.blurb), ...words(t.group)];
    let score = 0;
    for (const w of asked) {
      const alts = [w, ...(SAME[w] ?? [])];
      const strong = alts.some((x) => name.some((n) => n.startsWith(x)) || id.includes(x)), weak = alts.some((x) => hay.some((h) => h.startsWith(x)));
      const fuzzy = w.length >= 4 && [...name, ...id].some((n) => near(w, n));
      if (!strong && !weak && !fuzzy) return [t, 0] as const;
      score += strong ? 10 : fuzzy ? 6 : 1;
    }
    const full = query.trim().toLowerCase();
    if (t.name.toLowerCase() === full || t.id.replace(/-/g, " ") === full) score += 100;
    else if (t.name.toLowerCase().startsWith(full)) score += 40;
    return [t, score - t.name.length / 40] as const;
  });
  return scored.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
