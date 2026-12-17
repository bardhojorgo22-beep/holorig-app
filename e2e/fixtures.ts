import { test as base, expect, Page } from "@playwright/test";
import type { Build } from "../src/logic/types";

/** Every test fails if the page logs a console error or throws. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/**
 * Open the builder and wait until the list and 3D are ready. Tests run on software GL, so they use `?low=1`
 * (no post-processing) to keep the main thread free for the UI under test; e2e/three-d.spec.ts covers full quality.
 */
export async function openBuilder(page: Page, hash = "", query = "low=1") {
  await page.goto(`/builder/?${query}${hash}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
}

/** Set a build through the page's test hook (scenario setup only; the checks under test go through the UI). */
export async function setBuild(page: Page, b: Build) {
  await page.evaluate((x) => (window as unknown as { holorig: { setBuild(b: Build): void } }).holorig.setBuild(x), b);
}

export const statusPill = (page: Page) => page.locator("#status-pill");
