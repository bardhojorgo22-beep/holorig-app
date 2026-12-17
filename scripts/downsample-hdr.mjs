#!/usr/bin/env node
/**
 * Halve an RGBE (.hdr) environment map with a 2x2 box filter and write it RLE-encoded.
 * The 1k Poly Haven HDRI (CC0) is used for PBR reflections only, where 512 px is plenty after PMREM.
 *   node scripts/downsample-hdr.mjs assets/env/studio_small_09_1k.hdr public/env/studio_small_09_512.hdr
 */
import { readFileSync, writeFileSync } from "node:fs";

const [inp, outp] = process.argv.slice(2);
const buf = readFileSync(inp);
let pos = 0;
const line = () => { let s = ""; while (buf[pos] !== 0x0a) s += String.fromCharCode(buf[pos++]); pos++; return s; };
if (!line().startsWith("#?")) throw new Error("not a Radiance HDR file");
for (let l = line(); l !== ""; l = line()) {}
const m = /-Y (\d+) \+X (\d+)/.exec(line());
if (!m) throw new Error("unsupported orientation");
const H = +m[1], W = +m[2];
const px = new Float32Array(W * H * 3);
const scan = new Uint8Array(W * 4);
for (let y = 0; y < H; y++) {
  if (buf[pos] === 2 && buf[pos + 1] === 2 && ((buf[pos + 2] << 8) | buf[pos + 3]) === W) {
    pos += 4;
    for (let c = 0; c < 4; c++) {
      for (let x = 0; x < W; ) {
        let n = buf[pos++];
        if (n > 128) { n -= 128; const v = buf[pos++]; while (n--) scan[(x++) * 4 + c] = v; }
        else while (n--) scan[(x++) * 4 + c] = buf[pos++];
      }
    }
  } else { scan.set(buf.subarray(pos, pos + W * 4)); pos += W * 4; }
  for (let x = 0; x < W; x++) {
    const e = scan[x * 4 + 3], f = e ? Math.pow(2, e - 136) : 0;
    for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = scan[x * 4 + c] * f;
  }
}
const w = W >> 1, h = H >> 1;
const parts = [Buffer.from(`#?RADIANCE\n# downsampled from ${inp.split("/").pop()} (Poly Haven, CC0)\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`, "latin1")];
const row = new Uint8Array(w * 4);
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const rgb = [0, 0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let c = 0; c < 3; c++) rgb[c] += px[((2 * y + dy) * W + 2 * x + dx) * 3 + c] / 4;
    const v = Math.max(...rgb);
    if (v < 1e-32) { row.set([0, 0, 0, 0], x * 4); continue; }
    const e = Math.ceil(Math.log2(v) + 1e-9);
    const sc = 256 / Math.pow(2, e);
    row.set([Math.min(255, Math.floor(rgb[0] * sc)), Math.min(255, Math.floor(rgb[1] * sc)), Math.min(255, Math.floor(rgb[2] * sc)), e + 128], x * 4);
  }
  const out = [2, 2, w >> 8, w & 255];
  for (let c = 0; c < 4; c++) {
    const ch = Array.from({ length: w }, (_, x) => row[x * 4 + c]);
    for (let x = 0; x < w; ) {
      let run = 1;
      while (x + run < w && run < 127 && ch[x + run] === ch[x]) run++;
      if (run >= 3) { out.push(128 + run, ch[x]); x += run; continue; }
      let lit = 1;
      while (x + lit < w && lit < 128 && !(x + lit + 2 < w && ch[x + lit] === ch[x + lit + 1] && ch[x + lit] === ch[x + lit + 2])) lit++;
      out.push(lit, ...ch.slice(x, x + lit)); x += lit;
    }
  }
  parts.push(Buffer.from(out));
}
writeFileSync(outp, Buffer.concat(parts));
console.log(`${W}x${H} -> ${w}x${h}: ${(buf.length / 1024).toFixed(0)} KB -> ${(Buffer.concat(parts).length / 1024).toFixed(0)} KB`);
