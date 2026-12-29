/** Links: what a friend sees when they open one, and that it never costs them (or you) a build. */
import { test, expect, openFlat } from "./fixtures";
import type { Page } from "@playwright/test";

const names = (page: Page) => page.locator("#part-list .row:not(.empty) .name").allInnerTexts();
/** A link to a ready build, with a name in it. */
async function linkTo(page: Page, preset: string, name = ""): Promise<string> {
  await openFlat(page, `#preset=${preset}`);
  const hash = await page.evaluate(() => location.hash);
  await page.evaluate(() => { localStorage.removeItem("holorig.last.v1"); sessionStorage.clear(); });
  return hash + (name ? `&n=${encodeURIComponent(name)}` : "");
}
const open = async (page: Page, hash: string) => { await page.goto("about:blank"); await openFlat(page, hash); };

test("copying a link: with a name, and it says so when it's copied", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openFlat(page, "#preset=1080p");
  await page.locator("#copy-link").click();
  const d = page.locator(".dialog");
  await d.getByLabel(/Name/).fill("Ana's first PC");
  await d.getByRole("button", { name: "Copy link" }).click();
  await expect(page.locator(".toast, .dialog")).toContainText([/copied/i]);
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/builder\/#s=2\..*&n=/);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem("holorig.tour", "done"); });
  await open(page, new URL(link).hash);
  await expect(page.locator("#shared")).toContainText("You're looking at a shared build");
  await expect(page.locator("#shared h2")).toContainText("Ana's first PC");
  await expect(page.locator("#shared .price")).toHaveText((await page.locator("#total-sum").innerText()).trim());
  await expect(page.locator("#shared .v")).toContainText("Compatible");
});

test("a friend's link never takes the place of your own build", async ({ page }) => {
  const hash = await linkTo(page, "4k", "Big one");
  await openFlat(page, "#preset=budget");
  await page.locator('#part-list .row[data-cat="ram"] [data-q="1"]').click(); // their own now, not just a ready build
  await page.locator('#part-list .row[data-cat="gpu"] .x').click();
  const mine = await names(page);
  await open(page, hash);
  const theirs = await names(page);
  expect(theirs).not.toEqual(mine);
  // trying things out in it doesn't either
  await page.locator('#part-list .row[data-cat="gpu"] .x').click();
  await open(page, "");
  expect(await names(page)).toEqual(mine);
  // one tap back from the link itself
  await open(page, hash);
  await page.locator("#shared").getByRole("button", { name: /my (own )?build/i }).click();
  await expect(page.locator("#shared")).toHaveCount(0);
  expect(await names(page)).toEqual(mine);
  // and keeping theirs puts yours aside instead of throwing it away
  await open(page, hash);
  await page.getByRole("button", { name: "Make it mine" }).click();
  await expect(page.locator("#shared")).toHaveCount(0);
  await open(page, "");
  expect(await names(page)).toEqual(theirs);
  await page.locator("#my-builds").click();
  await expect(page.locator(".dialog .saved li")).toHaveCount(1);
});

test("a name in a link is only text, and only so long", async ({ page }) => {
  const hash = await linkTo(page, "1080p");
  await open(page, `${hash}&n=${encodeURIComponent(`<img src=x onerror="document.title='hacked'"> ${"long ".repeat(40)}`)}`);
  await expect(page.locator("#shared h2")).toContainText("<img src=x");
  expect((await page.locator("#shared h2").innerText()).length).toBeLessThan(50);
  expect(await page.locator("#shared img").count()).toBe(0);
  expect(await page.title()).not.toContain("hacked");
});

for (const [what, hash] of [["nonsense", "#s=2.garbage"], ["cut in half", null]] as const) {
  test(`a damaged link says so (${what})`, async ({ page }) => {
    const h = hash ?? (await linkTo(page, "1440p")).replace(/^(#s=2\.[^&]{9}).*$/, "$1");
    await open(page, h);
    await expect(page.locator("#shared .bad")).toContainText(/link/);
    await expect(page.locator("#shared .bad")).toContainText(/damaged|lost/);
    // and the page still works
    await expect(page.locator("#part-list .row:not(.empty)")).not.toHaveCount(0);
  });
}

test("a link cut exactly between two parts says parts may be missing", async ({ page }) => {
  await open(page, (await linkTo(page, "1440p")).replace(/^(#s=2\.\w{5}\.\w{5}).*$/, "$1"));
  await expect(page.locator("#shared .bad")).toContainText(/only some of the parts/);
});

test("Back closes what's open instead of leaving the page", async ({ page }) => {
  await openFlat(page, "#preset=1080p");
  const url = page.url().replace(/#.*/, "");
  for (const [openIt, what] of [
    [() => page.locator('.row[data-cat="gpu"] .name').click(), ".picker"],
    [() => page.locator('.row[data-cat="gpu"] .det').click(), "#spec-card:not(.hidden)"],
    [() => page.locator("#shopping").click(), ".dialog"],
  ] as const) {
    await openIt();
    await expect(page.locator(what)).toHaveCount(1);
    await page.goBack();
    await expect(page.locator(what)).toHaveCount(0);
    expect(page.url().startsWith(url)).toBe(true);
    await expect(page.locator("#part-list .row:not(.empty)")).not.toHaveCount(0);
  }
});

test("the text for a forum has the shop, the date and a link for every price", async ({ page }) => {
  await openFlat(page, "#preset=1080p");
  await page.locator("#export").click();
  const md = await page.locator(".dialog textarea").inputValue();
  const rows = md.split("\n").filter((l) => /^\| (CPU|Motherboard|Memory|Video Card|Storage|Power Supply|Case)/.test(l));
  expect(rows.length).toBeGreaterThanOrEqual(7);
  for (const r of rows) expect(r).toMatch(/\]\(https?:[^)]+\) \| \$[\d,.]+ at \[[^\]]+\]\(https:[^)]+\) \(checked \w{3} \d+, \d{4}\)/);
});
