/** Phones of every size: nothing sideways, room for fingers, sheets that behave. */
import { test, expect, openFlat } from "./fixtures";
import type { Page } from "@playwright/test";

const SIZES = [[320, 568], [360, 740], [390, 844], [430, 932], [844, 390], [820, 1180]] as const;
/** Things you tap that are smaller than a fingertip, among the ones you can see. */
const small = (page: Page, root = "body") => page.evaluate((root) => {
  const out: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>(`${root} :is(button, a[href], input, select, summary)`)) {
    if (e.closest("[inert], [hidden], .site-footer, noscript") || e.matches("p a, li a, span a, .sub a, .skip")) continue;
    // a part's name opens the list, and so does the whole row around it
    const box = (e.matches("input") ? e.closest("label") ?? e : e.matches(".row .name, .prow .n") ? e.closest(".row, .prow")! : e).getBoundingClientRect(), s = getComputedStyle(e);
    if (!box.width || !box.height || s.visibility === "hidden" || box.width < 2) continue;
    if (box.height < 43.5) out.push(`${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}.${e.className} "${(e.textContent ?? "").trim().slice(0, 24)}" ${Math.round(box.width)}x${Math.round(box.height)}`);
  }
  return out;
}, root);

test("no sideways scrolling and nothing cut off, on every size", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    const o = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll<HTMLElement>(".total .btn, .stage-tools .btn, .row .name, .site-header .btn")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent!.trim()),
    }));
    expect(o.over, `${width}x${height}`).toBeLessThanOrEqual(1);
    expect(o.cut, `${width}x${height}`).toEqual([]);
  }
});

test("a phone on its side: the parts are next to the PC, not under it", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openFlat(page, "#preset=1440p");
  const [stage, side] = await Promise.all([page.locator(".stage").boundingBox(), page.locator(".side").boundingBox()]);
  expect(side!.x).toBeGreaterThanOrEqual(stage!.x + stage!.width - 1);
  for (const s of ["#status-pill", "#total-sum"]) await expect(page.locator(s)).toBeInViewport({ ratio: 1 });
});

test("everything you tap has room for a finger", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  expect(await small(page)).toEqual([]);
  await page.locator('.row[data-cat="case"] .name').tap();
  await page.locator(".f-toggle").tap();
  expect(await small(page, ".picker")).toEqual([]);
  await page.locator(".picker .close").tap();
  for (const b of ["#shopping", "#copy-link", "#save"]) {
    await page.locator(b).tap();
    // it opens growing from 98%: measure it once it stands still
    await page.locator(".dialog").evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
    expect(await small(page, ".dialog"), b).toEqual([]);
    await page.locator(".dialog .close").first().tap();
  }
});

test("the page behind an open list stays where it was", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  await page.locator('.row[data-cat="gpu"] .name').scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await page.locator('.row[data-cat="gpu"] .name').tap();
  await page.locator(".picker .list").evaluate((l) => { l.scrollTop = l.scrollHeight; });
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(200);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3);
  await page.goBack(); // the phone's own Back closes the list
  await expect(page.locator(".picker")).toHaveCount(0);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3);
});

test("tapping a dotted word explains it and does nothing else", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const term = page.locator('.row[data-cat="cpu"] .term').first();
  await term.scrollIntoViewIfNeeded();
  await term.tap();
  await expect(page.locator(".tip")).toBeVisible();
  await expect(page.locator(".picker")).toHaveCount(0);
  await page.locator("h2#parts-h").tap();
  await expect(page.locator(".tip")).toHaveCount(0);
});

test("the first screen: the PC, the verdict, the total and one thing to do", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFlat(page, "", false);
  for (const s of ["#status-pill", "#total-sum", "#tour [data-t=wiz]"]) await expect(page.locator(s)).toBeInViewport({ ratio: 1 });
});

test("the menu: opens with focus in it, and closes with Escape or a tap beside it", async ({ page }) => {
  await openFlat(page, "#preset=1440p");
  const btn = page.locator(".menu-btn"), nav = page.locator(".site-nav");
  await btn.tap();
  await expect(nav).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest(".site-nav"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(btn).toBeFocused();
  await btn.tap();
  await page.locator("h2#parts-h").scrollIntoViewIfNeeded();
  await page.mouse.click(195, 700);
  await expect(nav).toBeHidden();
});
