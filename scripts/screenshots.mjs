#!/usr/bin/env node
/**
 * Playwright screenshots of the built site (run `npm run build` first; this starts `vite preview`).
 *   node scripts/screenshots.mjs            -> docs/screenshots/*.jpg (every page, desktop + mobile, dark + light,
 *                                              builder valid / errors / exploded / picker / wizard / compare)
 *   node scripts/screenshots.mjs --only=xyz -> just the shots whose name contains xyz
 *   node scripts/screenshots.mjs --og       -> also the favicon PNGs (share and starter-build pictures: scripts/photos.mjs)
 *   --rgb=off|subtle|full                   -> the 3D viewer's RGB setting (default: the site default, subtle)
 *   --out=dir                               -> write the shots there instead of docs/screenshots
 * Fails if any page logs a console error.
 */
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = process.argv.find((a) => a.startsWith("--out="))?.slice(6) ?? "docs/screenshots";
const RGB = process.argv.find((a) => a.startsWith("--rgb="))?.slice(6);
const OG = process.argv.includes("--og");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
mkdirSync(OUT, { recursive: true });

const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort", "--bypass-lock"], { stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} };
process.on("exit", stop);
for (let i = 0; i < 120; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* not up yet */
  }
  await sleep(250);
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const MOBILE = { viewport: { width: 390, height: 844 }, mobile: true, dpr: 2 };

/** Open a page in a fresh context with the theme preset (as if chosen with the header toggle). */
async function open(path, { viewport, mobile = false, dpr = 1, theme = "dark", wait = 600 } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, colorScheme: theme });
  await ctx.addInitScript(([t, rgb]) => { localStorage.setItem("holorig.theme", t); localStorage.setItem("holorig.tour", "done"); if (rgb) localStorage.setItem("holorig.rgb", rgb); }, [theme, RGB]);
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(`${path}: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
  // full 3D quality on desktop (software GL would trip the watchdog); phones use the automatic setting
  const url = mobile ? path : path.replace(/^([^?#]*)(\?[^#]*)?/, (m, a, q) => a + (q ? q + "&q=high&hq=1" : "?q=high&hq=1"));
  await page.goto(BASE + url);
  await page.waitForLoadState("load");
  if (/^\/(builder\/)?(\?|#|$)/.test(path)) await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 90_000 });
  await settle(page, wait);
  return { page, ctx };
}
async function settle(page, extra = 600) {
  await page.waitForFunction(() => !window.holorig?.view || window.holorig.view.settled(), null, { timeout: 90_000 });
  await page.waitForTimeout(extra);
}
const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82 });
  console.log(`  ✓ ${OUT}/${name}.jpg`);
};
const want = (name) => !ONLY || name.includes(ONLY);

console.log("screenshots:");
const PAGES = [
  ["home", "/"],
  ["about", "/about/"],
  ["credits", "/credits/"],
  ["privacy", "/privacy/"],
  ["parts", "/parts/"],
  ["part-page", "/parts/amd-ryzen-7-9800x3d/"],
  ["guides", "/guides/"],
  ["guide", "/guides/how-much-psu-do-i-need/"],
];
const MOBILE_PAGES = new Set(["home", "part-page", "guide"]);

for (const theme of ["dark", "light"]) {
  for (const [name, path] of PAGES) {
    for (const [dev, opts] of [["desktop", DESKTOP], ["mobile", MOBILE]]) {
      const n = `${name}-${dev}-${theme}`;
      if ((dev === "mobile" && !MOBILE_PAGES.has(name)) || !want(n)) continue;
      const { page, ctx } = await open(path, { ...opts, theme });
      await shot(page, n);
      await ctx.close();
    }
  }
  // builder: valid build, a picker, exploded view
  for (const [dev, opts] of [["desktop", DESKTOP], ["mobile", MOBILE]]) {
    if (!want(`builder-valid-${dev}-${theme}`) && !want(`builder-exploded-${dev}-${theme}`) && !want(`builder-picker-${dev}-${theme}`)) continue;
    const { page, ctx } = await open("/builder/#preset=1440p", { ...opts, theme });
    await shot(page, `builder-valid-${dev}-${theme}`);
    if (dev === "mobile") {
      // exploded on a phone: short labels, laid out so none overlap
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click("#explode");
      await settle(page, 900);
      await shot(page, `builder-exploded-${dev}-${theme}`);
    }
    if (dev === "desktop") {
      // the motherboard picker: every board listed, the ones that don't fit say why
      await page.click("#part-list .row[data-cat=motherboard]");
      await page.waitForTimeout(500);
      await page.locator('.picker .prow[data-fit="error"]').first().scrollIntoViewIfNeeded();
      await page.locator(".picker .list").evaluate((l) => (l.scrollTop -= 160));
      await page.waitForTimeout(300);
      await shot(page, `builder-picker-misfit-${dev}-${theme}`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await page.click("#part-list .row[data-cat=gpu]");
      await page.waitForTimeout(600);
      await shot(page, `builder-picker-${dev}-${theme}`);
      await page.keyboard.press("Escape");
      await page.click("#explode");
      await settle(page, 900);
      await shot(page, `builder-exploded-${dev}-${theme}`);
    }
    await ctx.close();
  }
  // builder with problems: DDR4 kit on an AM5 board, a big card in a small case, a small PSU
  for (const [dev, opts] of [["desktop", DESKTOP], ["mobile", MOBILE]]) {
    if (!want(`builder-errors-${dev}-${theme}`)) continue;
    const { page, ctx } = await open("/builder/#preset=4k", { ...opts, theme });
    await page.evaluate(() => {
      const h = window.holorig;
      const b = structuredClone(h.build);
      b.ram = { id: "kingston-fury-beast-ddr4-32gb-3200-cl16-kf432c16bbk2-32", qty: 1 };
      b.case = "fractal-design-terra";
      b.psu = "corsair-cx650";
      h.setBuild(b);
    });
    await settle(page, 1500);
    if (dev === "mobile") await page.locator("#issues").scrollIntoViewIfNeeded();
    await shot(page, `builder-errors-${dev}-${theme}`);
    await ctx.close();
  }
  if (want(`builder-wizard-desktop-${theme}`)) {
    const { page, ctx } = await open("/builder/#preset=1440p", { ...DESKTOP, theme });
    await page.click("text=Build for me");
    await page.waitForSelector(".wiz-use");
    await page.click('.wiz-use[data-use="gaming-1440"]');
    await page.click(".dialog .go");
    await page.waitForSelector(".wiz-result, .wiz-out .issue", { timeout: 60_000 });
    await page.waitForTimeout(400);
    await shot(page, `builder-wizard-desktop-${theme}`);
    await page.keyboard.press("Escape");
    await page.click("#compare");
    await page.waitForSelector(".cmp");
    await page.selectOption(".dialog select.b", "p:budget");
    await page.waitForTimeout(300);
    await shot(page, `builder-compare-desktop-${theme}`);
    await ctx.close();
  }
}

if (OG) {
  const svg = readFileSync("public/favicon.svg", "utf8");
  for (const [name, size] of [["favicon-32.png", 32], ["apple-touch-icon.png", 180], ["icon-512.png", 512]]) {
    const c = await browser.newContext({ viewport: { width: size, height: size } });
    const pg = await c.newPage();
    await pg.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
    await pg.screenshot({ path: `public/${name}`, omitBackground: true });
    console.log(`  ✓ public/${name}`);
    await c.close();
  }
}

await browser.close();
stop();
if (errors.length) {
  console.error(`\n✖ ${errors.length} console error(s):\n  ` + errors.join("\n  "));
  process.exit(1);
}
console.log("\n✔ no console errors");
