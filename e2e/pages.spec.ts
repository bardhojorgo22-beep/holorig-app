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
  await expect(page.locator('.row[data-cat="case"]')).toContainText("Ridge");
  await expect(page.locator('.row[data-cat="gpu"]')).toContainText("9070 XT");
});
