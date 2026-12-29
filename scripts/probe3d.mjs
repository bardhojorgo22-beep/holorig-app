// 3D probe: `node scripts/probe3d.mjs <outdir> swift` = scenario screenshots (software GL);
// `node scripts/probe3d.mjs - gpu` (DPR=2 env optional) = fps on the real GPU. Run `npm run build` first.
// `node scripts/probe3d.mjs - numbers` = start time, download, draw calls, triangles, shader programs, time per picture, with
//   the computer's load beside them (above about 10 on 16 cores they say little). To compare two builds, serve both and set
//   BASES="old=http://127.0.0.1:4208 new=http://127.0.0.1:4206": they take turns, RUNS times (3). PHONE=1 = a phone's size.
//   On Windows the graphics chip is used; CHROME = path of the browser to start, if Playwright's own isn't there.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { cpus } from "node:os";
const OUT = process.argv[2];
const MODE = process.argv[3] || "swift";
const PORT = 4181, BASE = `http://127.0.0.1:${PORT}`;
if (MODE === "numbers") { await numbers(); process.exit(0); }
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

async function numbers() {
  const win = process.platform === "win32", phone = process.env.PHONE === "1";
  const sites = (process.env.BASES || "now=http://127.0.0.1:4173").split(" ").map((x) => x.split("="));
  const flags = win ? ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  /** Share of all processor cores in use over 2 seconds, this probe's own browser not started yet. */
  const busy = async () => {
    const sum = () => cpus().reduce((a, c) => { const t = c.times; return [a[0] + t.idle, a[1] + t.idle + t.user + t.sys + t.nice + t.irq]; }, [0, 0]);
    const a = sum(); await sleep(2000); const b = sum();
    return Math.round(100 * (1 - (b[0] - a[0]) / (b[1] - a[1])));
  };
  const all = new Map(sites.map(([n]) => [n, []]));
  for (let i = 0; i < Number(process.env.RUNS || 3); i++) for (const [name, base] of i % 2 ? [...sites].reverse() : sites) {
    const cpu = await busy();
    const b = await chromium.launch({ headless: true, args: flags, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem("holorig.tour", "done"));
    const page = await ctx.newPage(), net = await ctx.newCDPSession(page);
    let bytes = 0, files = 0;
    await net.send("Network.enable");
    net.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; files++; });
    await page.goto(`${base}/builder/?q=high#preset=1440p`);
    await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 120_000 });
    const start = { ready: Math.round(await page.evaluate(() => performance.now())), mb: Math.round(bytes / 1e4) / 100, files };
    await page.waitForFunction(() => window.holorig.view.settled(), null, { timeout: 120_000 });
    await page.waitForTimeout(phone ? 4000 : 800);
    const r = await page.evaluate(async () => {
      const v = window.holorig.view, s = v.stage, gl = s.renderer.getContext(), info = s.renderer.info, px = new Uint8Array(4);
      const name = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL), n = /swift|llvm/i.test(name) ? 5 : 60;
      // reading a pixel back waits for the picture to be finished
      const ms = (f) => { const a = []; f(); for (let i = 0; i < n; i++) { const t = performance.now(); f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } return Math.round(a.sort((x, y) => x - y)[n >> 1] * 10) / 10; };
      s.setMoving(true);
      const moving = ms(() => s.render()), shadow = ms(() => { s.requestShadow(); s.render(); });
      s.setMoving(false);
      const still = ms(() => s.render());
      info.autoReset = false; info.reset(); s.render();
      const calls = info.render.calls, tris = info.render.triangles;
      info.autoReset = true;
      let frames = 0;
      const was = s.render.bind(s), t0 = performance.now();
      s.render = () => { frames++; was(); };
      s.controls.autoRotate = true; s.controls.autoRotateSpeed = 6;
      await new Promise((d) => setTimeout(d, 4000));
      s.render = was;
      return { moving, shadow, still, fps: Math.round((frames / (performance.now() - t0)) * 10000) / 10, calls, tris, programs: info.programs.length, textures: info.memory.textures, geometries: info.memory.geometries, size: `${s.renderer.domElement.width}x${s.renderer.domElement.height}`, name };
    });
    await b.close();
    all.get(name).push({ ...start, ...r, cpu });
    if (!i) console.log(`${name}: ${r.name}, ${r.size}`);
    console.log(`${name} run ${i + 1}: ready ${start.ready} ms, ${start.mb} MB in ${start.files} files, moving ${r.moving} ms, with shadow ${r.shadow} ms, still ${r.still} ms, turning ${r.fps} fps | other programs used ${cpu}% of the processor`);
  }
  const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const [name, rs] of all) console.log(`${name} median of ${rs.length}: ` + ["ready", "mb", "files", "moving", "shadow", "still", "fps", "calls", "tris", "programs", "textures", "geometries", "cpu"].map((k) => `${k} ${mid(rs.map((r) => r[k]))}`).join(", "));
}
