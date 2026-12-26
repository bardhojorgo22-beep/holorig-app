import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { availablePresets } from "../src/logic/presets";
import { buildSteps } from "../src/logic/steps";
import { emptyBuild } from "../src/logic/types";

describe("watch it get built", () => {
  const cat = catalog();
  it("covers every part of every starter build once, and ends with the power button", () => {
    for (const { build } of availablePresets(cat)) {
      const steps = buildSteps(resolve(build, cat));
      const cats = steps.map((s) => s.category);
      expect(new Set(cats).size).toBe(cats.length);
      for (const c of ["case", "psu", "motherboard", "cpu", "ram", "storage"] as const) expect(cats).toContain(c);
      expect(cats.includes("gpu")).toBe(!!build.gpu);
      expect(cats.at(-1)).toBeNull();
      // short enough to read while the animation runs
      for (const s of steps) expect(`${s.text} ${s.watch}`.split(/\s+/).length).toBeLessThan(60);
    }
  });
  it("an empty build has nothing to assemble", () => expect(buildSteps(resolve(emptyBuild(), cat))).toHaveLength(1));
});
