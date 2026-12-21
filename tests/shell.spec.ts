// Lathe is an application window: the action stays in view, panes scroll instead of the page,
// an open file follows the person between tools, and the search text stays crawlable underneath.
import { test, expect, type Page } from "./fixture";

const F = (n: string) => `tests/fixtures/${n}`;
const SIZES = [{ width: 1440, height: 900 }, { width: 1100, height: 800 }, { width: 390, height: 844 }];
const load = async (page: Page, id: string, files: string[]) => {
  await page.goto(`/${id}`);
  await page.locator("#stage input[type=file]").first().setInputFiles(files.map(F));
  await expect(page.locator("#stage .tray:not(.intake)")).toBeVisible();
};

for (const size of SIZES) {
  test(`run button stays in view with a file loaded at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    for (const [id, files] of [["merge-pdf", ["a.pdf", "b.pdf"]], ["adjust-image", ["photo.jpg"]]] as const) {
      await load(page, id, [...files]);
      await expect(page.locator("#panel > .btn").first()).toBeInViewport();
      const [h, vh] = await page.evaluate(() => [document.querySelector(".window").getBoundingClientRect().height, innerHeight]);
      expect(Math.abs(h - vh), id).toBeLessThanOrEqual(1);
    }
  });
  test(`the home page shows tools in the first screen at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.locator("main a.tile").first()).toBeInViewport();
    await expect(page.locator("#home-input")).toBeAttached();
  });
}

test("the sidebar is visible on a small laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/merge-pdf");
  await expect(page.locator("#rail")).toBeVisible();
});

test("on a phone the tool switcher is modal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/merge-pdf");
  await page.locator(".railbtn").click();
  await expect(page.locator("dialog.palette")).toBeVisible();
  const box = await page.locator("dialog.palette").boundingBox();
  expect(box.height).toBeGreaterThan(600);
  // Everything behind a modal dialog is inert.
  expect(await page.evaluate(() => { const b = document.querySelector<HTMLElement>("#rail a, .bar a"); b.focus(); return document.activeElement === b; })).toBe(false);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.palette")).toBeHidden();
});

test("no sideways scroll at 200% text on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/merge-pdf", "/docs"]) {
    await page.goto(path);
    await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("a loaded file follows to the next tool", async ({ page }) => {
  await load(page, "adjust-image", ["photo.jpg"]);
  await page.locator("#rail a", { hasText: "Crop image" }).click();
  await expect(page).toHaveURL(/\/crop-image$/);
  await expect(page.locator(".tray .fname").first()).toContainText("photo.jpg");
});

test("a file the next tool cannot open is named, not lost silently", async ({ page }) => {
  await load(page, "adjust-image", ["photo.jpg"]);
  // Through the finder, so its Enter key is shown to carry files the same way a click does.
  await page.keyboard.press("ControlOrMeta+k");
  await page.locator("dialog.palette input").fill("merge pdf");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/merge-pdf$/);
  await expect(page.locator("#panel .notice:not([hidden]), #panel .alert").first()).toContainText("photo.jpg");
});

test("a modified click opens a new tab and leaves the file where it is", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "New-tab clicks are reliable to observe in Chromium");
  await load(page, "adjust-image", ["photo.jpg"]);
  const opened = context.waitForEvent("page");
  await page.locator("#rail a", { hasText: "Crop image" }).click({ modifiers: [process.platform === "darwin" ? "Meta" : "Control"] });
  await opened;
  await expect(page).toHaveURL(/\/adjust-image$/);
  await expect(page.locator(".tray .fname").first()).toContainText("photo.jpg");
});

test("tool pages keep their crawlable text", async ({ request }) => {
  const html = await (await request.get("/merge-pdf")).text();
  for (const s of ["<h1", "How to use Merge PDF", "Are my files uploaded?", "application/ld+json", 'href="/split-pdf"']) expect(html).toContain(s);
});

test("the palette forgives typos and says when nothing matches", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-palette]").first().click();
  const input = page.locator("dialog.palette input");
  for (const [q, name] of [["comress", "Compress"], ["join pdf", "Merge PDF"], ["bg remove", "Remove background"], ["make smaller", "Compress"], ["signatur", "Sign PDF"], ["mrege", "Merge PDF"]]) {
    await input.fill(q);
    await expect(page.locator("dialog [role=option]").first(), q).toContainText(name);
  }
  await input.fill("zzzzqq");
  await expect(page.locator("dialog .none")).toBeVisible();
});

// The service worker fetches the list on its own, where a page route cannot reach it.
test.describe(() => { test.use({ serviceWorkers: "block" }); test("the palette offers a retry when the tool list cannot load", async ({ page }) => {
  let fail = true;
  await page.route("**/tools.json", (r) => (fail ? r.abort() : r.fallback()));
  await page.goto("/merge-pdf");
  await page.locator("[data-palette]").first().click();
  const retry = page.getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible();
  fail = false;
  await retry.click();
  await expect(page.locator("dialog [role=option]").first()).toBeVisible();
});
test("Enter typed before the tool list arrives opens what was typed", async ({ page }) => {
  await page.route("**/tools.json", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.fallback(); });
  await page.goto("/adjust-image");
  await page.keyboard.press("ControlOrMeta+k");
  await page.locator("dialog.palette input").fill("merge pdf");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/merge-pdf$/);
}); });

test("only the shortcut hint changes on Windows", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "platform", { get: () => "Win32" }));
  await page.goto("/");
  await expect(page.locator("[data-palette] kbd").first()).toHaveText("Ctrl K");
  await expect(page.locator("dialog.palette .pal-foot kbd").first()).toHaveText("↑");
});

test("a finished result can be saved, shared and copied where the browser can", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The stubbed APIs are Chromium's");
  await page.addInitScript(() => {
    const w = window as any; w.__saved = []; w.__shared = [];
    w.showSaveFilePicker = async (o: any) => ({ createWritable: async () => ({ write: async (b: Blob) => w.__saved.push([o.suggestedName, b.size]), close: async () => {} }) });
    Object.defineProperty(navigator, "canShare", { value: (d: any) => !!d?.files?.length });
    Object.defineProperty(navigator, "share", { value: async (d: any) => { w.__shared.push(d.files[0].name); } });
  });
  await load(page, "compress-image", ["photo.jpg"]);
  await page.locator("#panel > .btn").first().click();
  await expect(page.locator("#panel .results a[download]").first()).toHaveText("Download");
  await page.getByRole("button", { name: "Save as…" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__saved.length)).toBe(1);
  await page.getByRole("button", { name: "Share" }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__shared[0])).toMatch(/\.jpg$/);
});

test("with no save or share support a result offers only the download", async ({ page }) => {
  await page.addInitScript(() => { delete (window as any).showSaveFilePicker; Object.defineProperty(navigator, "canShare", { value: undefined }); });
  await load(page, "compress-image", ["photo.jpg"]);
  await page.locator("#panel > .btn").first().click();
  await expect(page.locator("#panel .results a[download]").first()).toHaveText("Download");
  await expect(page.getByRole("button", { name: "Save as…" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0);
});

test("files can be put in order before merging", async ({ page }) => {
  await load(page, "merge-pdf", ["a.pdf", "b.pdf"]);
  await expect(page.locator(".tray .fname")).toHaveText(["a.pdf", "b.pdf"]);
  await page.getByRole("button", { name: "Move a.pdf later" }).click();
  await expect(page.locator(".tray .fname")).toHaveText(["b.pdf", "a.pdf"]);
  expect(await page.evaluate(() => (window as any).__lathe.files.map((f: any) => f.name))).toEqual(["b.pdf", "a.pdf"]);
});
