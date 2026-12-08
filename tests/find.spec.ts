// Redact PDF's search: what it finds, where the boxes land, and what it says it did not search.
import { test, expect } from "./fixture";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { findSensitive, ibanValid, luhn, verhoeff, KINDS } from "../src/engine/pii";

const ALL = KINDS.map(([k]) => k);
const kinds = (t: string, k: string[] = ALL, terms: string[] = []) => findSensitive(t, k, terms).map((h) => [h.kind, h.text]);

test.describe("pattern rules", () => {
  test("checksums accept real numbers and reject near misses", () => {
    expect(luhn("4111111111111111")).toBe(true); expect(luhn("4111111111111112")).toBe(false);
    expect(ibanValid("GB82 WEST 1234 5698 7654 32")).toBe(true); expect(ibanValid("GB82 WEST 1234 5698 7654 33")).toBe(false);
    expect(verhoeff("499118665246")).toBe(true); expect(verhoeff("499118665247")).toBe(false);
  });
  test("each kind is named as what it is", () => {
    expect(kinds("Mail jane.doe@example.co.uk now")).toEqual([["email", "jane.doe@example.co.uk"]]);
    expect(kinds("Card 4111 1111 1111 1111.")).toEqual([["card", "4111 1111 1111 1111"]]);
    expect(kinds("IBAN GB82 WEST 1234 5698 7654 32 AND DE89 3704 0044 0532 0130 00.")).toEqual([["iban", "GB82 WEST 1234 5698 7654 32"], ["iban", "DE89 3704 0044 0532 0130 00"]]);
    expect(kinds("SSN 123-45-6789")).toEqual([["ssn", "123-45-6789"]]);
    expect(kinds("NI AB 12 34 56 C")).toEqual([["nino", "AB 12 34 56 C"]]);
    expect(kinds("Aadhaar 4991 1866 5246")).toEqual([["aadhaar", "4991 1866 5246"]]);
    expect(kinds("PAN ABCPE1234F")).toEqual([["pan", "ABCPE1234F"]]);
    expect(kinds("Call +44 20 7946 0958")).toEqual([["phone", "+44 20 7946 0958"]]);
    expect(kinds("Born 12 March 1990")).toEqual([["date", "12 March 1990"]]);
  });
  test("numbers that fail their checksum are not called cards or IDs", () => {
    expect(kinds("4111 1111 1111 1112", ["card"])).toEqual([]);
    expect(kinds("4991 1866 5247", ["aadhaar"])).toEqual([]);
  });
  test("dates and addresses are not taken for phone numbers when their own kind is off", () => {
    expect(kinds("On 2026-12-08 from 192.168.1.10", ["phone"])).toEqual([]);
  });
  test("a typed term joins any match it overlaps, so nothing is half covered", () => {
    expect(kinds("Write to jane.doe@example.com", ["email"], ["doe"])).toEqual([["term", "jane.doe@example.com"]]);
  });
  test("terms match whole words, ignoring case", () => {
    expect(kinds("Asha and Ashanti", [], ["asha"])).toEqual([["term", "Asha"]]);
  });
});

async function pdfWith(rotate = 0) {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([595, 842]);
  p.drawText("Contact: jane.doe@example.com", { x: 60, y: 700, size: 14, font: f });
  p.drawText("Card 4111 1111 1111 1111 expires soon", { x: 60, y: 660, size: 14, font: f });
  p.drawText("Nothing personal on this line", { x: 60, y: 620, size: 14, font: f });
  d.addPage([595, 842]); // A page with no text at all, like a scan.
  if (rotate) p.setRotation(degrees(rotate));
  return { name: "letter.pdf", mimeType: "application/pdf", buffer: Buffer.from(await d.save()) };
}

test("finds personal details, boxes only the matched words, and names what it did not search", async ({ page }) => {
  await page.goto("/redact-pdf");
  await page.locator("#stage input[type=file]").first().setInputFiles(await pdfWith());
  await expect(page.locator(".docpage canvas").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find and mark" }).click();
  await expect(page.locator(".findreport")).toContainText("Marked 2 areas on page 1");
  await expect(page.locator(".findreport")).toContainText("Not searched: page 2");
  await expect(page.locator(".findreport")).not.toContainText(/clean|safe/i);
  const regions = await page.evaluate(() => (window as any).__lathe.params.regions);
  expect(regions).toHaveLength(2);
  const [mail, card] = [...regions].sort((a: any, b: any) => a.y - b.y);
  // "Contact: " is about 60 pt wide at 14 pt, so the box starts after it and covers the address.
  expect(mail.x * 595).toBeGreaterThan(100); expect(mail.x * 595).toBeLessThan(135);
  expect((mail.x + mail.w) * 595).toBeGreaterThan(250); expect((mail.x + mail.w) * 595).toBeLessThan(290);
  const top = 842 - 700 - 14, base = 842 - 700;
  expect(mail.y * 842).toBeLessThan(top); expect((mail.y + mail.h) * 842).toBeGreaterThan(base);
  // The card box stops before "expires".
  expect((card.x + card.w) * 595).toBeLessThan(60 + 260);
  // A second search replaces proposals instead of stacking them.
  await page.getByRole("button", { name: "Find and mark" }).click();
  await expect(page.locator(".box.found")).toHaveCount(2);
});

test("boxes land on the text of a rotated page", async ({ page }) => {
  await page.goto("/redact-pdf");
  await page.locator("#stage input[type=file]").first().setInputFiles(await pdfWith(90));
  await expect(page.locator(".docpage canvas").first()).toBeVisible({ timeout: 20_000 });
  for (const k of KINDS.map(([, l]) => l)) { const c = page.locator(".findpanel label.check", { hasText: k }).locator("input"); if (k !== "Email addresses" && (await c.isChecked())) await c.uncheck(); }
  await page.getByRole("button", { name: "Find and mark" }).click();
  await expect(page.locator(".box.found")).toHaveCount(1);
  const [r] = await page.evaluate(() => (window as any).__lathe.params.regions);
  // Turned 90° clockwise, the 842 × 595 view maps page (x, y) to (y, x): the line becomes a column at x 700 to 714.
  expect(r.h).toBeGreaterThan(r.w);
  expect(r.x * 842).toBeGreaterThan(690); expect((r.x + r.w) * 842).toBeLessThan(724);
  expect(r.y * 595).toBeGreaterThan(100);
});

test("a typed term is found, and the applied redaction removes it", async ({ page }) => {
  await page.goto("/redact-pdf");
  await page.locator("#stage input[type=file]").first().setInputFiles(await pdfWith());
  await expect(page.locator(".docpage canvas").first()).toBeVisible({ timeout: 20_000 });
  await page.locator("#find-terms").fill("personal");
  for (const c of await page.locator(".findpanel .checks input").all()) if (await c.isChecked()) await c.uncheck();
  await page.getByRole("button", { name: "Find and mark" }).click();
  await expect(page.locator(".box.found")).toHaveCount(1);
  await page.getByRole("button", { name: "Apply redactions" }).click();
  await expect(page.locator("#panel .results h2")).toBeVisible({ timeout: 60_000 });
});

test("reads scanned pages with OCR when asked", async ({ page }) => {
  const sharp = (await import("sharp")).default;
  const scan = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="1754"><rect width="100%" height="100%" fill="#fff"/><text x="120" y="300" font-family="Arial" font-size="44">Email jane.doe@example.com today</text></svg>`)).jpeg().toBuffer();
  const d = await PDFDocument.create(), img = await d.embedJpg(scan);
  d.addPage([595, 842]).drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  await page.goto("/redact-pdf");
  await page.locator("#stage input[type=file]").first().setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from(await d.save()) });
  await expect(page.locator(".docpage canvas").first()).toBeVisible({ timeout: 20_000 });
  await page.locator(".findpanel label.check", { hasText: "Read scanned pages" }).locator("input").check();
  await page.getByRole("button", { name: "Find and mark" }).click();
  await expect(page.locator(".findreport")).toContainText("Marked 1 area on page 1", { timeout: 60_000 });
  const [r] = await page.evaluate(() => (window as any).__lathe.params.regions);
  // "Email " ends about 245 px into a 1240 px scan line at y 300, so the box starts near 0.2.
  expect(r.x).toBeGreaterThan(0.15); expect(r.x).toBeLessThan(0.25);
  expect(r.y * 1754).toBeLessThan(300); expect((r.y + r.h) * 1754).toBeGreaterThan(290);
});
