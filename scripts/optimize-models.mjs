#!/usr/bin/env node
/**
 * Compress the 3D models for the web: assets/models/*.glb (the CC-BY sources, as prepared by the AR Lens)
 * -> public/models/*.glb. Textures become WebP (q85); geometry gets meshopt compression + quantization.
 * Node names and hierarchy are kept (the scene code looks up meshes like FAN_z_0 by name).
 * Run: npm run optimize-models
 */
import { execFileSync } from "node:child_process";
import { readdirSync, statSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const src = "assets/models", out = "public/models";
mkdirSync(out, { recursive: true });
const tmp = join(tmpdir(), `holorig-models-${process.pid}`);
mkdirSync(tmp, { recursive: true });
const cli = (args) => execFileSync("npx", ["gltf-transform", ...args], { stdio: ["ignore", "ignore", "inherit"] });
let before = 0, after = 0;
for (const f of readdirSync(src).filter((x) => x.endsWith(".glb"))) {
  const a = join(src, f), t = join(tmp, f), b = join(out, f);
  cli(["webp", a, t, "--quality", "85"]);
  cli(["meshopt", t, b, "--level", "medium"]);
  const s0 = statSync(a).size, s1 = statSync(b).size;
  before += s0; after += s1;
  console.log(`${f.padEnd(20)} ${(s0 / 1024).toFixed(0).padStart(6)} KB -> ${(s1 / 1024).toFixed(0).padStart(6)} KB`);
}
rmSync(tmp, { recursive: true, force: true });
console.log(`total ${(before / 1048576).toFixed(2)} MB -> ${(after / 1048576).toFixed(2)} MB`);
