#!/usr/bin/env node
/**
 * The share picture (public/og.jpg) and one picture per starter build (public/builds-img/*.jpg), taken with the site's
 * own photo mode. Needs a computer with a graphics chip that does WebGPU, and the built site running (`npm run preview`).
 *   node scripts/photos.mjs                 -> all of them (about 100 seconds each on a laptop)
 *   node scripts/photos.mjs budget og       -> just these
 *   BASE=http://... OUT=dir SAMPLES=160     -> another address, folder or quality
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:4173", OUT = process.env.OUT ?? "public", SAMPLES = Number(process.env.SAMPLES ?? 64);
const ALL = ["og", "budget", "1080p", "1440p", "4k", "workstation", "sff", "sff-value"];
const want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
mkdirSync(`${OUT}/builds-img`, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist", "--enable-gpu"] });
for (const id of want) {
  const og = id === "og";
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
  await page.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
  await page.goto(`${BASE}/builder/#preset=${og ? "4k" : id}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1" && window.holorig.view.settled(), null, { timeout: 60_000 });
  await page.addStyleTag({ content: ".side,.site-header,.skip,.tour,.fix-bar{display:none!important} body.builder{height:630px} .app{grid-template-columns:1fr!important}" });
  const jpg = await page.evaluate(async ([og, samples]) => {
    const frames = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
    window.dispatchEvent(new Event("resize"));
    await frames(5);
    const view = window.holorig.view;
    view.setRgb("subtle");
    view.setViewOffset(og ? -0.2 : 0);
    view.stage.frame(og ? 17 : 14.6);
    await frames(5);
    let ok, bad;
    const done = new Promise((r, j) => { ok = r; bad = j; });
    const photo = await view.openPhoto({ samples, onProgress: (s) => s === "done" && setTimeout(ok, 100), onClosed: () => bad(new Error("photo mode stopped")) });
    await done;
    const img = await createImageBitmap(await photo.png());
    const c = document.createElement("canvas");
    c.width = 1200; c.height = 630;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, 1200, 630);
    if (og) {
      await document.fonts.ready;
      const grad = g.createLinearGradient(64, 220, 120, 276);
      grad.addColorStop(0, "#5eead4"); grad.addColorStop(0.5, "#60a5fa"); grad.addColorStop(1, "#a78bfa");
      g.fillStyle = grad; g.beginPath(); g.roundRect(64, 222, 56, 56, 16); g.fill();
      g.fillStyle = "#0d111a"; g.beginPath(); g.roundRect(77, 235, 30, 30, 8); g.fill();
      g.fillStyle = "#eef2fa"; g.font = "800 54px Inter, system-ui"; g.fillText("HoloRig", 136, 269);
      g.fillStyle = "#c7d1e3"; g.font = "600 34px Inter, system-ui";
      g.fillText("Pick PC parts, see them", 64, 336); g.fillText("in 3D and know they fit.", 64, 380);
    }
    return c.toDataURL("image/jpeg", 0.86);
  }, [og, SAMPLES]);
  const file = og ? `${OUT}/og.jpg` : `${OUT}/builds-img/${id}.jpg`;
  writeFileSync(file, Buffer.from(jpg.split(",")[1], "base64"));
  console.log(`  ✓ ${file}`);
  await page.context().close();
}
await browser.close();
