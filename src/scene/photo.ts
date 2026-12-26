/**
 * Photo mode: a path-traced picture of the build on screen. It follows light the way a camera sees it, so soft
 * shadows, reflections in the glass and floor, and the glow of the LEDs all come from the scene instead of tricks.
 *
 * It needs WebGPU and is its own download (view3d.ts imports it only when somebody presses the button). The live
 * view stays as it is: its meshes are copied into a studio scene with plain materials, because the tracer reads
 * material values, not our shader patches (materials.ts). What those patches do is baked in here.
 */
import type { Stage } from "./stage";
import * as THREE from "three/webgpu";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { PhysicalCamera } from "three-gpu-pathtracer";
import { WebGPUPathTracer } from "three-gpu-pathtracer/webgpu";
import { CleanUp } from "./clean";
import { FULL_RGB, globalUniforms, patchInfo, type PatchOptions } from "./materials";

export type PhotoStage = "preparing" | "rendering" | "done";
export interface PhotoOptions {
  /** The live view's PC (world transforms are kept). */
  root: THREE.Object3D;
  camera: THREE.PerspectiveCamera;
  floorY: number;
  width: number;
  height: number;
  pixelRatio: number;
  hdrUrl: string;
  /** What the camera focuses on (world). */
  focus: THREE.Vector3;
  samples?: number;
  /** false = leave the grain in (to compare). */
  clean?: boolean;
  /** The live view's lamps and backdrop colours. */
  light: ReturnType<Stage["lightNow"]>;
  onProgress?: (stage: PhotoStage, f: number) => void;
  onError?: (e: unknown) => void;
}

/** Enough for the clean-up pass to work from; more only sharpens fine shadows. */
const DEFAULT_SAMPLES = 48;
/** Camera angle around the PC that the lamps are placed for (stage.ts HOME_DIR). */
const HOME_TURN = Math.atan2(24, 70);
/** Lens blur: background and foreground just soften. Higher = sharper. */
const F_STOP = 0.07;
/** How much brighter LEDs are than on the live view, where bloom fakes their glow. */
const LED_GAIN = 5;

const toLinear = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const toByte = (l: number) => Math.round(255 * Math.min(1, Math.max(0, l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)));
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const generated = (t: THREE.Texture | null) => !!(t as THREE.DataTexture | null)?.isDataTexture;

/** The same hue curve as the live view's rainbow (materials.ts hrHue, deepened the way full mode does). */
export function rainbow(h: number): [number, number, number] {
  return [0, 2 / 3, 1 / 3].map((o) => {
    const f = (((h + o) % 1) + 1) % 1;
    const k = Math.min(1, Math.max(0, Math.abs(f * 6 - 3) - 1));
    return Math.pow(k * k * (3 - 2 * k), 1.7);
  }) as [number, number, number];
}

/**
 * Tangents for the surface-grain maps. Some faces of the imported case have collapsed texture coordinates, where the
 * usual maths divides by zero and the tracer paints them black; those get any direction along the surface instead.
 */
export function safeTangents(g: THREE.BufferGeometry): void {
  g.computeTangents();
  const n = g.getAttribute("normal"), t = g.getAttribute("tangent") as THREE.BufferAttribute;
  const N = new THREE.Vector3(), T = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < t.count; i++) {
    N.fromBufferAttribute(n, i);
    if (!(N.lengthSq() > 1e-8)) N.set(0, 1, 0);
    N.normalize();
    T.set(t.getX(i), t.getY(i), t.getZ(i));
    T.addScaledVector(N, -N.dot(T));
    if (!(T.lengthSq() > 1e-6)) T.crossVectors(Math.abs(N.y) < 0.9 ? up.set(0, 1, 0) : up.set(1, 0, 0), N);
    T.normalize();
    n.setXYZ(i, N.x, N.y, N.z);
    t.setXYZW(i, T.x, T.y, T.z, t.getW(i) < 0 ? -1 : 1);
  }
}

type Light = PhotoOptions["light"];

class Studio {
  readonly scene = new THREE.Scene();
  private owned: { dispose(): void }[] = [];
  private geos = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  private baked = new Map<string, THREE.Texture>();
  private bar: THREE.Texture | null = null;

  constructor(o: PhotoOptions, env: THREE.Texture) {
    o.root.updateMatrixWorld(true);
    const add = (src: THREE.Object3D) => {
      if (!src.visible) return;
      const mesh = src as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mesh.isMesh && mat?.isMeshStandardMaterial) {
        const glass = !!mat.userData.glass;
        const strip = patchInfo.get(mat)?.rainbow !== undefined && !mat.emissiveMap;
        const g = strip ? this.stripGeometry(mesh) : this.geometry(mesh.geometry);
        const made = glass ? this.glass() : this.material(mat, mesh);
        const put = (geo: THREE.BufferGeometry, material: THREE.Material) => {
          const m = new THREE.Mesh(geo, material);
          m.matrixAutoUpdate = false;
          m.matrix.copy(mesh.matrixWorld);
          // clear glass would otherwise put everything behind it in full shadow for the sampled lights
          if (glass) (m as THREE.Object3D & { visibleToShadowRays?: boolean }).visibleToShadowRays = false;
          this.scene.add(m);
        };
        const lit = made as THREE.MeshPhysicalMaterial;
        if (lit.emissiveMap && !strip && lit.emissiveIntensity > 0) {
          const [on, off] = this.splitLit(g, lit.emissiveMap);
          if (on) put(on, lit);
          if (off) {
            const dark = this.own(lit.clone());
            dark.emissiveMap = null;
            dark.emissive.setRGB(0, 0, 0);
            put(off, dark);
          }
        } else put(g, made);
      }
      for (const c of src.children) add(c);
    };
    add(o.root);
    // the set turns with the camera, like a photographer moving the backdrop and lamps around the subject
    const turn = new THREE.Group();
    turn.rotation.y = Math.atan2(o.camera.position.x - o.focus.x, o.camera.position.z - o.focus.z) - HOME_TURN;
    this.scene.add(turn);
    this.sweep(turn, o.floorY, o.light);
    this.lights(turn, o.light);
    this.inside(o.root, o.light);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.4;
    this.scene.environmentRotation.set(0, Math.PI * 0.35, 0);
    this.scene.background = this.backdrop();
  }

  private own<T extends { dispose(): void }>(x: T): T { this.owned.push(x); return x; }

  /** A private float copy: the tracer adds data to geometry, and the live view must not change. */
  private geometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
    const drawn = g.drawRange.count;
    const key = Number.isFinite(drawn) ? null : g;
    const hit = key && this.geos.get(key);
    if (hit) return hit;
    const out = this.own(new THREE.BufferGeometry());
    for (const n of ["position", "normal", "uv"]) {
      const a = g.getAttribute(n);
      if (!a) continue;
      const v = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) v[i * a.itemSize + c] = a.getComponent(i, c);
      out.setAttribute(n, new THREE.BufferAttribute(v, a.itemSize));
    }
    if (!out.getAttribute("uv")) out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(out.getAttribute("position").count * 2), 2));
    const total = g.index ? g.index.count : g.getAttribute("position").count;
    const n = Math.min(total, Number.isFinite(drawn) ? drawn : total);
    const ix = new Uint32Array(n);
    for (let i = 0; i < n; i++) ix[i] = g.index ? g.index.getX(i) : i;
    out.setIndex(new THREE.BufferAttribute(ix, 1));
    if (!out.getAttribute("normal")) out.computeVertexNormals();
    safeTangents(out);
    if (key) this.geos.set(key, out);
    return out;
  }

  /**
   * Every triangle of a glowing material is treated as a lamp, even where its texture is black, and thousands of dead
   * lamps mean grain. So the triangles that light up are split from the ones that don't.
   */
  private splits = new Map<string, [THREE.BufferGeometry | null, THREE.BufferGeometry | null]>();
  private splitLit(g: THREE.BufferGeometry, map: THREE.Texture): [THREE.BufferGeometry | null, THREE.BufferGeometry | null] {
    const key = `${g.uuid}|${map.uuid}`;
    const hit = this.splits.get(key);
    if (hit) return hit;
    const c = map.image as HTMLCanvasElement, W = c.width, H = c.height;
    const d = c.getContext("2d")!.getImageData(0, 0, W, H).data;
    const uv = g.getAttribute("uv"), ix = g.index!, on: number[] = [], off: number[] = [];
    const wrap = (v: number) => v - Math.floor(v);
    const bright = (u: number, v: number) => d[(Math.min(H - 1, Math.floor((map.flipY ? 1 - wrap(v) : wrap(v)) * H)) * W + Math.min(W - 1, Math.floor(wrap(u) * W))) * 4] > 10;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i), b = ix.getX(i + 1), e = ix.getX(i + 2);
      const [au, av, bu, bv, eu, ev] = [uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b), uv.getX(e), uv.getY(e)];
      // look at the texture all over the triangle, about once a pixel for ordinary sizes
      const n = Math.min(24, Math.max(2, Math.ceil(Math.max(Math.hypot((bu - au) * W, (bv - av) * H), Math.hypot((eu - au) * W, (ev - av) * H)))));
      let lit = false;
      for (let p = 0; p <= n && !lit; p++) for (let q = 0; q <= n - p && !lit; q++) lit = bright(au + ((bu - au) * p + (eu - au) * q) / n, av + ((bv - av) * p + (ev - av) * q) / n);
      (lit ? on : off).push(a, b, e);
    }
    const part = (list: number[]) => {
      if (!list.length) return null;
      const o = this.own(new THREE.BufferGeometry());
      for (const n of ["position", "normal", "uv", "tangent"]) o.setAttribute(n, g.getAttribute(n));
      o.setIndex(list);
      return o;
    };
    const out: [THREE.BufferGeometry | null, THREE.BufferGeometry | null] = [part(on), part(off)];
    this.splits.set(key, out);
    return out;
  }

  /** Light strips: the rainbow runs across the room, so each point's place on it goes into the texture coordinate. */
  private stripGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
    const g = this.own(this.geometry(mesh.geometry).clone());
    const p = g.getAttribute("position"), uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const phase = patchInfo.get(mesh.material as THREE.Material)!.rainbow! + globalUniforms.uTime.value * 0.05;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      uv.setXY(i, phase + (v.x + v.y) * 0.022, 0.5);
    }
    return g;
  }

  private material(src: THREE.MeshStandardMaterial, mesh: THREE.Mesh): THREE.Material {
    const info = patchInfo.get(src);
    const m = this.own(new THREE.MeshPhysicalMaterial({
      color: src.color, roughness: src.roughness, metalness: src.metalness, map: src.map, side: THREE.DoubleSide,
      // the live view's generated grain is finer than a pixel here: it would only add noise
      normalMap: generated(src.normalMap) ? null : src.normalMap, roughnessMap: generated(src.roughnessMap) ? null : src.roughnessMap, metalnessMap: src.metalnessMap,
      emissive: src.emissive, emissiveIntensity: src.emissiveIntensity, emissiveMap: src.emissiveMap,
    }));
    m.normalScale.copy(src.normalScale);
    if (info?.theme && info.theme.uOn.value > 0) this.theme(m, info.theme);
    if (info?.rainbow !== undefined) this.leds(m, src, info, mesh);
    return m;
  }

  private pixels(t: THREE.Texture, f: (d: Uint8ClampedArray, i: number) => void): THREE.Texture | null {
    const img = t.image as CanvasImageSource & { width: number; height: number };
    if (!img?.width) return null;
    const c = document.createElement("canvas");
    const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, c.width, c.height);
    const data = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < data.data.length; i += 4) f(data.data, i);
    g.putImageData(data, 0, 0);
    const out = this.own(new THREE.CanvasTexture(c));
    out.colorSpace = THREE.SRGBColorSpace;
    out.flipY = t.flipY;
    out.wrapS = t.wrapS;
    out.wrapT = t.wrapT;
    out.repeat.copy(t.repeat);
    out.offset.copy(t.offset);
    return out;
  }

  /** The case and fans are recoloured from their texture's brightness: do the same to the pixels. */
  private theme(m: THREE.MeshPhysicalMaterial, th: NonNullable<PatchOptions["theme"]>): void {
    const lo = th.uLo.value, hi = th.uHi.value, c = m.color.clone();
    const at = (r: number, g: number, b: number): [number, number, number] => {
      const k = smooth(0.08, 0.6, 0.299 * r * c.r + 0.587 * g * c.g + 0.114 * b * c.b);
      return [lo.r + (hi.r - lo.r) * k, lo.g + (hi.g - lo.g) * k, lo.b + (hi.b - lo.b) * k];
    };
    if (m.map) {
      const key = `t|${m.map.uuid}|${lo.getHex()}|${hi.getHex()}|${c.getHex()}`;
      const t = this.baked.get(key) ?? this.pixels(m.map, (d, i) => {
        const q = at(toLinear[d[i]], toLinear[d[i + 1]], toLinear[d[i + 2]]);
        d[i] = toByte(q[0]); d[i + 1] = toByte(q[1]); d[i + 2] = toByte(q[2]); d[i + 3] = 255;
      });
      if (t) {
        this.baked.set(key, t);
        m.map = t;
        m.color.setRGB(1, 1, 1);
        return;
      }
    }
    m.color.setRGB(...at(1, 1, 1));
  }

  /** LEDs become real lights: off, one soft colour, or the rainbow, like the RGB switch says. */
  private leds(m: THREE.MeshPhysicalMaterial, src: THREE.MeshStandardMaterial, info: PatchOptions, mesh: THREE.Mesh): void {
    const full = globalUniforms.uRgbRainbow.value > 0.5;
    const level = globalUniforms.uRgb.value * info.part.uRgbPart.value * (info.rainbowGain ?? 1) * LED_GAIN * (full ? 1 / FULL_RGB : 1);
    m.emissiveMap = null;
    if (level <= 0) { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; return; }
    m.emissiveIntensity = level;
    const soft = globalUniforms.uRgbColor.value, soft2 = globalUniforms.uRgbColor2.value;
    if (!src.emissiveMap) {
      m.emissive.setRGB(1, 1, 1);
      m.emissiveMap = this.colourBar(full);
      return;
    }
    const key = `e|${src.emissiveMap.uuid}`;
    const t = this.baked.get(key) ?? this.pixels(src.emissiveMap, (d, i) => {
      const l = Math.max(toLinear[d[i]] * src.emissive.r, toLinear[d[i + 1]] * src.emissive.g, toLinear[d[i + 2]] * src.emissive.b) * src.emissiveIntensity;
      d[i] = d[i + 1] = d[i + 2] = toByte(l); d[i + 3] = 255;
    });
    if (!t) { m.emissiveIntensity = 0; return; }
    this.baked.set(key, t);
    m.emissiveMap = t;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const p = mesh.geometry.boundingSphere!.center.clone().applyMatrix4(mesh.matrixWorld);
    const h = info.rainbow! + globalUniforms.uTime.value * 0.05 + (p.x + p.y) * 0.022;
    if (full) m.emissive.setRGB(...rainbow(h));
    else m.emissive.copy(soft).lerp(soft2, 0.5 + 0.5 * Math.sin(h * 2 * Math.PI));
  }

  /** One round of the strips' colours: the rainbow, or the mood's two colours (materials.ts). */
  private colourBar(full: boolean): THREE.Texture {
    if (this.bar) return this.bar;
    const n = 256, d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const c = full ? rainbow(i / n) : globalUniforms.uRgbColor.value.clone().lerp(globalUniforms.uRgbColor2.value, 0.5 + 0.5 * Math.sin((i / n) * 2 * Math.PI)).toArray() as [number, number, number]; d.set([toByte(c[0]), toByte(c[1]), toByte(c[2]), 255], i * 4); }
    const t = this.own(new THREE.DataTexture(d, n, 1));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return (this.bar = t);
  }

  private glass(): THREE.Material {
    return this.own(new THREE.MeshPhysicalMaterial({ color: 0xeaf0f2, roughness: 0.0, metalness: 0, transmission: 1, thickness: 0, ior: 1.5, side: THREE.DoubleSide }));
  }

  /** Seamless studio paper: a floor that curves up into the wall behind the PC, so there is no horizon line. Glossy
   *  under the PC, matt from there back, or the wall would mirror the lamps. */
  private sweep(to: THREE.Object3D, y: number, light: Light): void {
    const near = 260, back = -112, r = 75, top = 330, half = 420, pts: [number, number][] = [[near, 0], [-6, 0], [back + r, 0]];
    for (let i = 1; i <= 20; i++) { const a = (i / 20) * Math.PI / 2; pts.push([back + r - Math.sin(a) * r, r - Math.cos(a) * r]); }
    pts.push([back, top]);
    const pos: number[] = [], uv: number[] = [], ix: number[] = [];
    pts.forEach(([z, h], i) => {
      pos.push(-half, h, z, half, h, z); uv.push(0.5, i < 2 ? 0.25 : 0.75, 0.5, i < 2 ? 0.25 : 0.75);
      if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    });
    const g = this.own(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    // roughness lives in green: glossy in the front row of pixels, matt in the back one
    const gloss = this.own(new THREE.DataTexture(new Uint8Array([0, 36, 0, 255, 0, 210, 0, 255]), 1, 2));
    gloss.magFilter = gloss.minFilter = THREE.LinearFilter;
    gloss.needsUpdate = true;
    const m = this.own(new THREE.MeshPhysicalMaterial({ color: light.floor.clone().multiplyScalar(0.8), roughness: 1, roughnessMap: gloss, metalness: 0, side: THREE.DoubleSide }));
    const f = new THREE.Mesh(g, m);
    f.position.y = y;
    to.add(f);
  }

  /** The two lamps inside the case. The front one sits nearer the glass than in the live view, where nothing blocks it. */
  private inside(root: THREE.Object3D, light: Light): void {
    for (const [s, at] of [[light.lamp, [4.5, 7, 5.6]], [light.glow, [-5.5, -3, 3.2]]] as const) {
      if (s.power <= 0) continue;
      const l = new THREE.PointLight(s.color, s.power * 3.2, 0, 2);
      l.position.set(at[0], at[1], at[2]).applyMatrix4(root.matrixWorld);
      this.scene.add(l);
    }
  }

  /** Softboxes placed like the live view's lights: a big warm key, a cool fill, two strips that draw the edges. */
  private lights(parent: THREE.Object3D, light: Light): void {
    const box = (color: THREE.Color, power: number, w: number, h: number, at: [number, number, number], to: [number, number, number] = [0, 0, 0]) => {
      const l = new THREE.RectAreaLight(color, power, w, h);
      l.position.set(...at);
      l.lookAt(...to);
      parent.add(l);
      (l as THREE.Light & { visibleToCameraRays?: boolean }).visibleToCameraRays = false;
    };
    box(light.key.color, light.key.power * 4.6, 40, 40, [-46, 58, 52]);
    box(light.fill.color, light.fill.power * 2.5, 50, 50, [80, 24, 50]);
    // high enough that the glossy floor doesn't mirror them back at the camera
    box(light.rim.color, light.rim.power * 20, 44, 16, [-34, 108, -52]);
    box(light.rim2.color, light.rim2.power * 22, 44, 16, [50, 104, -44]);
    // a wash of light on the paper behind the PC, so its outline stands out
    // (between the backdrop's two brightest colours: orange light alone on dark paper comes out brown)
    const wall = light.wall[0].clone().lerp(light.wall[1], 0.75), peak = Math.max(wall.r, wall.g, wall.b);
    wall.multiplyScalar(1 / peak);
    wall.g = Math.pow(wall.g, 1.25);
    box(wall, 7 + peak * 130, 70, 20, [0, 96, -40], [0, 24, -120]);
  }

  private backdrop(): THREE.Texture {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#07080a");
    grad.addColorStop(0.42, "#101217");
    grad.addColorStop(0.5, "#1c1f27");
    grad.addColorStop(1, "#0a0b0e");
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 256);
    const t = this.own(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  }

  dispose(): void {
    for (const x of this.owned) x.dispose();
    this.owned = [];
  }
}

export class Photo {
  readonly canvas = document.createElement("canvas");
  private renderer!: THREE.WebGPURenderer;
  private tracer!: WebGPUPathTracer;
  private studio: Studio | null = null;
  private clean: CleanUp | null = null;
  private env: THREE.Texture | null = null;
  private cam = new PhysicalCamera();
  private raf = 0;
  private closed = false;
  private o: PhotoOptions;
  stage: PhotoStage = "preparing";

  constructor(o: PhotoOptions) { this.o = o; }

  async start(): Promise<void> {
    const o = this.o;
    this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: false, trackTimestamp: true, powerPreference: "high-performance" });
    this.renderer.onDeviceLost = () => { if (!this.closed) o.onError?.(new Error("the graphics device was lost")); };
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.45;
    const [env] = await Promise.all([new HDRLoader().loadAsync(o.hdrUrl), this.renderer.init()]);
    if (this.closed) { env.dispose(); this.renderer.dispose(); return; }
    env.mapping = THREE.EquirectangularReflectionMapping;
    this.env = env;
    this.renderer.setPixelRatio(o.pixelRatio);
    this.renderer.setSize(o.width, o.height, false);
    this.studio = new Studio(o, env);
    this.aim(o.camera, o.focus);
    const t = (this.tracer = new WebGPUPathTracer(this.renderer));
    t.maxBounces = 7;
    t.maxSamples = o.samples ?? DEFAULT_SAMPLES;
    // stray bright dots cost more than the last bit of accuracy
    t.clampDirect = 12;
    t.clampIndirect = 3;
    t.renderDelay = 0;
    t.dynamicLowRes = false;
    t.targetFrameTime = 30;
    if (o.clean !== false) t.setDenoiser((this.clean = new CleanUp()) as never);
    t.addEventListener("progress", (e) => { if (e.stage === "rendering") this.report("rendering", e.progress ?? 0); });
    t.addEventListener("complete", () => this.report("done", 1));
    await t.setScene(this.studio.scene, this.cam);
    if (this.closed) return this.free();
    const loop = () => {
      if (this.closed) return;
      try { t.renderSample(); } catch (e) { this.close(); o.onError?.(e); return; }
      // a finished picture stays on the canvas; nothing left to draw
      if (this.stage !== "done") this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  private report(s: PhotoStage, f: number): void {
    if (this.closed || (this.stage === "done" && s !== "done")) return;
    this.stage = s;
    this.o.onProgress?.(s, f);
  }

  private aim(camera: THREE.PerspectiveCamera, focus: THREE.Vector3): void {
    const c = this.cam;
    c.fov = camera.fov; c.aspect = camera.aspect; c.near = camera.near; c.far = camera.far;
    c.view = camera.view ? { ...camera.view } : null;
    c.position.copy(camera.position);
    c.quaternion.copy(camera.quaternion);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    c.focusDistance = Math.max(5, camera.position.distanceTo(focus));
    c.fStop = F_STOP;
  }

  /** The picture so far as a PNG. The canvas has to be drawn in the same task, or the browser hands back an empty one. */
  png(): Promise<Blob | null> {
    this.tracer.renderTo(null);
    return new Promise((r) => this.canvas.toBlob(r, "image/png"));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.remove();
    if (this.stage !== "preparing") this.free();
  }

  private free(): void {
    this.tracer?.dispose();
    this.clean?.dispose();
    this.studio?.dispose();
    this.env?.dispose();
    this.renderer?.dispose();
    this.studio = null;
  }
}
