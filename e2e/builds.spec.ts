/** /builds/: one live PC, seven to choose from, and a page that still works without 3D or without a script. */
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";

type Hook = { holorig?: { view: { settled(): boolean; rig: { isExploded(): boolean; rb: { cpu: { id: string }; case: { id: string } } }; stage: { controls: { getAzimuthalAngle(): number } } } } };
const ready = (page: Page) => page.waitForFunction(() => document.body.dataset.ready === "1" && ((window as unknown as Hook).holorig?.view.settled() ?? true), null, { timeout: 60_000 });
/** The blend to this build is over and nothing is left lying over the PC. */
const shows = async (page: Page, id: string) => { await expect(page.locator("#show-stage")).toHaveAttribute("data-shows", id); await expect(page.locator("#show-ghost")).toBeHidden(); };
const inView = (page: Page) => page.evaluate(() => { const b = (window as unknown as Hook).holorig!.view.rig.rb; return [b.cpu.id, b.case.id]; });
const IDS = ["budget", "sff-value", "1080p", "sff", "1440p", "4k", "workstation"];

test("choosing a build swaps the PC, its name, price, parts and builder link", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  await expect(page.locator("#show-canvas canvas")).toHaveCount(1);
  expect(await inView(page)).toEqual(["amd-ryzen-7-7800x3d", "lian-li-lancool-207"]);
  await page.click("#tab-sff");
  await expect(page.locator(".show-panel:visible")).toHaveCount(1); // the old words are gone once they have faded
  const p = page.locator("#build-sff");
  await expect(p.locator("h2")).toHaveText("Small form factor");
  await expect(p.locator(".cost")).toContainText(/\$[\d,]+\.\d\d|No current price/);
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
  await shows(page, "workstation");
  expect((await inView(page))[0]).toBe("amd-ryzen-9-9950x");
  for (const id of ["sff", "1440p", "budget"]) await page.click(`#tab-${id}`);
  await shows(page, "budget");
  expect((await inView(page))[0]).toBe("amd-ryzen-5-5600x");
  await expect(page.locator(".show-panel:visible")).toHaveCount(1);
  await expect(page.locator(".show-panel:visible h2")).toHaveText("Budget");
});

test("a swap keeps the angle you turned it to, and steps back from a part", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  const cam = () => page.evaluate(() => { const c = (window as unknown as { holorig: { view: { stage: { controls: { getAzimuthalAngle(): number; getPolarAngle(): number; getDistance(): number } } } } }).holorig.view.stage.controls; return [c.getAzimuthalAngle(), c.getPolarAngle(), c.getDistance()]; });
  const box = (await page.locator("#show-stage").boundingBox())!;
  await page.mouse.move(box.x + 500, box.y + 250);
  await page.mouse.down();
  await page.mouse.move(box.x + 700, box.y + 300, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  // it glides to a stop: compare it with three pictures later, not with a moment later, when a slow computer hasn't drawn anything new
  const pictures = () => page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); });
  let was = await cam();
  await expect.poll(async () => { await pictures(); const now = await cam(), d = Math.abs(now[0] - was[0]); was = now; return d; }, { intervals: [200] }).toBeLessThan(0.0005);
  await page.click("#tab-sff");
  await shows(page, "sff");
  const after = await cam();
  for (const i of [0, 1, 2]) expect(after[i]).toBeCloseTo(was[i], 2);
  await page.click('#build-sff .pt[data-cat="gpu"]');
  await expect.poll(async () => (await cam())[2]).toBeLessThan(was[2] - 5);
  await page.click("#tab-4k");
  await shows(page, "4k");
  const back = await cam();
  expect(back[0]).toBeCloseTo(was[0], 1);
  expect(back[2]).toBeCloseTo(was[2], 0);
  await expect(page.locator("#show-spot")).toBeHidden();
});

test("less motion asked for: nothing flies, the last picture fades into the next PC", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/builds/?low=1");
  await ready(page);
  await page.click("#tab-4k"); // the first swap prepares some things
  await shows(page, "4k");
  const seen = await page.evaluate(async () => {
    const ghost = document.querySelector<HTMLCanvasElement>("#show-ghost")!, rig = (window as unknown as Hook).holorig!.view.rig;
    const log: { on: boolean; o: number; cpu: string }[] = [];
    document.querySelector<HTMLElement>("#tab-budget")!.click();
    const t0 = performance.now();
    while (performance.now() - t0 < 5000) {
      log.push({ on: !ghost.hidden, o: Number(getComputedStyle(ghost).opacity), cpu: rig.rb.cpu.id });
      if (document.querySelector<HTMLElement>("#show-stage")!.dataset.shows === "budget") break;
      await new Promise((r) => requestAnimationFrame(r));
    }
    // the copy really holds a picture, not an empty canvas
    const px = ghost.getContext("2d")!.getImageData(0, 0, ghost.width, ghost.height).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 400) sum += px[i] + px[i + 1] + px[i + 2];
    return { log, lit: sum / (px.length / 400) };
  });
  const cover = seen.log.filter((x) => x.on);
  expect(seen.lit).toBeGreaterThan(30);
  expect(cover[0].o).toBeGreaterThan(0.9); // covered before the new PC can be seen
  expect(seen.log.filter((x) => !x.on && x.cpu === "amd-ryzen-5-5600x").length).toBeLessThanOrEqual(1);
  for (let i = 1; i < cover.length; i++) expect(cover[i].o).toBeLessThanOrEqual(cover[i - 1].o + 0.001); // never jumps back
  expect(cover.some((x) => x.o > 0.1 && x.o < 0.9)).toBe(true);
});

/** Everything about the PC that the show moves, read while it runs. */
type Vec = { x: number; y: number; z: number };
type Inside = { holorig: { view: { settled(): boolean; stage: { pcRoot: { position: Vec; children: unknown[] } }; rig: { powered: boolean; parts: Map<string, { pop: { visible: boolean; scale: Vec; position: Vec; rotation: Vec } }> } } } };

test("the show: parts land in the order of a real build, the case changes size smoothly, everything ends in its seat", async ({ page }) => {
  test.slow(); // six changes of PC
  await page.goto("/builds/?low=1");
  await ready(page);
  const things = () => page.evaluate(() => (window as unknown as Inside).holorig.view.stage.pcRoot.children.length);
  const before = await things();
  await page.click("#tab-4k"); // the same size of case, also with a cooler of its own
  await shows(page, "4k");
  const run = await page.evaluate(async () => {
    const { rig, stage } = (window as unknown as Inside).holorig.view, seen: Record<string, number> = {}, floor: number[] = [];
    let empty = 0, n = 0;
    // 20 pictures a second by this page's clock, so every part of the show is seen however slowly this computer draws
    const clock = performance.now.bind(performance);
    let at = clock();
    performance.now = () => at;
    document.querySelector<HTMLElement>("#tab-sff-value")!.click();
    const t0 = performance.now();
    while (document.querySelector<HTMLElement>("#show-stage")!.dataset.shows !== "sff-value" && performance.now() - t0 < 15000) {
      await new Promise((r) => requestAnimationFrame(r));
      at += 50;
      n++;
      for (const [k, p] of rig.parts) if (k !== "PCCase" && p.pop.visible && !(k in seen)) seen[k] = n;
      if (!rig.parts.get("PCCase")!.pop.visible) empty++;
      floor.push(stage.pcRoot.position.y);
    }
    performance.now = clock;
    return { order: Object.entries(seen).sort((a, b) => a[1] - b[1]).map((x) => x[0]), empty, floor, powered: rig.powered };
  });
  expect(run.order).toEqual(["Motherboard", "CPU", "CPUCooler", "RAM", "Storage", "GPU", "PSU"]);
  expect(run.empty).toBe(0);
  for (let i = 1; i < run.floor.length; i++) expect(run.floor[i]).toBeLessThanOrEqual(run.floor[i - 1] + 1e-6); // a smaller case: down to it, no jump back
  expect(new Set(run.floor.map((y) => y.toFixed(3))).size).toBeGreaterThan(4);
  expect(run.powered).toBe(false); // the fans only start now
  await expect.poll(() => page.evaluate(() => (window as unknown as Inside).holorig.view.rig.powered)).toBe(true);
  const seats = await page.evaluate(() => [...(window as unknown as Inside).holorig.view.rig.parts].map(([k, { pop }]) => [k, pop.visible, pop.scale.x, pop.position.x, pop.position.z, pop.rotation.y]));
  for (const s of seats) expect(s.slice(1)).toEqual([true, 1, 0, 0, 0]);
  for (const id of ["workstation", "sff", "budget"]) { await page.click(`#tab-${id}`); await shows(page, id); }
  expect(await things()).toBe(before); // nothing of the old PCs is left behind
});

test("tapping through quickly: the words stay readable and end at full strength", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  const faint = await page.evaluate(async () => {
    const seen: number[] = [];
    for (const id of ["4k", "budget", "workstation", "sff", "1080p", "budget"]) {
      document.querySelector<HTMLElement>(`#tab-${id}`)!.click();
      await new Promise((r) => setTimeout(r, 110));
      seen.push(Number(getComputedStyle(document.querySelector(".show-panel:not([hidden])")!).opacity));
    }
    return seen;
  });
  for (const o of faint.slice(1)) expect(o).toBeGreaterThan(0.3);
  await shows(page, "budget");
  await expect(page.locator("#build-budget")).toHaveCSS("opacity", "1");
  await expect(page.locator(".show-panel:visible")).toHaveCount(1);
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
  await expect(page.locator("#tab-workstation")).toBeFocused();
  await expect(page.locator(".show-panel:visible h2")).toHaveText("Creator");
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
  await expect(page.locator(".builds-list ul").first().locator("li span")).toHaveCount(7);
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
  await expect(page.locator("#tab-1440p")).toContainText("No current price");
  for (const row of await page.locator(".show-panel, [role=tab]").all()) await expect(row).not.toContainText("$"); // "under $1,000" further down is a page's name
});

test("How big? and Airflow: the PC next to a can, and which way the air goes, in words too", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  const say = page.locator("#show-say");
  await expect(say).toBeHidden();
  await page.click("#show-size");
  await expect(page.locator("#show-size")).toHaveAttribute("aria-pressed", "true");
  await expect(say).toHaveText("46 cm tall, 22 cm wide, 46 cm deep, next to a 33 cl drinks can.");
  await expect(page.locator("#show-canvas .tag3d:visible")).toHaveText("46 cm");
  await page.click("#show-air");
  await expect(say).toContainText("isn't a simulation");
  await page.click("#show-size");
  await expect(say).not.toContainText("can");
  await expect(page.locator("#show-canvas .tag3d:visible")).toHaveCount(0);
  await page.click("#show-air");
  await expect(say).toBeHidden();
});

test("a laptop that needs 0.6 s for every picture: a tapped PC is still there within seconds", async ({ page }) => {
  await page.goto("/builds/?low=1");
  await ready(page);
  const took = await page.evaluate(async () => {
    const { stage } = (window as unknown as Inside).holorig.view as unknown as { stage: { render(): void } }, draw = stage.render.bind(stage);
    document.querySelector<HTMLElement>("#tab-budget")!.click(); // the first change also prepares some things
    while (document.querySelector<HTMLElement>("#show-stage")!.dataset.shows !== "budget") await new Promise((r) => setTimeout(r, 50));
    let pictures = 0;
    stage.render = () => { pictures++; const end = performance.now() + 600; while (performance.now() < end); draw(); };
    document.querySelector<HTMLElement>("#tab-4k")!.click();
    while (document.querySelector<HTMLElement>("#show-stage")!.dataset.shows !== "4k") await new Promise((r) => setTimeout(r, 50));
    return pictures;
  });
  expect(took).toBeLessThanOrEqual(7); // it was 25: one twentieth of a second of the show per picture, 15 seconds in all
});
