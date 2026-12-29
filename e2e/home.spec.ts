/** The home page: ask, answer, and go straight to the PC. Complete without a script, and nothing big before it's needed. */
import { expect as strict, test } from "./fixtures";

const expect = strict.configure({ timeout: 45_000 });
test.describe.configure({ timeout: 180_000 });
const usd = (t: string) => +t.replace(/[^\d.]/g, "");

test("what the first screen promises is what the builder shows", async ({ page }) => {
  await page.goto("/?low=1");
  const got = page.locator("#ask-got"), go = page.getByRole("link", { name: "Show me my PC" });
  await expect(go).toBeInViewport();
  await expect(go).toHaveAttribute("href", "/builder/#guide=gaming-1080,1000");
  await expect(got).toContainText(/smooth at high settings\. For example: .+, for \$[\d,.]+/);
  await page.getByRole("radio", { name: "School and office", exact: true }).check();
  await expect(page.locator("#ask-screen")).toBeHidden(); // no screen question for office work
  await expect(go).toHaveAttribute("href", "/builder/#guide=office,1000");
  await page.getByRole("radio", { name: "Games", exact: true }).check();
  await page.getByRole("radio", { name: "1440p", exact: true }).check();
  await page.locator("#ask-usd").fill("2000");
  await expect(page.locator("#ask-amt")).toHaveText("$2,000");
  await expect(go).toHaveAttribute("href", "/builder/#guide=gaming-1440,2000");
  const promised = usd(/for (\$[\d,.]+\d)\.?$/.exec((await got.textContent())!.trim())![1]);
  await go.click();
  await expect(page.locator(".dialog.guide h2")).toHaveText("Here's your PC");
  expect(usd(await page.locator(".wiz-total b").innerText())).toBe(promised);
});

test("too little money says where it starts", async ({ page }) => {
  await page.goto("/?low=1");
  await page.getByRole("radio", { name: "4K", exact: true }).check();
  await page.locator("#ask-usd").fill("800");
  await expect(page.locator("#ask-got")).toContainText(/a bit too little.* starts at \$[\d,.]+/);
});

test("nothing big is downloaded for the first screen, and with data saver on the 3D waits for a tap", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" } }));
  const got: string[] = [];
  page.on("request", (r) => got.push(new URL(r.url()).pathname));
  await page.goto("/?low=1");
  await page.waitForFunction(() => document.body.dataset.ready === "1");
  await page.getByRole("radio", { name: "Video and photos", exact: true }).check(); // the questions work without the parts list
  await page.locator("#ask-usd").fill("1500");
  await expect(page.locator("#ask-got")).toContainText("cores for exports");
  expect(got.filter((u) => /three|catalog|view3d|\/models\//.test(u))).toEqual([]);
  await page.locator("#hero-spin").click();
  await expect(page.locator("#hero-skeleton")).toHaveCSS("opacity", "0");
  expect(got.some((u) => /\/models\//.test(u))).toBe(true);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the page has its builds, prices, example and links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".hb")).toHaveCount(8);
    for (const id of ["budget", "1080p", "1440p", "4k", "workstation", "sff", "sff-value"]) await expect(page.locator(`.hb a[href="/builds/${id}/"]`)).toHaveCount(1);
    const totals = (await page.locator(".hb-cost b").allTextContents()).map(usd);
    expect(totals).toEqual([...totals].sort((a, b) => a - b));
    await expect(page.locator(".say")).toContainText("too long for the case");
    await expect(page.locator("#ask-go")).toHaveAttribute("href", "/builder/#guide");
    expect(await page.locator("body").innerHTML()).not.toMatch(/%[A-Z_]+%/); // every blank is filled in
  });
});

for (const [day, left] of [["2027-01-05", "some"], ["2027-02-10", "none"]] as const) test(`on ${day} old prices are gone from the page, also if it was never rebuilt`, async ({ page }) => {
  await page.goto(`/?low=1&today=${day}`);
  await expect(page.locator(".hb")).toHaveCount(8);
  const cards = await page.locator(".hb:not(.ask-tile)").allInnerTexts();
  for (const c of cards) expect(/\$[\d,.]+/.test(c) || /out of date, so there's no total/.test(c)).toBe(true);
  if (left === "none") {
    expect(await page.locator("main").innerText()).not.toMatch(/\$\d[\d,]*\.\d\d/);
    await expect(page.locator("#ask-got")).toBeHidden();
    await expect(page.locator("#ask-go")).toHaveAttribute("href", "/builder/#guide=gaming-1080,1000");
  }
});
