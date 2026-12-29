/**
 * Ported from the HoloRig AR Lens web port (holorig/web/src/scene). 
 * Geo — small accumulator for code-built extras (the web stand-in for the Lens' MeshBuilder Geo):
 * boxes, bevelled boxes, cylinders and rings are collected per material and merged into one
 * mesh per material on build(), so the extras cost a handful of draw calls.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Texture coordinates from the place on the box, 1 = 20 cm, so grain and holes are the same size and shape on every panel, long or short. */
function inCm(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    if (x >= y && x >= z) uv.setXY(i, p.getZ(i) / 20, p.getY(i) / 20);
    else if (y >= z) uv.setXY(i, p.getX(i) / 20, p.getZ(i) / 20);
    else uv.setXY(i, p.getX(i) / 20, p.getY(i) / 20);
  }
  return g;
}

export class Geo {
  private lists = new Map<THREE.Material, THREE.BufferGeometry[]>();

  private push(m: THREE.Material, g: THREE.BufferGeometry): void {
    // merged geometries must share attributes: keep position / normal / uv only
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    const g2 = g.index ? g.toNonIndexed() : g;
    let l = this.lists.get(m);
    if (!l) this.lists.set(m, (l = []));
    l.push(g2);
  }

  /** Any geometry (a hose along a curve). */
  add(m: THREE.Material, g: THREE.BufferGeometry): void {
    this.push(m, g);
  }

  /** Axis-aligned box from corner (x0,y0,z0) to (x1,y1,z1). */
  box(m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    if (w < 1e-4 || h < 1e-4 || d < 1e-4) return;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.push(m, inCm(g));
  }

  /** Bevelled box (rounded edges of radius r). */
  cbox(m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number): void {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    const rr = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    if (rr <= 0.005) return this.box(m, x0, y0, z0, x1, y1, z1);
    const g = new RoundedBoxGeometry(w, h, d, 2, rr);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.push(m, inCm(g));
  }

  /** Box centred at c, rotated about Z by `rot` radians. */
  boxRotZ(m: THREE.Material, c: [number, number, number], w: number, h: number, d: number, rot: number): void {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateZ(rot);
    g.translate(c[0], c[1], c[2]);
    this.push(m, g);
  }

  /** Cylinder along an axis, centred at c, half-length hl. */
  cyl(m: THREE.Material, c: [number, number, number], axis: "x" | "y" | "z", r: number, hl: number, seg = 16): void {
    const g = new THREE.CylinderGeometry(r, r, hl * 2, seg);
    if (axis === "x") g.rotateZ(Math.PI / 2);
    if (axis === "z") g.rotateX(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    this.push(m, g);
  }

  /** Hollow tube along z, centred at c: outer and inner radius, height. */
  tube(m: THREE.Material, c: [number, number, number], r1: number, r0: number, h: number, seg = 32): void {
    const g = new THREE.LatheGeometry([[r0, -h / 2], [r1, -h / 2], [r1, h / 2], [r0, h / 2], [r0, -h / 2]].map(([x, y]) => new THREE.Vector2(x, y)), seg);
    g.rotateX(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    this.push(m, g);
  }

  /** Ring (torus) around an axis. */
  ring(m: THREE.Material, c: [number, number, number], axis: "z", r: number, tube: number, seg = 24): void {
    const g = new THREE.TorusGeometry(r, tube, 6, seg);
    if (axis !== "z") g.rotateX(Math.PI / 2);
    g.translate(c[0], c[1], c[2]);
    this.push(m, g);
  }

  /** Merge into one mesh per material under a new group. */
  build(name: string, shadows = true): THREE.Group {
    const grp = new THREE.Group();
    grp.name = name;
    for (const [m, gs] of this.lists) {
      const merged = mergeGeometries(gs, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, m);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      grp.add(mesh);
    }
    return grp;
  }
}
