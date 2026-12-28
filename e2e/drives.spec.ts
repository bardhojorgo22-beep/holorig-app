/** Drives in the 3D view: M.2 sticks on the motherboard, 2.5" drives in the bay, in every case size (28 Dec 2026). */
import { test, expect, openBuilder, setBuild } from "./fixtures";
import type { Page } from "@playwright/test";

type Box = { min: number[]; max: number[] };
const settle = (page: Page) => page.waitForFunction(() => (window as unknown as { holorig: { view: { settled(): boolean } } }).holorig.view.settled(), null, { timeout: 60_000 });

/** Boxes of the drives and the board as drawn, in the PC's own coordinates. */
const drawn = (page: Page) => page.evaluate(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const v = (window as any).holorig.view, rig = v.rig, inv = v.stage.pcRoot.matrixWorld.clone().invert();
  const box = (o: any): Box => {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], p = v.stage.camera.position.clone();
    o.updateWorldMatrix(true, true);
    o.traverse((m: any) => {
      if (!m.isMesh) return;
      const a = m.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv); [p.x, p.y, p.z].forEach((n, k) => { min[k] = Math.min(min[k], n); max[k] = Math.max(max[k], n); }); }
    });
    return { min, max };
  };
  const drives = rig.parts.get("Storage").visual.userData.drives as { g: unknown; m2: boolean }[];
  return { board: box(rig.parts.get("Motherboard").visual), drives: drives.map((d) => ({ m2: d.m2, ...box(d.g) })) };
});

const M = "samsung-990-pro-2tb", M2 = "sandisk-optimus-5100-2tb", SATA = "samsung-870-evo-1tb";
for (const [name, preset, storage] of [
  ["ATX, two M.2", "1440p", [M, M2]], ["micro-ATX board, one M.2", "budget", [M]], ["Mini-ITX, one M.2", "sff", [M]],
  ["Mini-ITX, mixed", "sff", [SATA, M]], ["2.5\" first, then M.2", "1440p", [SATA, M, SATA, M2]], ["only 2.5\"", "budget", [SATA]],
] as const) {
  test(`${name}: each drive is where it belongs`, async ({ page }) => {
    await openBuilder(page, `#preset=${preset}`);
    const build = await page.evaluate(() => (window as unknown as { holorig: { build: Record<string, unknown> } }).holorig.build);
    await setBuild(page, { ...build, storage: [...storage] } as never);
    await page.waitForTimeout(150);
    await settle(page);
    const { board, drives } = await drawn(page);
    expect(drives.filter((d) => d.m2).length).toBe(storage.filter((s) => s !== SATA).length);
    expect(drives.length).toBe(storage.length);
    for (const d of drives) {
      if (d.m2) {
        for (const k of [0, 1]) { expect(d.min[k]).toBeGreaterThan(board.min[k]); expect(d.max[k]).toBeLessThan(board.max[k]); }
        expect(d.max[2] - d.min[2]).toBeLessThan(0.2); // lying flat
        expect(d.min[2] - board.min[2]).toBeLessThan(0.8); // against the board, not floating
      } else expect(d.max[1]).toBeLessThan(board.min[1] + 1); // down in the bay
    }
  });
}

test("the drive step looks closely at the slot, and the next step looks at the whole PC again", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  const dist = () => page.evaluate(() => { const s = (window as unknown as { holorig: { view: { stage: { camera: { position: { distanceTo(v: unknown): number } }; controls: { target: unknown } } } } }).holorig.view.stage; return s.camera.position.distanceTo(s.controls.target); });
  await page.locator("#watch-build").click();
  const next = page.locator('.assembly [data-a="next"]'), title = page.locator(".assembly h3");
  await page.waitForTimeout(300);
  const far = await dist();
  for (let i = 0; i < 8 && !/drive/.test(await title.innerText()); i++) await next.click();
  await expect(title).toContainText("Add the drive");
  await settle(page);
  expect(await dist()).toBeLessThan(far * 0.6);
  await next.click();
  await expect(title).toContainText("cooler");
  await page.waitForTimeout(300);
  await settle(page);
  expect(await dist()).toBeGreaterThan(far * 0.9);
});

test("pulled apart and back together: the M.2 stick leaves the board and returns to its slot", async ({ page }) => {
  await openBuilder(page, "#preset=1440p");
  await settle(page);
  const before = await drawn(page);
  await page.locator("#explode").click();
  await page.waitForTimeout(200);
  await settle(page);
  const apart = await drawn(page);
  expect(apart.drives[0].max[0]).toBeLessThan(apart.board.min[0]);
  await page.locator("#explode").click();
  await page.waitForTimeout(200);
  await settle(page);
  await page.waitForTimeout(200);
  (await drawn(page)).drives[0].min.forEach((n, k) => expect(n).toBeCloseTo(before.drives[0].min[k], 1));
});
