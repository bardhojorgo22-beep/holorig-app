/**
 * Things drawn next to or over the PC to explain it (what they say is worked out in measure.ts):
 *   - a drinks can beside the case, with the case's height: how big is this really?
 *   - a line for the room left past the graphics card, while that card is pointed at or picked;
 *   - streaks of air through the case fans.
 * All three are off until asked for and cost nothing then. Lines and words lie over the picture as SVG and HTML, so
 * they stay sharp at any size.
 */
import * as THREE from "three";
import type { ResolvedBuild } from "../logic/catalog";
import type { Clearance } from "../logic/compat";
import { solidMaterial, globalUniforms, makePartUniforms } from "./materials";
import { CAN_MM, gpuGap, sizeFacts, streaks, type SizeFacts } from "./measure";
import { CM, type Plan } from "./plan";
import type { PcRig } from "./rig";
import { FLOOR_Y, type Stage } from "./stage";
import type { Vec3 } from "./visualSpec";

const SVG = "http://www.w3.org/2000/svg";
const TONE = { ok: "#5eead4", tight: "#fbbf24", over: "#ff7a87", plain: "#f1f5f9" } as const;

/** A measuring line between two places in the scene, with a word beside it. */
class Ruler {
  private g = document.createElementNS(SVG, "path");
  private back = document.createElementNS(SVG, "path");
  readonly tag = document.createElement("div");
  constructor(svg: SVGSVGElement, host: HTMLElement) {
    for (const [p, w, c] of [[this.back, 5, "rgba(7,11,18,0.7)"], [this.g, 2, TONE.plain]] as const) {
      p.setAttribute("fill", "none");
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-width", String(w));
      p.setAttribute("stroke", c);
      svg.appendChild(p);
    }
    this.tag.className = "tag3d";
    Object.assign(this.tag.style, { position: "absolute", left: "0", top: "0", padding: "3px 9px", borderRadius: "9px", font: "650 13px/1.35 inherit", fontFamily: "inherit", color: TONE.plain, background: "rgba(7,11,18,0.82)", whiteSpace: "nowrap", pointerEvents: "none" });
    host.appendChild(this.tag);
    this.hide();
  }

  hide(): void {
    this.g.style.display = this.back.style.display = this.tag.style.display = "none";
  }

  /** `side`: where the word goes, seen from the middle of the line. */
  show(a: THREE.Vector2, b: THREE.Vector2, text: string, tone: string, side: "above" | "left", bounds: THREE.Vector2): void {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = (-dy / len) * 6, ny = (dx / len) * 6;
    const f = (v: number) => v.toFixed(1);
    const d = `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}` + [a, b].map((p) => `M${f(p.x - nx)} ${f(p.y - ny)}L${f(p.x + nx)} ${f(p.y + ny)}`).join("");
    this.g.setAttribute("d", d);
    this.back.setAttribute("d", d);
    this.g.setAttribute("stroke", tone);
    this.g.style.display = this.back.style.display = this.tag.style.display = "";
    if (this.tag.textContent !== text) this.tag.textContent = text;
    this.tag.style.color = tone;
    const w = this.tag.offsetWidth, h = this.tag.offsetHeight, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const x = side === "left" ? Math.min(a.x, b.x) - w - 12 : mx - w / 2, y = side === "left" ? my - h / 2 : Math.min(a.y, b.y) - h - 10;
    this.tag.style.transform = `translate(${f(Math.max(4, Math.min(bounds.x - w - 4, x)))}px, ${f(Math.max(4, Math.min(bounds.y - h - 4, y)))}px)`;
  }
}

export class Extras {
  private svg = document.createElementNS(SVG, "svg");
  private gapLine: Ruler;
  private tall: Ruler;
  private can: THREE.Group | null = null;
  private canGrow = 1;
  private air: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private clearances: Clearance[] | null = null;
  private of: ResolvedBuild | null = null;
  private size: SizeFacts | null = null;
  private seen: Plan | null = null;
  private v = new THREE.Vector3();
  sizeOn = false;
  airOn = false;

  constructor(private stage: Stage, private rig: PcRig, private host: HTMLElement, private still: boolean) {
    Object.assign(this.svg.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });
    this.svg.setAttribute("aria-hidden", "true");
    host.appendChild(this.svg);
    this.gapLine = new Ruler(this.svg, host);
    this.tall = new Ruler(this.svg, host);
  }

  /** The case's real size, or null when its maker doesn't give it (then there's nothing to compare). */
  get facts(): SizeFacts | null {
    return this.rig.build ? sizeFacts(this.rig.build, this.rig.plan.box) : null;
  }

  showSize(on: boolean): SizeFacts | null {
    this.sizeOn = on;
    if (on && !this.can) {
      this.can = drinksCan();
      this.stage.pcRoot.add(this.can);
      this.canGrow = this.still ? 1 : 0;
    }
    if (!on && this.can) {
      this.can.removeFromParent();
      this.can.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const k = m.material as THREE.MeshStandardMaterial; if (k.map) k.map.dispose(); k.dispose(); } });
      this.can = null;
    }
    this.place();
    return on ? this.size : null;
  }

  showAirflow(on: boolean): void {
    this.airOn = on;
    this.drop();
    const list = on ? streaks(this.rig.plan) : [];
    if (list.length) {
      this.air = airMesh(list);
      this.air.userData.noPick = true;
      this.stage.pcRoot.add(this.air);
      this.stage.passHidden.add(this.air);
    }
  }

  private drop(): void {
    if (!this.air) return;
    this.air.removeFromParent();
    this.stage.passHidden.delete(this.air);
    this.air.geometry.dispose();
    this.air.material.dispose();
    this.air = null;
  }

  /** The build has changed: everything here is measured from it. */
  private refresh(): void {
    if (this.airOn) this.showAirflow(true);
    this.place();
  }

  /** The can stands on the floor, in front of the case's front corner. */
  private place(): void {
    this.size = this.facts;
    if (!this.can) return;
    this.can.visible = !!this.size;
    this.stage.requestShadow();
  }

  /** The room left for the card comes from the compatibility check, so the picture and the list always say the same. */
  private spare(): ReturnType<typeof gpuGap> {
    const rb = this.rig.build;
    if (!rb?.gpu || !rb.case) return null;
    if (this.of !== rb) {
      this.of = rb;
      this.clearances = null;
      void import("../logic/compat").then(({ checkBuild }) => { if (this.of === rb) this.clearances = checkBuild(rb).clearances; }, () => {});
    }
    return this.clearances && gpuGap(this.rig.plan, this.clearances);
  }

  /** Is anything here still on its way? */
  get busy(): boolean {
    return !!this.can && this.canGrow < 1;
  }

  update(dt: number): void {
    if (this.seen !== this.rig.plan) { this.seen = this.rig.plan; this.refresh(); }
    // measured on a finished PC: not pulled apart, and not while it's being put together
    const together = this.rig.explodeAmount() < 0.02 && this.rig.powered, box = this.rig.boxNow;
    if (this.can && this.size) {
      if (this.canGrow < 1) { this.canGrow = Math.min(1, this.canGrow + dt / 0.35); this.stage.requestShadow(); }
      // pulled apart there is no PC to compare it with, and the parts need its place
      const apart = 1 - Math.min(1, this.rig.explodeAmount() * 4), k = (1 - (1 - this.canGrow) ** 3) * apart, s = this.size.scale / CM;
      this.can.visible = k > 0.01;
      this.can.scale.setScalar(Math.max(0.001, k) * s);
      // the size of the case itself may still be changing
      this.can.position.set(box[0] / 2 + 0.7 + (0.9 + (CAN_MM.width / 2) * CM) * s, -box[1] / 2, box[2] / 2 - 0.6);
    }
    if (this.air) {
      this.air.visible = together && !this.rig.popping();
      this.air.material.uniforms.uTime.value = this.still ? 0 : globalUniforms.uTime.value;
    }
    const cam = this.stage.camera, bounds = new THREE.Vector2(this.host.clientWidth, this.host.clientHeight);
    const inFront = cam.position.z - this.stage.controls.target.z > 0.25 * cam.position.distanceTo(this.stage.controls.target);
    if (this.can && this.size && together && inFront) {
      const x = -box[0] / 2 - 0.9, z = box[2] / 2;
      this.tall.show(this.at([x, -box[1] / 2, z]), this.at([x, box[1] / 2, z]), `${Math.round(this.size.height / 10)} cm`, TONE.plain, "left", bounds);
    } else this.tall.hide();
    const asked = this.rig.hovered === "GPU" || this.rig.selected === "GPU";
    const gap = asked && together && inFront && !this.rig.popping() ? this.spare() : null;
    if (gap) this.gapLine.show(this.at(gap.from), this.at(gap.to), gap.text, TONE[gap.tone], "above", bounds);
    else this.gapLine.hide();
  }

  /** A place in the PC, in CSS pixels on the picture. */
  private at(p: Vec3): THREE.Vector2 {
    this.v.set(...p).applyMatrix4(this.stage.pcRoot.matrixWorld).project(this.stage.camera);
    return new THREE.Vector2((this.v.x * 0.5 + 0.5) * this.host.clientWidth, (-this.v.y * 0.5 + 0.5) * this.host.clientHeight);
  }
}

/** A plain 33 cl can without a brand, standing on y = 0, at the scale of the drawing (CM per mm). */
function drinksCan(): THREE.Group {
  const H = CAN_MM.height * CM, R = (CAN_MM.width / 2) * CM, u = makePartUniforms(), g = new THREE.Group();
  const turned = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * R, y * H)), 40);
  const metal = solidMaterial(u, 0xc9d0d8, 0.32, 0.9);
  const shell = turned([[0, 0.02], [0.72, 0.02], [0.78, 0], [0.84, 0.012], [1, 0.09], [1, 0.1]]);
  const top = turned([[1, 0.885], [0.93, 0.93], [0.8, 0.972], [0.8, 0.99], [0.83, 1], [0.79, 0.998], [0.76, 0.965], [0, 0.96]]);
  const paint = solidMaterial(u, 0xffffff, 0.38, 0.1, { map: label() });
  const body = turned([[1, 0.1], [1, 0.885]]);
  body.rotateY(Math.PI * 1.5 + 0.33); // the words toward the viewer
  for (const [geo, m] of [[shell, metal], [top, metal], [body, paint]] as const) {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.noPick = true;
    g.add(mesh);
  }
  g.name = "Can";
  return g;
}

function label(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const p = c.getContext("2d")!;
  p.fillStyle = "#e8edf2";
  p.fillRect(0, 0, 1024, 512);
  p.fillStyle = "#18a999";
  p.fillRect(0, 96, 1024, 320);
  p.fillStyle = "#ffffff";
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.font = "800 150px system-ui, sans-serif";
  for (const x of [256, 768]) p.fillText("33 cl", x, 262);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** All the streaks in one draw call: a thin strip each, always turned to the viewer, with a bright head and a fading tail. */
function airMesh(list: ReturnType<typeof streaks>): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry(), n = list.length;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => s.from)), 3));
  g.setAttribute("aWay", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => s.dir.map((v) => v * s.length))), 3));
  g.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((s) => [s.phase, s.out ? 1 : 0])), 2));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    name: "Airflow", transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uIn: { value: new THREE.Color(0x0a84ff) }, uOut: { value: new THREE.Color(0xff6a1a) } },
    vertexShader: `attribute vec3 aFrom; attribute vec3 aWay; attribute vec2 aKind; uniform float uTime; varying vec2 vAt; varying float vOut; varying float vHead;
      void main(){
        // the head runs past the end, so the tail leaves too before it starts again
        vHead = fract(uTime * 0.55 + aKind.x) * 1.5;
        vec4 a = modelViewMatrix * vec4(aFrom, 1.0), b = modelViewMatrix * vec4(aFrom + aWay, 1.0), p = mix(a, b, position.y);
        vec2 d = (b.xy / -b.z) - (a.xy / -a.z);
        vec2 side = dot(d, d) > 1e-8 ? normalize(vec2(-d.y, d.x)) : vec2(1.0, 0.0);
        p.xy += side * position.x * 0.27;
        vAt = position.xy; vOut = aKind.y;
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vAt; varying float vOut; varying float vHead; uniform vec3 uIn; uniform vec3 uOut;
      void main(){
        float back = vHead - vAt.y;
        // a comet: a white-hot narrow head, the colour around it and behind it, thinner toward the end of the tail
        float tail = back < 0.0 ? 0.0 : (1.0 - smoothstep(0.0, 0.75, back)) * smoothstep(0.0, 0.03, back);
        float across = abs(vAt.x) / max(0.15, tail);
        float a = tail * (1.0 - smoothstep(0.45, 1.0, across)) * smoothstep(0.0, 0.1, vAt.y) * (1.0 - smoothstep(0.88, 1.0, vAt.y));
        if (a < 0.01) discard;
        float core = tail * tail * (1.0 - smoothstep(0.1, 0.5, across));
        gl_FragColor = vec4(mix(mix(uIn, uOut, vOut) * 1.7, vec3(2.0), core * 0.4), a); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.name = "Airflow";
  return mesh;
}
