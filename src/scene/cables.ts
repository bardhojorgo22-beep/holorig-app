/**
 * Power cables: the wide one to the motherboard, the CPU's at the top corner and the graphics card's. Each is a bundle
 * of sleeved wires on one curve, merged into a single mesh (one draw call per cable). A cable appears only when both of
 * its ends are in the PC and seated, and grows from the power supply's side to the plug.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { solidMaterial, type PartUniforms } from "./materials";
import type { PartKind } from "./parts";
import { shroudTop } from "./plan";
import type { Vec3 } from "./visualSpec";

export interface CableInputs { caseSize: Vec3; board: Vec3; boardSize: Vec3; gpu: { at: Vec3; size: Vec3 } | null }
interface Cable { mesh: THREE.Mesh; needs: PartKind[]; grown: number; segments: number; perSegment: number }

const SEGMENTS = 28, SIDES = 5;

function bundle(points: Vec3[], wires: number, r: number, across: Vec3): THREE.BufferGeometry {
  const tubes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < wires; i++) {
    const o = (i - (wires - 1) / 2) * r * 2.05;
    const curve = new THREE.CatmullRomCurve3(points.map((p, j) => {
      // wires bow slightly apart mid-run and close up at the plugs
      const f = j === 0 || j === points.length - 1 ? 1 : 1.12;
      return new THREE.Vector3(p[0] + across[0] * o * f, p[1] + across[1] * o * f, p[2] + across[2] * o * f);
    }), false, "centripetal");
    tubes.push(new THREE.TubeGeometry(curve, SEGMENTS, r, SIDES, false));
  }
  // interleave the wires segment by segment, so drawing a longer range makes the whole bundle grow together
  const merged = mergeGeometries(tubes)!;
  const src = merged.index!.array, per = SIDES * 6, tube = per * SEGMENTS;
  const out = new Uint32Array(src.length);
  let n = 0;
  for (let s = 0; s < SEGMENTS; s++) for (let w = 0; w < wires; w++) for (let k = 0; k < per; k++) out[n++] = src[w * tube + s * per + k];
  merged.setIndex(new THREE.BufferAttribute(out, 1));
  for (const t of tubes) t.dispose();
  return merged;
}

export class Cables {
  readonly group = new THREE.Group();
  private list: Cable[] = [];
  private key = "";
  private mat: THREE.Material;

  constructor(u: PartUniforms) {
    this.group.name = "Cables";
    this.mat = solidMaterial(u, new THREE.Color().setRGB(0.2, 0.21, 0.235, THREE.SRGBColorSpace), 0.62);
  }

  update(i: CableInputs): void {
    const key = JSON.stringify(i);
    if (key === this.key) return;
    this.key = key;
    for (const c of this.list) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); }
    this.list = [];
    const [W, H, D] = i.caseSize, w = W / 2, h = H / 2;
    const shroud = shroudTop(H);
    const right = i.board[0] + i.boardSize[0] / 2, top = i.board[1] + i.boardSize[1] / 2, z = i.board[2] + 0.45;
    const wall = Math.min(right + 1.5, w - 1.5);
    const add = (needs: PartKind[], pts: Vec3[], wires: number, r: number, across: Vec3) => {
      const mesh = new THREE.Mesh(bundle(pts, wires, r, across), this.mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.noPick = true;
      this.group.add(mesh);
      this.list.push({ mesh, needs, grown: 0, segments: SEGMENTS, perSegment: wires * SIDES * 6 });
    };
    const mid = Math.max(shroud + 2, i.board[1] - 0.6);
    add(["PSU", "Motherboard"], [[wall, shroud - 0.4, z + 0.3], [wall + 0.15, (shroud + mid) / 2, z + 0.5], [wall - 0.1, mid - 0.3, z + 0.75], [right - 0.15, mid + 0.3, z + 0.35]], 8, 0.11, [0, 0.72, -0.35]);
    const left = i.board[0] - i.boardSize[0] / 2;
    add(["PSU", "Motherboard"], [[left + 1.5, top + 0.05, -D / 2 + 0.35], [left + 1.4, (top + h) / 2 + 0.05, z - 0.35], [left + 1.25, (top + h) / 2, z + 0.35], [left + 1.15, top - 0.35, z + 0.25]], 4, 0.1, [1, 0, 0]);
    if (i.gpu) {
      const [gx, gy, gz] = i.gpu.at, [gl, gh, gt] = i.gpu.size;
      const ex = Math.min(gx + gl / 2, w - 1.6), front = Math.min(gz + gt / 2, D / 2 - 1);
      add(["PSU", "GPU"], [[Math.min(ex + 0.2, w - 1.9), shroud - 0.4, front - 0.3], [Math.min(ex + 0.5, w - 1.5), (shroud + gy) / 2 - 0.4, front + 0.35], [ex - 0.6, gy - gh * 0.42, front + 0.4], [ex - 1.5, gy - gh * 0.3, front - 0.15]], 6, 0.1, [0.85, 0.3, 0]);
    }
  }

  /** `ready(kind)` = that part is seated and nobody is touching it. Returns true while a cable is still moving. */
  step(dt: number, open: boolean, ready: (k: PartKind) => boolean, instant: boolean): boolean {
    let moving = false;
    for (const c of this.list) {
      const to = open && c.needs.every(ready) ? 1 : 0;
      if (c.grown !== to) {
        c.grown = instant ? to : to ? Math.min(1, c.grown + dt / 0.7) : Math.max(0, c.grown - dt / 0.2);
        moving = true;
      }
      const e = c.grown * c.grown * (3 - 2 * c.grown);
      c.mesh.visible = e > 0;
      c.mesh.geometry.setDrawRange(0, Math.round(e * c.segments) * c.perSegment);
    }
    return moving;
  }
}
