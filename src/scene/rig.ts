/**
 * PcRig: the 3D build. Owns one visual per part kind, keeps it in step with the build (rebuilding only
 * what changed: the old part is taken out and the new one carried in the way it's really installed, install.ts), runs the staggered explode, the issue outlines (red errors / amber warnings, steady, no pulse),
 * hover + selection rims, picking, and label anchors. `reducedMotion` turns every animation into a cut.
 */
import * as THREE from "three";
import type { ResolvedBuild } from "../logic/catalog";
import { DriveNode, PartFactory, PartKind, PartVisual, disposeVisual } from "./parts";
import type { Category, RadPosition } from "../logic/types";
import { computeLooks, PartLook, CASE_SIZE, BOARD_SIZE, caseClass, boardClass } from "./visualSpec";
import { assembledLocal, boardOffset, coolerHeadroom, partLocalAt, staggerProgress } from "./layout";
import { M2_SIZE, baySeat, m2Route, m2Seat } from "./drives";
import type { Vec3 } from "./visualSpec";
import { BUILD_ORDER, GLOW_SECONDS, IN_SECONDS, M2_IN_SECONDS, OUT_SECONDS, heldAside, routeOffset, routeScale, throughGlass } from "./install";
import { globalUniforms, makePartUniforms } from "./materials";
import { Cables } from "./cables";
import type { Stage } from "./stage";

export const KINDS: PartKind[] = ["PCCase", "Motherboard", "CPU", "CPUCooler", "RAM", "GPU", "PSU", "Storage"];

export const KIND_OF: Record<Category, PartKind> = {
  cpu: "CPU", cooler: "CPUCooler", motherboard: "Motherboard", ram: "RAM", gpu: "GPU",
  storage: "Storage", psu: "PSU", case: "PCCase", fan: "PCCase",
};
export const CATEGORY_OF: Record<PartKind, Category> = {
  CPU: "cpu", CPUCooler: "cooler", Motherboard: "motherboard", RAM: "ram", GPU: "gpu",
  Storage: "storage", PSU: "psu", PCCase: "case", CaseSidePanel: "case",
};

import { ISSUE_AMBER as AMBER, ISSUE_RED as RED } from "./stage";
const SELECT = new THREE.Color(0.75, 0.92, 1.0);
const HIGHLIGHT = new THREE.Color(1, 1, 1);

/** Whole explode, outer parts first; each part moves for ~40 % of it with an ease-out. */
export const EXPLODE_SECONDS = 1.1;

/** A part on its way in or out. `out` runs first (a swap that looks the same takes the part out and brings it back). */
interface Move { out: number; in: number; wait: number; hide: boolean; seated: boolean }
/** Parts fixed to the motherboard: they travel with it. */
const ON_BOARD = new Set<PartKind>(["CPU", "CPUCooler", "RAM", "GPU"]);
/** Pulled apart, everything is already in the open: parts only make a short trip. */
const EXPLODED_TRIP = 0.3;

export class PcRig {
  readonly factory = new PartFactory();
  readonly parts = new Map<PartKind, PartVisual>();
  private looks = new Map<PartKind, string>();
  private stage: Stage;
  private amount = 0;
  private tween: { from: number; to: number; t: number; dur: number } | null = null;
  private target = 0;
  private caseScale: [number, number, number] = [1, 1, 1];
  private board: [number, number, number] = [0, 0, 0];
  private moves = new Map<PartKind, Move>();
  private glows = new Map<PartKind, number>();
  private leaving: { kind: PartKind; g: THREE.Group; t: number; p0: THREE.Vector3 }[] = [];
  /** 0 = glass closed, 1 = swung open for a part to go in. */
  private door = 0;
  /** 0 = cooler in place, 1 = held aside while the CPU under it changes. */
  private aside = 0;
  private cables = new Cables(makePartUniforms());
  private caseGoal: [number, number, number] = [1, 1, 1];
  private boardGoal: [number, number, number] = [0, 0, 0];
  private rb: ResolvedBuild | null = null;
  /** Step-by-step build: only these parts are in the PC yet (null = all of them). */
  private staged: Set<PartKind> | null = null;
  /** Fans turn only while the PC is on. */
  powered = true;
  /** Playback speed of the installs. */
  pace = 1;
  /** Called when a part clicks home. */
  onSeated: ((kind: PartKind) => void) | null = null;
  /** prefers-reduced-motion: explode, swaps and fans cut straight to the end state. */
  reducedMotion = false;
  private glow = new Map<PartKind, "error" | "warning">();
  private visible = new Set<PartKind>(KINDS);
  /** Where the compatibility engine mounted the AIO radiator (set by the page before sync). */
  radiatorMount: RadPosition | null = null;
  hovered: PartKind | null = null;
  selected: PartKind | null = null;
  private time = 0;
  private ray = new THREE.Raycaster();
  private glass: THREE.Object3D | null = null;

  constructor(stage: Stage) {
    this.stage = stage;
  }

  async load(base: string, onProgress?: (f: number) => void): Promise<void> {
    await this.factory.load(base, onProgress);
  }

  /** Download the full models; the returned function swaps them in, one part per frame so nothing stutters. */
  async fullModels(base: string): Promise<() => Promise<void>> {
    const models = await this.factory.load(base, undefined, true);
    const textures = new Set<THREE.Texture>();
    for (const g of models.values()) g.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m) for (const v of Object.values(m)) if (v instanceof THREE.Texture) textures.add(v);
    });
    for (const t of textures) {
      this.stage.renderer.initTexture(t);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return async () => {
      this.factory.use(models);
      for (const k of KINDS) {
        const pv = this.parts.get(k)!;
        this.factory.rebuild(pv, pv.size.clone(), pv.opts);
        this.trackGlass();
        this.stage.refreshOutline();
        this.stage.requestShadow();
        this.layout();
        await new Promise((r) => requestAnimationFrame(r));
      }
      this.sharp = true;
    };
  }
  /** The full models are in (tests). */
  sharp = false;

  /** Looks from the data, plus where a top radiator fits under this case's lid. */
  private looksFor(rb: ResolvedBuild): ReturnType<typeof computeLooks> {
    const looks = computeLooks(rb, this.radiatorMount);
    const c = looks.CPUCooler.opts.cooler;
    if (c?.type === "aio") {
      const caseH = CASE_SIZE[caseClass(rb)][1];
      const room = Math.round(coolerHeadroom(caseH, boardOffset(boardClass(rb), caseH, BOARD_SIZE[boardClass(rb)][1])) * 10) / 10;
      c.headroom = room;
      looks.CPUCooler.key += `|${room}`;
    }
    return looks;
  }

  /** False until init() has created the parts. */
  get ready(): boolean {
    return this.parts.size > 0;
  }

  /** First build after load: creates every part. A build picked while the models were loading wins over `rb`. */
  init(rb: ResolvedBuild): void {
    rb = this.rb ?? rb;
    const looks = this.looksFor(rb);
    for (const k of KINDS) {
      const l = looks[k];
      const pv = this.factory.createPart(k, new THREE.Vector3(...l.size), l.opts);
      this.parts.set(k, pv);
      this.looks.set(k, l.key);
      this.stage.pcRoot.add(pv.slot);
    }
    this.rb = rb;
    this.applyLayoutInputs(rb, false);
    this.visible = this.present();
    this.applyVisibility();
    this.layout();
    this.trackGlass();
    this.stage.pcRoot.add(this.cables.group);
    this.wire(rb);
    this.stepCables(0, true);
    this.stage.requestShadow();
  }

  /** Route the cables for this case, board and card. */
  private wire(rb: ResolvedBuild): void {
    const caseSize = CASE_SIZE[caseClass(rb)], boardSize = BOARD_SIZE[boardClass(rb)];
    const at = (k: PartKind, f: number): [number, number, number] => {
      const p = partLocalAt(k, 0, this.caseGoal);
      if (k === "GPU") p[0] = this.insideFront(p[0] + this.boardGoal[0] * f, this.caseGoal[0]) - this.boardGoal[0] * f;
      return [p[0] + this.boardGoal[0] * f, p[1] + this.boardGoal[1] * f, p[2]];
    };
    const g = this.parts.get("GPU")!;
    this.cables.update({ caseSize, boardSize, board: at("Motherboard", 1), gpu: rb.gpu ? { at: at("GPU", 0.8), size: [g.size.x, g.size.y, g.size.z] } : null });
  }

  private stepCables(dt: number, instant = false): boolean {
    const free = (k: PartKind) => this.visible.has(k) && !this.moves.has(k) && !this.leaving.some((l) => l.kind === k);
    // the graphics card's cable comes off with the board too, and nothing is plugged in while the PC is pulled apart
    return this.cables.step(dt * this.pace, this.amount < 0.03 && free("PCCase") && free("Motherboard"), free, instant || this.reducedMotion);
  }

  /** The case's glass panel stays out of the bloom, AO and outline passes (it's rebuilt with the case). */
  private trackGlass(): void {
    const g = this.factory.caseRig?.glass ?? null;
    if (g === this.glass) return;
    if (this.glass) this.stage.passHidden.delete(this.glass);
    if (g) this.stage.passHidden.add(g);
    this.glass = g;
  }

  /** Bring the 3D build in line with `rb`. Returns the part kinds that were rebuilt or moved. */
  sync(rb: ResolvedBuild, animate = true): PartKind[] {
    if (!this.ready) {
      this.rb = rb; // still loading: init() starts with this one
      return [];
    }
    const looks = this.looksFor(rb);
    const sameCase = this.rb?.case?.id === rb.case?.id;
    this.rb = rb;
    const was = this.visible, now = this.present();
    const go = animate && !this.reducedMotion;
    const changed: PartKind[] = [];
    for (const k of KINDS) {
      const l: PartLook = looks[k];
      const pv = this.parts.get(k);
      if (!pv || this.looks.get(k) === l.key) continue;
      // new fans in the same case: nobody takes the case apart for that
      const swap = go && was.has(k) && !(k === "PCCase" && sameCase);
      const old = this.factory.rebuild(pv, new THREE.Vector3(...l.size), l.opts, swap);
      if (old) {
        old.position.copy(pv.pop.position);
        pv.slot.add(old);
        this.leaving.push({ kind: k, g: old, t: 0, p0: old.position.clone() });
      }
      this.looks.set(k, l.key);
      changed.push(k);
    }
    this.visible = now;
    this.applyLayoutInputs(rb, go);
    this.wire(rb);
    if (go) {
      let n = 0;
      for (const k of BUILD_ORDER) {
        const left = this.leaving.some((x) => x.kind === k && x.t === 0);
        if (now.has(k) && (!was.has(k) || left)) this.moves.set(k, { out: 1, in: 0, wait: 0.14 * n++, hide: false, seated: false });
        else if (now.has(k) && changed.includes(k)) this.glows.set(k, GLOW_SECONDS);
        else if (!now.has(k) && was.has(k) && !left) this.moves.set(k, { out: 0, in: 1, wait: 0, hide: true, seated: true });
        else if (!now.has(k)) this.moves.delete(k);
      }
    } else this.moves.clear();
    this.applyVisibility();
    for (const k of KINDS) if (was.has(k) !== now.has(k) && !changed.includes(k)) changed.push(k);
    this.layout();
    this.trackGlass();
    this.stage.refreshOutline();
    this.stage.requestShadow();
    return changed;
  }

  /** True while any part is still on its way in or out. */
  popping(): boolean {
    return this.moves.size > 0 || this.leaving.length > 0 || this.door > 0 || this.aside > 0 || this.glows.size > 0;
  }

  /** Re-picked without a visible change: take the part out and put the new one in (fans just light up). */
  pop(kind: PartKind, soft = false): void {
    if (this.reducedMotion || !this.visible.has(kind)) return;
    if (soft) this.glows.set(kind, GLOW_SECONDS);
    else this.moves.set(kind, { out: 0, in: 0, wait: 0, hide: false, seated: false });
  }

  /** Step-by-step build: show only these parts (null = the whole PC). New ones are carried in, others taken out. */
  setStaged(kinds: PartKind[] | null, animate = true): void {
    this.staged = kinds ? new Set(kinds) : null;
    if (this.rb) this.sync(this.rb, animate);
  }

  private applyLayoutInputs(rb: ResolvedBuild, ease: boolean): void {
    const cs = CASE_SIZE[caseClass(rb)];
    this.caseGoal = [cs[0] / 20, cs[1] / 20, cs[2] / 9.5];
    this.boardGoal = boardOffset(boardClass(rb), cs[1], BOARD_SIZE[boardClass(rb)][1]);
    if (ease) return;
    this.caseScale = [...this.caseGoal];
    this.board = [...this.boardGoal];
  }

  /** Parts of this build that belong in the picture. */
  private present(): Set<PartKind> {
    const rb = this.rb!;
    const v = new Set<PartKind>(["PCCase"]);
    if (rb.cpu) v.add("CPU");
    if (rb.cooler) v.add("CPUCooler");
    if (rb.ram) v.add("RAM");
    if (rb.gpu) v.add("GPU");
    // a stand-in board as soon as something has to sit on one, so nothing floats
    if (rb.motherboard || v.size > 1) v.add("Motherboard");
    if (rb.psu) v.add("PSU");
    if (rb.storage.length) v.add("Storage");
    if (this.staged) for (const k of [...v]) if (!this.staged.has(k)) v.delete(k);
    return v;
  }

  private applyVisibility(): void {
    const oldBoard = this.leaving.some((l) => l.kind === "Motherboard") && this.carrying();
    for (const [k, pv] of this.parts) {
      pv.pop.visible = (this.visible.has(k) || !!this.moves.get(k)?.hide) && !(k === "Motherboard" && oldBoard);
      pv.slot.visible = pv.pop.visible || this.leaving.some((l) => l.kind === k);
    }
  }

  setIssues(glow: Map<PartKind, "error" | "warning">): void {
    this.glow = glow;
    const pick = (sev: "error" | "warning") =>
      [...glow].filter(([k, g]) => g === sev && this.visible.has(k)).flatMap(([k]) => (this.parts.has(k) ? [this.parts.get(k)!.pop] : []));
    this.stage.setOutlined(pick("error"));
  }

  isExploded(): boolean {
    return this.target > 0.5;
  }

  explodeTo(to: number): void {
    this.target = to;
    if (this.reducedMotion) {
      this.amount = to;
      this.tween = null;
      this.stage.setBaseLevel(1 - 0.6 * to);
      this.layout();
      this.stage.requestShadow();
      return;
    }
    const dist = Math.abs(to - this.amount);
    this.tween = { from: this.amount, to, t: 0, dur: EXPLODE_SECONDS * Math.max(dist, 0.35) };
  }

  explodeAmount(): number {
    return this.amount;
  }

  /** Long cards sit back against the slots instead of poking through the front of a small case. */
  private insideFront(x: number, scale: number): number {
    return Math.min(x, 10 * scale - 1.3 - (this.parts.get("GPU")?.size.x ?? 0) / 2);
  }

  private layout(): void {
    // every case stands on the floor, whatever its height
    this.stage.pcRoot.position.y = 10 * (this.caseScale[1] - 1);
    const cs = this.caseScale;
    for (const [k, pv] of this.parts) {
      const p = partLocalAt(k, this.amount, cs);
      // inside the case, board-mounted parts follow a smaller board up (fades out as they explode)
      const onBoard = k === "Motherboard" || k === "CPU" || k === "CPUCooler" || k === "RAM" || k === "GPU";
      const inv = 1 - Math.min(1, staggerProgress(k, this.amount));
      if (onBoard) {
        const f = k === "GPU" ? 0.8 : 1;
        p[0] += this.board[0] * f * (k === "Motherboard" ? 1 : inv);
        p[1] += this.board[1] * f * (k === "Motherboard" ? 1 : inv);
      }
      if (k === "GPU") p[0] += (this.insideFront(p[0], this.caseScale[0]) - p[0]) * inv;
      if (k === "Storage") p.splice(0, 3, ...this.storageSpot());
      pv.slot.position.set(p[0], p[1], p[2]);
    }
    this.poseDrives(this.parts.get("Storage")!.visual, this.routeAt("Storage"));
    this.factory.updateCasePanels(this.amount, this.door);
  }

  /** The board's centre in the case, as it is drawn right now. */
  private boardCentre(): Vec3 {
    const a = assembledLocal("Motherboard", this.caseScale);
    return [a[0] + this.board[0], a[1] + this.board[1], a[2]];
  }

  /** Where a drive sits: its M.2 slot on the board, or its place in the bay. */
  private driveSeat(d: DriveNode): { pos: Vec3; scale: [number, number] } {
    if (d.m2) return m2Seat(d.n, this.boardCentre(), this.parts.get("Motherboard")!.size.toArray() as Vec3);
    const s = this.caseScale;
    return { pos: baySeat(d.n, [20 * s[0], 20 * s[1], 9.5 * s[2]]), scale: [1, 1] };
  }

  private drivesOf(visual: THREE.Object3D): DriveNode[] {
    return (visual.userData.drives as DriveNode[] | undefined) ?? [];
  }

  /** Is there an M.2 stick on the board? */
  private hasM2(): boolean {
    return this.drivesOf(this.parts.get("Storage")!.visual).some((d) => d.m2);
  }

  /** Middle of the first drive: the place of the whole part. */
  private storageSpot(): Vec3 {
    const d = this.drivesOf(this.parts.get("Storage")!.visual)[0];
    const { pos, scale } = this.driveSeat(d);
    return partLocalAt("Storage", this.amount, this.caseScale, d.m2 ? [pos[0] - (M2_SIZE.length / 2) * scale[0], pos[1], pos[2]] : pos);
  }

  /** Put every drive of a Storage visual in its place, `u` along its way in (1 = seated). */
  private poseDrives(visual: THREE.Object3D, u: number): void {
    const nodes = this.drivesOf(visual), slot = this.parts.get("Storage")!.slot.position;
    const mixed = nodes.some((d) => d.m2);
    const f = this.amount > 0.5 ? EXPLODED_TRIP : 1;
    // sticks go where the board goes while the board is being changed
    const ride = u >= 1 && this.amount <= 0.5 ? this.boardTrip() : null;
    for (const d of nodes) {
      const { pos, scale } = this.driveSeat(d);
      const spread: Vec3 = d.m2 ? [(M2_SIZE.length / 2) * scale[0], -d.n * 1.3, 0] : [0, (mixed ? 1.2 : 0) + d.n * 0.6, 0];
      const p = partLocalAt("Storage", this.amount, this.caseScale, pos, spread);
      const r = d.m2 ? m2Route(u) : { offset: routeOffset("Storage", u), tilt: 0 };
      const o = d.m2 && ride ? ride : r.offset.map((v) => v * f);
      d.g.position.set(p[0] + o[0] - slot.x, p[1] + o[1] - slot.y, p[2] + o[2] - slot.z);
      d.g.rotation.y = r.tilt;
      const k = routeScale(u);
      d.g.scale.set(k * scale[0], k * scale[1], k);
    }
  }

  /** How far the board is from its place while it's being changed, or null. */
  private boardTrip(): Vec3 | null {
    const l = this.leaving.find((x) => x.kind === "Motherboard");
    if (l) return this.trip("Motherboard", 1 - l.t);
    return this.moves.has("Motherboard") ? this.trip("Motherboard", this.routeAt("Motherboard")) : null;
  }

  /** On small boards a big cooler hangs over the M.2 slot: it's held aside while the stick is changed. */
  private coolerCovers(): boolean {
    if (!this.visible.has("CPUCooler") || this.moves.has("CPUCooler") || !this.hasM2()) return false;
    const c = this.parts.get("CPUCooler")!, half = c.opts.cooler?.type === "aio" ? 1.25 : c.size.y / 2;
    const bottom = assembledLocal("CPUCooler", this.caseScale)[1] + this.board[1] - half;
    return this.drivesOf(this.parts.get("Storage")!.visual).some((d) => { if (!d.m2) return false; const s = this.driveSeat(d); return bottom < s.pos[1] + (M2_SIZE.width / 2) * s.scale[1]; });
  }

  update(dt: number): void {
    this.time += dt;
    globalUniforms.uTime.value = this.time;
    this.factory.setFloorGlowTime(this.time);
    let moving = this.popping();
    if (this.tween) {
      // linear overall progress: each part eases out inside its own stagger window (layout.ts)
      const tw = this.tween;
      tw.t = Math.min(tw.dur, tw.t + dt);
      this.amount = tw.from + (tw.to - tw.from) * (tw.t / tw.dur);
      if (tw.t >= tw.dur) this.tween = null;
      this.stage.setBaseLevel(1 - 0.6 * this.amount);
      moving = true;
    }
    this.layout();
    if (!this.reducedMotion && this.powered) for (const pv of this.parts.values()) for (const r of pv.rotors) r.rotation.z += dt * 9;

    if (moving) this.stepInstalls(dt);
    if (this.stepCables(dt)) moving = true;

    for (const [k, pv] of this.parts) {
      const off = this.offsetOf(k);
      pv.pop.scale.setScalar(k === "Storage" ? 1 : this.scaleOf(k));
      if (k === "Storage") this.poseDrives(pv.visual, this.routeAt(k)); // each drive has its own way in
      const lift = (k === this.hovered || k === this.selected) && this.amount > 0.5 ? 0.6 : 0;
      const cur = (pv.pop.userData.lift as number | undefined) ?? 0;
      const next = this.reducedMotion ? lift : cur + (lift - cur) * Math.min(1, dt * 12);
      if (Math.abs(next - cur) > 1e-4) moving = true;
      pv.pop.userData.lift = next;
      pv.pop.position.set(off[0], next + off[1], off[2]);
      const gl = this.glows.get(k);
      const glowA = gl ? 0.5 * (gl / GLOW_SECONDS) : 0;

      const tint = pv.uniforms.uTint.value;
      pv.uniforms.uTintFill.value = k === "PCCase" || k === "Motherboard" ? 0 : 1;
      // errors: a thin red outline (stage) with post-processing, a red rim without; warnings: a thin amber rim
      const g0 = this.glow.get(k);
      const g = g0 === "error" && this.stage.hasOutlines ? undefined : g0;
      if (glowA > 0) tint.set(HIGHLIGHT.r, HIGHLIGHT.g, HIGHLIGHT.b, glowA);
      else if (g === "error") tint.set(RED.r, RED.g, RED.b, 0.9);
      else if (g === "warning") tint.set(AMBER.r, AMBER.g, AMBER.b, 0.6);
      else if (k === this.selected) tint.set(SELECT.r, SELECT.g, SELECT.b, 0.45);
      else if (k === this.hovered) tint.set(SELECT.r, SELECT.g, SELECT.b, 0.25);
      else tint.set(0, 0, 0, 0);
    }
    if (moving) this.stage.requestShadow();
  }

  /** Progress of a part along its route: 0 = outside, 1 = seated. */
  private routeAt(k: PartKind): number {
    const m = this.moves.get(k);
    if (!m) return 1;
    return m.out < 1 ? 1 - m.out : m.hide ? 0 : m.in;
  }

  private trip(k: PartKind, u: number): [number, number, number] {
    const o = routeOffset(k, u);
    const f = this.amount > 0.5 ? EXPLODED_TRIP : 1;
    return [o[0] * f, o[1] * f, o[2] * f];
  }

  private offsetOf(k: PartKind): [number, number, number] {
    if (k === "Storage") return [0, 0, 0];
    if (this.moves.has(k)) return this.trip(k, this.routeAt(k));
    if (this.amount > 0.5) return [0, 0, 0];
    // everything on the board goes where the board goes
    if (ON_BOARD.has(k)) {
      const t = this.boardTrip();
      if (t) return t;
    }
    if (k === "CPUCooler" && this.aside > 0) return heldAside(this.aside);
    return [0, 0, 0];
  }

  /** The board is being changed with parts still on it: it never shrinks away under them. */
  private carrying(): boolean {
    return this.amount < 0.5 && [...ON_BOARD, ...(this.hasM2() ? ["Storage" as const] : [])].some((k) => this.visible.has(k) && !this.moves.has(k));
  }

  private scaleOf(k: PartKind): number {
    if (k === "Motherboard" && this.carrying()) return 1;
    return this.moves.has(k) ? routeScale(this.routeAt(k)) : 1;
  }

  /** The cooler has to be out of the way first: over the CPU always, over an M.2 stick when it covers the slot. */
  private needsAside(k: PartKind): boolean {
    return k === "CPU" ? this.visible.has("CPUCooler") && !this.moves.has("CPUCooler") : k === "Storage" && this.coolerCovers();
  }

  /** What has to happen before a part can start going in. */
  private blocked(k: PartKind): boolean {
    if (this.leaving.some((l) => l.kind === k && l.t < (k === "Motherboard" ? 1 : 0.75))) return true;
    if (this.amount > 0.5) return false;
    if (throughGlass(k) && this.door < 0.75) return true;
    if (this.needsAside(k) && this.aside < 0.9) return true;
    // several parts at once: each waits for the one it sits on
    const under: PartKind[] = k === "Storage" ? (this.hasM2() ? ["Motherboard"] : []) : k === "CPUCooler" ? ["Motherboard", "CPU", ...(this.hasM2() ? ["Storage" as const] : [])] : k === "GPU" ? ["Motherboard", "CPUCooler"] : ON_BOARD.has(k) ? ["Motherboard"] : [];
    return under.some((b) => this.moves.has(b) && !this.moves.get(b)!.hide && this.moves.get(b)!.in < 0.8);
  }

  private stepInstalls(dt: number): void {
    const d = dt * this.pace;
    for (const l of this.leaving) {
      // the glass opens before anything comes out through it
      if (this.amount < 0.5 && throughGlass(l.kind) && l.t === 0 && this.door < 0.6) continue;
      if (l.kind === "Storage" && this.amount < 0.5 && l.t === 0 && this.needsAside("Storage") && this.aside < 0.9) continue;
      l.t = Math.min(1, l.t + d / OUT_SECONDS);
      if (l.kind === "Storage") {
        this.poseDrives(l.g, 1 - l.t);
        if (l.t >= 1) disposeVisual(l.g);
        continue;
      }
      const o = this.trip(l.kind, 1 - l.t);
      l.g.position.set(l.p0.x + o[0], l.p0.y + o[1], l.p0.z + o[2]);
      l.g.scale.setScalar(l.kind === "Motherboard" && this.carrying() ? 1 : routeScale(1 - l.t));
      if (l.t >= 1) disposeVisual(l.g);
    }
    this.leaving = this.leaving.filter((l) => l.t < 1);

    for (const [k, m] of this.moves) {
      if (m.out < 1) {
        if (this.amount < 0.5 && throughGlass(k) && m.out === 0 && this.door < 0.6) continue;
        if (this.amount < 0.5 && m.out === 0 && this.needsAside(k) && this.aside < 0.9) continue;
        m.out = Math.min(1, m.out + d / OUT_SECONDS);
        continue;
      }
      if (m.hide) {
        this.moves.delete(k);
        this.applyVisibility();
        continue;
      }
      if (m.wait > 0) { m.wait -= d; continue; }
      if (m.in === 0 && this.blocked(k)) continue;
      m.in = Math.min(1, m.in + d / (k === "Storage" && this.hasM2() ? M2_IN_SECONDS : IN_SECONDS));
      if (!m.seated && m.in > 0.93) {
        m.seated = true;
        this.glows.set(k, GLOW_SECONDS);
        this.onSeated?.(k);
      }
      if (m.in >= 1) this.moves.delete(k);
    }
    if (!this.leaving.length) this.applyVisibility();

    const busy = [...this.moves.keys(), ...this.leaving.map((l) => l.kind)];
    const toward = (v: number, to: number, s: number) => (v < to ? Math.min(to, v + d / s) : Math.max(to, v - d / s));
    this.door = toward(this.door, this.amount < 0.5 && busy.some(throughGlass) ? 1 : 0, 0.35);
    this.aside = toward(this.aside, this.amount < 0.5 && ((busy.includes("CPU") && !busy.includes("CPUCooler")) || (busy.includes("Storage") && this.coolerCovers())) ? 1 : 0, 0.5);
    for (const [k, t] of this.glows) t - d <= 0 ? this.glows.delete(k) : this.glows.set(k, t - d);
    // a different case or board size: the parts settle into their new places instead of jumping
    const f = busy.length ? 1 - Math.exp(-d * 7) : 1;
    for (let i = 0; i < 3; i++) {
      this.caseScale[i] += (this.caseGoal[i] - this.caseScale[i]) * f;
      this.board[i] += (this.boardGoal[i] - this.board[i]) * f;
    }
  }

  /** Part under a pointer at normalized device coords, or null. */
  pick(ndc: THREE.Vector2): PartKind | null {
    this.ray.setFromCamera(ndc, this.stage.camera);
    const roots = [...this.parts.values()].filter((p) => p.slot.visible).map((p) => p.slot);
    const hits = this.ray.intersectObjects(roots, true);
    for (const h of hits) {
      if (h.object.userData.noPick || !h.object.visible) continue;
      // assembled: the case shell is clicked through to whatever is inside it
      const k = h.object.userData.partKind as PartKind | undefined;
      if (!k) continue;
      if (k === "PCCase" && this.amount < 0.5 && hits.some((o) => o.object.userData.partKind && o.object.userData.partKind !== "PCCase")) {
        const inner = hits.find((o) => o.object.userData.partKind && o.object.userData.partKind !== "PCCase");
        return (inner?.object.userData.partKind as PartKind) ?? k;
      }
      return k;
    }
    return null;
  }

  /** World position of a part's centre (camera focus). */
  center(kind: PartKind, out = new THREE.Vector3()): THREE.Vector3 | null {
    const pv = this.parts.get(kind);
    if (!pv || !pv.slot.visible) return null;
    return pv.slot.getWorldPosition(out);
  }

  /** World position of a part's label anchor (top of its bounding box). */
  anchor(kind: PartKind, out = new THREE.Vector3()): THREE.Vector3 | null {
    const pv = this.parts.get(kind);
    if (!pv || !pv.slot.visible) return null;
    pv.slot.getWorldPosition(out);
    out.y += Math.min(4, pv.size.y * 0.5);
    return out;
  }

  /** An M.2 stick is in the picture (on the board, not pulled apart). */
  m2InView(): boolean {
    return this.visible.has("Storage") && this.hasM2() && this.target < 0.5;
  }

  /** Kinds in the build, in the order a real PC goes together. */
  order(): PartKind[] {
    return BUILD_ORDER.filter((k) => this.visible.has(k));
  }

  isVisible(kind: PartKind): boolean {
    return this.visible.has(kind);
  }
}
