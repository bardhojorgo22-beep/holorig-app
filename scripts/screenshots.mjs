#!/usr/bin/env node
/**
 * Playwright screenshots of the built site (run `npm run build` first; this starts `vite preview`).
 *   node scripts/screenshots.mjs            -> screenshots/*.png (home, valid build, errors, exploded, mobile)
 *   node scripts/screenshots.mjs --og       -> also public/og.png (1200x630 share preview) and favicon PNGs
 * Fails if any page logs a console error.
 */
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = "screenshots";
const OG = process.argv.includes("--og");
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

async function open(path, viewport = { width: 1440, height: 900 }, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: opts.dpr ?? 1, isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(`${path}: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
  await page.goto(BASE + path.replace(/^([^?#]*)(\?[^#]*)?/, (m, a, q) => a + (q ? q + "&q=high" : "?q=high")));
  console.log("    open", path); await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  await settle(page, opts.settle);
  return { page, ctx };
}
async function settle(page, extra = 600) {
  await page.waitForFunction(() => !window.holorig?.view || window.holorig.view.settled(), null, { timeout: 60_000 });
  await page.waitForTimeout(extra);
}
const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`  ✓ ${OUT}/${name}.png`);
};

console.log("screenshots:");
{
  const { page, ctx } = await open("/");
  await shot(page, "1-home");
  await ctx.close();
}
{
  const { page, ctx } = await open("/builder/#preset=1440p");
  await shot(page, "2-builder-valid");
  // click the GPU in 3D: spec card
  await page.click("#part-list .row[data-cat=gpu]");
  await page.waitForTimeout(500);
  await shot(page, "2b-picker-gpu");
  await page.keyboard.press("Escape");
  await page.click("#explode");
  await settle(page, 800);
  await shot(page, "4-exploded");
  await ctx.close();
}
{
  // a build with problems: DDR4 kit on an AM5 board, 4K card in a small case, small PSU
  const { page, ctx } = await open("/builder/#preset=4k");
  await page.evaluate(() => {
    const h = window.holorig;
    const b = structuredClone(h.build);
    b.ram = { id: "kingston-fury-beast-ddr4-32gb-3200-cl16-kf432c16bbk2-32", qty: 1 };
    b.case = "fractal-design-terra";
    b.psu = "corsair-cx650";
    h.setBuild(b);
  });
  await settle(page, 1500);
  await shot(page, "3-builder-errors");
  await ctx.close();
}
{
  const { page, ctx } = await open("/builder/#preset=1440p");
  await page.click("text=Build for me");
  await page.waitForSelector(".wiz-use");
  await page.click('.wiz-use[data-use="gaming-1440"]');
  await page.click(".dialog .go");
  await page.waitForSelector(".wiz-result, .wiz-out .issue", { timeout: 60_000 });
  await page.waitForTimeout(400);
  await shot(page, "7-wizard");
  await page.keyboard.press("Escape");
  await page.click("#compare");
  await page.waitForSelector(".cmp");
  await page.selectOption(".dialog select.b", "p:budget");
  await page.waitForTimeout(300);
  await shot(page, "8-compare");
  await ctx.close();
}
{
  const { page, ctx } = await open("/builder/#preset=1080p", { width: 390, height: 844 }, { mobile: true, dpr: 2 });
  await shot(page, "5-mobile-builder");
  await ctx.close();
}
{
  const { page, ctx } = await open("/", { width: 390, height: 844 }, { mobile: true, dpr: 2 });
  await shot(page, "5b-mobile-home");
  await ctx.close();
}
for (const p of ["/credits/", "/about/", "/privacy/", "/parts/", "/parts/amd-ryzen-7-9800x3d/", "/guides/", "/guides/how-much-psu-do-i-need/"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(`${p}: ${m.text()}`));
  await page.goto(BASE + p);
  await page.waitForTimeout(300);
  await shot(page, `6-${p.split("/").filter(Boolean).join("-")}`);
  await ctx.close();
}

if (OG) {
  // share preview: the 3D build, big and centred, with a slim title bar
  const { page, ctx } = await open("/builder/?og=1#preset=1440p", { width: 1200, height: 630 }, { settle: 3500 });
  await page.addStyleTag({ content: ".side,.site-header,.stage-tools,.stage-foot,.stage-hint,.status-pill,.skip{display:none!important} body.builder{height:630px} .app{grid-template-columns:1fr!important}" });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const t = document.createElement("div");
    t.innerHTML = `<div style="display:flex;align-items:center;gap:16px"><span style="width:56px;height:56px;border-radius:16px;background:linear-gradient(135deg,#5eead4,#60a5fa,#a78bfa);display:grid;place-items:center"><span style="width:30px;height:30px;border-radius:8px;background:#0d111a"></span></span><span style="font:800 54px Inter,system-ui;color:#eef2fa;letter-spacing:-1px">HoloRig</span></div><div style="font:600 30px Inter,system-ui;color:#c7d1e3;margin-top:14px;max-width:440px;line-height:1.25">Build your PC in 3D. Compatibility checks in plain English.</div>`;
    t.style.cssText = "position:fixed;left:64px;top:50%;transform:translateY(-50%);z-index:99";
    document.body.appendChild(t);
    // shift the camera target instead of the canvas, so the 3D background fills the whole image
    window.holorig?.view?.setViewOffset?.(-0.22);
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "public/og.png" });
  console.log("  ✓ public/og.png");
  await ctx.close();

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
