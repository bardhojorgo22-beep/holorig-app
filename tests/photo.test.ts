/** Photo mode's pure parts: the rainbow matches the live view's order, and no surface ends up without a direction. */
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
vi.mock("three-gpu-pathtracer/webgpu", () => ({ WebGPUPathTracer: class {} }));
vi.mock("../src/scene/clean", () => ({ CleanUp: class {} }));
import { rainbow, safeTangents } from "../src/scene/photo";

describe("photo mode", () => {
  it("rainbow: red, green and blue a third apart, and it repeats", () => {
    rainbow(0).forEach((c, i) => expect(c).toBeCloseTo([1, 0, 0][i]));
    expect(rainbow(1 / 3)[1]).toBeCloseTo(1);
    expect(rainbow(2 / 3)[2]).toBeCloseTo(1);
    rainbow(1.25).forEach((c, i) => expect(c).toBeCloseTo(rainbow(0.25)[i]));
    rainbow(-0.75).forEach((c, i) => expect(c).toBeCloseTo(rainbow(0.25)[i]));
  });

  it("collapsed texture coordinates still get a usable tangent (they came out black)", () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 2));
    g.setIndex([0, 1, 2]);
    safeTangents(g as never);
    const t = g.getAttribute("tangent"), n = g.getAttribute("normal");
    for (let i = 0; i < 3; i++) {
      const T = new THREE.Vector3(t.getX(i), t.getY(i), t.getZ(i)), N = new THREE.Vector3().fromBufferAttribute(n, i);
      expect(T.length()).toBeCloseTo(1);
      expect(N.length()).toBeCloseTo(1);
      expect(T.dot(N)).toBeCloseTo(0);
      expect(Math.abs(t.getW(i))).toBe(1);
    }
  });
});
