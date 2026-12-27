#!/usr/bin/env node
/**
 * The three step pictures on /for-shops/ (public/shop-img/<language>-<step>.jpg), taken from the demo shops.
 *   npm run build && npm run preview, then: BASE=http://127.0.0.1:4173 node scripts/shop-shots.mjs
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:4173", OUT = process.env.OUT ?? "public/shop-img";
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: "chromium", headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu", ...(process.env.ARGS ?? "").split(" ").filter(Boolean)] });
const jpg = (path) => ({ path, type: "jpeg", quality: 82 });
for (const [lang, owner, demo] of [["sq", "/for-shops/sq/", "/shop/demo-sq/"], ["en", "/for-shops/", "/shop/demo/"]]) {
  const c = await b.newContext({ viewport: { width: 390, height: 450 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light" });
  const p = await c.newPage();
  await p.goto(BASE + owner);
  const rows = await p.evaluate(() => { const n = {}; return document.querySelector("#example-list").textContent.trim().split("\n").filter((_, i) => i % 6 === 0).map((l) => l.split("\t")); });
  const money = (v) => (lang === "sq" ? `${Number(v).toLocaleString("en-US")} L` : `$${v}`);
  await p.setContent(`<style>body{margin:0;height:450px;background:#e8edf4;display:grid;place-items:center;font:15px system-ui;color:#10151f}table{background:#fff;border-collapse:collapse;width:346px;box-shadow:0 12px 34px #0002}td,th{border:1px solid #cfd6e0;padding:10px 11px;text-align:left}th{background:#1d6f42;color:#fff}td:last-child,th:last-child{text-align:right;white-space:nowrap}td:first-child{max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}</style><table><tr><th>${lang === "sq" ? "Produkti" : "Product"}</th><th>${lang === "sq" ? "Çmimi" : "Price"}</th></tr>${rows.slice(0, 8).map((r) => `<tr><td>${r[0]}</td><td>${money(r[1])}</td></tr>`).join("")}</table>`);
  await p.screenshot(jpg(`${OUT}/${lang}-1.jpg`));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(BASE + demo);
  await p.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
  await p.waitForTimeout(9000); // the camera's opening move, and the sharper models
  await p.screenshot({ ...jpg(`${OUT}/${lang}-2.jpg`), clip: { x: 0, y: 0, width: 390, height: 450 } });
  await p.locator(".send").click();
  await p.waitForTimeout(700);
  const box = await p.locator(".dialog textarea").boundingBox();
  await p.screenshot({ ...jpg(`${OUT}/${lang}-3.jpg`), clip: { x: 0, y: Math.max(0, box.y - 190), width: 390, height: 450 } });
  await c.close();
}
await b.close();
