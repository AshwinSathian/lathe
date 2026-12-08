// Scanning with the camera: a fake camera films a page, and Lathe outlines it and takes the photo once it is still.
import { test, expect } from "./fixture";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { a4 } from "./setup";

test.skip(({ browserName }) => browserName !== "chromium", "Only Chromium can play a file as a fake camera.");
// A fake camera that films a page lying on a desk, from a file Chromium plays in a loop.
// A private directory, so no other user can swap the file the browser is told to play.
const cam = join(mkdtempSync(join(tmpdir(), "lathe-cam-")), "page.y4m");
function y4m() {
  const W = 640, H = 480, c = a4(W, H, 0.35, 0.1, 0.05, 0.4), inside = (x: number, y: number) => c.every((p, i) => { const n = c[(i + 1) % 4]; return (n[0] - p[0]) * (y - p[1]) - (n[1] - p[1]) * (x - p[0]) >= 0; });
  const Y = Buffer.alloc(W * H), UV = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) Y[y * W + x] = inside(x, y) ? 225 - Math.round((x / W) * 40) : 60;
  writeFileSync(cam, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...Array.from({ length: 10 }, () => Buffer.concat([Buffer.from("FRAME\n"), Y, UV]))]));
}
y4m();
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${cam}`] } });
test("the camera outlines the page and takes the photo once it is held still", async ({ page }) => {
  await page.goto("/scan-to-pdf");
  await page.getByRole("button", { name: "Scan with camera" }).click();
  const dialog = page.getByRole("dialog", { name: "Scan with camera" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".camcount")).toHaveText("1 page", { timeout: 15_000 });
  // The same page stays in view, so no second photo is taken.
  await page.waitForTimeout(2500);
  await expect(dialog.locator(".camcount")).toHaveText("1 page");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".tray .file")).toHaveCount(1);
  await expect(page.locator(".frame .qh")).toHaveCount(4);
});

test("Escape straight away closes the camera, and no photo is taken afterwards", async ({ page }) => {
  await page.goto("/scan-to-pdf");
  // Counts live camera tracks, so a stream left running after the dialog closes is caught.
  await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); (window as any).__tracks = []; navigator.mediaDevices.getUserMedia = async (c) => { const s = await g(c); (window as any).__tracks.push(...s.getTracks()); return s; }; });
  await page.getByRole("button", { name: "Scan with camera" }).click();
  await expect(page.getByRole("dialog", { name: "Scan with camera" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.camera")).toHaveCount(0);
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => (window as any).__tracks.filter((t: MediaStreamTrack) => t.readyState === "live").length)).toBe(0);
  await expect(page.locator(".tray .file")).toHaveCount(0);
});
