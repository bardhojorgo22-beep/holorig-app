import { test, expect, openBuilder, setBuild } from "./fixtures";
import { readFileSync } from "node:fs";

type Scenario = { code: string; build: import("../src/logic/types").Build };
const scenarios: Scenario[] = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url), "utf8"));

type Hook = { holorig: { view: { settled(): boolean; rgb: string; stage: { quality: string; low: boolean; outlinedCount: number }; rig: { explodeAmount(): number } } } };

test("full-quality 3D starts, explodes with labels, and swaps parts", async ({ page }) => {
  test.slow();
  await openBuilder(page, "#preset=1440p", "q=high");
  const canvas = page.locator("#canvas-host canvas");
  await expect(canvas).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.stage.quality)).toBe("high");
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  await expect(page.locator("#labels .label3d")).toHaveCount(8);
  // labels must not overlap each other
  const boxes = await page.locator("#labels .label3d[data-shown]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })));
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(overlap, `labels ${i} and ${j} overlap`).toBe(false);
    }
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  // an error build: the faulty part's row and label turn red
  const s = scenarios.find((x) => x.code === "CASE-GPU-LEN")!;
  await setBuild(page, s.build);
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  await expect(page.locator("#status-pill")).toContainText(/problem/i);
  // the problem part gets a thin outline (not a glow over the build); fixing it clears the outline
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.stage.outlinedCount)).toBeGreaterThan(0);
  for (let i = 0; i < 4 && (await page.locator("#issues .issue.error").count()); i++) await page.locator("#issues .issue.error .fix-btn").first().click();
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as Hook).holorig.view.stage.outlinedCount)).toBe(0);
});

test("RGB lighting: Subtle by default; Off and Full switch the 3D and are remembered", async ({ page }) => {
  await openBuilder(page, "#preset=1440p", "q=high");
  const seg = page.locator("#rgb-mode");
  await expect(seg.locator('[aria-checked="true"]')).toHaveText("Subtle");
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rgb)).toBe("subtle");
  await seg.getByRole("radio", { name: "Full" }).click();
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rgb)).toBe("full");
  await seg.getByRole("radio", { name: "Off" }).click();
  await openBuilder(page, "#preset=1440p", "q=high");
  await expect(page.locator('#rgb-mode [aria-checked="true"]')).toHaveText("Off");
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rgb)).toBe("off");
});

test("prefers-reduced-motion: explode and assemble cut straight to the end", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBuilder(page, "#preset=1440p", "q=high");
  await page.locator("#explode").click();
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rig.explodeAmount())).toBe(1);
  await page.locator("#explode").click();
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.rig.explodeAmount())).toBe(0);
});

test("?low=1 runs the light renderer", async ({ page }) => {
  await openBuilder(page, "#preset=1440p", "low=1");
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.stage.low)).toBe(true);
});

test("the floor mirrors the PC, and Low graphics turns that off", async ({ page }) => {
  type Mirror = { holorig: { view: { stage: { mirror: unknown; floorMat: { uniforms: { uMirrorOn: { value: number } } } } } } };
  const on = () => page.evaluate(() => { const s = (window as unknown as Mirror).holorig.view.stage; return [!!s.mirror, s.floorMat.uniforms.uMirrorOn.value]; });
  await page.goto("/builder/?q=high#preset=1440p");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await on()).toEqual([true, 1]);
  await page.goto("/builder/?low=1#preset=1440p");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await on()).toEqual([false, 0]);
});

test("phones: drawn at the screen's own resolution, and the full models follow the light ones", async ({ browser }) => {
  type V = { holorig: { view: { settled(): boolean; rig: { sharp: boolean } } } };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("/builder/#preset=1440p");
  await page.waitForFunction(() => document.body.dataset.ready === "1" && (window as unknown as V).holorig.view.settled(), null, { timeout: 60_000 });
  await page.waitForFunction(() => (window as unknown as V).holorig.view.rig.sharp, null, { timeout: 30_000 });
  // give a slow test computer's quality watchdog no say: only the still picture counts
  await expect.poll(() => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>(".stage canvas")!; return c.width / c.clientWidth; }), { timeout: 10_000 }).toBeGreaterThan(2.9);
  await ctx.close();
});

test("moods: a dot changes the light, and the choice is remembered", async ({ page }) => {
  type V = { holorig: { view: { settled(): boolean; stage: { lightNow(): { lamp: { color: { getHex(): number } } } } } } };
  const ready = () => page.waitForFunction(() => document.body.dataset.ready === "1" && (window as unknown as V).holorig.view.settled(), null, { timeout: 60_000 });
  const lamp = () => page.evaluate(() => (window as unknown as V).holorig.view.stage.lightNow().lamp.color.getHex());
  await page.goto("/builder/#preset=1440p");
  await ready();
  await expect(page.locator('[data-mood="dusk"]')).toHaveAttribute("aria-checked", "true");
  const dusk = await lamp();
  await page.click('[data-mood="ember"]');
  await expect.poll(lamp).toBe(0xff8a2e);
  expect(dusk).not.toBe(0xff8a2e);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-mood="studio"]')).toBeFocused();
  await page.reload();
  await ready();
  await expect(page.locator('[data-mood="studio"]')).toHaveAttribute("aria-checked", "true");
});

test("case colour: white by default, black on a tap, remembered", async ({ page }) => {
  await page.goto("/builder/#preset=1440p");
  const btn = page.locator("#case-color");
  const ready = () => page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  // the brightest painted case panel in the 3D scene
  const shell = () => page.evaluate(() => {
    let max = 0;
    type O = { traverse(f: (o: { material?: { userData?: { shell?: unknown }; color: { r: number } } }) => void): void };
    (window as unknown as { holorig: { view: { stage: { pcRoot: O } } } }).holorig.view.stage.pcRoot.traverse((o) => { if (o.material?.userData?.shell) max = Math.max(max, o.material.color.r); });
    return max;
  });
  await ready();
  await expect(btn).toHaveText("White case");
  expect(await shell()).toBeGreaterThan(0.5);
  await btn.click();
  await expect(btn).toHaveText("Black case");
  expect(await shell()).toBeLessThan(0.2);
  expect(await shell()).toBeGreaterThan(0);
  await page.reload();
  await ready();
  await expect(btn).toHaveText("Black case");
  expect(await shell()).toBeLessThan(0.2);
});

type Fun = { holorig: { setBuild(b: unknown): void; build: Record<string, unknown>; view: { settled(): boolean; powerOn(): void; showSize(on: boolean): { text: string } | null; showAirflow(on: boolean): void; stage: { lost: boolean; renderer: { getContext(): WebGL2RenderingContext } }; rig: { hovered: string | null; fanSpeed: number } } } };

test("the graphics card shows how much room is left, with the check's own number", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await page.waitForFunction(() => (window as unknown as Fun).holorig.view.settled(), null, { timeout: 60_000 });
  const tag = page.locator("#canvas-host .tag3d:visible");
  await expect(tag).toHaveCount(0);
  await page.locator('.row[data-cat="gpu"]').hover(); // pointing at it in the list does the same as in the picture
  await expect(tag).toHaveText(/^\d+ mm spare$/);
  await page.mouse.move(5, 5);
  await expect(tag).toHaveCount(0);
});

test("the last part of a PC without problems switches it on, once, and it ends as it always is", async ({ page }) => {
  await openBuilder(page, "#preset=budget");
  await page.waitForFunction(() => (window as unknown as Fun).holorig.view.settled(), null, { timeout: 60_000 });
  await page.evaluate(() => {
    const w = window as unknown as Fun & { __on: number }, v = w.holorig.view, was = v.powerOn.bind(v);
    w.__on = 0;
    v.powerOn = () => { w.__on++; was(); };
  });
  const set = (gone: Record<string, null>) => page.evaluate((x) => { const h = (window as unknown as Fun).holorig; h.setBuild({ ...h.build, ...x }); }, gone);
  const times = () => page.evaluate(() => (window as unknown as { __on: number }).__on);
  const full = await page.evaluate(() => (window as unknown as Fun).holorig.build);
  await set({ psu: null });
  expect(await times()).toBe(0);
  await page.evaluate((x) => (window as unknown as Fun).holorig.setBuild(x), full);
  expect(await times()).toBe(1);
  await page.waitForFunction(() => (window as unknown as Fun).holorig.view.settled(), null, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as Fun).holorig.view.rig.fanSpeed)).toBe(1);
});

test("when the graphics driver drops the 3D, it comes back by itself", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  const lost = () => page.evaluate(() => (window as unknown as Fun).holorig.view.stage.lost);
  await page.evaluate(() => {
    const w = window as unknown as Fun & { __lose: WEBGL_lose_context };
    w.__lose = w.holorig.view.stage.renderer.getContext().getExtension("WEBGL_lose_context")!;
    w.__lose.loseContext();
  });
  await expect.poll(lost).toBe(true);
  await page.waitForTimeout(300);
  await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext());
  await expect.poll(lost).toBe(false);
});

test("the home page: the live PC takes over from the still picture", async ({ page }) => {
  // full quality on purpose: with ?low=1, or on a computer without a graphics chip, the picture is made another way
  await page.addInitScript(() => {
    const was = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (k: number) { return k === 0x9246 ? "Test graphics chip" : was.call(this, k); };
  });
  await page.goto("/");
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { holorig?: Hook["holorig"] }).holorig?.view.stage.low)).toBe(false);
  await expect(page.locator("#hero-skeleton")).toHaveClass(/done/);
});
