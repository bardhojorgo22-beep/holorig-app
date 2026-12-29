/** Fix bar, step-by-step build, first visit. Phone-size checks set their own viewport. */
import { test, expect, type Page } from "@playwright/test";

type Hook = { holorig: { view: { settled(): boolean; rig: { order(): string[] } } } };
async function open(page: Page, hash: string, tour = false): Promise<void> {
  await page.addInitScript((t) => { if (!t && !sessionStorage.getItem("seeded")) { localStorage.setItem("holorig.tour", "done"); sessionStorage.setItem("seeded", "1"); } }, tour);
  await page.goto(`/builder/?low=1${hash}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
}
async function pick(page: Page, cat: string, text: string): Promise<void> {
  await page.locator(`.row[data-cat=${cat}]`).first().click();
  await page.locator(".picker .search input").fill(text);
  await page.locator(".prow", { hasText: text }).first().click();
}
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) => Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)) * Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));

test("a pick that doesn't fit: explained, fixed in one tap with the pick kept, and undone", async ({ page }) => {
  await open(page, "#preset=1440p");
  await pick(page, "cpu", "Ryzen 7 5700X");
  const bar = page.locator("#fix-bar");
  await expect(bar).toContainText("CPU doesn't fit this motherboard");
  await bar.locator("[data-fix]").click();
  await expect(bar).toContainText("Fixed.");
  await expect(page.locator("#status-pill")).not.toContainText("to fix");
  await expect(page.locator(".row[data-cat=cpu] .name")).toContainText("5700X");
  await bar.locator("[data-undo]").click();
  await expect(page.locator("#status-pill")).toContainText("to fix");
});

test("keep going: the build carries on with the misfit in it", async ({ page }) => {
  await open(page, "#preset=1440p");
  await pick(page, "cpu", "Ryzen 7 5700X");
  await page.locator("#fix-bar [data-keep]").click();
  await expect(page.locator("#fix-bar")).toHaveCount(0);
  await page.locator(".row[data-cat=gpu]").first().click();
  await expect(page.locator(".picker")).toBeVisible();
});

test("watch it get built: parts go in one at a time and the PC ends up whole", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "#preset=1440p");
  await page.click("#watch-build");
  const card = page.locator(".assembly");
  await expect(card).toContainText("Step 1 of 10");
  const parts = () => page.evaluate(() => (window as unknown as Hook).holorig.view.rig.order());
  expect(await parts()).toEqual(["PCCase"]);
  await card.locator("[data-a=next]").click();
  expect(await parts()).toEqual(["PCCase", "PSU"]);
  // the card never sits on the 3D picture
  await expect.poll(async () => overlap((await card.boundingBox())!, (await page.locator("#canvas-host").boundingBox())!)).toBeLessThan(1); // the picture makes room a frame later
  // scrolled down the page, the buttons are still on top and tappable
  await page.evaluate(() => window.scrollTo(0, 600));
  expect(await card.locator("[data-a=next]").evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
  for (let i = 0; i < 8; i++) await card.locator("[data-a=next]").click();
  await expect(card).toContainText("press the button");
  await card.locator("[data-a=close]").click();
  await expect(card).toHaveCount(0);
  expect(await parts()).toHaveLength(8);
});

test("leaving half way puts the whole PC back", async ({ page }) => {
  await open(page, "#preset=1440p");
  await page.click("#watch-build");
  await page.keyboard.press("Escape");
  await expect(page.locator(".assembly")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rig.order())).toHaveLength(8);
});

test("first visit: the introduction can be skipped, stays away, and can be brought back", async ({ page }) => {
  await open(page, "", true);
  await expect(page.locator("#tour")).toContainText("Start here");
  // nothing is blocked while it shows
  await page.locator(".row[data-cat=gpu]").first().click();
  await page.locator(".picker").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#tour [data-t=skip]").click();
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  await expect(page.locator("#tour")).toHaveCount(0);
  await page.locator("#show-tour").click();
  await expect(page.locator("#tour")).toBeVisible();
});

test("home: the still picture gives way to the live PC, which takes itself apart and builds itself", async ({ page }) => {
  await page.goto("/?low=1");
  await expect(page.locator("#hero-skeleton img")).toBeVisible();
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  await expect(page.locator("#hero-skeleton")).toHaveCSS("opacity", "0");
  const parts = () => page.evaluate(() => (window as unknown as Hook).holorig.view.rig.order().length);
  await expect.poll(parts, { timeout: 20_000 }).toBe(1);
  await expect.poll(parts, { timeout: 20_000 }).toBe(8);
});
