/**
 * Explode labels never overlap each other (or leave the stage), at any camera angle, zoom or screen size.
 * Runs in both projects: desktop (several window sizes) and mobile (Pixel 7).
 */
import { test, expect, openBuilder, setBuild } from "./fixtures";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";

type Hook = { holorig: { view: { settled(): boolean; stage: { renderer: { info: { render: { frame: number } } }; camera: { position: { setFromSphericalCoords(r: number, phi: number, theta: number): void; add(v: unknown): void } }; controls: { target: unknown; update(): void } } } } };

async function explode(page: Page) {
  await page.locator("#explode").click();
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
}

/**
 * Labels are placed when a frame is drawn. Drawn by the processor on a busy machine that can take longer than any fixed
 * wait, so wait for the frames themselves: the second one surely started after the change.
 */
async function drawn(page: Page) {
  const frame = () => (window as unknown as Hook).holorig.view.stage.renderer.info.render.frame;
  const from = await page.evaluate(frame);
  await page.waitForFunction((n) => (window as unknown as Hook).holorig.view.stage.renderer.info.render.frame >= n, from + 2, { timeout: 30_000 });
}

/** Put the camera at an angle around the build (radius in cm, angles in degrees) and let the labels catch up. */
async function orbit(page: Page, r: number, polar: number, azimuth: number) {
  await page.evaluate(([r, polar, az]) => {
    const v = (window as unknown as Hook).holorig.view;
    const cam = v.stage.camera;
    cam.position.setFromSphericalCoords(r, (polar * Math.PI) / 180, (az * Math.PI) / 180);
    cam.position.add(v.stage.controls.target);
    v.stage.controls.update();
  }, [r, polar, azimuth]);
  await drawn(page);
  await page.waitForTimeout(50);
}

async function expectNoOverlap(page: Page, where: string) {
  const { boxes, stage } = await page.evaluate(() => {
    const host = document.querySelector("#labels")!.getBoundingClientRect();
    const boxes = [...document.querySelectorAll<HTMLElement>("#labels .label3d[data-shown]")].map((e) => {
      const r = e.getBoundingClientRect();
      return { name: e.querySelector("b")!.textContent, x: r.x, y: r.y, w: r.width, h: r.height };
    });
    return { boxes, stage: { x: host.x, y: host.y, w: host.width, h: host.height } };
  });
  expect(boxes.length, `${where}: some labels shown`).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    expect(a.x >= stage.x - 0.5 && a.y >= stage.y - 0.5 && a.x + a.w <= stage.x + stage.w + 0.5 && a.y + a.h <= stage.y + stage.h + 0.5, `${where}: ${a.name} inside the stage`).toBe(true);
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(overlap, `${where}: labels ${a.name} and ${b.name} overlap`).toBe(false);
    }
  }
}

const ANGLES: [number, number, number][] = [
  [78, 80, 25], [78, 80, 0], [78, 80, 90], [78, 80, 180], [78, 80, -60], [78, 30, 45], [78, 95, 135], [40, 75, 30], [140, 70, -120],
];

test("explode labels never overlap at any camera angle", async ({ page }, info) => {
  test.slow();
  await openBuilder(page, "#preset=1440p");
  await explode(page);
  for (const [r, p, a] of ANGLES) {
    await orbit(page, r, p, a);
    await expectNoOverlap(page, `${info.project.name} r=${r} polar=${p} az=${a}`);
  }
  // an error build too (red labels, a different case size)
  const scenarios = JSON.parse(readFileSync(new URL("./scenarios.json", import.meta.url), "utf8")) as { code: string; build: never }[];
  await setBuild(page, scenarios.find((x) => x.code === "CASE-GPU-LEN")!.build);
  await page.waitForFunction(() => (window as unknown as Hook).holorig.view.settled(), null, { timeout: 60_000 });
  for (const [r, p, a] of ANGLES.slice(0, 4)) {
    await orbit(page, r, p, a);
    await expectNoOverlap(page, `${info.project.name} errors r=${r} polar=${p} az=${a}`);
  }
});

test("explode labels never overlap at other window sizes", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "the phone size is covered by the test above");
  test.slow();
  await page.setViewportSize({ width: 1024, height: 700 });
  await openBuilder(page, "#preset=4k");
  await explode(page);
  for (const size of [{ width: 1024, height: 700 }, { width: 1920, height: 1080 }, { width: 800, height: 900 }, { width: 1280, height: 600 }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(400);
    await drawn(page);
    for (const [r, p, a] of ANGLES.slice(0, 5)) {
      await orbit(page, r, p, a);
      await expectNoOverlap(page, `${size.width}x${size.height} r=${r} polar=${p} az=${a}`);
    }
  }
});
