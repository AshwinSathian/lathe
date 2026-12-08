// Phone photos of pages into a straight, clean PDF. The geometry is plain TypeScript, so the camera view and the engine share it.
import { Say, stem, type Run } from "./core";

export type Pt = [number, number];
/** Corners in order: top left, top right, bottom right, bottom left. Coordinates are shares of the image's width and height. */
export type Quad = [Pt, Pt, Pt, Pt];

/* Finding the page */

/** Luminance at a size small enough to search quickly. */
export function smallGray(src: { data: Uint8ClampedArray; width: number; height: number }, max = 256) {
  const k = Math.min(1, max / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), g = new Float32Array(w * h);
  // Box average over each source block, so fine texture such as text does not alias into false edges.
  const sx = src.width / w, sy = src.height / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx)), y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let yy = y0; yy < y1; yy += Math.max(1, (y1 - y0) >> 2)) for (let xx = x0; xx < x1; xx += Math.max(1, (x1 - x0) >> 2)) { const i = (yy * src.width + xx) * 4; s += 0.299 * src.data[i] + 0.587 * src.data[i + 1] + 0.114 * src.data[i + 2]; n++; }
    g[y * w + x] = s / n;
  }
  return { g, w, h };
}

function otsu(g: Float32Array) {
  const hist = new Float64Array(256);
  for (const v of g) hist[Math.min(255, Math.max(0, v | 0))]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wB = 0, sumB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = g.length - wB; if (!wF) break;
    sumB += i * hist[i]; const mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; t = i; }
  }
  return t;
}
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts: Pt[]) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo: Pt[] = [], hi: Pt[] = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
const area = (q: Pt[]) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

/** The four hull points that enclose the most area: the page's corners, even when a corner is rounded or slightly cut. */
function biggestQuad(h: Pt[]): Pt[] {
  const step = Math.ceil(h.length / 90), p = h.filter((_, i) => i % step === 0), n = p.length;
  if (n < 4) return null;
  let best = -1, out: Pt[] = null;
  const tri = (a: Pt, b: Pt, c: Pt) => Math.abs(cross(a, b, c)) / 2;
  for (let i = 0; i < n; i++) for (let k = i + 2; k < n; k++) {
    let bj = -1, aj = -1, bl = -1, al = -1;
    for (let j = i + 1; j < k; j++) { const t = tri(p[i], p[j], p[k]); if (t > aj) { aj = t; bj = j; } }
    for (let l = k + 1; l < n + i; l++) { const t = tri(p[k], p[l % n], p[i]); if (t > al) { al = t; bl = l % n; } }
    if (bj < 0 || bl < 0) continue;
    if (aj + al > best) { best = aj + al; out = [p[i], p[bj], p[k], p[bl]]; }
  }
  return out;
}
/** Puts four points in reading order: top left, top right, bottom right, bottom left. */
export function order(q: Pt[]): Quad {
  const c: Pt = [q.reduce((a, p) => a + p[0], 0) / 4, q.reduce((a, p) => a + p[1], 0) / 4];
  const s = [...q].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  // Sorted by angle from the centre, the top-left corner is the one with the smallest x + y.
  const start = s.reduce((bi, p, i) => (p[0] + p[1] < s[bi][0] + s[bi][1] ? i : bi), 0);
  return [0, 1, 2, 3].map((i) => s[(start + i) % 4]) as Quad;
}

/**
 * Finds a page in a photo: the largest bright region, its outline, and the four corners that enclose most of it.
 * Returns null when nothing page-like stands out, so the caller can fall back to the whole photo.
 */
export function detectPage(src: { data: Uint8ClampedArray; width: number; height: number }): Quad | null {
  const { g, w, h } = smallGray(src, 200);
  // A light blur, so specks and text inside the page do not split it into pieces.
  const b = new Float32Array(g.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += g[Y * w + X]; n++; } } b[y * w + x] = s / n; }
  const t = otsu(b), mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = b[i] > t ? 1 : 0;
  // The largest bright region, by flood fill.
  const label = new Int32Array(w * h), stack: number[] = []; let bestId = 0, bestSize = 0, id = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || label[i]) continue;
    id++; let size = 0; stack.push(i); label[i] = id;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0; size++;
      for (const k of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (k >= 0 && mask[k] && !label[k]) { label[k] = id; stack.push(k); }
    }
    if (size > bestSize) { bestSize = size; bestId = id; }
  }
  if (bestSize < w * h * 0.12 || bestSize > w * h * 0.985) return null;
  const edge: Pt[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (label[i] !== bestId) continue;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || label[i - 1] !== bestId || label[i + 1] !== bestId || label[i - w] !== bestId || label[i + w] !== bestId) edge.push([x + 0.5, y + 0.5]);
  }
  const q = biggestQuad(hull(edge));
  if (!q) return null;
  const quadArea = area(q), hullArea = area(hull(edge));
  // A region that is far from four-sided, such as a round plate or a hand, is not a page.
  if (quadArea < 0.8 * Math.min(hullArea, bestSize) || quadArea < w * h * 0.12) return null;
  return refine(src, order(q.map(([x, y]) => [Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h))] as Pt)));
}

/**
 * Sharpens a rough quad against a finer image: along each side, finds the strongest edge across it at many points,
 * fits a straight line through them while ignoring strays such as a thumb or a shadow, and meets the lines at the corners.
 */
export function refine(src: { data: Uint8ClampedArray; width: number; height: number }, q: Quad): Quad {
  const { g, w, h } = smallGray(src, 1000);
  const at = (x: number, y: number) => { const X = Math.min(w - 2, Math.max(0, x)), Y = Math.min(h - 2, Math.max(0, y)), x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, i = y0 * w + x0; return (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy; };
  const P = q.map(([x, y]) => [x * w, y * h]), R = Math.max(4, 0.025 * Math.max(w, h)), lines: { c: number[]; d: number[] }[] = [];
  for (let e = 0; e < 4; e++) {
    const a = P[e], b = P[(e + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [-d[1], d[0]];
    let pts: number[][] = [];
    for (let k = 0; k < 48; k++) {
      const t = 0.08 + (0.84 * k) / 47, bx = a[0] + d[0] * t * len, by = a[1] + d[1] * t * len; let best = 10, bs = NaN;
      for (let s = -R; s <= R; s += 0.5) { const x = bx + n[0] * s, y = by + n[1] * s, m = Math.abs(at(x + n[0], y + n[1]) - at(x - n[0], y - n[1])); if (m > best) { best = m; bs = s; } }
      if (!isNaN(bs)) pts.push([bx + n[0] * bs, by + n[1] * bs]);
    }
    // Fit, drop the points far from the line, fit again.
    const fit = (ps: number[][]) => {
      const cx = ps.reduce((s, p) => s + p[0], 0) / ps.length, cy = ps.reduce((s, p) => s + p[1], 0) / ps.length; let xx = 0, xy = 0, yy = 0;
      for (const [x, y] of ps) { xx += (x - cx) ** 2; xy += (x - cx) * (y - cy); yy += (y - cy) ** 2; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy); return { c: [cx, cy], d: [Math.cos(th), Math.sin(th)] };
    };
    if (pts.length < 12) { lines.push({ c: a, d }); continue; }
    let L = fit(pts);
    for (let pass = 0; pass < 2; pass++) {
      const dist = pts.map(([x, y]) => Math.abs((x - L.c[0]) * -L.d[1] + (y - L.c[1]) * L.d[0])), med = [...dist].sort((x, y) => x - y)[dist.length >> 1];
      const kept = pts.filter((_, i) => dist[i] <= Math.max(1, 2.5 * med)); if (kept.length < 12) break; pts = kept; L = fit(pts);
    }
    lines.push(L);
  }
  const out = [0, 1, 2, 3].map((e) => {
    const A = lines[(e + 3) % 4], B = lines[e], den = A.d[0] * B.d[1] - A.d[1] * B.d[0];
    if (Math.abs(den) < 0.2) return P[e];
    const t = ((B.c[0] - A.c[0]) * B.d[1] - (B.c[1] - A.c[1]) * B.d[0]) / den, x = A.c[0] + A.d[0] * t, y = A.c[1] + A.d[1] * t;
    // A corner that moves far from where the rough outline put it came from a bad fit, so the rough one stays.
    return Math.hypot(x - P[e][0], y - P[e][1]) > 2 * R ? P[e] : [x, y];
  });
  return out.map(([x, y]) => [Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h))]) as Quad;
}
export const WHOLE: Quad = [[0, 0], [1, 0], [1, 1], [0, 1]];

/* Straightening */

/**
 * The page's true width over height, from where its corners appear. Uses the camera's focal length, recovered from the
 * quad itself (Zhang and He, 2007), so a page photographed at a slant is not squashed. Falls back to edge lengths.
 */
export function aspectOf(q: Quad, W: number, H: number) {
  const [tl, tr, br, bl] = q.map(([x, y]) => [x * W - W / 2, y * H - H / 2, 1]);
  const len = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const fallback = (len(tl, tr) + len(bl, br)) / (len(tl, bl) + len(tr, br));
  const cr = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // m1 top left, m2 top right, m3 bottom left, m4 bottom right, as the method names them.
  const m1 = tl, m2 = tr, m3 = bl, m4 = br;
  const k2 = dot(cr(m1, m4), m3) / dot(cr(m2, m4), m3), k3 = dot(cr(m1, m4), m2) / dot(cr(m3, m4), m2);
  const n2 = m2.map((v, i) => k2 * v - m1[i]), n3 = m3.map((v, i) => k3 * v - m1[i]);
  // With a pair of sides parallel in the photo, the focal length cannot be recovered from the corners, so a phone's
  // usual one is assumed: a 26 mm equivalent lens, about three quarters of the photo's long side.
  const angle = (a: number[], b: number[], c: number[], d: number[]) => Math.abs(Math.atan2((b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]), (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])));
  const parallel = Math.min(angle(tl, tr, bl, br), angle(tl, bl, tr, br)) < 0.03;
  let f2 = parallel ? NaN : -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]);
  // A focal length far outside what phone cameras use means the corners are unreliable.
  const f = Math.sqrt(f2) / Math.max(W, H);
  if (!(f > 0.4 && f < 3)) f2 = (0.75 * Math.max(W, H)) ** 2;
  const r = Math.sqrt((n2[0] ** 2 + n2[1] ** 2) / f2 + n2[2] ** 2) / Math.sqrt((n3[0] ** 2 + n3[1] ** 2) / f2 + n3[2] ** 2);
  return isFinite(r) && r > 0.2 && r < 5 ? r : fallback;
}

/** Solves for the projective map that sends the unit square's corners to the quad. */
function squareToQuad(q: number[][]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}

/**
 * Maps the quad in the source onto a W × H rectangle, sampling bilinearly. `inset` trims a share of each side, so a
 * corner placed a hair outside the paper does not leave a dark sliver of desk along the edge.
 */
export function warp(src: ImageData, q: Quad, W: number, H: number, inset = 0) {
  const m = squareToQuad(q.map(([x, y]) => [x * src.width, y * src.height])), out = new ImageData(W, H), s = src.data, d = out.data, sw = src.width, sh = src.height;
  for (let y = 0; y < H; y++) {
    const v = inset + ((y + 0.5) / H) * (1 - 2 * inset);
    for (let x = 0; x < W; x++) {
      const u = inset + ((x + 0.5) / W) * (1 - 2 * inset), z = m[6] * u + m[7] * v + 1, X = (m[0] * u + m[1] * v + m[2]) / z - 0.5, Y = (m[3] * u + m[4] * v + m[5]) / z - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(X))), y0 = Math.max(0, Math.min(sh - 1, Math.floor(Y))), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), fx = Math.min(1, Math.max(0, X - x0)), fy = Math.min(1, Math.max(0, Y - y0));
      const a = (y0 * sw + x0) * 4, b = (y0 * sw + x1) * 4, c = (y1 * sw + x0) * 4, e = (y1 * sw + x1) * 4, o = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) d[o + k] = (s[a + k] * (1 - fx) + s[b + k] * fx) * (1 - fy) + (s[c + k] * (1 - fx) + s[e + k] * fx) * fy;
      d[o + 3] = 255;
    }
  }
  return out;
}

/** Turns an image a quarter turn clockwise, n times. */
export function turn(img: ImageData, n: number) {
  n = ((n % 4) + 4) % 4; if (!n) return img;
  const W = img.width, H = img.height, sw = n % 2 ? H : W, sh = n % 2 ? W : H, out = new ImageData(sw, sh), s = new Uint32Array(img.data.buffer), d = new Uint32Array(out.data.buffer);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [X, Y] = n === 1 ? [H - 1 - y, x] : n === 2 ? [W - 1 - x, H - 1 - y] : [y, W - 1 - x]; d[Y * sw + X] = s[y * W + x]; }
  return out;
}

/* Cleaning up */

/**
 * The paper's own brightness at every point: the brightest values nearby, smoothed. Dividing by it evens out shadows
 * and a lamp's falloff, so the paper becomes white and ink keeps its colour.
 */
function paperLight(img: ImageData) {
  const k = 16, w = Math.max(1, Math.ceil(img.width / k)), h = Math.max(1, Math.ceil(img.height / k)), bg = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // The 90th percentile of each block's brightness, so a block of mostly text still finds its paper.
    const vals: number[] = [], rgb: number[][] = [];
    for (let yy = y * k; yy < Math.min(img.height, y * k + k); yy += 2) for (let xx = x * k; xx < Math.min(img.width, x * k + k); xx += 2) { const i = (yy * img.width + xx) * 4; vals.push(img.data[i] + img.data[i + 1] + img.data[i + 2]); rgb.push([img.data[i], img.data[i + 1], img.data[i + 2]]); }
    const idx = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])[Math.floor(vals.length * 0.9)]?.[1] ?? 0;
    for (let c = 0; c < 3; c++) bg[(y * w + x) * 3 + c] = rgb[idx]?.[c] ?? 255;
  }
  // Grow the paper into dark blocks, such as a photo on the page or a heading, then smooth it.
  for (let pass = 0; pass < 2; pass++) {
    const next = bg.slice();
    // The brightest neighbour as a whole colour, so coloured ink cannot raise one channel of the paper on its own.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = -1, at = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))) * 3, v = bg[j] + bg[j + 1] + bg[j + 2]; if (v > m) { m = v; at = j; } }
      for (let c = 0; c < 3; c++) next[(y * w + x) * 3 + c] = bg[at + c];
    }
    bg.set(next);
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = bg.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
      let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += bg[(Y * w + X) * 3 + c]; n++; } }
      next[(y * w + x) * 3 + c] = s / n;
    }
    bg.set(next);
  }
  return { bg, w, h, k };
}

/** Evens out the lighting and makes the paper white. Colour stays, unless `gray`. */
export function flatten(img: ImageData, gray = false) {
  const { bg, w, h, k } = paperLight(img), out = new ImageData(img.width, img.height), s = img.data, d = out.data;
  for (let y = 0; y < img.height; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) / k - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < img.width; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) / k - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0, i = (y * img.width + x) * 4;
      const v: number[] = [];
      for (let c = 0; c < 3; c++) {
        const p = (yy: number, xx: number) => bg[(yy * w + xx) * 3 + c], L = (p(y0, x0) * (1 - tx) + p(y0, x1) * tx) * (1 - ty) + (p(y1, x0) * (1 - tx) + p(y1, x1) * tx) * ty;
        // Divide by the paper, then pull the near-white up to white and deepen the ink a little.
        const r = Math.min(1, s[i + c] / Math.max(24, L)), t = r > 0.92 ? 1 : Math.pow(r / 0.92, 1.25);
        v.push(255 * t);
      }
      if (gray) { const l = 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]; d[i] = d[i + 1] = d[i + 2] = l; } else { d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; }
      d[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Black and white, with a threshold that follows the page (Sauvola): each pixel is compared with the brightness and
 * contrast around it, so faint pencil and dark shadows both come out right. Returns 1 for white, packed by row.
 */
export function bilevel(img: ImageData) {
  const W = img.width, H = img.height, n = W * H, l = new Float64Array(n);
  for (let i = 0; i < n; i++) l[i] = 0.299 * img.data[i * 4] + 0.587 * img.data[i * 4 + 1] + 0.114 * img.data[i * 4 + 2];
  const S = new Float64Array((W + 1) * (H + 1)), Q = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let rs = 0, rq = 0; for (let x = 0; x < W; x++) { const v = l[y * W + x]; rs += v; rq += v * v; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + rs; Q[(y + 1) * (W + 1) + x + 1] = Q[y * (W + 1) + x + 1] + rq; } }
  const r = Math.max(8, Math.round(Math.max(W, H) / 60)), rowBytes = Math.ceil(W / 8), bits = new Uint8Array(rowBytes * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), cnt = (x1 - x0) * (y1 - y0);
      const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
      const sq = Q[y1 * (W + 1) + x1] - Q[y0 * (W + 1) + x1] - Q[y1 * (W + 1) + x0] + Q[y0 * (W + 1) + x0];
      const mean = sum / cnt, sd = Math.sqrt(Math.max(0, sq / cnt - mean * mean)), t = mean * (1 + 0.2 * (sd / 128 - 1));
      if (l[y * W + x] > t) bits[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return { bits, rowBytes };
}
/** The bilevel image as pixels, for previews. */
export function bitsToImage(b: { bits: Uint8Array; rowBytes: number }, W: number, H: number) {
  const out = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = b.bits[y * b.rowBytes + (x >> 3)] & (0x80 >> (x & 7)) ? 255 : 0, i = (y * W + x) * 4; out.data[i] = out.data[i + 1] = out.data[i + 2] = v; out.data[i + 3] = 255; }
  return out;
}

export const PAGE: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };
/** Snaps a measured aspect to a paper size when it is within a few percent, which absorbs small corner errors. */
export function snapAspect(r: number) {
  for (const [w, h] of Object.values(PAGE)) for (const a of [w / h, h / w]) if (Math.abs(r / a - 1) < 0.04) return a;
  return r;
}

/** Whether a cleaned page has colour worth keeping, such as a stamp, a highlighter or a coloured heading. */
function colourful(img: ImageData) {
  let n = 0, seen = 0;
  for (let i = 0; i < img.data.length; i += 4 * 7) { const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2]; seen++; if (Math.max(r, g, b) - Math.min(r, g, b) > 60) n++; }
  // A stamp or a signature in blue ink covers well under 1% of a page, so a few hundredths of a percent count.
  return n / seen > 0.0003;
}

/* The tool */

export const scanTools: Record<string, Run> = {
  "scan-to-pdf": async (files, p, ctx) => {
    const { PDFDocument, PDFName, StandardFonts, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } = await import("pdf-lib");
    const { load, encode } = await import("./codecs");
    const { textLayer, listChars, saved } = await import("./pdf");
    const d = await PDFDocument.create(), font = p.ocr ? await d.embedFont(StandardFonts.Helvetica) : null, lost = new Set<string>();
    let words = 0, guessed = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i], at = (k: number, m: string) => ctx.progress((i + k) / files.length, `${m} page ${i + 1} of ${files.length}`);
      at(0, "Straightening");
      const img = await load(f, { ...ctx, preview: false });
      let q: Quad = p.corners?.[f.id];
      if (!q) { q = detectPage(img); if (!q) { q = WHOLE; guessed++; } }
      // The page's size in pixels: its longer measured side, kept below about 400 dpi on A4 so memory and file size stay sensible.
      const P = q.map(([x, y]) => [x * img.width, y * img.height]), len = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const aspect = snapAspect(aspectOf(q, img.width, img.height)), tall = Math.max(len(P[0], P[3]), len(P[1], P[2])), wide = Math.max(len(P[0], P[1]), len(P[3], P[2]));
      let H = Math.max(tall, wide / aspect), W = H * aspect; const k = Math.min(1, 4600 / Math.max(W, H)); W = Math.max(16, Math.round(W * k)); H = Math.max(16, Math.round(H * k));
      if (!(W >= 16 && H >= 16)) throw new Say(`The corners on ${f.name} enclose no page. Drag them apart, or use the whole photo.`);
      let page = turn(warp(img, q, W, H, q.every(([x, y], j) => x === WHOLE[j][0] && y === WHOLE[j][1]) ? 0 : 0.006), p.turns?.[f.id] ?? 0);
      at(0.3, "Cleaning");
      const mode = p.mode === "auto" ? (colourful(flatten(page)) ? "color" : "bw") : p.mode;
      const clean = mode === "photo" ? page : flatten(page, mode !== "color");
      page = null;
      // The page size: a paper size when chosen or when the shape matches one, else the long side of A4.
      const r = clean.width / clean.height, land = r > 1, paper = PAGE[p.size] ?? Object.values(PAGE).find(([a, b]) => Math.abs(a / b - Math.min(r, 1 / r)) < 0.005);
      const [pw, ph] = paper ? (land ? [paper[1], paper[0]] : paper) : land ? [841.89, 841.89 / r] : [841.89 * r, 841.89];
      const s = Math.min(pw / clean.width, ph / clean.height), dw = clean.width * s, dh = clean.height * s, dx = (pw - dw) / 2, dy = (ph - dh) / 2;
      const pg = d.addPage([pw, ph]);
      if (mode === "bw") {
        const { bits } = bilevel(clean), ref = d.context.register(d.context.flateStream(bits, { Type: "XObject", Subtype: "Image", Width: clean.width, Height: clean.height, ColorSpace: "DeviceGray", BitsPerComponent: 1 }));
        const name = pg.node.newXObject("Scan", ref);
        pg.pushOperators(pushGraphicsState(), concatTransformationMatrix(dw, 0, 0, dh, dx, dy), drawObject(name), popGraphicsState());
      } else pg.drawImage(await d.embedJpg(await encode(clean, "jpeg", mode === "photo" ? 88 : 80)), { x: dx, y: dy, width: dw, height: dh });
      if (font) {
        at(0.6, "Reading");
        const bm = await createImageBitmap(clean);
        const res = await ctx.main<{ words: { text: string; x0: number; y0: number; x1: number; y1: number }[] }>("ocr", { bitmap: bm, lang: p.lang }, [bm]);
        words += textLayer(pg, font, res.words, { x: dx, y: dy, w: dw, h: dh, px: clean.width, py: clean.height }, lost);
      }
    }
    if (!d.getPageCount()) throw new Say("Add a photo of a page first.");
    const notes = [`${d.getPageCount()} page${d.getPageCount() === 1 ? "" : "s"}.`];
    if (font) notes.push(`${words.toLocaleString()} searchable words.${lost.size ? ` These characters are visible but not searchable: ${listChars([...lost])}` : ""}`);
    if (guessed) notes.push(`Lathe could not find the page's edges in ${guessed === files.length ? (guessed === 1 ? "the photo" : "any photo") : `${guessed} photos`}, so ${guessed === 1 ? "it was" : "they were"} used whole. Drag the corners to fix this.`);
    return [{ name: files.length === 1 ? `${stem(files[0].name)}-scan.pdf` : "scan.pdf", type: "application/pdf", bytes: await saved(d), note: notes.join(" ") }];
  },
};
