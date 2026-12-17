import { test, expect, openBuilder, setBuild } from "./fixtures";
import { readFileSync } from "node:fs";

type Scenario = { code: string; build: import("../src/logic/types").Build };
const scenarios: Scenario[] = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url), "utf8"));

type Hook = { holorig: { view: { settled(): boolean; stage: { quality: string; low: boolean }; rig: { explodeAmount(): number } } } };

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
});

test("?low=1 runs the light renderer", async ({ page }) => {
  await openBuilder(page, "#preset=1440p", "low=1");
  expect(await page.evaluate(() => (window as unknown as Hook).holorig.view.stage.low)).toBe(true);
});
