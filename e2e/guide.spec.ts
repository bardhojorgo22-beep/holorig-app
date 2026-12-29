/** "Build for me" on a computer: the questions, the result, links straight to it, and the shop pages in Albanian. */
import { expect as strict, test } from "./fixtures";
import type { Page } from "@playwright/test";

const guide = (page: Page) => page.locator(".dialog.guide");
test.describe.configure({ timeout: 240_000 }); // the 3D view next to it is drawn by the processor here, so a click can take seconds
const expect = strict.configure({ timeout: 60_000 });
const title = (page: Page) => guide(page).locator("h2");
const open = async (page: Page, hash = "#guide", path = "/builder/") => { await page.goto(`${path}?low=1${hash}`); await expect(guide(page)).toBeVisible(); };
const usd = (t: string) => +t.replace(/[^\d.]/g, "");

test("from the first question to a PC in 3D: every answer is one click, and the total is the sum of its parts", async ({ page }) => {
  await page.goto("/builder/?low=1#empty");
  await page.getByRole("button", { name: /Build for me/ }).first().click();
  await expect(title(page)).toHaveText("What will you use it for?");
  await expect(title(page)).toBeFocused();
  await guide(page).getByRole("button", { name: /^Games Fortnite/ }).click();
  await expect(title(page)).toHaveText("What screen do you have?");
  await expect(guide(page).locator("small").nth(1)).toHaveText(/^PCs from about \$[\d,]+ today$/);
  await guide(page).getByRole("button", { name: /not sure/ }).click();
  await expect(guide(page).locator(".wiz-amt")).toHaveText("$1,000");
  await expect(guide(page).locator(".g-live")).toContainText("What $1,000 gets you today");
  await expect(guide(page).locator(".g-live")).toContainText("New games at 1080p");
  await guide(page).getByRole("button", { name: "Next" }).click();
  await guide(page).getByRole("checkbox", { name: /^Wi-Fi/ }).check();
  await page.getByRole("button", { name: "Show my PC" }).click();
  await expect(title(page)).toHaveText("Here's your PC");
  await expect(title(page)).toBeFocused();
  const prices = (await page.locator(".wiz-picks .p").allInnerTexts()).map(usd), total = usd(await page.locator(".wiz-total b").innerText());
  expect(Math.abs(prices.reduce((a, b) => a + b, 0) - total)).toBeLessThan(0.01);
  expect(total).toBeLessThanOrEqual(1000);
  await expect(page.locator(".g-basis")).toContainText(/checked .*2026/);
  await expect(page.locator(".g-extras")).toContainText("Windows");
  await page.locator(".go").click();
  await expect(guide(page)).toHaveCount(0);
  await expect(page.locator("#part-list .row .price")).not.toHaveCount(0);
  await expect(page.locator("#issues .issue.error")).toHaveCount(0);
  expect(usd(await page.locator("#total-sum").innerText())).toBe(total);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("holorig.budget")!))).toEqual({ usd: 1000, use: "gaming-1080", wishes: { wifi: true } });
});

test("a link goes straight to the result, and changing an answer never leaves the old PC to use", async ({ page }) => {
  await open(page, "#guide=gaming-1080,1000");
  await expect(title(page)).toHaveText("Here's your PC");
  const first = await page.locator(".wiz-total b").innerText();
  await page.locator(".g-swap", { hasText: "Add" }).click();
  await expect(page.locator(".wiz-total")).toContainText("over your $1,000");
  const more = await page.locator(".wiz-total b").innerText();
  expect(usd(more)).toBeGreaterThan(usd(first));
  await page.getByRole("button", { name: "Change answers" }).click();
  await expect(page.locator(".wiz-total")).toHaveCount(0); // nothing old is left to press
  await expect(page.locator(".go")).toHaveCount(0);
  await guide(page).getByRole("button", { name: /^School and office/ }).click();
  await page.locator(".go").click(); // budget
  await page.locator(".go").click(); // wishes
  await expect(page.locator(".wiz-picks")).not.toContainText("Graphics card");
  await expect(page.locator(".wiz-picks")).toContainText("graphics built in");
});

test("a link with only a use, or with nonsense, asks what is missing", async ({ page }) => {
  await open(page, "#guide=gaming-4k");
  await expect(title(page)).toHaveText("How much can you spend?");
  expect(usd(await page.locator(".wiz-amt").innerText())).toBeGreaterThan(1500);
  await page.goto("about:blank");
  await open(page, "#guide=vr,1000");
  await expect(title(page)).toHaveText("What will you use it for?");
});

test("too little money: says what it takes, and one press fixes it", async ({ page }) => {
  await open(page, "#guide=gaming-1080,300");
  await expect(title(page)).toHaveText("That's not quite enough");
  await expect(page.locator(".wiz-out")).toContainText(/The cheapest PC for this costs \$[\d,.]+ today/);
  await page.locator(".try").click();
  await expect(title(page)).toHaveText("Here's your PC");
});

test("parts you have are left out, and it says what they must be able to do", async ({ page }) => {
  await open(page, "#guide=gaming-1080,1200,have-gpu,have-case,have-monitor,have-windows");
  await expect(page.locator(".wiz-picks .yours")).toHaveCount(2);
  await expect(page.locator(".wiz-picks .yours").first()).toContainText(/It can use up to 300 W/);
  await expect(page.locator(".g-extras")).not.toContainText(/Monitor|Windows/);
  await expect(page.locator(".g-extras")).toContainText("Keyboard and mouse");
});

test("a price we can't count on is a tip with its plan B, never the total", async ({ page }) => {
  await open(page, "#guide=gaming-1440,1500");
  const total = usd(await page.locator(".wiz-total b").innerText());
  await expect(page.locator(".g-tip")).toContainText(/couldn't see if it's in stock/);
  await page.locator(".g-tip button").click();
  await expect(page.locator(".g-risk")).toContainText(/The next RTX \S+ costs \$[\d,.]+, and then this PC costs \$[\d,.]+/);
  await page.locator(".g-safe").click();
  await expect(page.locator(".g-risk")).toHaveCount(0);
  expect(usd(await page.locator(".wiz-total b").innerText())).toBe(total);
});

test("keyboard: arrows walk the choices, Enter picks, Back returns, Escape closes and gives the focus back", async ({ page }) => {
  await page.goto("/builder/?low=1#empty");
  const start = page.getByRole("button", { name: /Build for me/ }).first();
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(guide(page).locator(".g-choice").first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(guide(page).locator(".g-choice").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("What screen do you have?");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(guide(page).locator('.g-choice[aria-current="true"]')).toContainText("Games");
  await page.keyboard.press("Escape");
  await expect(guide(page)).toHaveCount(0);
  await expect(start).toBeFocused();
});

test("the shop pages: the same guide in the shop's currency, and all of it in Albanian", async ({ page }) => {
  await open(page, "#guide", "/shop/demo-sq/");
  const seen: string[] = [], read = async () => { seen.push(await guide(page).innerText()); };
  await read();
  await guide(page).locator('[data-kind="games"]').click();
  await expect(guide(page).locator("small").nth(1)).not.toBeEmpty();
  await read();
  await guide(page).locator("[data-unsure]").click();
  await expect(page.locator(".g-live ul")).toBeVisible();
  await read();
  await page.locator(".go").click();
  await read();
  await page.locator(".go").click();
  await expect(page.locator(".wiz-total")).toBeVisible();
  await read();
  await page.evaluate(() => { location.hash = "#guide=gaming-1080,1500"; }); // 1,500 lekë buys no PC
  await expect(page.locator(".wiz-out .issue")).toBeVisible();
  await read();
  const text = seen.join("\n");
  expect(text).not.toContain("$");
  const english = text.split("\n").filter((l) => /(?<!\p{L})(the|your|you|with|and|for|this|what|it|of|to|in|is|at)(?!\p{L})/iu.test(l));
  expect(english).toEqual([]);
});

test("a plain visit to the builder opens no guide, and a newcomer gets the introduction", async ({ page }) => {
  await page.goto("/builder/?low=1");
  await expect(page.locator("#tour")).toBeVisible();
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  await expect(guide(page)).toHaveCount(0);
});
