/** From a finished build to buying it: the shopping list, the budget line, and prices that ran out. */
import { test, expect, openFlat } from "./fixtures";

test("every part has a shop to buy it at, and ticks are still there tomorrow", async ({ page }) => {
  await openFlat(page, "#preset=1080p");
  const total = (await page.locator("#total-sum").innerText()).trim(), parts = await page.locator("#part-list .row:not(.empty)").count();
  await page.locator("#shopping").click();
  const d = page.getByRole("dialog", { name: "Shopping list" }), rows = d.locator(".sl:not(.extra) li");
  await expect(rows).toHaveCount(parts);
  await expect(d.locator(".sl-sum")).toContainText(total);
  for (const li of await rows.all()) {
    await expect(li.locator("a.buy")).toHaveAttribute("href", /^https:\/\//);
    await expect(li).toContainText(/\$[\d,.]+ .+, \w{3} \d+, \d{4}, (in stock|out of stock|stock not shown)/);
  }
  for (const x of ["Windows", "Monitor", "Keyboard"]) await expect(d.locator(".extra")).toContainText(x);
  await rows.first().getByRole("checkbox").check();
  await page.keyboard.press("Escape");
  await expect(d).toHaveCount(0);
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  await page.locator("#shopping").click();
  await expect(rows.first().getByRole("checkbox")).toBeChecked();
  await expect(rows.nth(1).getByRole("checkbox")).not.toBeChecked();
});

test("a budget: how much is left or over, and what a fix does to the total", async ({ page }) => {
  await openFlat(page, "#preset=1080p");
  await page.locator("#set-budget").click();
  await page.locator(".dialog input").fill("1000");
  await page.keyboard.press("Enter");
  await expect(page.locator("#budget")).toContainText(/^\$[\d,.]+ over your \$1,000/);
  await page.locator("#budget button").click();
  await page.locator(".dialog input").fill("5000");
  await page.locator(".dialog .ok").click();
  await expect(page.locator("#budget")).toContainText(/left/);
  // an AMD CPU on an Intel board: the button says what fixing it costs, and afterwards what it did to the total
  await page.locator('.row[data-cat="cpu"] .name').click();
  await page.locator('.picker input[type="search"]').fill("7800X3D");
  await page.locator(".prow .n").first().click();
  await expect(page.locator("#fix-bar .primary small")).toContainText(/\$|same price/i);
  await page.locator("#fix-bar [data-fix]").click();
  await expect(page.locator("#fix-bar")).toContainText(/Fixed.*Total \$[\d,.]+ → \$[\d,.]+/s);
  await expect(page.locator(".verdict")).not.toContainText("problem");
});

test("prices that are too old: no total made of half the parts, and the old price only as a sentence", async ({ page }) => {
  await openFlat(page, "?today=2027-01-20#preset=1080p");
  await expect(page.locator("#total-sum")).toHaveText("No total");
  await expect(page.locator("#total-unpriced")).toContainText(/\d+ of \d+ without a price/);
  await expect(page.locator("#part-list")).toContainText(/No current price/);
  await expect(page.locator("#part-list")).toContainText(/Last seen \$[\d,.]+ at .+ on \w{3} \d+, \d{4}/);
  await page.locator("#shopping").click();
  await expect(page.locator(".sl-sum")).toContainText("No total");
});
