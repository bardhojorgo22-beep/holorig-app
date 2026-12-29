import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { catalog } from "../src/logic/catalog";
import { evaluate, withPart } from "../src/logic/compat";
import { availablePresets } from "../src/logic/presets";
import { buyable, setPriceToday } from "../src/logic/prices";
import { repairBuild } from "../src/logic/repair";
import { CATEGORIES } from "../src/logic/types";

// pinned like the other catalog-wide tests: prices older than 14 days are hidden, so "today" decides what can be offered
beforeAll(() => setPriceToday("2026-12-19"));
afterAll(() => setPriceToday(null));

describe("fix it for me", () => {
  const cat = catalog();
  it("always finds a way out of one bad pick, and keeps the pick", () => {
    const stuck: string[] = [];
    let tried = 0;
    for (const { preset, build } of availablePresets(cat)) {
      for (const c of CATEGORIES) for (const p of cat.list(c)) {
        if (!buyable(p)) continue;
        const bad = withPart(build, c, p.id, 0);
        if (!evaluate(bad, cat).errorCount) continue;
        tried++;
        const r = repairBuild(bad, cat, c);
        if (!r) { stuck.push(`${preset.id} + ${p.id}`); continue; }
        expect(evaluate(r.build, cat).errorCount).toBe(0);
        expect(r.swaps.some((s) => s.category === c)).toBe(false);
        expect(new Set(r.swaps.map((s) => s.category + s.slot)).size).toBe(r.swaps.length);
      }
    }
    expect(tried).toBeGreaterThan(100);
    // six of its eight parts would have to change (tiny case, no AM4 board that small): that's another PC, not a fix
    expect(stuck).toEqual(["sff-value + fractal-design-ridge"]);
  }, 60_000);
  it("returns nothing when there is nothing to fix", () => {
    expect(repairBuild(availablePresets(cat)[0].build, cat, null)).toBeNull();
  });
});
