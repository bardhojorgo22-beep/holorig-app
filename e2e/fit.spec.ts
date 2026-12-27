import { test, expect } from "./fixtures";

test("the fit checker answers yes and no with the millimetres, and the link reopens the same question", async ({ page }) => {
  await page.goto("/fit/?case=fractal-design-terra&part=thermalright-peerless-assassin-120-se");
  await expect(page.locator(".fit-answer.no")).toContainText("mm too tall");
  await page.locator("#fit-case").selectOption("lian-li-lancool-207");
  await expect(page.locator(".fit-answer h2")).toHaveText(/fits/);
  await page.reload();
  await expect(page.locator("#fit-case")).toHaveValue("lian-li-lancool-207");
});

test("a case page lists the cards that fit, with the room left", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/parts/lian-li-lancool-207/");
  await expect(page.getByRole("heading", { name: "Which graphics cards fit?" })).toBeVisible();
  await page.locator(".fit-more summary").first().click();
  await expect(page.locator(".fit-table").first()).toContainText("mm");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
