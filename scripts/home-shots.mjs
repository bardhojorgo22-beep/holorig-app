#!/usr/bin/env node
/**
 * The pictures on the home page (public/home-img): a small copy of each starter build's picture, a PC pulled apart and
 * a graphics card that doesn't fit, both from our own 3D view. Needs the built site running (`npm run preview`).
 *   node scripts/home-shots.mjs             -> all
 *   node scripts/home-shots.mjs clash       -> just this one
 *   BASE=http://... node scripts/home-shots.mjs
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:4173", OUT = "public/home-img", W = 1040, H = 720, only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);
mkdirSync(OUT, { recursive: true });
for (const id of ["budget", "1080p", "1440p", "4k", "workstation", "sff", "sff-value"]) if (want(id)) await sharp(`public/builds-img/${id}.jpg`).resize(640, 336, { fit: "cover" }).webp({ quality: 74 }).toFile(`${OUT}/${id}.webp`);

const SHOTS = {
  explode: { hash: "#preset=1440p", pose: (view) => view.explodeTo(1), clip: { x: 205, y: 112, width: 650, height: 450 } },
  // the card and the case of the example in scripts/content/home.ts
  clash: { hash: "#preset=sff", gpu: "msi-geforce-rtx-5070-ti-16g-gaming-trio-oc", clip: { x: 195, y: 135, width: 650, height: 450 } },
};
if (Object.keys(SHOTS).some(want)) {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const [name, s] of Object.entries(SHOTS)) {
    if (!want(name)) continue;
    const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.6, reducedMotion: "reduce" })).newPage();
    page.setDefaultTimeout(240_000);
    await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
    await page.goto(`${BASE}/builder/?q=high&low=0${s.hash}`); // low=0: full quality also where the processor draws it
    await page.addStyleTag({ content: ".side,.site-header,.skip,.tour,.fix-bar,#labels,.stage-tools,.stage-foot,#stage-hint,#next-part,#status-pill,#moods,#case-color,#spec-card{display:none!important} body.builder{height:720px} .app{grid-template-columns:1fr!important}" });
    await page.waitForFunction(() => document.body.dataset.ready === "1" && window.holorig?.view.settled());
    if (s.gpu) await page.evaluate((gpu) => window.holorig.setBuild({ ...window.holorig.build, gpu }), s.gpu);
    if (s.pose) await page.evaluate(`(${s.pose})(window.holorig.view)`);
    await page.evaluate(() => window.dispatchEvent(new Event("resize")));
    await page.waitForTimeout(6000);
    await page.waitForFunction(() => window.holorig.view.settled());
    const png = await page.screenshot({ timeout: 240_000, clip: s.clip }); // the PC, without the empty room around it
    await sharp(png).webp({ quality: 80 }).toFile(`${OUT}/${name}.webp`);
    console.log(`  ✓ ${OUT}/${name}.webp`);
    await page.context().close();
  }
  await browser.close();
}
