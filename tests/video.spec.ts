// Video tools: metadata and sensor tracks are found and left out, cuts land on keyframes, and nothing is re-encoded.
import { test, expect, type Page } from "./fixture";
import { readFileSync } from "node:fs";
import { ALL_FORMATS, BufferSource, Input } from "mediabunny";
import { clock, seconds } from "../src/engine/video";

const fixture = (n: string) => ({ name: n, mimeType: n.endsWith(".mov") ? "video/quicktime" : "video/mp4", buffer: readFileSync(`tests/fixtures/${n}`) });
type O = { name: string; type: string; b64: string; note: string; findings?: { level: string; what: string; detail?: string }[] };

async function run(page: Page, tool: string, files: ReturnType<typeof fixture>[], params: object = {}, fails = false) {
  await page.goto(`/${tool}`);
  await page.locator("#stage input[type=file]").first().setInputFiles(files);
  await expect(page.locator("#stage .tray:not(.intake)")).toBeVisible();
  await page.evaluate((x) => Object.assign((window as any).__lathe.params, x), params);
  await page.locator("#panel > .btn").first().click();
  await expect(page.locator("#panel .results h2, #panel .alert").first()).toBeVisible({ timeout: 60_000 });
  if (fails) return [];
  expect(await page.locator("#panel > .alert").allTextContents()).toEqual([]);
  return page.evaluate(() => (window as any).__lathe.outs.map((o: any) => { let s = ""; for (let i = 0; i < o.bytes.length; i += 32768) s += String.fromCharCode(...o.bytes.subarray(i, i + 32768)); return { name: o.name, type: o.type, note: o.note, findings: o.findings, b64: btoa(s) }; })) as Promise<O[]>;
}
const bytes = (o: O) => Buffer.from(o.b64, "base64");
/** A string anywhere in the file, as text or as UTF-16. */
const holds = (b: Buffer, s: string) => b.includes(Buffer.from(s, "latin1")) || b.includes(Buffer.from(s, "utf16le"));
async function probe(b: Buffer) {
  const input = new Input({ source: new BufferSource(b), formats: ALL_FORMATS });
  return { format: (await input.getFormat()).name, tracks: (await input.getTracks()).map((t) => `${t.type}:${t.codec}`), duration: await input.computeDuration() };
}
const what = (o: O) => o.findings.map((x) => `${x.level}:${x.what}`);

test("a phone video loses its location, model, software and date, and keeps its picture and sound", async ({ page }) => {
  const src = readFileSync("tests/fixtures/phone.mov"), [o] = await run(page, "remove-video-metadata", [fixture("phone.mov")]);
  for (const s of ["51.5007", "iPhone 15 Pro", "17.4.1", "2026-03-14"]) expect(holds(src, s), `fixture holds ${s}`).toBe(true);
  expect(what(o)).toEqual(expect.arrayContaining(["fixed:Where it was recorded", "fixed:Phone or camera", "fixed:Software", "fixed:When it was recorded"]));
  expect(o.findings.find((x) => x.what === "Where it was recorded").detail).toContain("+51.5007");
  expect(o.name).toBe("phone-clean.mov");
  const out = bytes(o);
  for (const s of ["51.5007", "iPhone", "17.4.1", "2026-03-14", "com.apple.quicktime"]) expect(holds(out, s), s).toBe(false);
  const [a, b] = [await probe(src), await probe(out)];
  expect(b.tracks).toEqual(a.tracks); expect(b.duration).toBeCloseTo(a.duration, 1);
  // Copied, not re-encoded: the picture and sound take the same space.
  expect(Math.abs(out.length - src.length) / src.length).toBeLessThan(0.05);
});

test("an Android-style location, a name and a text track of GPS readings are all left out", async ({ page }) => {
  const src = readFileSync("tests/fixtures/drone.mp4"), [o] = await run(page, "remove-video-metadata", [fixture("drone.mp4")]);
  expect(holds(src, "GPS 48.8584")).toBe(true);
  expect(what(o)).toEqual(expect.arrayContaining(["fixed:Where it was recorded", "fixed:Names", "fixed:Sensor data tracks"]));
  const out = bytes(o);
  for (const s of ["48.8584", "Dana Example", "GPS "]) expect(holds(out, s), s).toBe(false);
  expect((await probe(out)).tracks).toEqual(["video:avc", "audio:aac"]);
});

test("a trim plays from exactly the chosen start without re-encoding, and drops the location", async ({ page }) => {
  // The fixture has a keyframe every second, so 2.5 s falls between two.
  const [o] = await run(page, "trim-video", [fixture("phone.mov")], { start: "0:02.5", end: "4.2" });
  expect(o.note).toContain("0:02.5 to 0:04.2");
  const p = await probe(bytes(o));
  expect(p.duration).toBeCloseTo(1.7, 1);
  expect(holds(bytes(o), "51.5007")).toBe(false);
});

test("every time the trim buttons write can be read back", () => {
  // Rounding happens before padding, or 9.96 s would print as 0:010.0.
  for (const t of [0, 9.94, 9.96, 59.97, 61.04, 3599.99]) expect(Math.abs(seconds(clock(t)) - t)).toBeLessThanOrEqual(0.05 + 1e-9);
  expect(clock(9.96)).toBe("0:10.0");
});

test("trim times are checked before anything runs", async ({ page }) => {
  await run(page, "trim-video", [fixture("phone.mov")], { start: "5", end: "3" }, true);
  await expect(page.locator("#panel > .alert")).toHaveText(/end must come after the start/);
  await run(page, "trim-video", [fixture("phone.mov")], { start: "1:xx" }, true);
  await expect(page.locator("#panel > .alert")).toHaveText(/is not a time/);
});

test("the sound comes out as M4A without the picture or the location", async ({ page }) => {
  const [o] = await run(page, "extract-audio", [fixture("phone.mov")]);
  expect(o.name).toBe("phone.m4a"); expect(o.type).toBe("audio/mp4");
  expect((await probe(bytes(o))).tracks).toEqual(["audio:aac"]);
  expect(holds(bytes(o), "51.5007")).toBe(false);
});

test("a MOV moves into MKV unchanged, and WebM says why it cannot hold H.264", async ({ page }) => {
  const [o] = await run(page, "convert-video", [fixture("phone.mov")], { to: "mkv" });
  expect(o.name).toBe("phone.mkv");
  const p = await probe(bytes(o));
  expect(p.format).toMatch(/matroska/i); expect(p.tracks).toEqual(["video:avc", "audio:aac"]);
  await run(page, "convert-video", [fixture("phone.mov")], { to: "webm" }, true);
  await expect(page.locator("#panel > .alert")).toHaveText(/cannot hold avc video or aac audio without re-encoding.*MKV/);
});

test("Start here and End here take the time from the playing video", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "Firefox's test build cannot play H.264.");
  await page.goto("/trim-video");
  await page.locator("#stage input[type=file]").first().setInputFiles([fixture("android.mp4")]);
  const v = page.locator("video.clip");
  await expect(v).toBeVisible();
  await v.evaluate((x: HTMLVideoElement) => new Promise((r) => { x.addEventListener("seeked", r, { once: true }); x.currentTime = 1.5; }));
  await page.getByRole("button", { name: "Start here" }).click();
  await expect(page.locator("#c-start")).toHaveValue("0:01.5");
});
