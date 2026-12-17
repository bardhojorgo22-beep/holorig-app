/**
 * PcRig: the 3D build. Owns one visual per part kind, keeps it in step with the build (rebuilding only
 * what changed: the old part slides out along its install direction, the new one settles in, one soft
 * highlight), runs the staggered explode, the issue outlines (red errors / amber warnings, steady, no pulse),
 * hover + selection rims, picking, and label anchors. `reducedMotion` turns every animation into a cut.
 */
import * as THREE from "three";
import type { ResolvedBuild } from "../logic/catalog";
import { PartFactory, PartKind, PartVisual, disposeVisual } from "./parts";
import type { Category, RadPosition } from "../logic/types";
import { computeLooks, PartLook, CASE_SIZE, BOARD_SIZE, caseClass, boardClass } from "./visualSpec";
import { boardOffset, coolerHeadroom, easeOut, installDir, partLocalAt, staggerProgress } from "./layout";
import { globalUniforms } from "./materials";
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

interface Pop { t: number; dur: number }
/** Swap (seconds / cm): the old part slides out along its install direction and fades; the new one slides in and settles. */
const SWAP_OUT = 0.26;
const SWAP_IN_DELAY = 0.1;
const SWAP_IN = 0.34;
const SWAP_GLOW = 0.6;
const SWAP_DIST = 3;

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
  private pops = new Map<PartKind, Pop>();
  private leaving: { g: THREE.Group; t: number; p0: THREE.Vector3; dir: THREE.Vector3 }[] = [];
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

  /** First build after load: creates every part. */
  init(rb: ResolvedBuild): void {
    const looks = this.looksFor(rb);
    for (const k of KINDS) {
      const l = looks[k];
      const pv = this.factory.createPart(k, new THREE.Vector3(...l.size), l.opts);
      this.parts.set(k, pv);
      this.looks.set(k, l.key);
      this.stage.pcRoot.add(pv.slot);
    }
    this.applyLayoutInputs(rb);
    this.applyVisibility(rb);
    this.layout();
    this.trackGlass();
    this.stage.requestShadow();
  }

  /** The case's glass panel stays out of the bloom, AO and outline passes (it's rebuilt with the case). */
  private trackGlass(): void {
    const g = this.factory.caseRig?.glass ?? null;
    if (g === this.glass) return;
    if (this.glass) this.stage.passHidden.delete(this.glass);
    if (g) this.stage.passHidden.add(g);
    this.glass = g;
  }

  /** Bring the 3D build in line with `rb`. Returns the part kinds that were rebuilt (they pop). */
  sync(rb: ResolvedBuild, animate = true): PartKind[] {
    const looks = this.looksFor(rb);
    const changed: PartKind[] = [];
    for (const k of KINDS) {
      const l: PartLook = looks[k];
      const pv = this.parts.get(k);
      if (!pv || this.looks.get(k) === l.key) continue;
      const old = this.factory.rebuild(pv, new THREE.Vector3(...l.size), l.opts, animate && pv.slot.visible);
      if (old) {
        // the old part keeps its place in the slot and lifts out
        old.position.copy(pv.pop.position);
        pv.slot.add(old);
        if (this.reducedMotion) disposeVisual(old);
        else this.leaving.push({ g: old, t: 0, p0: old.position.clone(), dir: new THREE.Vector3(...installDir(k)) });
      }
      this.looks.set(k, l.key);
      changed.push(k);
    }
    this.applyLayoutInputs(rb);
    this.applyVisibility(rb);
    if (animate) for (const k of changed) this.pop(k);
    this.layout();
    this.trackGlass();
    this.stage.refreshOutline();
    this.stage.requestShadow();
    return changed;
  }

  /** Snap-in animation for a part (also used when a part is re-picked without a visual change). */
  /** True while any swap pop is still animating. */
  popping(): boolean {
    return this.pops.size > 0 || this.leaving.length > 0;
  }

  pop(kind: PartKind): void {
    if (this.reducedMotion) return;
    this.pops.set(kind, { t: 0, dur: SWAP_IN_DELAY + SWAP_IN + SWAP_GLOW });
  }

  private applyLayoutInputs(rb: ResolvedBuild): void {
    const cs = CASE_SIZE[caseClass(rb)];
    this.caseScale = [cs[0] / 20, cs[1] / 20, cs[2] / 9.5];
    this.board = boardOffset(boardClass(rb), cs[1], BOARD_SIZE[boardClass(rb)][1]);
  }

  private applyVisibility(rb: ResolvedBuild): void {
    const v = new Set<PartKind>(["PCCase", "Motherboard"]);
    if (rb.cpu) v.add("CPU");
    if (rb.cooler) v.add("CPUCooler");
    if (rb.ram) v.add("RAM");
    if (rb.gpu) v.add("GPU");
    if (rb.psu) v.add("PSU");
    if (rb.storage.length) v.add("Storage");
    this.visible = v;
    for (const [k, pv] of this.parts) pv.slot.visible = v.has(k);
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

  private layout(): void {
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
      pv.slot.position.set(p[0], p[1], p[2]);
    }
    this.factory.updateCasePanels(this.amount);
  }

  update(dt: number): void {
    this.time += dt;
    globalUniforms.uTime.value = this.time;
    this.factory.setFloorGlowTime(this.time);
    let moving = this.leaving.length > 0 || this.pops.size > 0;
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
    if (!this.reducedMotion) for (const pv of this.parts.values()) for (const r of pv.rotors) r.rotation.z += dt * 9;

    // old parts: slide out along the way they're installed, shrinking away (no fade: a transparent variant of
    // every shader would compile mid-swap)
    for (const l of this.leaving) {
      l.t += dt;
      const x = Math.min(1, l.t / SWAP_OUT);
      l.g.position.copy(l.p0).addScaledVector(l.dir, SWAP_DIST * x * x);
      l.g.scale.setScalar(Math.max(0.001, 1 - x * x));
      if (x >= 1) disposeVisual(l.g);
    }
    this.leaving = this.leaving.filter((l) => l.t < SWAP_OUT);

    for (const [k, pv] of this.parts) {
      // new part: waits for the old one to start leaving, slides in along its install direction (ease-out, no
      // bounce), then one soft white highlight on its edges fades away
      let off = 0, s = 1, glowA = 0;
      const pp = this.pops.get(k);
      if (pp) {
        pp.t += dt;
        const t = pp.t - SWAP_IN_DELAY;
        const e = easeOut(t / SWAP_IN);
        off = SWAP_DIST * (1 - e);
        s = t < 0 ? 0.001 : 0.6 + 0.4 * e;
        if (t > SWAP_IN * 0.5) glowA = 0.5 * (1 - Math.min(1, (t - SWAP_IN * 0.5) / SWAP_GLOW));
        if (pp.t >= pp.dur) {
          this.pops.delete(k);
          glowA = 0;
        }
      }
      pv.pop.scale.setScalar(s);
      const lift = (k === this.hovered || k === this.selected) && this.amount > 0.5 ? 0.6 : 0;
      const cur = (pv.pop.userData.lift as number | undefined) ?? 0;
      const next = this.reducedMotion ? lift : cur + (lift - cur) * Math.min(1, dt * 12);
      if (Math.abs(next - cur) > 1e-4) moving = true;
      pv.pop.userData.lift = next;
      const d = installDir(k);
      pv.pop.position.set(d[0] * off, next + d[1] * off, d[2] * off);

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

  isVisible(kind: PartKind): boolean {
    return this.visible.has(kind);
  }
}
