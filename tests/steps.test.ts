import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { availablePresets } from "../src/logic/presets";
import { buildSteps } from "../src/logic/steps";
import { emptyBuild } from "../src/logic/types";
import { GUIDES } from "../scripts/content/guides";

describe("watch it get built", () => {
  const cat = catalog();
  it("covers every part of every starter build once, and ends with the power button", () => {
    for (const { build } of availablePresets(cat)) {
      const steps = buildSteps(resolve(build, cat));
      const cats = steps.map((s) => s.category), parts = cats.filter((c) => c);
      expect(new Set(parts).size).toBe(parts.length);
      // every part is in before the cables, and the button comes last
      expect(cats.slice(-2)).toEqual([null, null]);
      expect(steps.at(-2)!.title).toBe("Connect the cables");
      for (const c of ["case", "psu", "motherboard", "cpu", "ram", "storage"] as const) expect(cats).toContain(c);
      expect(cats.includes("gpu")).toBe(!!build.gpu);
      expect(cats.at(-1)).toBeNull();
      // short enough to read while the animation runs
      for (const s of steps) expect(`${s.text} ${s.watch}`.split(/\s+/).length).toBeLessThan(60);
    }
  });
  it("an empty build has nothing to assemble, and says so", () => expect(buildSteps(resolve(emptyBuild(), cat)).map((s) => s.title)).toEqual(["Nothing to build yet"]));
  it("only links to guides that exist, and sends you to installing Windows at the end", () => {
    const steps = availablePresets(cat).flatMap(({ build }) => buildSteps(resolve(build, cat)));
    for (const [page] of steps.flatMap((s) => s.more ?? [])) expect(GUIDES.map((g) => g.slug)).toContain(page);
    expect(steps.at(-1)!.more?.map(([page]) => page)).toContain("install-windows-on-a-new-pc");
  });
});
