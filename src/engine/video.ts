// Video and audio without re-encoding: every tool here copies the compressed packets into a new container, so quality
// is unchanged, it works in every browser, and a long video takes seconds rather than minutes.
import { Say, eachFile as each, stem, type Ctx, type Finding, type In, type Out, type Run } from "./core";

const mb = () => import("mediabunny");
type MB = Awaited<ReturnType<typeof mb>>;

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const clock = (s: number) => { const t = Math.round(s * 10) / 10, m = Math.floor(t / 60), r = t - m * 60; return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1)}`; };
/** Reads 75, 1:15, 1:15.5 or 0:01:15 as seconds. Blank is null. */
export function seconds(v: unknown): number | null {
  const t = String(v ?? "").trim(); if (!t) return null;
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) throw new Say(`“${t}” is not a time. Write it as seconds, such as 75, or minutes and seconds, such as 1:15.`);
  return t.split(":").reduce((a, p) => a * 60 + +p, 0);
}

async function open(f: In) {
  const m = await mb(), input = new m.Input({ source: new m.BlobSource(f.blob), formats: m.ALL_FORMATS });
  try { await input.getFormat(); } catch { throw new Say(`${f.name} is not a video Lathe can read. It reads MP4, MOV, MKV and WebM.`); }
  return { m, input };
}
/** The container a file came in, so a cleaned or trimmed copy keeps it. */
async function sameFormat(m: MB, input: InstanceType<MB["Input"]>) {
  const name = (await input.getFormat()).name.toLowerCase();
  if (name.includes("quicktime")) return { format: new m.MovOutputFormat(), ext: "mov", type: "video/quicktime" };
  if (name.includes("webm")) return { format: new m.WebMOutputFormat(), ext: "webm", type: "video/webm" };
  if (name.includes("matroska")) return { format: new m.MkvOutputFormat(), ext: "mkv", type: "video/x-matroska" };
  return { format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), ext: "mp4", type: "video/mp4" };
}

/**
 * Copies packets from input to a new container. Nothing is re-encoded: a stream the container cannot hold is reported,
 * not converted. Metadata is always left out: the writer cannot reproduce QuickTime's keyed tags, so keeping some would
 * be a partial copy that looks complete.
 */
async function copy(m: MB, input: InstanceType<MB["Input"]>, format: InstanceType<MB["Mp4OutputFormat"]> | any, ctx: Ctx, o: { trim?: { start?: number; end?: number }; video?: boolean; label: string }) {
  const output = new m.Output({ format, target: new m.BufferTarget() });
  const conversion = await m.Conversion.init({
    input, output, showWarnings: false,
    copy: { mode: "forced", boundaryPolicy: "expand" },
    ...(o.trim ? { trim: o.trim } : {}),
    ...(o.video === false ? { video: { discard: true } } : {}),
    // A new file's creation time would say when it was cleaned, so none is written.
    tags: { creationTime: null },
  });
  const lost = conversion.discardedTracks.filter((d) => d.reason !== "discarded_by_user");
  if (!conversion.utilizedTracks.length || (lost.length && !conversion.isValid)) throw new Say(lost.length ? `This container cannot hold ${lost.map((d) => `${d.track.codec ?? "unknown"} ${d.track.type}`).join(" or ")} without re-encoding, which Lathe does not do. MKV holds almost any codec.` : "There is nothing to copy in this file.");
  conversion.onProgress = (p) => ctx.progress(p, o.label);
  await conversion.execute();
  return { bytes: new Uint8Array(output.target.buffer), dropped: lost };
}

/* What a video says about where, when and on what it was recorded. */

// Matched against the key without its vendor prefix, so "quicktime" in Apple's keys cannot match "time".
const KEYS: [RegExp, string][] = [
  [/location|©xyz|xyz$|gps|loci/i, "Where it was recorded"],
  [/author|artist|©aut|©ART|owner|copyright|cprt/i, "Names"],
  [/make|model|©mak|©mod|manufacturer|device|camera/i, "Phone or camera"],
  [/software|©swr|encoder|©too|version/i, "Software"],
  [/date|©day|\btime\b|creation_?time/i, "When it was recorded"],
];
const bare = (k: string) => k.replace(/^com\.(apple\.quicktime|android)\./i, "");
/** Telemetry and sensor tracks that cameras add beside the picture and sound, by their codec or handler tag. */
const DATA_TRACKS: [string, string][] = [["gpmd", "GoPro telemetry, which includes GPS"], ["mebx", "Apple timed metadata, such as location and orientation over time"], ["camm", "Camera motion data"], ["djmd", "DJI flight data, which includes GPS"], ["tx3g", "A text track, which drones use for position and height"]];

async function videoFindings(f: In, m: MB, input: InstanceType<MB["Input"]>): Promise<Finding[]> {
  const out: Finding[] = [], tags = await input.getMetadataTags().catch(() => ({}) as Record<string, any>), raw: Record<string, unknown> = (tags as any).raw ?? {};
  const named: Record<string, string[]> = {};
  const add = (label: string, v: string) => (named[label] ??= []).includes(v) || named[label].push(v);
  // The 3GPP location box that MP4 writers use is binary: longitude, latitude and altitude as 16.16 fixed point after a name.
  const loci = raw.loci;
  if (loci instanceof Uint8Array && loci.length > 18) {
    const d = new DataView(loci.buffer, loci.byteOffset, loci.byteLength); let i = 6; while (i < loci.length && loci[i]) i++; i += 2;
    if (i + 8 <= loci.length) add("Where it was recorded", `${(d.getInt32(i + 4) / 65536).toFixed(4)}, ${(d.getInt32(i) / 65536).toFixed(4)}`);
  }
  for (const [k, v] of Object.entries(raw)) {
    const val = typeof v === "string" ? v : v instanceof Date ? v.toISOString().slice(0, 16).replace("T", " ") : typeof v === "number" ? String(v) : "";
    const hit = KEYS.find(([re]) => re.test(bare(k))); if (hit && val.trim()) add(hit[1], val.trim().slice(0, 80));
  }
  for (const [k, label] of [["artist", "Names"], ["title", "Title and comments"], ["comment", "Title and comments"], ["description", "Title and comments"]] as const) if (typeof (tags as any)[k] === "string" && (tags as any)[k].trim()) add(label, (tags as any)[k].trim().slice(0, 80));
  if ((tags as any).date instanceof Date) add("When it was recorded", (tags as any).date.toISOString().slice(0, 16).replace("T", " "));
  // The container's header and index sit at one end of the file. Location strings that the reader does not surface,
  // such as Android's, are found there by their ISO 6709 shape.
  // Only the two ends are read, so a video of several gigabytes is never loaded whole.
  const span = 8 << 20, size = f.blob.size, part = async (a: number, z: number) => new TextDecoder("latin1").decode(new Uint8Array(await f.blob.slice(a, z).arrayBuffer()));
  const ends = (await part(0, Math.min(span, size))) + (size > span ? await part(Math.max(span, size - span), size) : "");
  const iso = ends.match(/[+-]\d{1,2}\.\d{3,}[+-]\d{1,3}\.\d{3,}/);
  if (iso && !named["Where it was recorded"]) add("Where it was recorded", iso[0]);
  if (named["Where it was recorded"]) out.push({ level: "fixed", what: "Where it was recorded", detail: `${named["Where it was recorded"].join("; ")}. That is usually close enough to find a home.` });
  for (const label of ["Phone or camera", "Names", "When it was recorded", "Software", "Title and comments"]) if (named[label]) out.push({ level: "fixed", what: label, detail: named[label].join("; ") });
  // Track tags are looked for only inside the movie header, not in compressed picture data where four letters can occur by chance.
  const moovAt = ends.indexOf("moov"), moovLen = moovAt >= 4 ? ((ends.charCodeAt(moovAt - 4) << 24) | (ends.charCodeAt(moovAt - 3) << 16) | (ends.charCodeAt(moovAt - 2) << 8) | ends.charCodeAt(moovAt - 1)) >>> 0 : 0;
  const header = moovLen > 8 ? ends.slice(moovAt - 4, moovAt - 4 + moovLen) : "";
  const data = DATA_TRACKS.filter(([tag]) => header.includes(tag));
  if (data.length) out.push({ level: "fixed", what: "Sensor data tracks", detail: `${data.map(([, d]) => d).join(". ")}. The copy keeps only picture and sound.` });
  if ((tags as any).images?.length) out.push({ level: "fixed", what: "Cover pictures", detail: plural((tags as any).images.length, "picture") });
  const other = Object.keys(raw).filter((k) => !KEYS.some(([re]) => re.test(bare(k)))).length;
  if (!out.length && other) out.push({ level: "fixed", what: "Other metadata", detail: plural(other, "field") });
  return out;
}

const NOT_CHECKED = "What the video shows or says, such as faces, number plates, screens or voices.";
export const videoTools: Record<string, Run> = {
  "remove-video-metadata": (files, _p, ctx) => each(files, ctx, async (f): Promise<Out> => {
    ctx.progress(0.02, `Reading ${f.name}`);
    const { m, input } = await open(f), findings = await videoFindings(f, m, input), { format, ext, type } = await sameFormat(m, input);
    const { bytes, dropped } = await copy(m, input, format, ctx, { label: `Copying ${f.name}` });
    if (dropped.length) findings.push({ level: "needs", what: "Streams left out", detail: `${dropped.map((d) => `${d.track.type} (${d.track.codec ?? "unknown codec"})`).join(", ")} could not be copied into the new file.` });
    const note = findings.some((x) => x.level === "fixed") ? `Removed ${plural(findings.filter((x) => x.level === "fixed").length, "thing")}. Picture and sound are copied unchanged.` : "Lathe found no metadata to remove. Picture and sound are copied unchanged.";
    return { name: `${stem(f.name)}-clean.${ext}`, type, bytes, findings, unchecked: NOT_CHECKED, note };
  }),

  "trim-video": async ([f], p, ctx) => {
    const start = seconds(p.start) ?? 0, end = seconds(p.end);
    if (end != null && end <= start) throw new Say("The end must come after the start.");
    const { m, input } = await open(f), total = await input.computeDuration(), { format, ext, type } = await sameFormat(m, input);
    if (start >= total) throw new Say(`The video is ${clock(total)} long, so it cannot start at ${clock(start)}.`);
    // The frames back to the keyframe before the start are copied too, marked to be skipped, so playback begins exactly at the start.
    const { bytes } = await copy(m, input, format, ctx, { trim: { start, ...(end != null ? { end: Math.min(end, total) } : {}) }, label: "Cutting" });
    const to = Math.min(end ?? total, total);
    return [{ name: `${stem(f.name)}-${clock(start).replace(/[:.]/g, "-")}.${ext}`, type, bytes, note: `${clock(start)} to ${clock(to)}, ${clock(to - start)} long. Nothing was re-encoded.` }];
  },

  "extract-audio": (files, _p, ctx) => each(files, ctx, async (f): Promise<Out> => {
    const { m, input } = await open(f), [a] = await input.getAudioTracks();
    if (!a) throw new Say(`${f.name} has no sound.`);
    const c = a.codec ?? "";
    const [format, ext, type] = c === "aac" ? [new m.Mp4OutputFormat({ fastStart: "in-memory" }), "m4a", "audio/mp4"] : c === "mp3" ? [new m.Mp3OutputFormat(), "mp3", "audio/mpeg"] : c === "opus" || c === "vorbis" ? [new m.OggOutputFormat(), "ogg", "audio/ogg"] : c === "flac" ? [new m.FlacOutputFormat(), "flac", "audio/flac"] : c.startsWith("pcm") ? [new m.WavOutputFormat(), "wav", "audio/wav"] : [new m.MkvOutputFormat(), "mka", "audio/x-matroska"];
    const { bytes } = await copy(m, input, format, ctx, { video: false, label: "Copying the sound" });
    return { name: `${stem(f.name)}.${ext}`, type, bytes, note: `${c.toUpperCase() || "Audio"} copied as it was, with no loss.` };
  }),

  "convert-video": (files, p, ctx) => each(files, ctx, async (f): Promise<Out> => {
    const { m, input } = await open(f);
    const [format, ext, type] = p.to === "mov" ? [new m.MovOutputFormat(), "mov", "video/quicktime"] : p.to === "mkv" ? [new m.MkvOutputFormat(), "mkv", "video/x-matroska"] : p.to === "webm" ? [new m.WebMOutputFormat(), "webm", "video/webm"] : [new m.Mp4OutputFormat({ fastStart: "in-memory" }), "mp4", "video/mp4"];
    const { bytes, dropped } = await copy(m, input, format, ctx, { label: `Copying ${f.name}` });
    return { name: `${stem(f.name)}.${ext}`, type, bytes, note: `Copied into ${ext.toUpperCase()} without re-encoding.${dropped.length ? ` Left out: ${dropped.map((d) => `${d.track.type} (${d.track.codec ?? "unknown"})`).join(", ")}, which ${ext.toUpperCase()} cannot hold.` : ""}` };
  }),
};
