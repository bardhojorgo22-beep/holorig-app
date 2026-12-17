/**
 * HQ texture set for desktops with a capable GPU (loaded with a dynamic import, so phones never download or build
 * it): fine detail maps generated once at startup, no extra network requests.
 *   - powder: a satin powder-coat grain (normal map) for the case, the PSU and painted extras;
 *   - brushed: long horizontal streaks (normal + roughness) for heatsinks, the CPU lid and metal trim.
 * They're applied while the parts are built, before the shaders are compiled, so nothing recompiles later.
 */
import * as THREE from "three";
import type { HqSet } from "./materials";

/** Whether this device gets the HQ set: not ?low, a fine pointer and a wide screen, a hardware GPU. ?hq=1 forces it. */
export function wantsHq(renderer: THREE.WebGLRenderer, low: boolean): boolean {
  const q = new URLSearchParams(location.search);
  if (q.get("hq") === "1") return true;
  if (q.get("hq") === "0" || low) return false;
  if (matchMedia("(pointer: coarse)").matches || window.innerWidth < 1024) return false;
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "");
  if (/swiftshader|llvmpipe|software|softpipe|basic render/i.test(name)) return false;
  return renderer.capabilities.maxTextureSize >= 8192;
}

/** Tileable value noise (wraps at `period` cells). */
function noise2(x: number, y: number, period: number, seed: number): number {
  const h = (i: number, j: number) => {
    const a = (((i % period) + period) % period) * 374761393 + (((j % period) + period) % period) * 668265263 + seed * 1442695041;
    const v = Math.imul(a ^ (a >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967295;
  };
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function normalFromHeight(hgt: Float32Array, n: number, strength: number): THREE.DataTexture {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = (i: number, j: number) => hgt[((j + n) % n) * n + ((i + n) % n)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const o = (y * n + x) * 4;
      data[o] = ((-dx / l) * 0.5 + 0.5) * 255;
      data[o + 1] = ((-dy / l) * 0.5 + 0.5) * 255;
      data[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      data[o + 3] = 255;
    }
  return tex(data, n);
}

function tex(data: Uint8Array, n: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function makeHqSet(renderer: THREE.WebGLRenderer): HqSet {
  const n = 512;
  // powder coat: fine multi-octave grain
  const p = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) p[y * n + x] = noise2(x / 2, y / 2, n / 2, 1) * 0.6 + noise2(x / 6, y / 6, n / 6, 2) * 0.4;
  const powder = normalFromHeight(p, n, 1.2);
  // brushed metal: streaks along x (row noise stretched 64:1), plus matching roughness variation
  const b = new Float32Array(n * n);
  const rough = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = noise2(x / 64, y * 1.0, n / 64, 3) * 0.7 + noise2(x / 16, y / 3, n / 16, 4) * 0.3;
      b[y * n + x] = v;
      const o = (y * n + x) * 4;
      const r = 150 + v * 80; // roughness lives in green
      rough[o] = rough[o + 1] = rough[o + 2] = r;
      rough[o + 3] = 255;
    }
  const brushed = normalFromHeight(b, n, 2.2);
  const brushedRough = tex(rough, n);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const t of [powder, brushed, brushedRough]) t.anisotropy = anisotropy;
  return { powder, brushed, brushedRough, anisotropy };
}
