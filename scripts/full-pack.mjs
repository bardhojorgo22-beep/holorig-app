#!/usr/bin/env node
/**
 * The full 3D set in one gzip download for computers: public/models/full.bin = every model the page draws (assets/models,
 * WebP textures, meshopt) and the light of the room (public/env/studio_small_09_512.hdr). Hosts send .glb and .hdr as they
 * are, so apart they are 2.2 MB in eleven requests. Same layout as lite.bin, read by src/scene/lite.ts.
 * Left out: the side panel (the page makes its own glass), and vertex colours and second texture coordinates nothing uses.
 * The room light keeps 6 of its 8 bits per colour (0.6 % off on average), which nearly halves it.
 * The separate files stay for browsers that can't unpack. Run after optimize-models: npm run full-pack
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

const src = "assets/models", tmp = mkdtempSync(join(tmpdir(), "holorig-full-"));
const cli = (...args) => execFileSync("npx", ["gltf-transform", ...args], { stdio: ["ignore", "ignore", "inherit"] });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = [];
for (const f of readdirSync(src).filter((x) => x.endsWith(".glb") && x !== "CaseSidePanel.glb")) {
  const at = (n) => join(tmp, `${n}-${f}`);
  cli("webp", join(src, f), at(1), "--quality", "85");
  const doc = await io.read(at(1));
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const c = p.getAttribute("COLOR_0"), usesSecond = JSON.stringify(p.getMaterial()?.getBaseColorTextureInfo()?.getTexCoord() ?? 0) !== "0";
    if (c && c.getArray().every((v) => v >= (c.getNormalized() ? 255 : 1))) p.setAttribute("COLOR_0", null).listAttributes();
    if (!usesSecond) p.setAttribute("TEXCOORD_1", null);
    if (p.getAttribute("COLOR_0")) console.log(`  ${f}: keeps its vertex colours`);
  }
  await io.write(at(2), doc);
  cli("meshopt", at(2), at(3), "--level", "high");
  files.push([f.replace(".glb", ""), readFileSync(at(3))]);
}
files.push(["env.hdr", roomLight(readFileSync("public/env/studio_small_09_512.hdr"))]);
rmSync(tmp, { recursive: true, force: true });

let offset = 0;
const index = {};
for (const [name, b] of files) { index[name] = [offset, b.length]; offset += b.length; }
const head = Buffer.from(JSON.stringify(index)), len = Buffer.alloc(4);
len.writeUInt32LE(head.length);
const pack = gzipSync(Buffer.concat([len, head, ...files.map(([, b]) => b)]), { level: 9 });
writeFileSync("public/models/full.bin", pack);
for (const [name, b] of files) console.log(`${name.padEnd(15)} ${(b.length / 1024).toFixed(0).padStart(5)} KB, ${(gzipSync(b, { level: 9 }).length / 1024).toFixed(0)} KB packed`);
console.log(`full.bin ${(pack.length / 1024).toFixed(0)} KB`);

/** The same picture as a plain .hdr whose bytes gzip well: colours rounded to 6 bits, no run-length coding of its own. */
function roomLight(b) {
  let at = b.indexOf("\n\n") + 2;
  const size = /-Y (\d+) \+X (\d+)\n/.exec(b.toString("latin1", at, at + 40));
  const H = +size[1], W = +size[2], out = [b.subarray(0, at + size[0].length)];
  at += size[0].length;
  for (let y = 0; y < H; y++) {
    at += 4;
    out.push(Buffer.from([2, 2, W >> 8, W & 255]));
    for (let c = 0; c < 4; c++) {
      const row = Buffer.alloc(W);
      for (let x = 0; x < W; ) {
        let n = b[at++];
        if (n > 128) { n -= 128; row.fill(b[at++], x, x + n); x += n; } else { b.copy(row, x, at, at + n); at += n; x += n; }
      }
      if (c < 3) for (let x = 0; x < W; x++) row[x] = Math.min(255, Math.round(row[x] / 4) * 4);
      // the format wants runs: plain stretches of 128
      for (let x = 0; x < W; x += 128) out.push(Buffer.from([Math.min(128, W - x)]), row.subarray(x, Math.min(W, x + 128)));
    }
  }
  return Buffer.concat(out);
}
