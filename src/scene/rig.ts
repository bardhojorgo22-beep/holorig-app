/**
 * PcRig: the 3D build. Owns one visual per part kind, keeps it in step with the build (rebuilding only
 * what changed, with a snap-in pop), runs the explode animation (Lens stagger + overshoot), the issue
 * glow (red errors / amber warnings, pulsing), hover + selection tint, picking, and label anchors.
 */
import * as THREE from "three";
import type { ResolvedBuild } from "../logic/catalog";
import { PartFactory, PartKind, PartVisual, disposeVisual } from "./parts";
import type { Category, RadPosition } from "../logic/types";
import { computeLooks, PartLook, CASE_SIZE, BOARD_SIZE, caseClass, boardClass } from "./visualSpec";
import { boardOffset, coolerHeadroom, partLocalAt, staggerProgress } from "./layout";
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

const RED = new THREE.Color(1.0, 0.16, 0.22);
const AMBER = new THREE.Color(1.0, 0.62, 0.12);
const CYAN = new THREE.Color(0.3, 0.95, 0.85);

export const EXPLODE_SECONDS = 1.4;

interface Pop { t: number; dur: number }
/** Swap animation (seconds / cm): the old part lifts out and shrinks away, then the new one drops in and snaps. */
const LIFT_OUT = 0.24;
const DROP_DELAY = 0.16;
const DROP_FALL = 0.26;
const DROP_SETTLE = 0.28;
const DROP_H = 7;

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
  private leaving: { g: THREE.Group; t: number; y0: number }[] = [];
  private glow = new Map<PartKind, "error" | "warning">();
  private visible = new Set<PartKind>(KINDS);
  /** Where the compatibility engine mounted the AIO radiator (set by the page before sync). */
  radiatorMount: RadPosition | null = null;
  hovered: PartKind | null = null;
  selected: PartKind | null = null;
  private time = 0;
  private ray = new THREE.Raycaster();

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
        this.leaving.push({ g: old, t: 0, y0: old.position.y });
      }
      this.looks.set(k, l.key);
      changed.push(k);
    }
    this.applyLayoutInputs(rb);
    this.applyVisibility(rb);
    if (animate) for (const k of changed) this.pop(k);
    this.layout();
    return changed;
  }

  /** Snap-in animation for a part (also used when a part is re-picked without a visual change). */
  /** True while any swap pop is still animating. */
  popping(): boolean {
    return this.pops.size > 0 || this.leaving.length > 0;
  }

  pop(kind: PartKind): void {
    this.pops.set(kind, { t: 0, dur: DROP_DELAY + DROP_FALL + DROP_SETTLE });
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
  }

  isExploded(): boolean {
    return this.target > 0.5;
  }

  explodeTo(to: number): void {
    this.target = to;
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
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(tw.dur, tw.t + dt);
      const x = tw.t / tw.dur;
      const e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      this.amount = tw.from + (tw.to - tw.from) * e;
      if (tw.t >= tw.dur) this.tween = null;
      this.stage.setBaseLevel(1 - 0.6 * this.amount);
    }
    this.layout();
    for (const pv of this.parts.values()) for (const r of pv.rotors) r.rotation.z += dt * 9;

    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);
    // old parts: rise and shrink away (solid the whole time, no fading)
    for (const l of this.leaving) {
      l.t += dt;
      const x = Math.min(1, l.t / LIFT_OUT);
      l.g.position.y = l.y0 + DROP_H * 0.8 * x * x;
      l.g.scale.setScalar(Math.max(0.001, 1 - x));
      if (x >= 1) disposeVisual(l.g);
    }
    this.leaving = this.leaving.filter((l) => l.t < LIFT_OUT);

    for (const [k, pv] of this.parts) {
      // new part: wait for the old one to clear, drop in (gravity), squash on landing with a cyan flash
      let s = 1, sy = 1, drop = 0, flash = 0;
      const pp = this.pops.get(k);
      if (pp) {
        pp.t += dt;
        const t = pp.t - DROP_DELAY;
        if (t < 0) s = 0.001;
        else if (t < DROP_FALL) {
          const x = t / DROP_FALL;
          drop = DROP_H * (1 - x * x);
          s = 0.94 + 0.06 * x;
        } else {
          const x = Math.min(1, (t - DROP_FALL) / DROP_SETTLE);
          sy = 1 - 0.08 * Math.sin(x * Math.PI) * (1 - x);
          s = 1 + 0.03 * Math.sin(x * Math.PI) * (1 - x);
          flash = 1 - x;
          if (x >= 1) this.pops.delete(k);
        }
      }
      pv.pop.scale.set(s, s * sy, s);
      const lift = (k === this.hovered || k === this.selected) && this.amount > 0.5 ? 0.6 : 0;
      const cur = (pv.pop.userData.lift as number | undefined) ?? 0;
      const next = cur + (lift - cur) * Math.min(1, dt * 12);
      pv.pop.userData.lift = next;
      pv.pop.position.y = next + drop;

      const tint = pv.uniforms.uTint.value;
      // big shells (case, board) only ever get an edge glow: the problem stays on the part, not over the whole PC
      pv.uniforms.uTintFill.value = k === "PCCase" || k === "Motherboard" ? 0 : 1;
      const g = this.glow.get(k);
      if (flash > 0) tint.set(CYAN.r, CYAN.g, CYAN.b, flash * 0.9);
      else if (g === "error") tint.set(RED.r, RED.g, RED.b, 0.45 + 0.35 * pulse);
      else if (g === "warning") tint.set(AMBER.r, AMBER.g, AMBER.b, 0.3 + 0.25 * pulse);
      else if (k === this.selected) tint.set(CYAN.r, CYAN.g, CYAN.b, 0.32);
      else if (k === this.hovered) tint.set(CYAN.r, CYAN.g, CYAN.b, 0.18);
      else tint.set(0, 0, 0, 0);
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

  isVisible(kind: PartKind): boolean {
    return this.visible.has(kind);
  }
}


