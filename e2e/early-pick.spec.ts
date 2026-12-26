/** Changing the build while the 3D models are still loading: no error, and the 3D shows the new build. */
import { expect, test } from "@playwright/test";

test("a build picked before the 3D is ready is the one it shows", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.route(/\.(glb|bin|hdr)(\?|$)/, async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
  await page.goto("/builder/?low=1");
  await page.waitForFunction(() => document.querySelector("#canvas-host canvas"), null, { timeout: 20_000 });
  expect(await page.evaluate(() => document.body.dataset.ready)).toBeFalsy();
  await page.getByRole("button", { name: "Budget", exact: true }).click();
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 40_000 });
  const s = await page.evaluate(() => {
    const h = (window as any).holorig;
    return { shown: [h.view.rig.rb.case.id, h.view.rig.rb.gpu.id], picked: [h.build.case, h.build.gpu] };
  });
  expect(s.shown).toEqual(s.picked);
  expect(errors).toEqual([]);
});
