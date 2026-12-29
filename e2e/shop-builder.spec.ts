/** The builder on a shop's page: it opens without errors, sells only what that shop has, and the Albanian one is in Albanian. */
import { test, expect, openFlat } from "./fixtures";
import type { Page } from "@playwright/test";

test("a shop's builder opens, and has the shop's way to buy instead of ours", async ({ page }) => {
  await openFlat(page, "", true, "/shop/demo/");
  await expect(page.locator(".send")).toBeVisible();
  await expect(page.locator("#shopping, #export")).toHaveCount(0);
  await expect(page.locator("#total-sum")).toHaveText(/\d/);
  // our own guides, prices and shops stay out of it
  expect(await page.locator('main a[href^="/guides/"], main a[href^="/about/"]').count()).toBe(0);
  await page.locator('.row[data-cat="gpu"] .name').click();
  await expect(page.locator(".prow").first()).toBeVisible();
  await expect(page.locator(".picker")).not.toContainText(/Best Buy|Newegg|Amazon/);
});

/** Words that only turn up in our English sentences ("problem" and "total" are Albanian words too). Names and specs of parts are the same in every language. */
const ENGLISH = /\b(the|your|you|and|with|that|this|what|which|pick|choose|show|hide|close|back|open|copy|save|share|parts?|builds?|price|look|remove|change|compare|clear|search|lowest|good|fits?|power|start|empty|ready|more|details|needs?|other|problems|heads-up|stock|cores|spare|any)\b/i;
const english = (page: Page) => page.evaluate((src) => {
  const re = new RegExp(src, "i"), out: string[] = [], skip = "script, style, noscript, textarea, [data-asis], .shell, .n, .name, .skeleton, .stage-foot, .site-header, h3, #spec-card tbody td, .cmp thead, .cmp td, .chip";
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const e = w.currentNode.parentElement!, t = w.currentNode.textContent!.replace(/\s+/g, " ").trim(); if (t && !e.closest(skip) && re.test(t)) out.push(t); }
  return [...new Set(out)];
}, ENGLISH.source);

test("the Albanian builder is in Albanian: the list, choosing, a problem, sharing, saving", async ({ page }) => {
  const at = "/shop/demo-sq/", open = (hash = "") => openFlat(page, hash, true, at);
  await open();
  await expect(page.locator("html")).toHaveAttribute("lang", "sq");
  await page.evaluate(() => { document.querySelector<HTMLElement>(".more-notes")?.click(); document.querySelectorAll("details").forEach((d) => (d.open = true)); });
  await expect.poll(() => english(page), "the page").toEqual([]);
  for (const c of ["cpu", "motherboard", "gpu", "case"]) {
    await page.locator(`.row[data-cat="${c}"] .name`).click();
    await page.locator(".f-toggle").click();
    await expect.poll(() => english(page), `choosing a ${c}`).toEqual([]);
    await page.keyboard.press("Escape");
  }
  await page.locator('.row[data-cat="gpu"] .det').click();
  await expect.poll(() => english(page), "a part's panel").toEqual([]);
  await page.keyboard.press("Escape");
  for (const b of ["#copy-link", "#save", "#my-builds", ".send"]) {
    await page.locator(b).first().click();
    await expect.poll(() => english(page), b).toEqual([]);
    await page.keyboard.press("Escape");
  }
  await open("#empty");
  await expect.poll(() => english(page), "starting from nothing").toEqual([]);
  await open("#s=2.garbage!");
  await expect.poll(() => english(page), "a damaged link").toEqual([]);
});
