import { describe, expect, it } from "vitest";
import { BUILD_ORDER, routeOffset, routeScale, throughGlass } from "../src/scene/install";

const len = (v: number[]) => Math.hypot(...v);

describe("how parts go in", () => {
  it.each(BUILD_ORDER)("%s starts well outside, ends exactly in its slot and never reverses", (k) => {
    expect(len(routeOffset(k, 0))).toBeGreaterThan(15);
    expect(len(routeOffset(k, 1))).toBeCloseTo(0, 6);
    let last = Infinity;
    for (let u = 0; u <= 1.0001; u += 0.01) {
      const d = len(routeOffset(k, u));
      expect(d).toBeLessThanOrEqual(last + 1e-6);
      expect(last === Infinity ? 0 : last - d).toBeLessThan(1.6); // no jumps
      last = d;
    }
  });
  it("the power supply goes in through the back, not the glass", () => {
    expect(throughGlass("PSU")).toBe(false);
    const [x, y, z] = routeOffset("PSU", 0.6);
    expect(x).toBeLessThan(-3);
    expect(Math.abs(y) + Math.abs(z)).toBeLessThan(1e-6); // dead straight by the time it reaches the opening
  });
  it("parts are full size long before they reach the slot", () => {
    for (const k of BUILD_ORDER) expect(len(routeOffset(k, 0.17))).toBeGreaterThan(8);
    expect(routeScale(0.17)).toBe(1);
  });
});
