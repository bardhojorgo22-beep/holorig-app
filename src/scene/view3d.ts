/**
 * View3D: the whole 3D experience behind one small interface, loaded with a dynamic import so the page
 * (part list, prices, checks) is usable before three.js and the models arrive.
 */
import * as THREE from "three";
import { Stage, HOME_DIR, MIN_DISTANCE } from "./stage";
import { PcRig, KIND_OF, CATEGORY_OF, KINDS } from "./rig";
import type { PartKind } from "./parts";
import type { ResolvedBuild } from "../logic/catalog";
import type { Category, RadPosition } from "../logic/types";
import type { Issue } from "../logic/compat";
import { roomLight, slowNet, wantsLite } from "./lite";
import { globalUniforms, setHq, setRgbMode, type RgbMode } from "./materials";
import { FLOOR_Y } from "./stage";
import type { Photo, PhotoStage } from "./photo";
import { moodOf, type MoodId } from "./moods";
import type { CaseColor } from "./parts";
import { Extras } from "./extras";
import type { SizeFacts } from "./measure";
import { NUDGE_SECONDS, POWER_SECONDS, nudgeAt, powerAt } from "./moment";

export interface View3DOptions {
  host: HTMLElement;
  low: boolean;
  /** No graphics chip: every picture is slow, so changes are cuts and nothing is drawn while nothing changes. */
  soft?: boolean;
  hero?: boolean;
  base: string;
  showFps?: boolean;
  /** Pin the quality (screenshots, measurements): no automatic step-down. */
  pinQuality?: boolean;
  onProgress?: (f: number) => void;
  onPick?: (cat: Category | null) => void;
  onHover?: (cat: Category | null) => void;
  /** Explode labels: called every frame with screen positions (px) per category while exploded. */
  onLabels?: (items: { cat: Category; x: number; y: number; visible: boolean }[], amount: number) => void;
}

/** Framing radius (cm): the PC on its own, and pulled apart with its labels. */
const NEAR = 20, FAR = 27;

/** Let the browser paint and handle input before the next startup step. */
const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));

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
  private extras: Extras;
  /** prefers-reduced-motion: no intro sweep, explode / swaps / camera moves cut to the end, no auto-rotate, fans still. */
  readonly reducedMotion: boolean;

  constructor(opts: View3DOptions) {
    this.opts = opts;
    this.reducedMotion = !!opts.soft || matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.stage = new Stage(opts.host, { low: opts.low, soft: opts.soft, hero: opts.hero, hdr: roomLight(opts.base) });
    this.rig = new PcRig(this.stage);
    this.rig.reducedMotion = this.reducedMotion;
    if (this.reducedMotion) this.stage.controls.autoRotate = false;
    this.extras = new Extras(this.stage, this.rig, opts.host, this.reducedMotion);
    this.rig.onSeated = (kind) => { if (!this.reducedMotion && !opts.hero) this.landed = { t: 0, kind }; };
    if (opts.showFps) {
      this.fpsEl = document.createElement("div");
      this.fpsEl.className = "fps";
      opts.host.parentElement?.appendChild(this.fpsEl);
    }
  }

  /** Where the AIO radiator is mounted (from the compatibility engine); applied on the next sync/load. */
  setRadiatorMount(m: RadPosition | null): void {
    this.rig.radiatorMount = m;
  }

  async load(rb: ResolvedBuild): Promise<void> {
    // startup runs in short steps that yield to the browser in between, so the page stays responsive
    // desktops with a capable GPU: the HQ texture set (its own chunk; built before the parts so nothing recompiles)
    const hq = import("./hq").then(async (m) => {
      if (!m.wantsHq(this.stage.renderer, this.opts.low)) return;
      await nextTask();
      setHq(m.makeHqSet(this.stage.renderer));
      this.stage.upgradeQuality();
    });
    await Promise.all([this.rig.load(this.opts.base, this.opts.onProgress), this.stage.envReady, hq]);
    await nextTask();
    this.rig.init(rb);
    this.lift();
    this.stage.frame(NEAR);
    await nextTask();
    // compile every shader before the first frame, without blocking the page (no hitch on the intro)
    globalUniforms.uClipY.value = -1e4;
    await this.stage.warmUp();
    await nextTask();
    // the home page fades in over a still picture of the same PC (home.ts), so there it has to start out whole
    const whole = this.reducedMotion || !!this.opts.hero;
    this.introT = whole ? -1 : 0;
    if (!whole) {
      const c = this.stage.controls, off = this.stage.camera.position.clone().sub(c.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, 0.55);
      this.stage.camera.position.copy(c.target).add(off);
    }
    if (whole) globalUniforms.uClipY.value = 1e4;
    this.stage.setBaseLevel(whole ? 1 : 0);
    if (this.opts.hero && !this.reducedMotion) this.act = 1.2;
    this.bindPointer();
    // pause rendering when the canvas is off screen or the tab is hidden
    new IntersectionObserver((e) => (this.visible = e[0]?.isIntersecting ?? true)).observe(this.opts.host);
    this.start();
    void this.sharpen();
  }

  /** Nothing is drawn while this is on: /builds/ fades a still picture out over the 3D, and a slow computer needs its time for that. */
  hold = false;

  private start(): void {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
      last = now;
      this.minding(now);
      if (this.visible && !document.hidden && !this.photo && !this.stage.lost && !this.hold) {
        this.tick(dt);
        this.stage.setMoving(this.isMoving(now));
        // standing still only the fans and lights change: about 30 pictures a second, at full sharpness, saves battery
        if (this.isMoving(now) || now - this.drawn > (this.opts.soft ? 1500 : 30)) {
          this.countFps(this.drawn ? Math.min(0.25, (now - this.drawn) / 1000) : dt);
          this.drawn = now;
          this.stage.render();
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /** The graphics driver took the 3D away and hasn't given it back in a few seconds: say so, with a way out. */
  private goneAt = 0;
  private notice: HTMLElement | null = null;
  private minding(now: number): void {
    if (!this.stage.lost) {
      this.goneAt = 0;
      this.notice?.remove();
      this.notice = null;
      return;
    }
    this.goneAt ||= now;
    if (this.notice || now - this.goneAt < 4000 || document.hidden) return;
    const n = (this.notice = document.createElement("div")), b = document.createElement("button");
    n.setAttribute("role", "status");
    Object.assign(n.style, { position: "absolute", inset: "0", display: "grid", placeContent: "center", justifyItems: "center", gap: "12px", padding: "20px", textAlign: "center", color: "#f1f5f9", background: "#0d0b18" });
    n.append("Your device stopped the 3D picture.");
    b.type = "button";
    b.className = "btn";
    b.textContent = "Start it again";
    b.addEventListener("click", () => location.reload());
    n.append(b);
    this.opts.host.appendChild(n);
  }

  /** Intro: the camera swings in from the front while the PC appears. Stops as soon as someone takes hold of it. */
  private glided = 0;
  private glide(e: number): void {
    if (this.down) this.glided = 1;
    const step = (e - this.glided) * -0.55;
    if (step >= 0) return;
    this.glided = e;
    const c = this.stage.controls, off = this.stage.camera.position.clone().sub(c.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, step);
    this.stage.camera.position.copy(c.target).add(off);
  }

  private drawn = 0;
  private lastMove = 0;
  private lastCam = new THREE.Matrix4();
  /** Is the camera or a part on the move, or was it a moment ago? */
  private isMoving(now: number): boolean {
    const m = this.stage.camera.matrixWorld.elements, l = this.lastCam.elements;
    if (!this.settled() || m.some((x, i) => Math.abs(x - l[i]) > 0.002)) {
      this.lastMove = now;
      this.lastCam.copy(this.stage.camera.matrixWorld);
    }
    return now - this.lastMove < 250;
  }

  /** Phones start with small textures and simple models; bring in the full ones once everything is running. */
  private async sharpen(): Promise<void> {
    if (!wantsLite() || this.opts.low || slowNet()) return;
    await new Promise((r) => setTimeout(r, 1500));
    try {
      const swap = await this.rig.fullModels(this.opts.base);
      while (!this.settled() || this.photo) await new Promise((r) => setTimeout(r, 200));
      await swap();
    } catch (e) {
      console.warn("full models:", e); // the small ones stay
    }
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
      this.glide(1 - Math.pow(1 - Math.min(1, this.introT / 1.6), 3));
      if (s >= 1) {
        globalUniforms.uClipY.value = 1e4;
        this.introT = -1;
      }
    }
    if (this.opts.hero) { this.perform(dt); this.sway(); }
    this.stage.camera.position.sub(this.jolt);
    this.stepCamera(dt);
    this.stage.update(dt);
    this.stage.camera.position.add(this.stepJolt(dt));
    this.stepPower(dt);
    this.rig.update(dt);
    this.stage.camera.updateMatrixWorld();
    this.extras.update(dt);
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

  /** A part clicked home: the camera gets a tiny nudge, on top of wherever it is. */
  private landed: { t: number; kind: PartKind } | null = null;
  private jolt = new THREE.Vector3();
  private stepJolt(dt: number): THREE.Vector3 {
    const l = this.landed;
    if (!l) return this.jolt.set(0, 0, 0);
    l.t += dt;
    const [down, near] = nudgeAt(l.t, l.kind);
    if (l.t >= NUDGE_SECONDS) this.landed = null;
    return this.jolt.set(0, 0, -near).applyQuaternion(this.stage.camera.quaternion).add(this.v.set(0, -down, 0));
  }

  /** Switching on: -1 = not now, otherwise seconds since it started. It waits until the last part is in its place. */
  private powerT = -1;
  private powerSoon = false;
  private stepPower(dt: number): void {
    if (this.powerSoon && !this.rig.popping() && this.introT < 0) { this.powerSoon = false; this.powerT = 0; }
    if (this.powerT < 0) return;
    this.powerT += dt;
    const done = this.powerT >= POWER_SECONDS, p = powerAt(this.powerT), h = this.rig.boxNow[1];
    this.rig.fanSpeed = p.fans;
    this.stage.setLampGain(p.lamp);
    globalUniforms.uLightTop.value = done ? 1e4 : FLOOR_Y - 1 + p.lit * (h + 5);
    if (done) this.powerT = -1;
  }

  /**
   * Switch the PC on: the lights climb the case and the fans speed up (2 s). It plays by itself when a change to the
   * build makes it complete and free of problems (setIssues), and at the end of the step-by-step build (setPower).
   */
  powerOn(): void {
    if (!this.reducedMotion && !this.opts.hero && this.rig.ready) this.powerSoon = true;
  }

  /**
   * Stand a 33 cl drinks can next to the PC, true to size, with the case's height beside it. Returns the maker's
   * measurements to say it in words too, or null when this case's size isn't known (also in `size`).
   */
  showSize(on: boolean): SizeFacts | null {
    this.closePhoto();
    return this.extras.showSize(on);
  }
  get sizeShown(): boolean { return this.extras.sizeOn; }
  /** This case's outside measurements, from its maker; null when they aren't known. */
  get size(): SizeFacts | null { return this.extras.facts; }

  /** Streaks of air through the case fans. Always show AIRFLOW_NOTE (measure.ts) with it: it's a rule of thumb, not a simulation. */
  showAirflow(on: boolean): void {
    this.extras.showAirflow(on);
  }
  get airflowShown(): boolean { return this.extras.airOn; }

  /** Home page, once: the parts come out of the case, then the PC puts itself together. Counts down to the start. */
  private act = -1;
  private rebuilding = false;
  private perform(dt: number): void {
    if (this.act > 0 && (this.act -= dt) <= 0) {
      this.rig.setStaged(["PCCase"]);
      this.rebuilding = true;
    } else if (this.rebuilding && !this.rig.popping()) {
      this.rebuilding = false;
      this.rig.pace = 0.8;
      this.rig.setStaged(null);
    }
  }

  /** Home page: hold still while the PC is built, then turn slowly to and fro, always showing the glass side. */
  private sway(): void {
    const c = this.stage.controls;
    c.autoRotate = !this.reducedMotion && this.act <= 0 && !this.rebuilding && !this.rig.popping();
    const a = c.getAzimuthalAngle();
    if (a > 0.85) c.autoRotateSpeed = Math.abs(c.autoRotateSpeed);
    else if (a < -0.45) c.autoRotateSpeed = -Math.abs(c.autoRotateSpeed);
  }

  /** Rolling 2-second frame-rate windows: drives the quality watchdog and the measurement hook (window.holorig.fps). */
  private win = { t: 0, n: 0, cool: 0, still: false };
  lastFps = 0;
  private watchdog(dt: number): void {
    if (this.introT >= 0) return; // the intro compiles and reveals; don't judge it
    const still = performance.now() - this.lastMove >= 250;
    if (still !== this.win.still) { this.win.still = still; this.win.t = this.win.n = 0; return; } // judge them apart
    this.win.t += dt;
    this.win.n++;
    this.win.cool = Math.max(0, this.win.cool - dt);
    if (this.win.t < 2) return;
    this.lastFps = this.win.n / this.win.t;
    this.win.t = 0;
    this.win.n = 0;
    if (still) {
      if (!this.opts.pinQuality && this.lastFps < 18) this.stage.dropStill();
      return;
    }
    if (!this.opts.pinQuality && this.lastFps < 50 && this.win.cool === 0 && this.stage.stepDown()) this.win.cool = 3;
  }

  private countFps(dt: number): void {
    this.watchdog(dt);
    if (!this.fpsEl) return;
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc > 0.5) {
      this.fpsEl.textContent = `${Math.round(this.fpsN / this.fpsAcc)} fps · ${this.stage.low ? "low" : this.stage.quality}`;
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
    this.stage.controls.addEventListener("start", () => (this.camTween = null));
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
    this.closePhoto();
    const changed = this.rig.sync(rb, true);
    if (!this.rig.ready) return;
    for (const c of popCats) {
      const k = KIND_OF[c];
      if (!changed.includes(k)) this.rig.pop(k, c === "fan");
    }
  }

  private works: boolean | null = null;
  setIssues(issues: Issue[]): void {
    if (!this.rig.ready) return; // the builder sets them again after load
    // the change that completes a PC without problems switches it on; one that was fine already stays as it is
    const works = !issues.some((i) => i.severity === "error" || i.code === "MISSING");
    if (works && this.works === false) this.powerOn();
    if (!works) this.powerSoon = false;
    this.works = works;
    const glow = new Map<PartKind, "error" | "warning">();
    for (const i of issues) {
      if (i.severity === "info") continue;
      // the case and the board are big shells: when a smaller part shares the issue, only that part glows
      // (a DDR4 kit on a DDR5 board lights the memory, not the whole board behind it)
      const small = i.parts.filter((c) => c !== "case" && c !== "motherboard" && c !== "fan");
      const cats = small.length ? small : i.parts.length > 1 ? i.parts.filter((c) => c !== "case") : i.parts;
      for (const c of cats) {
        const k = KIND_OF[c];
        if (glow.get(k) === "error") continue;
        glow.set(k, i.severity);
      }
    }
    this.rig.setIssues(glow);
  }

  /** Shift the framing sideways (fraction of the width); 0 resets. */
  setViewOffset(fx: number): void {
    this.stage.viewShift = fx;
    this.stage.resize();
  }

  /** True once everything that moves by itself has finished: intro, explode, swaps, switching on (screenshots and tests wait for it). */
  settled(): boolean {
    const a = this.rig.explodeAmount();
    return this.introT < 0 && this.powerT < 0 && !this.powerSoon && !this.landed && !this.extras.busy && !this.rig.popping() && (this.rig.isExploded() ? a > 0.995 : a < 0.005);
  }

  select(cat: Category | null): void {
    this.rig.selected = cat ? KIND_OF[cat] : null;
  }

  /** Camera eases toward a picked part (part card open), and back home when it closes. Dragging cancels it. */
  private camTween: { t: number; dur: number; fromT: THREE.Vector3; toT: THREE.Vector3; fromD: number; toD: number; fromDir?: THREE.Vector3; toDir?: THREE.Vector3 } | null = null;
  private static HOME = new THREE.Vector3(0, -0.5, 0);
  focus(cat: Category | null): void {
    // pulled apart you look at all the parts at once: opening one must not push the others out of view
    if (this.opts.hero || this.rig.isExploded()) return;
    const c = this.stage.controls;
    const dist = this.stage.camera.position.distanceTo(c.target);
    let toT = View3D.HOME.clone();
    let toD = this.stage.distanceFor(NEAR);
    if (cat) {
      const p = this.rig.center(KIND_OF[cat], new THREE.Vector3());
      if (!p) return;
      // most of the way to the part, so the rest of the PC stays in view for context
      toT = View3D.HOME.clone().lerp(p, cat === "case" ? 0.2 : 0.72);
      toD = Math.max(c.minDistance + 4, Math.min(dist, cat === "case" ? 70 : 48));
    }
    this.camTween = { t: 0, dur: this.reducedMotion ? 0.001 : 0.6, fromT: c.target.clone(), toT, fromD: dist, toD };
  }

  /** Step-by-step build: a close look at the M.2 slot from the front and a little above, and back home afterwards. */
  private close = false;
  closeUp(on: boolean): void {
    const c = this.stage.controls;
    const p = on && this.rig.m2InView() ? this.rig.center("Storage", new THREE.Vector3()) : null;
    if (!p && !this.close) return;
    this.close = !!p;
    if (p) c.minDistance = 10;
    const cam = this.stage.camera.position;
    this.camTween = {
      t: 0, dur: this.reducedMotion ? 0.001 : 0.8, fromT: c.target.clone(), toT: p ?? View3D.HOME.clone(), fromD: cam.distanceTo(c.target), toD: this.stage.distanceFor(p ? 4.4 : NEAR),
      fromDir: cam.clone().sub(c.target).normalize(), toDir: (p ? new THREE.Vector3(0.12, 0.3, 1) : HOME_DIR.clone()).normalize(),
    };
  }

  private stepCamera(dt: number): void {
    const tw = this.camTween;
    if (!tw) return;
    tw.t = Math.min(tw.dur, tw.t + dt);
    const x = tw.t / tw.dur;
    const e = 1 - Math.pow(1 - x, 3);
    const c = this.stage.controls;
    const dir = tw.fromDir ? tw.fromDir.clone().lerp(tw.toDir!, e).normalize() : this.stage.camera.position.clone().sub(c.target).normalize();
    c.target.lerpVectors(tw.fromT, tw.toT, e);
    this.stage.camera.position.copy(c.target).addScaledVector(dir, tw.fromD + (tw.toD - tw.fromD) * e);
    if (x >= 1) { this.camTween = null; if (!this.close) c.minDistance = MIN_DISTANCE; }
  }

  /** RGB lighting: off, subtle (one soft colour; the default) or full (the animated rainbow). */
  setRgb(mode: RgbMode): void {
    this.closePhoto();
    this.rgb = mode;
    setRgbMode(mode);
    this.stage.setLampMode(mode);
    this.stage.setRgbFull(mode === "full");
  }
  rgb: RgbMode = "subtle";

  /** The light the PC is shown in (moods.ts). */
  setMood(id: MoodId, instant = false): void {
    this.closePhoto();
    this.stage.setMood(moodOf(id), instant || this.reducedMotion);
  }

  setCaseColor(color: CaseColor): void {
    this.closePhoto();
    this.rig.factory.setColor(color, this.stage.pcRoot);
  }

  /** Step-by-step build: which categories are in the PC so far (null = all of them). */
  setStaged(cats: Category[] | null, animate = true): void {
    this.rig.setStaged(cats ? cats.map((c) => KIND_OF[c]) : null, animate);
  }

  /** Lights and fans on or off (the step-by-step build switches the PC on at the end). */
  setPower(on: boolean): void {
    if (on && !this.rig.powered) this.powerOn();
    if (!on) this.powerSoon = false;
    this.rig.powered = on;
    setRgbMode(on ? this.rgb : "off");
  }

  toggleExplode(): boolean {
    const to = this.rig.isExploded() ? 0 : 1;
    this.explodeTo(to);
    return to > 0.5;
  }

  explodeTo(to: number): void {
    this.closePhoto();
    this.rig.explodeTo(to);
    this.lift();
    // step back so the spread-out parts and their labels fit, and come closer again afterwards
    const c = this.stage.controls;
    this.camTween = { t: 0, dur: this.reducedMotion ? 0.001 : 1, fromT: c.target.clone(), toT: View3D.HOME.clone(), fromD: this.stage.camera.position.distanceTo(c.target), toD: this.stage.distanceFor(to > 0.5 ? FAR : NEAR) };
  }

  /** Phones: the buttons under the PC take up part of the view, so the PC sits a little higher. */
  private lift(): void {
    const h = this.opts.host;
    this.stage.viewLift = !this.opts.hero && h.clientWidth < 700 && !this.rig.isExploded() ? 0.1 : 0;
    this.stage.resize();
  }

  resetView(): void {
    this.camTween = null;
    this.landed = null;
    this.jolt.set(0, 0, 0);
    this.close = false;
    this.stage.controls.minDistance = MIN_DISTANCE;
    this.stage.controls.target.copy(View3D.HOME);
    this.stage.camera.position.copy(HOME_DIR);
    this.lift();
    this.stage.frame(this.rig.isExploded() ? FAR : NEAR);
  }

  /** Path-traced picture of what is on screen (photo.ts, its own download). The live view waits underneath. */
  private photo: Photo | null = null;
  private photoClosed: ((failed: boolean) => void) | null = null;
  async openPhoto(o: { onProgress: (s: PhotoStage, f: number) => void; onClosed: (failed: boolean) => void; samples?: number; clean?: boolean }): Promise<Photo | null> {
    this.closePhoto();
    const closed = (this.photoClosed = o.onClosed);
    const gone = () => this.photoClosed !== closed;
    const fail = (e: unknown) => {
      if (gone()) return;
      console.warn("photo mode:", e);
      this.closePhoto(true);
    };
    try {
      const { Photo } = await import("./photo");
      // parts still on their way in finish first
      while (!gone() && !this.settled()) await new Promise((r) => setTimeout(r, 100));
      if (gone()) return null;
      const h = this.opts.host, w = Math.max(1, h.clientWidth), ht = Math.max(1, h.clientHeight);
      // at least 1440 pixels on the short side (unless the view is very long and thin)
      const ratio = Math.min(1440 / Math.min(w, ht), Math.sqrt(3.2e6 / (w * ht)));
      const photo = new Photo({
        root: this.stage.pcRoot, camera: this.stage.camera, floorY: FLOOR_Y, width: w, height: ht, pixelRatio: ratio,
        hdrUrl: this.stage.hdrUrl!, focus: this.stage.controls.target.clone(), samples: o.samples, clean: o.clean, light: this.stage.lightNow(),
        onProgress: o.onProgress, onError: fail,
      });
      this.photo = photo;
      photo.canvas.className = "photo";
      photo.canvas.setAttribute("role", "img");
      photo.canvas.setAttribute("aria-label", "Photo of the PC build");
      h.appendChild(photo.canvas);
      await photo.start();
      return gone() ? null : photo;
    } catch (e) {
      fail(e);
      return null;
    }
  }

  /** Back to the live view. Any change to the build does this too: the photo would show the wrong PC. */
  closePhoto(failed = false): void {
    this.photo?.close();
    this.photo = null;
    const cb = this.photoClosed;
    this.photoClosed = null;
    cb?.(failed);
  }

  /** Render one frame now and return it as a data URL (screenshots / share previews). */
  snapshot(): string {
    this.stage.render();
    return this.stage.renderer.domElement.toDataURL("image/png");
  }
}
