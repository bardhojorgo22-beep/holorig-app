/**
 * Part visuals. Ported from the AR Lens web port (holorig/web/src/scene/parts.ts, itself a port of the Lens'
 * Meshes/RealModels.ts, CaseExtras.ts, RealOverlays.ts and PartTheme.ts) and extended so one model per
 * category can stand in for any real part: RAM stick count, AIO pump + radiator, low-profile coolers,
 * 2.5" drives, case-fan count and RGB on/off.
 *
 * Axes as in the Lens: x right (case front = +X), y up, z toward the viewer. Units: cm (the PC is a
 * roughly half-scale desk model, like the Lens).
 */
import { BAY_DRIVE, M2_SIZE, shroudTop } from "./drives";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Geo } from "./geo";
import { litePack, wantsLite } from "./lite";
import { PartUniforms, ThemeUniforms, applyFinish, globalUniforms, makePartUniforms, patchMaterial, perforationTexture, stripMaterial, solidMaterial } from "./materials";

export type PartKind = "PCCase" | "CaseSidePanel" | "Motherboard" | "CPU" | "CPUCooler" | "RAM" | "GPU" | "PSU" | "Storage";
export type ModelKey = PartKind | "Fan";

/** The size every GLB was exported at (Lens HoloRigMeshes defaults). */
export const DEFAULT_PART_SIZE_CM: { [K in PartKind]: [number, number, number] } = {
  PCCase: [20, 20, 9.5],
  CaseSidePanel: [19.5, 19.5, 0.3],
  Motherboard: [11, 13.5, 0.5],
  CPU: [1.8, 1.8, 0.3],
  CPUCooler: [5, 6, 3.5],
  RAM: [1.0, 6, 1.4],
  GPU: [11, 5, 2],
  PSU: [6.6, 3.8, 6.2],
  Storage: [4.4, 3, 0.4],
};

/** How one part should look, derived from its data (see visualSpec.ts). */
export interface VisualOpts {
  /** RAM: number of sticks. */
  sticks?: number;
  /** PCCase: visible case fans, and whether they are RGB. */
  fanCount?: number;
  fanRgb?: boolean;
  /** CPUCooler. */
  cooler?: { type: "air" | "aio"; lowProfile: boolean; radiatorFans: number; rgb: boolean; mount?: "top" | "front" | "side" | "bottom" | "rear"; headroom?: number };
  /** RAM: lit heat-spreaders. */
  rgb?: boolean;
  /** GPU: fans on the cooler shroud (1-3). */
  gpuFans?: number;
  /** Storage. */
  drives?: ("m2" | "2.5")[];
}

interface SubModel {
  model: ModelKey;
  pos: [number, number, number];
  rot?: [number, number, number];
  scale?: number;
}
interface RealSpec {
  fit: "uniform" | "box";
  axis?: 0 | 1 | 2;
  subs?: SubModel[];
  colMul?: number;
  matte?: boolean;
}

/** Case fan mounts (Lens RealModels.CASE_FANS + two top mounts), in the 20 x 20 x 9.5 cm case frame. */
const CASE_FAN_MOUNTS: SubModel[] = [
  { model: "Fan", pos: [8.95, 6.45, -0.4], rot: [0, 90, 0] },
  { model: "Fan", pos: [8.95, 0, -0.4], rot: [0, 90, 0] },
  { model: "Fan", pos: [8.95, -6.45, -0.4], rot: [0, 90, 0] },
  { model: "Fan", pos: [-9.25, 5.6, -0.4], rot: [0, -90, 0] },
  { model: "Fan", pos: [-1.2, 9.05, -0.4], rot: [90, 0, 0] },
  { model: "Fan", pos: [5.2, 9.05, -0.4], rot: [90, 0, 0] },
];

const SPECS: { [K in PartKind]: RealSpec } = {
  PCCase: { fit: "box", colMul: 0.6 },
  CaseSidePanel: { fit: "box" },
  Motherboard: { fit: "box" },
  CPU: { fit: "uniform", axis: 0 },
  CPUCooler: { fit: "box", subs: [{ model: "Fan", pos: [2.6, 0, 2.75], rot: [0, 90, 0], scale: 0.97 }] },
  RAM: { fit: "uniform", axis: 1 },
  GPU: { fit: "uniform", axis: 0 },
  PSU: { fit: "uniform", axis: 0, matte: true, colMul: 0.72 },
  Storage: { fit: "uniform", axis: 0 },
};

/** Imported materials whose emissive map is the animated ARGB rainbow. */
const RAINBOW_MATERIALS = /(^|\/)(M_Cover|Atlas|Front)$/;
/** RgbGlow RGB_PHASE: each part's place on the rainbow. */
const RGB_PHASE: { [K in PartKind]?: number } = { GPU: 0.0, CPUCooler: 0.22, RAM: 0.4, PCCase: 0.62 };

/** Case, fan and bracket colours (sRGB, dark to light). */
export type CaseColor = "white" | "black";
type Shell = { [k: string]: [number[], number[]] };
const PALETTE: { [k in CaseColor]: Shell } = {
  white: {
    PCCase: [[0.8, 0.81, 0.83], [0.93, 0.935, 0.94]],
    Fan: [[0.8, 0.81, 0.84], [0.94, 0.945, 0.95]],
    FanDark: [[0.16, 0.17, 0.19], [0.26, 0.27, 0.3]],
    CaseMetal: [[0.5, 0.52, 0.55], [0.7, 0.72, 0.75]],
  },
  // not pure black: that hid the detail inside
  black: {
    PCCase: [[0.13, 0.137, 0.153], [0.24, 0.25, 0.272]],
    Fan: [[0.11, 0.115, 0.13], [0.2, 0.208, 0.23]],
    FanDark: [[0.11, 0.115, 0.13], [0.2, 0.208, 0.23]],
    CaseMetal: [[0.26, 0.27, 0.295], [0.4, 0.415, 0.445]],
  },
};

const MODEL_KEYS: ModelKey[] = ["PCCase", "Motherboard", "CPU", "CPUCooler", "RAM", "GPU", "PSU", "Storage", "Fan"];

/** Free a visual that was detached with rebuild(..., keepOld = true) once its exit animation ends. */
export function disposeVisual(g: THREE.Object3D): void {
  g.parent?.remove(g);
  disposeTree(g);
}

/** One drive of the Storage part: `n` counts within its kind (M.2 slot, or place in the bay). */
export interface DriveNode { g: THREE.Group; m2: boolean; n: number }

export interface PartVisual {
  kind: PartKind;
  /** Positioned by the explode layout. */
  slot: THREE.Group;
  /** Swap pop / hover lift. */
  pop: THREE.Group;
  /** Fitted to the variant size; rebuilt on swaps. */
  visual: THREE.Group;
  uniforms: PartUniforms;
  rotors: THREE.Object3D[];
  size: THREE.Vector3;
  opts: VisualOpts;
}

export interface CaseRig {
  top: THREE.Object3D;
  front: THREE.Object3D;
  cables: THREE.Object3D;
  floorGlow: THREE.Mesh;
  topBase: THREE.Vector3;
  frontBase: THREE.Vector3;
  /** Tempered-glass side panel facing the viewer: slides off and fades as the PC explodes. */
  glass: THREE.Mesh;
  glassBase: THREE.Vector3;
}

export class PartFactory {
  private models = new Map<ModelKey, THREE.Group>();
  private themes: { [key: string]: ThemeUniforms } = {};
  caseRig: CaseRig | null = null;

  /** Case colour; `root` holds the parts already built. */
  private color: CaseColor = "white";
  setColor(color: CaseColor, root?: THREE.Object3D): void {
    this.color = color;
    for (const [key, th] of Object.entries(this.themes)) {
      const [lo, hi] = PALETTE[color][key];
      th.uLo.value.setRGB(lo[0], lo[1], lo[2], THREE.SRGBColorSpace);
      th.uHi.value.setRGB(hi[0], hi[1], hi[2], THREE.SRGBColorSpace);
    }
    root?.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.userData.shell) this.tone(x as THREE.MeshStandardMaterial);
    });
  }

  /** Colour a panel made by paint(). */
  private tone(m: THREE.MeshStandardMaterial): void {
    const [key, i] = m.userData.shell as [string, number], c = PALETTE[this.color][key][i];
    m.color.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  }

  constructor() {
    for (const key of ["PCCase", "Fan", "FanDark"]) {
      const p = PALETTE.white[key];
      this.themes[key] = {
        uLo: { value: new THREE.Color().setRGB(p[0][0], p[0][1], p[0][2], THREE.SRGBColorSpace) },
        uHi: { value: new THREE.Color().setRGB(p[1][0], p[1][1], p[1][2], THREE.SRGBColorSpace) },
        uOn: { value: 1 },
      };
    }
  }

  /** The full models were loaded (load with `full`): build with them from now on. */
  use(models: Map<ModelKey, THREE.Group>): void {
    this.models = models;
  }

  /** Loads every GLB in parallel; resolves when all are in. */
  async load(base: string, onProgress?: (f: number) => void, full = false): Promise<Map<ModelKey, THREE.Group>> {
    const loader = new GLTFLoader();
    // models are meshopt-compressed (scripts/optimize-models.mjs); decode in two workers, off the main thread.
    // WebAssembly needs 'wasm-unsafe-eval' in the CSP (public/_headers; e2e/headers.spec.ts checks it).
    MeshoptDecoder.useWorkers?.(2);
    loader.setMeshoptDecoder(MeshoptDecoder);
    let done = 0;
    const models = new Map<ModelKey, THREE.Group>();
    const lite = !full && wantsLite() ? await litePack(base) : null;
    await Promise.all(
      MODEL_KEYS.map(async (k) => {
        const small = lite?.get(k);
        const gltf = small ? await loader.parseAsync(small, "") : await loader.loadAsync(`${base}models/${k}.glb`);
        gltf.scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          for (const t of [m?.map, m?.normalMap, m?.roughnessMap, m?.metalnessMap, m?.emissiveMap]) if (t) t.anisotropy = 8; // sharp at an angle
        });
        models.set(k, gltf.scene);
        done++;
        onProgress?.(done / MODEL_KEYS.length);
      })
    );
    if (!full) this.models = models;
    return models;
  }

  private paint(u: PartUniforms, key: string, level: "hi" | "lo", rough: number, perf = 0): THREE.MeshStandardMaterial {
    let map: THREE.Texture | null = null;
    if (perf > 0) {
      map = perforationTexture().clone();
      map.repeat.set(perf, perf);
      map.needsUpdate = true;
    }
    // satin powder coat (the case) or brushed steel (brackets)
    const m = solidMaterial(u, 0xffffff, key === "CaseMetal" ? rough : Math.max(rough, 0.58), key === "CaseMetal" ? 0.55 : 0.04, { map });
    m.userData.shell = [key, level === "hi" ? 1 : 0];
    this.tone(m);
    return m;
  }

  createPart(kind: PartKind, size: THREE.Vector3, opts: VisualOpts = {}): PartVisual {
    const slot = new THREE.Group();
    slot.name = "Part_" + kind;
    const pop = new THREE.Group();
    slot.add(pop);
    const pv: PartVisual = { kind, slot, pop, visual: new THREE.Group(), uniforms: makePartUniforms(), rotors: [], size: size.clone(), opts };
    this.rebuild(pv, size, opts);
    return pv;
  }

  /** (Re)build the part's visual at `size` with `opts` (part swaps). */
  rebuild(pv: PartVisual, size: THREE.Vector3, opts: VisualOpts = {}, keepOld = false): THREE.Group | null {
    const old = pv.visual;
    pv.pop.remove(old);
    if (!keepOld) disposeTree(old);
    pv.visual = new THREE.Group();
    pv.visual.name = pv.kind + "Visual";
    pv.pop.add(pv.visual);
    pv.size.copy(size);
    pv.opts = opts;
    pv.rotors = [];
    pv.uniforms.uRgbPart.value = 1;
    const kind = pv.kind;
    const spec = SPECS[kind];
    const def = DEFAULT_PART_SIZE_CM[kind];
    const sx = size.x / def[0], sy = size.y / def[1], sz = size.z / def[2];
    const u = spec.fit === "uniform" ? [sx, sy, sz][spec.axis || 0] : Math.min(sx, sy, sz);
    const own = spec.fit === "box" ? new THREE.Vector3(sx, sy, sz) : new THREE.Vector3(u, u, u);
    if (kind === "GPU") {
      // length drives the scale; thickness (slots) and height follow the card within limits that keep fans round
      own.y = u * Math.max(0.9, Math.min(1.12, sy / u));
      own.z = u * Math.max(0.7, Math.min(1.6, sz / u));
    }

    if (kind === "RAM") {
      this.buildRam(pv, Math.max(1, Math.min(4, opts.sticks ?? 2)));
      // module height off the board follows the kit (low-profile vs tall heat spreaders); lighting only on RGB kits
      const k = size.z / DEFAULT_PART_SIZE_CM.RAM[2];
      pv.visual.scale.z = k;
      pv.visual.position.z = ((k - 1) * DEFAULT_PART_SIZE_CM.RAM[2]) / 2; // grow away from the board
      if (opts.rgb === false) pv.uniforms.uRgbPart.value = 0;
    } else if (kind === "CPUCooler" && opts.cooler?.type === "aio") {
      this.buildAio(pv, opts.cooler);
    } else if (kind === "Storage") {
      this.buildDrives(pv, opts.drives?.length ? opts.drives : ["m2"]);
    } else {
      const h = this.place(pv.visual, kind, new THREE.Vector3(), undefined, own);
      this.restyle(h, kind, kind, spec, pv);
      for (const s of spec.subs || []) {
        const ps = spec.fit === "box" ? new THREE.Vector3(s.pos[0] * sx, s.pos[1] * sy, s.pos[2] * sz) : new THREE.Vector3(s.pos[0] * u, s.pos[1] * u, s.pos[2] * u);
        // the cooler fan keeps its round shape when the tower is squashed (low profile)
        const k = (s.scale || 1) * (spec.fit === "box" ? Math.min(sx, Math.max(sy, 0.45)) : u);
        const fh = this.place(pv.visual, s.model, ps, s.rot, new THREE.Vector3(k, k, k));
        this.restyle(fh, kind, s.model, spec, pv);
      }
      if (kind === "CPUCooler" && opts.cooler && !opts.cooler.rgb) pv.uniforms.uRgbPart.value = 0;
      if (kind === "GPU") this.gpuFanCount(pv, Math.max(1, Math.min(3, opts.gpuFans ?? 3)));
    }
    if (kind === "PCCase") {
      this.caseRig = this.buildCaseExtras(pv, size.x, size.y, size.z);
      this.buildCaseFans(pv, size, opts.fanCount ?? 4, opts.fanRgb ?? false);
    }
    if (kind === "PSU") this.psuOverlay(pv, size.x);
    pv.visual.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.userData.partKind = kind;
    });
    return keepOld ? old : null;
  }

  private place(parent: THREE.Object3D, key: ModelKey, pos: THREE.Vector3, rot: [number, number, number] | undefined, scale: THREE.Vector3): THREE.Group {
    const holder = new THREE.Group();
    holder.name = "Real_" + key;
    holder.position.copy(pos);
    if (rot) holder.rotation.set((rot[0] * Math.PI) / 180, (rot[1] * Math.PI) / 180, (rot[2] * Math.PI) / 180, "ZYX");
    holder.scale.copy(scale).multiplyScalar(100); // GLBs are in metres
    const src = this.models.get(key);
    if (src) holder.add(src.clone(true));
    parent.add(holder);
    return holder;
  }

  private restyle(holder: THREE.Object3D, kind: PartKind, model: ModelKey, spec: RealSpec, pv: PartVisual, fanTheme: "Fan" | "FanDark" = "Fan"): void {
    holder.traverse((o) => {
      if (o.name.indexOf("FAN_") === 0) pv.rotors.push(o);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      const m = src.clone();
      const rainbow = !!src.emissiveMap && RAINBOW_MATERIALS.test(src.name);
      if (model === kind) m.color.multiplyScalar(spec.colMul || 1);
      // finishes: satin powder-coat case and PSU, a brushed CPU lid and heatsink, matte PCBs and labels; parts
      // whose model carries its own metal / roughness maps (GPU, board, fans, memory) keep them
      if (kind === "PCCase" && model === "PCCase") {
        m.metalness = 0.04;
        m.roughness = 0.6;
        applyFinish(m, "powder", 3);
      } else if (spec.matte) {
        m.metalness = 0.12;
        m.roughness = 0.68;
        applyFinish(m, "powder", 3);
      } else if (kind === "CPU") {
        const lid = src.name === "CPU.000";
        m.metalness = lid ? 0.9 : 0;
        m.roughness = lid ? 0.32 : 0.78;
        if (lid) applyFinish(m, "brushed", 2);
      } else if (kind === "CPUCooler" && model === "CPUCooler") {
        applyFinish(m, "brushed", 3);
      } else if (kind === "Storage") {
        m.metalness = 0.05;
        m.roughness = 0.72;
      } else if (!m.metalnessMap) {
        m.metalness = 0.2;
        m.roughness = 0.55;
      }
      // solid, never see-through: imported meshes include thin shells and cards
      m.transparent = false;
      m.opacity = 1;
      m.depthWrite = true;
      m.side = THREE.DoubleSide;
      if (rainbow) m.emissiveIntensity = Math.max(m.emissiveIntensity, 1);
      const themeKey = model === "Fan" ? fanTheme : kind === "PCCase" && model === "PCCase" ? "PCCase" : null;
      patchMaterial(m, {
        part: pv.uniforms,
        rainbow: rainbow ? RGB_PHASE[kind] ?? 0 : undefined,
        rainbowGain: rainbow ? 2.2 : undefined,
        theme: themeKey ? this.themes[themeKey] : undefined,
      });
      mesh.material = m;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }

  // ------------------------------------------------------------- GPU: 1-3 fans
  /** The model has three rotors (FAN_z_0..2, end to end). Fewer fans: hide the extras and cap their openings with solid shroud plates. */
  private gpuFanCount(pv: PartVisual, n: number): void {
    if (n >= 3) return;
    const rotors = pv.rotors.filter((r) => r.name.startsWith("FAN_z_")).sort((a, b) => a.name.localeCompare(b.name));
    if (rotors.length !== 3) return;
    // keep the outer two for 2 fans, the middle one for 1 fan
    const hide = n === 2 ? [rotors[1]] : [rotors[0], rotors[2]];
    const plate = solidMaterial(pv.uniforms, 0x1b1d21, 0.42, 0.55);
    const ring = solidMaterial(pv.uniforms, 0x2b2e34, 0.35, 0.7);
    for (const r of hide) {
      r.visible = false;
      pv.rotors = pv.rotors.filter((x) => x !== r);
      const box = new THREE.Box3().setFromObject(r);
      const sz = box.getSize(new THREE.Vector3());
      const radius = Math.max(sz.x, sz.y) * 0.5;
      const c = box.getCenter(new THREE.Vector3());
      const local = pv.visual.worldToLocal(c.clone());
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, Math.max(0.04, sz.z * 0.5), 40).rotateX(Math.PI / 2), plate);
      cap.position.copy(local);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.035, 8, 40), ring);
      trim.position.copy(local);
      trim.position.z += sz.z * 0.26;
      for (const m of [cap, trim]) {
        m.castShadow = m.receiveShadow = true;
        m.userData.partKind = "GPU";
        pv.visual.add(m);
      }
    }
  }

  // ------------------------------------------------------------- RAM: N sticks with heat spreaders + light bars
  private buildRam(pv: PartVisual, sticks: number): void {
    const u = pv.uniforms;
    const spec = SPECS.RAM;
    const H = 6, D = 1.4, pitch = 0.42;
    const black = solidMaterial(u, 0x141518, 0.25, 0.4);
    const silver = solidMaterial(u, 0xc9ccd2, 0.3, 0.8);
    const g = new Geo();
    const st = 0.38;
    for (let i = 0; i < sticks; i++) {
      const cx = (i - (sticks - 1) / 2) * pitch;
      const h = this.place(pv.visual, "RAM", new THREE.Vector3(cx, 0, 0), undefined, new THREE.Vector3(1, 1, 1));
      this.restyle(h, "RAM", "RAM", spec, pv);
      const bar = Math.min(0.2, D * 0.15);
      g.cbox(black, cx - 0.04, -H / 2 + 0.05, -D / 2 + D * 0.2, cx + st * 0.36, H / 2 - 0.05, D / 2 - bar, 0.03);
      g.box(silver, cx + st * 0.36, -H * 0.26, D * 0.01, cx + st * 0.37, H * 0.02, D * 0.09);
      g.box(stripMaterial(u, (RGB_PHASE.RAM || 0) + i * 0.06), cx - st * 0.42, -H / 2 + H * 0.03, D / 2 - bar, cx + st * 0.42, H / 2 - H * 0.03, D / 2);
    }
    pv.visual.add(g.build("RAM_Overlay"));
  }

  // ------------------------------------------------------------- AIO: pump on the CPU + radiator under the lid
  private buildAio(pv: PartVisual, c: NonNullable<VisualOpts["cooler"]>): void {
    const u = pv.uniforms;
    const g = new Geo();
    const pumpBody = solidMaterial(u, 0x1a1c20, 0.35, 0.5);
    const pumpCap = solidMaterial(u, 0x2a2d33, 0.25, 0.7);
    const rad = solidMaterial(u, 0x1c1e22, 0.55, 0.6);
    const fins = this.paint(u, "CaseMetal", "lo", 0.5, 6);
    const tube = solidMaterial(u, 0x111214, 0.7, 0);
    // pump block over the CPU (cooler slot origin sits on the CPU, z toward the viewer)
    g.cyl(pumpBody, [0, 0, 0.6], "z", 1.25, 0.6, 32);
    g.cyl(pumpCap, [0, 0, 1.25], "z", 1.05, 0.08, 32);
    if (c.rgb) g.ring(stripMaterial(u, RGB_PHASE.CPUCooler || 0, 3.4), [0, 0, 1.3], "z", 0.95, 0.07, 32);
    const fans = Math.max(1, c.radiatorFans);
    const L = fans * 3.05 + 0.6;
    const rz = 0.6;
    // where the compatibility check mounted it: under the lid (top, default) or behind the front panel
    // (front; side and bottom mounts are drawn at the front too). Slot origin = case (2, 5.5, -1.7), front = +x.
    const front = c.mount === "front" || c.mount === "side" || c.mount === "bottom";
    if (!front) {
      // the radiator's top face sits just under the lid; its fans hang below it
      const ry = Math.min(2.9, (c.headroom ?? 3.6) - 0.7), rx0 = -2 - L / 2 + 1.5;
      g.cbox(rad, rx0, ry, rz - 2.2, rx0 + L, ry + 0.7, rz + 1.6, 0.08);
      g.box(fins, rx0 + 0.3, ry + 0.02, rz - 2.0, rx0 + L - 0.3, ry + 0.68, rz + 1.4);
      const hose = Math.max(0.2, ry - 1.3);
      g.cyl(tube, [-0.6, 1.3 + hose / 2, 0.9], "y", 0.16, hose, 10);
      g.cyl(tube, [0.6, 1.3 + hose / 2, 0.9], "y", 0.16, hose, 10);
      pv.visual.add(g.build("AIO"));
      for (let i = 0; i < fans; i++) {
        const fx = rx0 + 0.3 + 1.5 + i * 3.05;
        const h = this.place(pv.visual, "Fan", new THREE.Vector3(fx, ry - 0.45, rz - 0.3), [90, 0, 0], new THREE.Vector3(0.95, 0.95, 0.95));
        this.restyle(h, "CPUCooler", "Fan", SPECS.CPUCooler, pv, "FanDark");
      }
    } else {
      const rx = 5.4, cy = -4.2, ry0 = cy - L / 2;
      g.cbox(rad, rx, ry0, rz - 2.2, rx + 0.7, ry0 + L, rz + 1.6, 0.08);
      g.box(fins, rx + 0.02, ry0 + 0.3, rz - 2.0, rx + 0.68, ry0 + L - 0.3, rz + 1.4);
      // hoses run across to the radiator, tubes at the bottom (pump above the radiator top: no trapped air)
      g.cyl(tube, [2.7, -0.5, 0.9], "x", 0.16, 5.4, 10);
      g.cyl(tube, [2.7, 0.5, 0.9], "x", 0.16, 5.4, 10);
      pv.visual.add(g.build("AIO"));
      for (let i = 0; i < fans; i++) {
        const fy = ry0 + 0.3 + 1.5 + i * 3.05;
        const h = this.place(pv.visual, "Fan", new THREE.Vector3(rx - 0.45, fy, rz - 0.3), [0, 90, 0], new THREE.Vector3(0.95, 0.95, 0.95));
        this.restyle(h, "CPUCooler", "Fan", SPECS.CPUCooler, pv, "FanDark");
      }
    }
    if (!c.rgb) pv.uniforms.uRgbPart.value = 0;
  }

  // ------------------------------------------------------------- storage: M.2 sticks and/or 2.5" drives
  /** Each drive is a group of its own; the rig puts them in their places (visual.userData.drives). */
  private buildDrives(pv: PartVisual, drives: ("m2" | "2.5")[]): void {
    const u = pv.uniforms;
    const shell = solidMaterial(u, 0x2c2f35, 0.4, 0.6);
    const label = solidMaterial(u, 0x111214, 0.6, 0);
    const pcb = solidMaterial(u, 0x101820, 0.6, 0.1);
    const gold = solidMaterial(u, 0xd8b25a, 0.35, 0.8);
    const { length: L, width: W, thick: T } = M2_SIZE;
    const nodes: DriveNode[] = [];
    let m2 = 0, bay = 0;
    for (const d of drives.slice(0, 4)) {
      const g = new Geo();
      const node = new THREE.Group();
      if (d === "m2") {
        // origin = the plugged-in end; the stick runs to the left of it, its label facing out
        const k = L / DEFAULT_PART_SIZE_CM.Storage[0];
        const h = this.place(node, "Storage", new THREE.Vector3(-L / 2, 0, T / 2 + 0.006), undefined, new THREE.Vector3(k, k, k));
        this.restyle(h, "Storage", "Storage", SPECS.Storage, pv);
        g.box(pcb, -L, -W / 2, -T / 2, -0.12, W / 2, T / 2);
        g.box(gold, -0.12, -W / 2 + 0.05, -T / 2, 0.04, W / 2 - 0.05, T / 2);
      } else {
        // a 2.5" drive lying flat in its bay; origin = the middle of its underside
        const [w, h, l] = BAY_DRIVE;
        g.cbox(shell, -w / 2, 0, -l / 2, w / 2, h, l / 2, 0.06);
        g.box(label, -w / 2 + 0.4, h + 0.001, -l / 2 + 0.5, w / 2 - 0.4, h + 0.01, l / 2 - 0.5);
      }
      node.add(g.build(d === "m2" ? "M2_Drive" : "SATA_Drive"));
      node.name = d === "m2" ? `M2_${m2}` : `Bay_${bay}`;
      nodes.push({ g: node, m2: d === "m2", n: d === "m2" ? m2++ : bay++ });
      pv.visual.add(node);
    }
    // the first one gives the part its place (label, camera): an M.2 stick if there is one
    nodes.sort((a, b) => Number(b.m2) - Number(a.m2) || a.n - b.n);
    pv.visual.userData.drives = nodes;
  }

  // ------------------------------------------------------------- case fans (count + RGB follow the picked fans)
  private buildCaseFans(pv: PartVisual, size: THREE.Vector3, count: number, rgb: boolean): void {
    const sx = size.x / 20, sy = size.y / 20, sz = size.z / 9.5;
    const k = Math.min(sx, sy, sz);
    const n = Math.max(0, Math.min(CASE_FAN_MOUNTS.length, count));
    for (let i = 0; i < n; i++) {
      const s = CASE_FAN_MOUNTS[i];
      // smaller cases get fewer front fans (they fall outside the shorter front panel)
      if (size.y < 18 && i === 2) continue;
      const pos = new THREE.Vector3(s.pos[0] * sx, s.pos[1] * sy, s.pos[2] * sz);
      const h = this.place(pv.visual, "Fan", pos, s.rot, new THREE.Vector3(k, k, k));
      this.restyle(h, "PCCase", "Fan", SPECS.PCCase, pv, rgb ? "Fan" : "FanDark");
      if (!rgb) h.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.emissive) m.emissiveIntensity = 0; });
    }
  }

  // ------------------------------------------------------------- CaseExtras.buildCaseExtras (Lens)
  private buildCaseExtras(pv: PartVisual, W: number, H: number, D: number): CaseRig {
    const root = pv.visual;
    const u = pv.uniforms;
    const w = W / 2, h = H / 2, d = D / 2;
    const sx = W / 20, sy = H / 20, sz = D / 9.5;
    const p0 = RGB_PHASE.PCCase || 0;
    const PAINT = this.paint(u, "PCCase", "hi", 0.35);
    const PAINT_PERF_FINE = this.paint(u, "PCCase", "hi", 0.45, 22);
    const METAL_PERF = this.paint(u, "CaseMetal", "hi", 0.4, 3);
    const CABLE = solidMaterial(u, new THREE.Color().setRGB(0.27, 0.28, 0.3, THREE.SRGBColorSpace), 0.55);
    const PLUG = solidMaterial(u, new THREE.Color().setRGB(0.2, 0.205, 0.22, THREE.SRGBColorSpace), 0.45, 0.2);
    const EDGE_SHADE = solidMaterial(u, new THREE.Color().setRGB(0.62, 0.625, 0.635, THREE.SRGBColorSpace), 0.6);
    const rgb = (ph: number) => stripMaterial(u, ph);

    const shell = new Geo();
    const ys = shroudTop(H);
    const xs1 = w - 2.3 * sx;
    const xs0 = -w + 0.45;
    shell.box(PAINT_PERF_FINE, xs0, ys - 0.3, -d + 0.35, xs1 - 0.3, ys, d - 1.0);
    shell.box(PAINT, xs0, ys - 0.3, d - 1.0, xs1, ys, d - 0.25);
    shell.box(PAINT, xs0, ys - 1.2, d - 0.55, xs1, ys - 0.3, d - 0.25);
    shell.box(PAINT, xs1 - 0.3, -h + 0.3, -d + 0.35, xs1, ys - 0.3, d - 0.55);
    // strips thinner than about 0.25 cm fall between pixels and look dashed
    const t = 0.26, zf = d - 0.55;
    shell.box(rgb(p0), w - 1.15, ys + 0.3, zf - t, w - 1.15 + t, h - 1.4, zf);
    shell.box(rgb(p0 + 0.15), -w + 1.4, h - 1.25 - t, zf - t, w - 1.6, h - 1.25, zf);
    shell.box(rgb(p0 + 0.3), xs0 + 0.6, ys - 0.24, d - 0.25, xs1 - 0.4, ys + 0.03, d - 0.1);
    shell.box(rgb(p0 + 0.45), -w + 0.8, -h + 0.08, d, w - 0.4, -h + 0.38, d + 0.14);
    shell.box(rgb(p0 + 0.5), w, -h + 0.08, -d + 0.6, w + 0.14, -h + 0.38, d);
    root.add(shell.build("Case_Shell"));

    const floorGlow = makeFloorGlow(-w + 1, w + 1, -d + 1, d + 2.2, -h + 0.03, 4.5);
    root.add(floorGlow);

    // tempered glass on the viewer's side: dark tint, glossy, reflections only (kept out of bloom, AO and outlines)
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b0e12, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.14, envMapIntensity: 2.6, depthWrite: false });
    glassMat.userData.glass = true;
    patchMaterial(glassMat, { part: u });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W - 2.6 * sx, H - 1.6 * sy), glassMat);
    const glassBase = new THREE.Vector3(-0.6 * sx, -0.1 * sy, d + 0.06);
    glass.position.copy(glassBase);
    glass.name = "Case_Glass";
    glass.renderOrder = 3;
    glass.userData.noPick = true;
    root.add(glass);

    const top = new Geo();
    const tt = 0.95, ov = 0.6, bv = 0.14;
    const tx0 = -w - 0.1, tx1 = w + ov, tz0 = -d - 0.1, tz1 = d + 0.1, rim = 1.0;
    top.box(PAINT_PERF_FINE, tx0 + rim, 0.1, tz0 + rim, tx1 - rim - 0.4, tt - 0.16, tz1 - rim);
    top.cbox(PAINT, tx0, 0, tz0, tx0 + rim, tt, tz1, bv);
    top.cbox(PAINT, tx1 - rim - 0.4, 0, tz0, tx1, tt, tz1, bv);
    top.cbox(PAINT, tx0 + rim - bv, 0, tz0, tx1 - rim - 0.4 + bv, tt, tz0 + rim, bv);
    top.cbox(PAINT, tx0 + rim - bv, 0, tz1 - rim, tx1 - rim - 0.4 + bv, tt, tz1, bv);
    top.box(EDGE_SHADE, tx0 + rim, tt - 0.2, tz1 - rim - 0.06, tx1 - rim - 0.4, tt - 0.12, tz1 - rim);
    top.cbox(PAINT, w + 0.05, -1.2 * sy, tz0, tx1, 0.1, tz1, 0.1);
    const topBase = new THREE.Vector3(0, h, 0);
    const topSo = top.build("Case_TopPanel");
    topSo.position.copy(topBase);
    root.add(topSo);

    const front = new Geo();
    const fy0 = -h + 0.45, fy1 = h - 1.2 * sy, fb = 0.75;
    const hx = w + 0.3, hz = d + 0.1;
    const fz0 = -d - 0.1 - hz, fz1 = d + 0.1 - hz;
    front.box(PAINT_PERF_FINE, -0.2, fy0 + fb, fz0 + fb, 0.22, fy1 - fb, fz1 - fb);
    front.box(PAINT, -0.25, fy0, fz0, 0.25, fy0 + fb, fz1);
    front.box(PAINT, -0.25, fy1 - fb, fz0, 0.25, fy1, fz1);
    front.box(PAINT, -0.25, fy0 + fb, fz0, 0.25, fy1 - fb, fz0 + fb);
    front.box(PAINT, -0.25, fy0 + fb, fz1 - fb, 0.25, fy1 - fb, fz1);
    const frontBase = new THREE.Vector3(hx, 0, hz);
    const frontSo = front.build("Case_FrontPanel");
    frontSo.position.copy(frontBase);
    root.add(frontSo);

    const metal = new Geo();
    const qx0 = -w + 0.28, qx1 = -w + 0.42;
    for (let i = 0; i < 7; i++) {
      const y0 = (-4.6 + i * 0.86) * sy;
      metal.box(METAL_PERF, qx0, y0, -3.9 * sz, qx1, y0 + 0.7 * sy, 0.7 * sz);
      metal.box(PLUG, qx1, y0 + 0.2 * sy, 0.55 * sz, qx1 + 0.22, y0 + 0.5 * sy, 0.85 * sz);
    }
    root.add(metal.build("Theme_CaseMetal"));

    const cab = new Geo();
    const run = (a: number[], b: number[], r: number) => {
      const dd = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const ax = Math.abs(dd[0]) > Math.abs(dd[1]) ? (Math.abs(dd[0]) > Math.abs(dd[2]) ? 0 : 2) : Math.abs(dd[1]) > Math.abs(dd[2]) ? 1 : 2;
      const c: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      cab.cyl(CABLE, c, ax === 0 ? "x" : ax === 1 ? "y" : "z", r, Math.abs(dd[ax]) / 2 + r * 0.6, 10);
    };
    // the power cables are their own object (cables.ts); this is the front fans' lead along the floor
    run([w - 1.6 * sx, -h + 0.5, -3.2 * sz], [-1.5 * sx, -h + 0.5, -3.2 * sz], 0.09);
    const cables = cab.build("Theme_Cables");
    root.add(cables);

    return { top: topSo, front: frontSo, cables, floorGlow, topBase, frontBase, glass, glassBase };
  }

  /** CaseExtras.updateCasePanels: lid lifts + tilts, front panel slides + swings, cables hide. */
  updateCasePanels(amount: number, door = 0): void {
    const c = this.caseRig;
    if (!c) return;
    const t = Math.max(0, Math.min(1, amount * 1.15));
    const a = t * t * (3 - 2 * t);
    const d2r = Math.PI / 180;
    c.top.position.copy(c.topBase).add(new THREE.Vector3(-0.6 * a, 3.2 * a, 0));
    c.top.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 0, 1), 4 * d2r * a)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 13 * d2r * a));
    c.front.position.copy(c.frontBase).add(new THREE.Vector3(4 * a, 0, 0));
    c.front.rotation.set(0, -30 * d2r * a, 0);
    c.cables.visible = amount < 0.03;
    // the glass comes off first: slides toward the viewer and fades, gone before the parts pass through it
    const g = Math.max(0, Math.min(1, amount / 0.3));
    c.glass.position.copy(c.glassBase).add(new THREE.Vector3(0, 0, 6 * (1 - Math.pow(1 - g, 3))));
    (c.glass.material as THREE.MeshStandardMaterial).opacity = 0.14 * (1 - g) * (1 - 0.85 * Math.min(1, door * 4));
    // assembled: the glass swings open like a door, hinged at the back edge, while a part goes in or out
    const half = (c.glass.geometry as THREE.PlaneGeometry).parameters.width / 2;
    const ang = -1.9 * door * door * (3 - 2 * door);
    c.glass.rotation.y = ang;
    c.glass.position.x += half * (Math.cos(ang) - 1);
    c.glass.position.z -= half * Math.sin(ang);
    c.glass.visible = g < 0.999;
  }

  setFloorGlowTime(t: number): void {
    const m = this.caseRig?.floorGlow.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value = t;
  }

  // ------------------------------------------------------------- RealOverlays.psuOverlay (Lens)
  private psuOverlay(pv: PartVisual, W: number): void {
    const u = pv.uniforms;
    const g = new Geo();
    const c = (r: number) => new THREE.Color().setRGB(r, r, r * 1.02, THREE.SRGBColorSpace);
    const PLATE = solidMaterial(u, c(0.25), 0.45, 0.45);
    const SOCKET = solidMaterial(u, c(0.1), 0.6);
    const KEY = solidMaterial(u, c(0.36), 0.5, 0.2);
    const GRILLE = solidMaterial(u, c(0.46), 0.3, 0.7);
    const WELL = solidMaterial(u, c(0.085), 0.8);
    const TRIM = solidMaterial(u, c(0.3), 0.35, 0.5);
    const hx = W / 2, hy = W * (2.05 / 6.6), hz = W * (1.81 / 6.6);
    g.box(PLATE, hx, -hy * 0.8, -hz * 0.86, hx + 0.05, hy * 0.72, hz * 0.86);
    const row = (yc: number, widths: number[]) => {
      const gap = hz * 0.08;
      const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
      let z = -total / 2;
      for (const w of widths) {
        g.box(SOCKET, hx + 0.05, yc - hy * 0.2, z, hx + 0.14, yc + hy * 0.2, z + w);
        g.box(KEY, hx + 0.05, yc + hy * 0.21, z + w * 0.35, hx + 0.11, yc + hy * 0.27, z + w * 0.65);
        z += w + gap;
      }
    };
    row(hy * 0.3, [hz * 0.62, hz * 0.4, hz * 0.4]);
    row(-hy * 0.36, [hz * 0.36, hz * 0.36, hz * 0.36, hz * 0.36]);
    const r = hy * 0.86, cx = -hx * 0.18, z0 = hz;
    g.cyl(WELL, [cx, 0, z0 + 0.01], "z", r * 0.97, 0.012, 28);
    g.ring(TRIM, [cx, 0, z0 + 0.04], "z", r * 1.06, r * 0.06, 28);
    for (const k of [0.8, 0.6, 0.4]) g.ring(GRILLE, [cx, 0, z0 + 0.04], "z", r * k, r * 0.025, 24);
    for (let i = 0; i < 4; i++) g.boxRotZ(GRILLE, [cx, 0, z0 + 0.04], r * 1.9, r * 0.05, 0.03, (i * Math.PI) / 4 + Math.PI / 8);
    g.cyl(TRIM, [cx, 0, z0 + 0.05], "z", r * 0.18, 0.03, 16);
    pv.visual.add(g.build("PSU_Overlay"));
  }
}

/** Soft additive rainbow halo on the floor under the case (CaseExtras floorHalo). */
function makeFloorGlow(x0: number, x1: number, z0: number, z1: number, y: number, spread: number): THREE.Mesh {
  const w = x1 - x0 + spread * 2, d = z1 - z0 + spread * 2;
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const cx = ((x0 + x1) / 2).toFixed(3), cz = ((z0 + z1) / 2).toFixed(3);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uHalf: { value: new THREE.Vector2((x1 - x0) / 2, (z1 - z0) / 2) }, uSpread: { value: spread }, uLevel: { value: 1 },
      uRgb: globalUniforms.uRgb, uRgbRainbow: globalUniforms.uRgbRainbow, uEmissiveOnly: globalUniforms.uEmissiveOnly,
    },
    vertexShader: `varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xz - vec2(${cx}, ${cz}); vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    // only in the full RGB mode, faint, and never in the bloom pass
    fragmentShader: `varying vec2 vP; varying vec3 vW; uniform float uTime; uniform vec2 uHalf; uniform float uSpread; uniform float uLevel;
      uniform float uRgb; uniform float uRgbRainbow; uniform float uEmissiveOnly;
      vec3 hue(float h){ vec3 k = clamp(abs(fract(h+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0)-1.0,0.0,1.0); return k*k*(3.0-2.0*k); }
      void main(){ if (uEmissiveOnly > 0.5 || uRgbRainbow < 0.5) discard;
        vec2 q = max(abs(vP) - uHalf, 0.0); float dd = length(q) / uSpread;
        float a = (1.0 - smoothstep(0.0, 1.0, dd)) * 0.06 * uRgb * uLevel;
        gl_FragColor = vec4(hue(1.07 + uTime*0.08 + vW.x*0.022) * a, 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.name = "Case_FloorGlow";
  m.renderOrder = 2;
  m.userData.noPick = true;
  return m;
}

function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    // GLB geometries are shared by every clone: dispose only the cloned materials (and merged extras)
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mm of mats) mm.dispose();
    if (!c.parent?.name.startsWith("Real_") && !isGlbDescendant(c)) m.geometry.dispose();
  });
}

function isGlbDescendant(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o.parent; p; p = p.parent) if (p.name.startsWith("Real_")) return true;
  return false;
}
