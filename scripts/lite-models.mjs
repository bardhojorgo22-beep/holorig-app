#!/usr/bin/env node
/**
 * The light 3D set for phones and slow connections: assets/models/*.glb -> public/models/lite.bin.
 * Textures at most 256 px, about a third of the triangles, meshopt; then all ten files in one gzip pack, because hosts send
 * .glb uncompressed. Layout after gunzip: uint32 header length, JSON { name: [offset, length] }, the files.
 * Read by src/scene/lite.ts. Node names are kept (the scene code looks meshes up by name).
 * Run: npm run lite-models
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { tmpdir } from "node:os";

const src = "assets/models", tmp = mkdtempSync(join(tmpdir(), "holorig-lite-"));
const cli = (...args) => execFileSync("npx", ["gltf-transform", ...args], { stdio: ["ignore", "ignore", "inherit"] });
const files = [];
for (const f of readdirSync(src).filter((x) => x.endsWith(".glb"))) {
  const at = (n) => join(tmp, `${n}-${f}`);
  cli("resize", join(src, f), at(1), "--width", "256", "--height", "256");
  cli("webp", at(1), at(2), "--quality", "70");
  cli("weld", at(2), at(3));
  cli("simplify", at(3), at(4), "--ratio", "0.3", "--error", "0.01");
  cli("meshopt", at(4), at(5), "--level", "high");
  files.push([f.replace(".glb", ""), readFileSync(at(5))]);
}
let offset = 0;
const index = {};
for (const [name, b] of files) { index[name] = [offset, b.length]; offset += b.length; }
const head = Buffer.from(JSON.stringify(index));
const len = Buffer.alloc(4);
len.writeUInt32LE(head.length);
const pack = gzipSync(Buffer.concat([len, head, ...files.map(([, b]) => b)]), { level: 9 });
writeFileSync("public/models/lite.bin", pack);
rmSync(tmp, { recursive: true, force: true });
for (const [name, b] of files) console.log(`${name.padEnd(15)} ${(b.length / 1024).toFixed(0).padStart(5)} KB`);
console.log(`lite.bin ${(pack.length / 1024).toFixed(0)} KB`);
