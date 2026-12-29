/** "Build for me" on a phone: one question per screen, everything in reach of a thumb, nothing cut off. */
import { expect as strict, test } from "./fixtures";
import type { Page } from "@playwright/test";

const expect = strict.configure({ timeout: 60_000 });
test.describe.configure({ timeout: 240_000 });
const guide = (page: Page) => page.locator(".dialog.guide");
/** Nothing sticks out sideways, and everything you can press is big enough and on the screen's width. */
const fits = async (page: Page) => {
  const bad = await guide(page).evaluate((g) => {
    const w = innerWidth, out: string[] = [];
    if (document.documentElement.scrollWidth > w) out.push(`page is ${document.documentElement.scrollWidth} wide`);
    for (const e of g.querySelectorAll<HTMLElement>("button, a, label, input[type=range], h2, .wiz-amt, .wiz-total b")) {
      const r = e.getBoundingClientRect();
      if (!r.width || getComputedStyle(e).visibility === "hidden") continue;
      if (r.left < -1 || r.right > w + 1) out.push(`${e.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
      if (e.matches("button, label, input") && r.height < 43.5) out.push(`${e.className} is ${Math.round(r.height)} px high`);
    }
    return out;
  });
  expect(bad).toEqual([]);
};

for (const width of [320, 390]) test(`every screen fits at ${width} px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 780 });
  await page.goto("/builder/?low=1#guide");
  await expect(guide(page).locator("h2")).toBeVisible();
  await fits(page);
  await guide(page).locator('[data-kind="games"]').tap();
  await expect(guide(page).locator("small").nth(1)).not.toBeEmpty();
  await fits(page);
  await guide(page).locator("[data-unsure]").tap();
  await expect(page.locator(".g-live ul")).toBeVisible();
  await fits(page);
  await page.locator(".go").tap();
  await expect(page.locator(".go")).toBeInViewport();
  await fits(page);
  await page.locator(".go").tap();
  await expect(page.locator(".wiz-total")).toBeInViewport();
  await expect(page.locator(".go")).toBeInViewport();
  await fits(page);
  await page.locator(".go").tap();
  await expect(guide(page)).toHaveCount(0);
});

test("the result leaves the PC in sight, and makes room when you read on", async ({ page }) => {
  await page.goto("/builder/?low=1#guide=gaming-1080,1000");
  await expect(page.locator(".wiz-total")).toBeVisible();
  const top = () => guide(page).evaluate((g) => g.getBoundingClientRect().top);
  await expect.poll(top).toBeGreaterThan(200);
  await page.locator(".g-body").evaluate((b) => { b.scrollTop = 300; });
  await expect.poll(top).toBe(0);
});

for (const width of [320, 390]) test(`home fits at ${width} px, its first question is on the first screen, and a swipe over the PC scrolls the page`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/?low=1");
  await expect(page.locator("#ask legend").first()).toBeInViewport();
  const bad = await page.evaluate(() => [document.documentElement.scrollWidth > innerWidth ? "page too wide" : "", ...[...document.querySelectorAll<HTMLElement>("main a.btn, .picks label, .spend input")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => `${e.textContent} ${e.getBoundingClientRect().height}`)].filter(Boolean));
  expect(bad).toEqual([]);
  const canvas = page.locator("#hero-canvas canvas");
  await expect(canvas).toHaveCount(1);
  expect(await canvas.evaluate((c) => getComputedStyle(c).touchAction)).toBe("pan-y");
});
