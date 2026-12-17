/**
 * View3D: the whole 3D experience behind one small interface, loaded with a dynamic import so the page
 * (part list, prices, checks) is usable before three.js and the models arrive.
 */
import * as THREE from "three";
import { Stage } from "./stage";
import { PcRig, KIND_OF, CATEGORY_OF, KINDS } from "./rig";
import type { PartKind } from "./parts";
import type { ResolvedBuild } from "../logic/catalog";
import type { Category } from "../logic/types";
import type { Issue } from "../logic/compat";
import { globalUniforms } from "./materials";

export interface View3DOptions {
  host: HTMLElement;
  low: boolean;
  hero?: boolean;
  base: string;
  showFps?: boolean;
  onProgress?: (f: number) => void;
  onPick?: (cat: Category | null) => void;
  onHover?: (cat: Category | null) => void;
  /** Explode labels: called every frame with screen positions (px) per category while exploded. */
  onLabels?: (items: { cat: Category; x: number; y: number; visible: boolean }[], amount: number) => void;
}

export class View3D {
  readonly stage: Stage;
  readonly rig: PcRig;
  private opts: View3DOptions;
  private running = false;
  private visible = true;
  private fpsEl: HTMLElement | null = null;
  private fpsAcc = 0;
  private fpsN = 0;
  private down: { x: number; y: number; t: number } | null = null;
  private introT = -1;
  private v = new THREE.Vector3();

  constructor(opts: View3DOptions) {
    this.opts = opts;
    this.stage = new Stage(opts.host, { low: opts.low, hero: opts.hero, hdrUrl: `${opts.base}env/studio_small_09_512.hdr` });
    this.rig = new PcRig(this.stage);
    if (opts.showFps) {
      this.fpsEl = document.createElement("div");
      this.fpsEl.className = "fps";
      opts.host.parentElement?.appendChild(this.fpsEl);
    }
  }

  async load(rb: ResolvedBuild): Promise<void> {
    await this.rig.load(this.opts.base, this.opts.onProgress);
    this.rig.init(rb);
    this.stage.frame(this.opts.hero ? 25 : 27);
    // compile every shader before the first frame (no hitch on the intro)
    globalUniforms.uClipY.value = -1e4;
    this.stage.renderer.compile(this.stage.scene, this.stage.camera);
    this.introT = 0;
    this.stage.setBaseLevel(0);
    this.bindPointer();
    // pause rendering when the canvas is off screen or the tab is hidden
    new IntersectionObserver((e) => (this.visible = e[0]?.isIntersecting ?? true)).observe(this.opts.host);
    this.start();
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
      last = now;
      if (this.visible && !document.hidden) {
        this.tick(dt);
        this.stage.render();
        this.countFps(dt);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private tick(dt: number): void {
    // intro: stand fades in, then a scan line reveals the PC bottom to top (Lens HoloRigIntro)
    if (this.introT >= 0) {
      this.introT += dt;
      const base = Math.min(1, this.introT / 0.35);
      this.stage.setBaseLevel(base);
      const s = Math.max(0, (this.introT - 0.3) / 1.3);
      const e = s >= 1 ? 1 : 1 - Math.pow(1 - s, 3);
      globalUniforms.uClipY.value = -11 + e * 26;
      if (s >= 1) {
        globalUniforms.uClipY.value = 1e4;
        this.introT = -1;
      }
    }
    this.stage.update(dt);
    this.rig.update(dt);
    if (this.opts.onLabels) {
      const amt = this.rig.explodeAmount();
      const items: { cat: Category; x: number; y: number; visible: boolean }[] = [];
      if (amt > 0.02) {
        const w = this.opts.host.clientWidth, h = this.opts.host.clientHeight;
        for (const k of KINDS) {
          const p = this.rig.anchor(k, this.v);
          if (!p) continue;
          p.project(this.stage.camera);
          items.push({ cat: CATEGORY_OF[k], x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, visible: p.z < 1 });
        }
      }
      this.opts.onLabels(items, amt);
    }
  }

  private countFps(dt: number): void {
    if (!this.fpsEl) return;
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc > 0.5) {
      this.fpsEl.textContent = `${Math.round(this.fpsN / this.fpsAcc)} fps${this.stage.low ? " · low" : ""}`;
      this.fpsAcc = 0;
      this.fpsN = 0;
    }
  }

  private ndc(e: PointerEvent): THREE.Vector2 {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private bindPointer(): void {
    const el = this.stage.renderer.domElement;
    el.addEventListener("pointerdown", (e) => (this.down = { x: e.clientX, y: e.clientY, t: performance.now() }));
    el.addEventListener("pointerup", (e) => {
      const d = this.down;
      this.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return; // a drag, not a click
      const k = this.rig.pick(this.ndc(e));
      this.opts.onPick?.(k ? CATEGORY_OF[k] : null);
    });
    let lastHover: PartKind | null = null;
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const k = this.rig.pick(this.ndc(e));
      if (k === lastHover) return;
      lastHover = k;
      this.rig.hovered = k;
      this.opts.host.classList.toggle("hover", !!k);
      this.opts.onHover?.(k ? CATEGORY_OF[k] : null);
    });
    el.addEventListener("pointerleave", () => {
      lastHover = null;
      this.rig.hovered = null;
      this.opts.host.classList.remove("hover");
    });
  }

  /** Sync the 3D build. Returns the categories whose part visibly changed. */
  sync(rb: ResolvedBuild, popCats: Category[] = []): void {
    const changed = this.rig.sync(rb, true);
    for (const c of popCats) {
      const k = KIND_OF[c];
      if (!changed.includes(k)) this.rig.pop(k);
    }
  }

  setIssues(issues: Issue[]): void {
    const glow = new Map<PartKind, "error" | "warning">();
    for (const i of issues) {
      if (i.severity === "info") continue;
      // the case is a big shell: glow the specific part instead when another part shares the issue
      const cats = i.parts.length > 1 ? i.parts.filter((c) => c !== "case") : i.parts;
      for (const c of cats) {
        const k = KIND_OF[c];
        if (glow.get(k) === "error") continue;
        glow.set(k, i.severity);
      }
    }
    this.rig.setIssues(glow);
  }

  /** True once the intro and any explode tween have finished (used by screenshots and tests). */
  /** Shift the framing sideways (fraction of the width); 0 resets. */
  setViewOffset(fx: number): void {
    this.stage.viewShift = fx;
    this.stage.resize();
  }

  settled(): boolean {
    const a = this.rig.explodeAmount();
    return this.introT < 0 && !this.rig.popping() && (this.rig.isExploded() ? a > 0.995 : a < 0.005);
  }

  select(cat: Category | null): void {
    this.rig.selected = cat ? KIND_OF[cat] : null;
  }

  toggleExplode(): boolean {
    const to = this.rig.isExploded() ? 0 : 1;
    this.rig.explodeTo(to);
    return to > 0.5;
  }

  explodeTo(to: number): void {
    this.rig.explodeTo(to);
  }

  resetView(): void {
    this.stage.camera.position.set(34, 12, 70);
    this.stage.controls.target.set(0, -0.5, 0);
    this.stage.frame(27);
  }

  /** Render one frame now and return it as a data URL (screenshots / share previews). */
  snapshot(): string {
    this.stage.render();
    return this.stage.renderer.domElement.toDataURL("image/png");
  }
}
