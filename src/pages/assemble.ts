/**
 * /builds/: how one PC turns into the next. The old parts fly out one after another while the case grows or shrinks
 * into the new one, the new parts land in the order a real PC goes together, a sweep of light in the new build's colour
 * crosses the case, and the fans spin up.
 *
 * Only this page uses it. It works on top of the builder's viewer (which knows nothing about it): the viewer places
 * every part where it belongs, and this moves them from there, frame by frame, until the show is over. The camera is
 * never touched, so it stays where the visitor turned it, and can be turned while the show runs.
 */
import * as THREE from "three";
import type { Cables } from "../scene/cables";
import { disposeVisual, type PartKind, type PartVisual } from "../scene/parts";
import { FLOOR_Y } from "../scene/stage";
import type { View3D } from "../scene/view3d";
import { ARRIVE, ARRIVE_S, CABLES_AT, DOOR, FROM, LEAVE, LEAVE_S, MORPH, SHOW_S, SWEEP, TO, clamp01, easeIn, easeOut, part, smooth, stepOf } from "./show-plan";

interface Fan { o: THREE.Object3D; scale: THREE.Vector3 }
interface Old { kind: PartKind; holder: THREE.Group; seat: THREE.Vector3; visual: THREE.Object3D; copy: boolean }
interface Tone { color: THREE.Color; from: THREE.Color; to: THREE.Color }
/** Fans: normal speed (what the viewer turns them at), and how long they take to get there. */
const FAN_SPEED = 9, SPIN_UP_S = 0.9;

export class Assembly {
  private t = -1;
  /** When the last picture was made: the viewer's own time steps stop at a quarter of a second, however long it took. */
  private last = 0;
  private rate = 1;
  private speed = FAN_SPEED;
  private spin = -1;
  private olds: Old[] = [];
  private oldFans: Fan[] = [];
  private oldCables: { mesh: THREE.Mesh; count: number }[] = [];
  private fans: Fan[] = [];
  private tones: Tone[] = [];
  private here = new Set<PartKind>();
  private sizeFrom = new THREE.Vector3(1, 1, 1);
  private color = new THREE.Color();
  private sweep: THREE.ShaderMaterial;
  private sheets: THREE.Mesh[];
  private onDone: (() => void) | null = null;
  /** Resolves when the show that is running ends. */
  done: Promise<void> = Promise.resolve();

  constructor(private v: View3D) {
    const { rig, stage } = v;
    this.sweep = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uAt: { value: 0 }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uColor: { value: this.color }, uOn: { value: 0 } },
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }",
      // a bright line with a soft glow trailing behind it
      fragmentShader: `varying vec3 vW; uniform float uAt; uniform vec3 uDir; uniform vec3 uColor; uniform float uOn;
        void main(){
          float d = dot(vW, uDir) - uAt;
          float line = exp(-d*d*3.5), glow = d < 0.0 ? exp(d*0.38) : exp(-d*d*1.2);
          float near = 1.0 - smoothstep(9.0, 19.0, length(vW.xz));
          gl_FragColor = vec4((uColor*(glow*0.34 + line*0.5) + vec3(line*0.35))*near*uOn, 1.0);
        }`,
    });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.sweep), floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), this.sweep);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y + 0.05;
    this.sheets = [shell, floor];
    for (const s of this.sheets) {
      s.visible = false;
      s.renderOrder = 4;
      s.userData.noPick = true;
      stage.scene.add(s);
      stage.passHidden.add(s); // it is light, not a thing: no shade, no outline, no reflection of its own
    }
    // after the viewer has placed everything for this frame, move it to where the show wants it
    const update = rig.update.bind(rig), settled = v.settled.bind(v);
    rig.update = (dt: number) => { update(dt); this.step(); };
    v.settled = () => this.t < 0 && settled();
  }

  get running(): boolean { return this.t >= 0; }

  /** Another build was tapped: end this show quickly. */
  hurry(): void { this.rate = 4; }

  private kinds(): [PartKind, PartVisual][] { return [...this.v.rig.parts]; }
  private get cables(): Cables { return (this.v.rig as unknown as { cables: Cables }).cables; }
  private toneNow(): { theme: THREE.Color[]; shell: Map<string, THREE.Color>; mats: Map<THREE.Color, THREE.Color> } {
    const themes = (this.v.rig.factory as unknown as { themes: Record<string, { uLo: { value: THREE.Color }; uHi: { value: THREE.Color } }> }).themes;
    const theme = Object.values(themes).flatMap((t) => [t.uLo.value, t.uHi.value]);
    const shell = new Map<string, THREE.Color>(), mats = new Map<THREE.Color, THREE.Color>();
    this.v.stage.pcRoot.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.userData.shell) {
        const c = (x as THREE.MeshStandardMaterial).color;
        shell.set(String(x.userData.shell), c.clone());
        mats.set(c, c.clone());
      }
    });
    return { theme, shell, mats };
  }

  /** Start: `change` puts the next build in the viewer (light, case colour, parts), all at once. */
  begin(color: number, change: () => void): Promise<void> {
    const { rig, stage } = this.v, root = stage.pcRoot, box = rig.parts.get("PCCase")!;
    this.sizeFrom.copy(box.size);
    const before = this.toneNow(), themeFrom = before.theme.map((c) => c.clone());

    // take the old parts out of the viewer's hands before it replaces them
    const held: { pv: PartVisual; kind: PartKind; visual: THREE.Group; empty: THREE.Group; shown: boolean }[] = [];
    for (const [kind, pv] of this.kinds()) {
      if (kind === "PCCase") continue;
      const empty = new THREE.Group();
      held.push({ pv, kind, visual: pv.visual, empty, shown: pv.pop.visible });
      pv.pop.remove(pv.visual);
      pv.pop.add(empty);
      pv.visual = empty;
      // the viewer reads the drives' places off the visual
      empty.userData = pv.kind === "Storage" ? held[held.length - 1].visual.userData : {};
    }
    const slots = new Map(held.map((h) => [h.kind, h.pv.slot.position.clone()]));
    const oldBox = box.visual;
    for (const m of this.cables.group.children as THREE.Mesh[]) if (m.visible) {
      const mesh = new THREE.Mesh(m.geometry.clone(), m.material);
      mesh.userData.noPick = true;
      this.oldCables.push({ mesh, count: mesh.geometry.index!.count });
    }

    change();

    for (const h of held) {
      const same = h.pv.visual === h.empty; // looks the same in both PCs, so the viewer kept it
      if (same) { h.pv.pop.remove(h.empty); h.pv.pop.add(h.visual); h.pv.visual = h.visual; }
      if (!h.shown) { if (!same) disposeVisual(h.visual); continue; }
      const holder = new THREE.Group();
      holder.position.copy(slots.get(h.kind)!);
      const visual = same ? copyOf(h.visual) : h.visual;
      holder.add(visual);
      root.add(holder);
      this.olds.push({ kind: h.kind, holder, seat: holder.position.clone(), visual, copy: same });
    }
    for (const c of this.oldCables) root.add(c.mesh);
    if (box.visual !== oldBox) {
      // a fan in the same place in both cases just stays; only the others come and go
      const list = (b: THREE.Object3D, size: THREE.Vector3) => b.children.filter(isFan).map((o) => ({ o, scale: o.scale.clone(), at: seat(o, size) }));
      const was = list(oldBox, this.sizeFrom), now = list(box.visual, box.size);
      this.fans = now.filter((f) => !was.some((w) => w.at === f.at));
      this.oldFans = was.filter((w) => !now.some((f) => f.at === w.at));
      for (const f of this.oldFans) root.add(f.o);
    }

    // colours of the case: from what they were to what they are now
    const after = this.toneNow();
    this.tones = after.theme.map((c, i) => ({ color: c, from: themeFrom[i], to: c.clone() }));
    for (const [c, to] of after.mats) this.tones.push({ color: c, from: before.mats.get(c) ?? to, to });
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.userData.shell) {
        const c = (x as THREE.MeshStandardMaterial).color, was = before.shell.get(String(x.userData.shell));
        const tone = this.tones.find((t) => t.color === c);
        if (tone && was && !before.mats.has(c)) tone.from = was;
      }
    });

    this.here = new Set(this.kinds().filter(([, pv]) => pv.pop.visible).map(([k]) => k));
    this.color.set(color);
    // left to right as the visitor sees it, whichever side they are looking from
    const right = new THREE.Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 0);
    (this.sweep.uniforms.uDir.value as THREE.Vector3).set(right.x, 0.3, right.z).normalize();
    rig.powered = false;
    this.spin = -1;
    this.rate = 1;
    stage.render(); // the new parts reach the graphics chip now, not one by one in the middle of the show
    this.t = 0;
    this.last = performance.now();
    this.pose(0);
    this.done = new Promise((r) => (this.onDone = r));
    return this.done;
  }

  private step(): void {
    const { rig, stage } = this.v, now = performance.now(), slow = stepOf((now - this.last) / 1000), dt = slow * this.rate;
    this.last = now;
    if (this.t >= 0) {
      this.t += dt;
      this.speed = Math.max(0, this.speed - dt * FAN_SPEED * 3);
      if (this.t >= SHOW_S) this.end();
      else this.pose(dt);
      stage.requestShadow();
    } else if (this.spin >= 0) {
      this.spin += dt;
      const p = clamp01(this.spin / SPIN_UP_S);
      this.speed = FAN_SPEED * (smooth(p / 0.6) * 1.5 - 0.5 * smooth((p - 0.6) / 0.4)); // a burst, then settling down
      if (p >= 1) { this.spin = -1; this.speed = FAN_SPEED; rig.powered = true; }
    }
    if (!rig.powered) for (const [, pv] of this.kinds()) for (const r of pv.rotors) r.rotation.z += Math.min(slow, 0.05) * this.speed;
  }

  /** Everything where it is at this moment of the show. */
  private pose(dt: number): void {
    const { rig, stage } = this.v, t = this.t, apart = rig.explodeAmount(), far = apart > 0.5 ? 0.55 : 1;
    for (const o of this.olds) {
      const p = part(t, LEAVE[o.kind], LEAVE_S), e = easeIn(p), to = TO[o.kind];
      o.holder.visible = p < 1;
      o.holder.position.set(o.seat.x + to[0] * e * far, o.seat.y + to[1] * e * far, o.seat.z + to[2] * e * far);
      o.holder.rotation.set(-0.5 * e, 0.9 * e * Math.sign(to[0] || 1), 0);
      o.holder.scale.setScalar(1 - 0.999 * smooth((p - 0.6) / 0.4));
    }
    const away = part(t, 0, 0.2);
    for (const f of this.oldFans) f.o.scale.copy(f.scale).multiplyScalar(Math.max(0.001, 1 - smooth(away)));
    for (const c of this.oldCables) {
      c.mesh.visible = away < 1 && apart < 0.03;
      c.mesh.geometry.setDrawRange(0, Math.round((1 - smooth(away)) * 28) * (c.count / 28));
    }

    // the case: from its old size and colour to the new ones, always standing on the floor
    const box = rig.parts.get("PCCase")!, m = smooth(part(t, MORPH[0], MORPH[1] - MORPH[0]));
    const s = box.pop.scale;
    s.set(this.sizeFrom.x / box.size.x, this.sizeFrom.y / box.size.y, this.sizeFrom.z / box.size.z).lerp(ONE, m);
    stage.pcRoot.position.y = (box.size.y * s.y) / 2 - 10;
    for (const c of this.tones) c.color.lerpColors(c.from, c.to, m);
    this.fans.forEach((f, i) => f.o.scale.copy(f.scale).multiplyScalar(Math.max(0.001, easeOut(part(t, MORPH[1] + i * 0.06, 0.3)))));
    if (apart < 0.5) rig.factory.updateCasePanels(apart, smooth(part(t, DOOR[0], DOOR[1])) * (1 - smooth(part(t, DOOR[2], DOOR[3]))));

    // the light
    const u = part(t, SWEEP[0], SWEEP[1] - SWEEP[0]), at = -19 + 38 * smooth(u) * 1.02, dir = this.sweep.uniforms.uDir.value as THREE.Vector3;
    this.sweep.uniforms.uAt.value = at;
    this.sweep.uniforms.uOn.value = Math.min(1, 6 * u) * Math.min(1, 6 * (1 - u));
    const [shell, floor] = this.sheets;
    shell.visible = u > 0 && u < 1 && apart < 0.03;
    floor.visible = u > 0 && u < 1;
    // right on the outside of the case: its lid stands out a little to the front and the top
    shell.position.copy(stage.pcRoot.position).add(LID);
    shell.scale.set(box.size.x * s.x + 0.85, box.size.y * s.y + 1.1, box.size.z * s.z + 0.35);

    for (const [k, pv] of this.kinds()) {
      const lit = u > 0 && u < 1 ? Math.exp(-(((pv.slot.position.x * dir.x + pv.slot.position.y * dir.y + pv.slot.position.z * dir.z - at) / 4) ** 2)) : 0;
      let glow = lit;
      if (k !== "PCCase") {
        const start = ARRIVE[k], p = part(t, start, ARRIVE_S), from = FROM[k];
        pv.pop.visible = this.here.has(k) && p > 0;
        const side = 1 - easeOut(p / 0.75), along = 1 - easeOut(p); // sideways first, so the last bit goes straight in
        pv.pop.position.set(from[0] * side * far, from[1] * side * far, from[2] * along * far);
        pv.pop.rotation.set(0.35 * side, -0.7 * side * Math.sign(from[0] || 1), 0);
        pv.pop.scale.setScalar(0.001 + 0.999 * smooth(p / 0.2));
        glow = Math.max(glow, p > 0.7 ? 1 - part(t, start + ARRIVE_S * 0.7, 0.3) : 0); // a flash as it lands
      }
      pv.uniforms.uTint.value.set(this.color.r, this.color.g, this.color.b, 1.6 * glow);
    }

    // the new cables plug in at the end
    if (apart < 0.03) {
      if (t < CABLES_AT) this.cables.step(0, false, () => false, true);
      else this.cables.step(dt * 3, true, (k) => this.here.has(k), false);
    }
  }

  private end(): void {
    const { rig, stage } = this.v;
    this.t = -1;
    for (const o of this.olds) { o.holder.removeFromParent(); if (!o.copy) disposeVisual(o.visual); }
    for (const c of this.oldCables) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); }
    for (const c of this.tones) c.color.copy(c.to);
    for (const f of this.fans) f.o.scale.copy(f.scale);
    for (const f of this.oldFans) disposeVisual(f.o);
    this.olds = [];
    this.oldFans = [];
    this.oldCables = [];
    this.tones = [];
    this.fans = [];
    for (const [k, pv] of this.kinds()) {
      pv.pop.visible = this.here.has(k);
      pv.pop.rotation.set(0, 0, 0);
      pv.pop.scale.setScalar(1);
      pv.pop.position.set(0, 0, 0);
      pv.uniforms.uTint.value.set(0, 0, 0, 0);
    }
    for (const s of this.sheets) s.visible = false;
    stage.pcRoot.position.y = rig.parts.get("PCCase")!.size.y / 2 - 10;
    stage.requestShadow();
    this.spin = 0;
    this.onDone?.();
    this.onDone = null;
  }
}

const LID = new THREE.Vector3(0.25, 0.48, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const isFan = (o: THREE.Object3D) => /fan/i.test(o.name) && !/panel|shell|cable/i.test(o.name);
/** Which of the case's fan places this is, whatever the size of the case. */
const seat = (o: THREE.Object3D, size: THREE.Vector3): string => [o.position.x / size.x, o.position.y / size.y, o.position.z / size.z].map((x) => x.toFixed(2)).join();
/** The same part in both PCs: one leaves, one arrives. Shapes and materials are shared. */
function copyOf(o: THREE.Object3D): THREE.Object3D {
  const data = o.userData;
  o.userData = {}; // holds references that can't be copied
  const c = o.clone(true);
  o.userData = data;
  return c;
}
