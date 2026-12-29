#!/usr/bin/env node
/**
 * The pictures on the home page (public/home-img): each starter build in its own light, a PC pulled apart and
 * a graphics card that doesn't fit, both from our own 3D view. Needs the built site running (`npm run preview`).
 *   node scripts/home-shots.mjs             -> all
 *   node scripts/home-shots.mjs clash       -> just this one
 *   BASE=http://... node scripts/home-shots.mjs
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:4173", OUT = process.env.OUT ?? "public/home-img", W = 1040, H = 720, only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);
mkdirSync(OUT, { recursive: true });
/** One look per starter build, so the seven cards don't show the same white PC: light, case, turn and tilt in degrees, closeness, colour shift. */
const CARDS = {
  budget: ["aurora", "white", 0, 2, 0.76, 0], "sff-value": ["dusk", "white", 20, 5, 0.74, 45], "1080p": ["dusk", "black", -12, 2, 0.76, 0], sff: ["aurora", "black", 22, 8, 0.66, 315],
  "1440p": ["dusk", "white", 14, 2, 0.76, 300], "4k": ["dusk", "black", -16, 1, 0.78, 28], workstation: ["aurora", "black", 8, 4, 0.76, 50],
};
const toCard = (png, id) => sharp(png).modulate({ hue: CARDS[id][5], brightness: 1.12, saturation: 1.1 }).resize(800, 500).webp({ quality: 80 }).toFile(`${OUT}/${id}.webp`);
// CARDS_FROM=folder: 960 x 600 pictures already taken on a computer with a real graphics chip (much faster)
if (process.env.CARDS_FROM) for (const id of Object.keys(CARDS)) if (want(id)) await toCard(`${process.env.CARDS_FROM}/${id}.png`, id);
// BIG_FROM=folder: the same at 1200 x 630, for the build pages and shared links (public/builds-img). The 1440p one has no colour shift and no turn: /builds/ shows it until its 3D is ready.
if (process.env.BIG_FROM) for (const id of Object.keys(CARDS)) await sharp(`${process.env.BIG_FROM}/${id}.png`).modulate({ hue: id === "1440p" ? 0 : CARDS[id][5], brightness: id === "1440p" ? 1 : 1.12, saturation: id === "1440p" ? 1 : 1.1 }).jpeg({ quality: 84, mozjpeg: true }).toFile(`public/builds-img/${id}.jpg`);

const SHOTS = {
  explode: { hash: "#preset=1440p", pose: (view) => view.explodeTo(1), clip: { x: 205, y: 112, width: 650, height: 450 } },
  // the card and the case of the example in scripts/content/home.ts
  clash: { hash: "#preset=sff", gpu: "msi-geforce-rtx-5070-ti-16g-gaming-trio-oc", clip: { x: 195, y: 135, width: 650, height: 450 } },
};
const cards = process.env.CARDS_FROM ? [] : Object.keys(CARDS).filter(want);
if (cards.length || Object.keys(SHOTS).some(want)) {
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
  for (const id of cards) {
    const [mood, color, turn, tilt, k] = CARDS[id], page = await (await browser.newContext({ viewport: { width: 960, height: 600 }, reducedMotion: "reduce" })).newPage();
    page.setDefaultTimeout(240_000);
    await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
    await page.goto(`${BASE}/builder/?q=high&low=0#preset=${id}`);
    await page.addStyleTag({ content: ".side,.site-header,.skip,.tour,.fix-bar,#labels,.stage-tools,.stage-foot,#stage-hint,#next-part,#status-pill,#moods,#case-color,#spec-card{display:none!important} body.builder{height:600px} .app{grid-template-columns:1fr!important}" });
    await page.waitForFunction(() => document.body.dataset.ready === "1" && window.holorig?.view.settled());
    await page.evaluate(([mood, color, turn, tilt, k]) => {
      window.dispatchEvent(new Event("resize"));
      const v = window.holorig.view, c = v.stage.camera, t = v.stage.controls.target;
      v.setMood(mood, true); v.setCaseColor(color); v.setRgb("subtle"); v.setViewOffset(0);
      const d = c.position.clone().sub(t), r = d.length() * k, az = Math.atan2(d.x, d.z) + (turn * Math.PI) / 180, el = Math.asin(d.y / d.length()) + (tilt * Math.PI) / 180;
      c.position.set(t.x + r * Math.cos(el) * Math.sin(az), t.y + r * Math.sin(el), t.z + r * Math.cos(el) * Math.cos(az));
      v.stage.controls.update();
    }, [mood, color, turn, tilt, k]);
    await page.waitForTimeout(6000);
    await page.waitForFunction(() => window.holorig.view.settled());
    await toCard(await page.screenshot({ timeout: 240_000 }), id);
    console.log(`  ✓ ${OUT}/${id}.webp`);
    await page.context().close();
  }
  await browser.close();
}
