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
  for (const p of ["/builds/sff-value/", "/builds/1500/", "/guides/which-ram-slots/", "/guides/will-my-graphics-card-fit/", "/parts/graphics-cards/rtx-5070/", "/parts/amd-ryzen-7-7800x3d/"]) expect(xml).toContain(`<loc>https://holorig-app.pages.dev${p}</loc>`);
  expect(xml).not.toContain("404");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://holorig-app.pages.dev/sitemap.xml");
});

test("a build page's prices disappear once they are too old", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-01T12:00:00Z"));
  await page.goto("/builds/1440p/");
  await expect(page.locator(".price-row")).toContainText("no total today");
  // the budgets the page links to ("Under $1,000") are not prices
  expect((await page.locator("main").innerText()).replace(/under \$[\d,]+/gi, "")).not.toContain("$");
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

test("the card and case tool answers any pair, and a link opens one", async ({ page }) => {
  await page.goto("/guides/will-my-graphics-card-fit/?card=asus-rog-astral-geforce-rtx-5090-32gb-oc&case=lian-li-a4-h2o");
  const said = page.locator(".tool-said");
  await expect(said.locator("b")).toHaveClass("v-no");
  await expect(said).toContainText(/too long|too thick|doesn't fit/i);
  await page.locator('.tool select[name="case"]').selectOption("cooler-master-qube-540");
  await expect(said.locator("b")).toHaveClass("v-yes");
  expect(new URL(page.url()).search).toContain("case=cooler-master-qube-540");
});

test("the card and case page answers without a script", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/guides/will-my-graphics-card-fit/");
  await expect(page.locator(".tool-said b")).toBeVisible();
  // every case you can pick is in the text: the ones that turn cards away in the table, the others in the list under it
  const cases = await page.locator('.tool select[name="case"] option').count();
  expect(cases).toBeGreaterThan(30);
  expect((await page.locator("main table tbody tr").count()) + (await page.locator("main ul.cols").first().locator("li").count())).toBe(cases);
  await page.context().close();
});

test("a guide's pictures load, and its prices leave when they are too old", async ({ page }) => {
  await page.goto("/guides/how-to-build-a-pc/");
  for (const img of await page.locator(".step img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(960);
  }
  await page.goto("/guides/ddr4-vs-ddr5/?today=2027-03-01");
  await expect(page.locator("main")).not.toContainText("$");
  await expect(page.locator("main")).toContainText("look at both prices");
});

test("when the prices leave, no heading stays behind with nothing under it", async ({ page }) => {
  for (const p of ["/guides/ddr4-vs-ddr5/", "/guides/pc-case-sizes/", "/guides/what-does-a-gaming-pc-cost/", "/guides/gaming-pc-under-800/", "/guides/motherboard-for-ryzen-7-9800x3d/", "/builds/1500/", "/builds/1440p/", "/parts/graphics-cards/rtx-5070/", "/parts/graphics-cards/rtx-5070-ti-vs-rx-9070-xt/", "/parts/amd-ryzen-7-9800x3d/"]) {
    await page.goto(`${p}?today=2027-03-01`);
    const empty = await page.evaluate(() => [...document.querySelectorAll("main h2, main h3")].filter((h) => { const n = h.nextElementSibling; return !n || (/^H[1-3]$/.test(n.tagName) && n.tagName <= h.tagName) || !(n.textContent!.trim() || n.querySelector("img, svg")); }).map((h) => h.textContent));
    expect(empty, p).toEqual([]);
  }
});

test("no written page is wider than a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const p of ["/parts/", "/parts/power-supplies/", "/parts/graphics-cards/rtx-5070/", "/guides/", "/guides/how-to-build-a-pc/", "/guides/which-power-supply-for-my-graphics-card/", "/guides/do-i-need-a-bios-update/", "/builds/1500/", "/404.html"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p).toBe(0);
  }
});

test("a written page doesn't download the part catalog", async ({ page }) => {
  const got: string[] = [];
  page.on("request", (r) => got.push(new URL(r.url()).pathname));
  for (const p of ["/guides/", "/parts/graphics-cards/", "/parts/amd-ryzen-7-7800x3d/", "/guides/will-my-graphics-card-fit/", "/guides/do-i-need-a-bios-update/", "/builds/1500/"]) await page.goto(p);
  expect(got.filter((u) => /catalog|three/.test(u))).toEqual([]);
});

test("the page for a wrong address finds a part", async ({ page }) => {
  await page.goto("/404.html");
  await page.getByRole("searchbox").fill("9800x3d");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/parts\/\?q=9800x3d/);
  await expect(page.locator(".all-parts li:visible").first()).toContainText("9800X3D");
});
