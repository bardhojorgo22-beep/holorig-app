/** The written pages: head tags, structured data, prices that expire by themselves, and links into the builder. */
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/builder/", "/parts/", "/builds/", "/builds/1440p/", "/guides/", "/guides/how-to-build-a-pc/", "/about/"];

test("every page has its own title, description, address and share picture", async ({ request }) => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    const html = await (await request.get(path)).text();
    const get = (re: RegExp) => re.exec(html)?.[1] ?? "";
    const title = get(/<title>([^<]+)</), desc = get(/name="description" content="([^"]+)"/);
    expect(seen.has(title), title).toBe(false);
    seen.add(title);
    expect(desc.length, path).toBeGreaterThan(50);
    expect(get(/rel="canonical" href="https:\/\/holorig-app\.pages\.dev([^"]*)"/), path).toBe(path);
    const img = get(/property="og:image" content="https:\/\/holorig-app\.pages\.dev([^"]*)"/);
    expect((await request.get(img)).headers()["content-type"], `${path} ${img}`).toBe("image/jpeg");
    for (const m of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) expect(JSON.parse(m[1])["@type"]).toBeTruthy();
  }
});

test("the sitemap lists the live address, the builds and the guides, and robots.txt points to it", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/builds/sff-value/", "/guides/which-ram-slots/", "/parts/amd-ryzen-7-7800x3d/"]) expect(xml).toContain(`<loc>https://holorig-app.pages.dev${p}</loc>`);
  expect(xml).not.toContain("404");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://holorig-app.pages.dev/sitemap.xml");
});

test("a build page's prices disappear once they are too old", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-01T12:00:00Z"));
  await page.goto("/builds/1440p/");
  await expect(page.locator(".price-row")).toContainText("no total today");
  await expect(page.locator("main")).not.toContainText("$");
});

test("a build page opens exactly that build", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto("/builds/sff/");
  await page.locator(".bp-img").evaluate((a: HTMLAnchorElement) => { location.href = a.href + ""; });
  await expect(page.locator('.row[data-cat="case"]')).toContainText("Terra");
  await expect(page.locator('.row[data-cat="gpu"]')).toContainText("5070");
});

test("the lists sort and filter, remember it in the address, and go back to the start", async ({ page }) => {
  await page.goto("/parts/motherboards/");
  const rows = page.locator(".plist tbody tr:visible"), all = await rows.count();
  expect(all).toBeGreaterThan(30);
  await page.locator('.pl-tools select[name="socket"]').selectOption("AM5");
  await expect(page.locator(".pl-count")).toContainText(` of ${all} motherboards`);
  for (const t of await rows.locator('td[data-h="Socket"]').allTextContents()) expect(t).toContain("AM5");
  await page.locator('.pl-tools select[name="wifi"]').selectOption("Yes");
  expect(new URL(page.url()).search).toBe("?socket=AM5&wifi=Yes");
  await page.reload();
  for (const t of await rows.locator('td[data-h="Wi-Fi"]').allTextContents()) expect(t).toContain("Wi-Fi ");
  await page.locator(".plist thead button", { hasText: "Wi-Fi" }).click();
  await expect(page.locator('.plist th[aria-sort="descending"]')).toHaveText("Wi-Fi");
  await expect(rows.first()).toContainText("Wi-Fi 7");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(rows).toHaveCount(all);
  expect(new URL(page.url()).search).toBe("");
});

test("the lists are complete without a script, cheapest first, and offer no dead controls", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/parts/graphics-cards/");
  expect(await page.locator(".plist tbody tr").count()).toBeGreaterThan(40);
  await expect(page.locator(".pl-tools")).toBeHidden();
  const prices = (await page.locator(".plist .p-tag b").allTextContents()).map((t) => +t.replace(/[$,]/g, ""));
  expect(prices.length).toBeGreaterThan(20);
  expect(prices[0]).toBe(Math.min(...prices));
  await page.goto("/parts/");
  await expect(page.locator(".find")).toBeHidden();
  await expect(page.locator(".tile")).toHaveCount(9);
  await page.context().close();
});

test("the parts search finds a card by a few letters, and says when there's nothing", async ({ page }) => {
  await page.goto("/parts/?q=5070+ti");
  const hits = page.locator(".all-parts li:visible");
  await expect(hits.first()).toContainText("5070 Ti");
  for (const t of await hits.allTextContents()) expect(t).toMatch(/5070 Ti/i);
  await page.locator(".find input").fill("zzz");
  await expect(page.locator(".find-said")).toContainText("We don't have that part");
  await page.locator(".find input").fill("");
  await expect(page.locator(".tiles")).toBeVisible();
});

test("a list's prices give way to words once they are too old, and the order still works", async ({ page }) => {
  await page.goto("/parts/graphics-cards/?today=2027-03-01");
  await expect(page.locator(".plist")).not.toContainText("$");
  await expect(page.locator(".plist tbody tr").first()).toContainText("No current price");
  await page.locator('.pl-tools input[name="priced"]').check();
  await expect(page.locator(".pl-none")).toBeVisible();
});
