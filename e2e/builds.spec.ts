/** /builds/: one live PC, seven to choose from, and a page that still works without 3D or without a script. */
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

type Hook = { holorig?: { view: { settled(): boolean; rig: { isExploded(): boolean; rb: { cpu: { id: string }; case: { id: string } } }; stage: { controls: { getAzimuthalAngle(): number } } } } };
const ready = (page: Page) => page.waitForFunction(() => document.body.dataset.ready === "1" && ((window as unknown as Hook).holorig?.view.settled() ?? true), null, { timeout: 60_000 });
const inView = (page: Page) => page.evaluate(() => { const b = (window as unknown as Hook).holorig!.view.rig.rb; return [b.cpu.id, b.case.id]; });
const IDS = ["budget", "sff-value", "1080p", "sff", "1440p", "4k", "workstation"];

test("choosing a build swaps the PC, its name, price, parts and builder link", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  expect(await inView(page)).toEqual(["amd-ryzen-7-7800x3d", "lian-li-lancool-207"]);
  await page.click("#tab-sff");
  await expect(page.locator(".show-panel:visible")).toHaveCount(1);
  const p = page.locator("#build-sff");
  await expect(p.locator("h2")).toHaveText("Small form factor");
  await expect(p.locator(".cost")).toContainText(/\$[\d,]+\.\d\d|being rechecked/);
  await expect(p.locator(".pt")).toHaveCount(7);
  await expect.poll(() => inView(page)).toEqual(["intel-core-ultra-5-225f", "fractal-design-terra"]);
  await expect(page).toHaveURL(/#sff$/);
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await p.getByRole("link", { name: "Open in builder" }).click();
  await expect(page.locator('.row[data-cat="case"]')).toContainText("Terra");
  await page.goBack(); // the same PC is still chosen
  await expect(page.locator("#tab-sff")).toHaveAttribute("aria-selected", "true");
});

test("fast taps end on the last one chosen, also while the 3D is loading", async ({ page }) => {
  await page.goto("/builds/?low=1");
  for (const id of ["4k", "budget", "workstation"]) await page.click(`#tab-${id}`);
  await ready(page);
  expect((await inView(page))[0]).toBe("amd-ryzen-9-9950x");
  for (const id of ["sff", "1440p", "budget"]) await page.click(`#tab-${id}`);
  await ready(page);
  expect((await inView(page))[0]).toBe("amd-ryzen-5-5600x");
  await expect(page.locator(".show-panel:visible h2")).toHaveText("Budget");
});

test("explode, put together, and find a part in the PC", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  const exploded = () => page.evaluate(() => (window as unknown as Hook).holorig!.view.rig.isExploded());
  await page.click("#show-explode");
  await expect(page.locator("#show-explode")).toHaveText(/Put together/);
  expect(await exploded()).toBe(true);
  await page.click("#tab-4k"); // stays apart, so the next PC can be compared
  expect(await exploded()).toBe(true);
  await page.click("#show-explode");
  expect(await exploded()).toBe(false);
  const gpu = page.locator('#build-4k .pt[data-cat="gpu"]');
  await gpu.click();
  await expect(gpu).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#show-spot")).toContainText("5090");
  await gpu.click();
  await expect(page.locator("#show-spot")).toBeHidden();
});

test("the row works with the arrow keys", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  await page.locator("#tab-1440p").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#tab-4k")).toBeFocused();
  await expect(page.locator(".show-panel:visible h2")).toHaveText("4K gaming");
  await page.keyboard.press("Home");
  await expect(page.locator("#tab-budget")).toHaveAttribute("aria-selected", "true");
});

test("without 3D: the picture of the chosen build, and everything else still works", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto("/builds/");
  await ready(page);
  await expect(page.locator("#show-note")).toContainText("this is a picture");
  await expect(page.locator("#show-explode")).toBeHidden();
  await page.click("#tab-budget");
  const pic = page.locator("#show-pic");
  await expect(pic).toHaveAttribute("src", /\/budget\.jpg/);
  await expect(pic).toHaveAttribute("alt", /Budget/);
  await expect.poll(() => pic.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(page.locator(".show-panel:visible h2")).toHaveText("Budget");
});

test("when the 3D files can't load, the picture stays", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage(); // own page: the failed download is a console error here
  await page.route(/\/assets\/(three|view3d)[^/]*\.js/, (r) => r.abort());
  await page.goto("/builds/");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  await expect(page.locator("#show-note")).toContainText("couldn't load");
  await expect(page.locator("#show-pic")).toHaveCSS("opacity", "1");
  await page.context().close();
});

test("for search engines and without a script: seven links, their text and every build's details", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false }), page = await ctx.newPage();
  await page.goto("/builds/");
  for (const id of IDS) await expect(page.locator(`.builds-list a[href="/builds/${id}/"]`)).toBeVisible();
  await expect(page.locator(".builds-list li span")).toHaveCount(7);
  await expect(page.locator(".show-panel")).toHaveCount(7);
  await expect(page.locator("#show-pick")).toBeHidden();
  await expect(page.locator("#show-pic")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await ctx.close();
});

test("phone: the PC takes under half the screen, a thumb on it can still scroll, nothing sticks out", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await ctx.newPage();
  await page.goto("/builds/?low=1");
  await ready(page);
  const box = (await page.locator("#show-stage").boundingBox())!;
  expect(box.height).toBeLessThan(844 * 0.46);
  await expect(page.locator("#show-canvas canvas").first()).toHaveCSS("touch-action", "pan-y");
  const tab = (await page.locator("#tab-1440p").boundingBox())!;
  expect(tab.x).toBeGreaterThanOrEqual(0);
  expect(tab.x + tab.width).toBeLessThanOrEqual(391);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const angle = () => page.evaluate(() => (window as unknown as Hook).holorig!.view.stage.controls.getAzimuthalAngle());
  const cdp = await ctx.newCDPSession(page), at = (type: string, x: number, y: number) => cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const swipe = async (x0: number, y0: number, dx: number, dy: number) => { await at("touchStart", x0, y0); for (let i = 1; i <= 12; i++) { await at("touchMove", x0 + (dx * i) / 12, y0 + (dy * i) / 12); await page.waitForTimeout(16); } await at("touchEnd", 0, 0); };
  const a = await angle();
  await swipe(100, box.y + 120, 180, 0);
  await expect.poll(async () => Math.abs((await angle()) - a)).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await swipe(200, box.y + 200, 0, -180);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(60);
  await ctx.close();
});

test("old prices disappear from the row and the details", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-01T12:00:00Z"));
  await page.goto("/builds/?low=1");
  await expect(page.locator("#tab-1440p")).toContainText("Price being rechecked");
  await expect(page.locator("main")).not.toContainText("$");
});
