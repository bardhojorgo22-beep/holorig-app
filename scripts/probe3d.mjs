// 3D probe: `node scripts/probe3d.mjs <outdir> swift` = scenario screenshots (software GL);
// `node scripts/probe3d.mjs - gpu` (DPR=2 env optional) = fps on the real GPU. Run `npm run build` first.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const OUT = process.argv[2];
const MODE = process.argv[3] || "swift";
const PORT = 4181, BASE = `http://127.0.0.1:${PORT}`;
const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
process.on("exit", () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} });
for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(250); }
const args = MODE === "gpu"
  ? ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--disable-frame-rate-limit", "--disable-gpu-vsync"]
  : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ headless: true, args: MODE === "gpu" ? [...args, "--enable-gpu", "--headless=new"] : args });
const errors = [];
async function open(hash, q = "q=high") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DPR || 1) });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/builder/?${q}${hash}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 90_000 });
  await page.waitForFunction(() => !window.holorig?.view || window.holorig.view.settled(), null, { timeout: 90_000 });
  await page.waitForTimeout(800);
  return { page, ctx };
}
if (MODE === "gpu") {
  for (const q of ["q=high", "", "low=1"]) {
    const { page, ctx } = await open("#preset=1440p", q || "x=1");
    const r = await page.evaluate(async () => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const dbg = gl && gl.getExtension("WEBGL_debug_renderer_info");
      const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "?";
      // orbit the camera a bit while measuring so it isn't an idle frame
      const v = window.holorig.view;
      let n = 0; const t0 = performance.now();
      await new Promise((res) => { const f = () => { n++; v.stage.controls.autoRotate = true; v.stage.controls.autoRotateSpeed = 6; performance.now() - t0 < 6000 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
      let tris = 0, meshes = 0; v.stage.scene.traverseVisible((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return { tris: Math.round(tris), meshes, gpu, fps: Math.round((n / ((performance.now() - t0) / 1000)) * 10) / 10, quality: v.stage.quality, dpr: v.stage.renderer.getPixelRatio() };
    });
    console.log(JSON.stringify({ q: q || "auto", ...r }));
    await ctx.close();
  }
} else {
  const shots = [
    ["a-1440p", "#preset=1440p"],
    ["b-4k", "#preset=4k"],
    ["c-sff", "#preset=sff"],
    ["d-workstation", "#preset=workstation"],
  ];
  for (const [name, hash] of shots) {
    const { page, ctx } = await open(hash);
    await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 0, y: 64, width: 980, height: 836 } });
    console.log("shot", name);
    await ctx.close();
  }
  // front-radiator build + a 2-fan GPU, then exploded
  {
    const { page, ctx } = await open("#preset=1440p");
    await page.evaluate(() => { const h = window.holorig; const b = structuredClone(h.build); b.cooler = "arctic-liquid-freezer-iii-360"; b.case = "fractal-design-north"; b.gpu = "msi-geforce-rtx-5070-12g-ventus-2x-oc"; h.setBuild(b); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/e-swap-mid.png`, clip: { x: 0, y: 64, width: 980, height: 836 } });
    await page.waitForFunction(() => window.holorig.view.settled(), null, { timeout: 90_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/f-front-rad.png`, clip: { x: 0, y: 64, width: 980, height: 836 } });
    await page.click("#explode");
    await page.waitForFunction(() => window.holorig.view.settled(), null, { timeout: 90_000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/g-exploded.png`, clip: { x: 0, y: 64, width: 980, height: 836 } });
    await ctx.close();
  }
}
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no console errors");
await browser.close();
process.exit(0);
