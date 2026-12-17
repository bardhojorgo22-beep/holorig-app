/** "Build for me" on the real catalog: always compatible, always on budget, sensible per use case. */
import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import { buildForMe, suggestBudget, USE_CASES, UseCase } from "../src/logic/wizard";

const cat = catalog();
const BUDGETS = [700, 1000, 1500, 2000, 3000, 4500];

describe("build for me", () => {
  for (const u of USE_CASES) {
    for (const budget of BUDGETS) {
      it(`${u.id} @ $${budget}: compatible and within budget (or honestly nothing)`, () => {
        const r = buildForMe(budget, u.id, cat);
        if (!r) return;
        const ev = evaluate(r.build, cat);
        expect(ev.errorCount, ev.issues.filter((i) => i.severity === "error").map((i) => i.title).join("; ")).toBe(0);
        expect(r.totalUsd).toBeLessThanOrEqual(budget);
        expect(ev.issues.some((i) => i.code === "missing")).toBe(false);
        for (const p of r.picks) expect(p.why.length).toBeGreaterThan(20);
      });
    }
  }
  // Budgets reflect the December 2026 reference prices (DDR5 kits cost $250+ during the DRAM shortage).
  it("finds a build for common budgets", () => {
    const cases: [number, UseCase][] = [[2000, "gaming-1440"], [1500, "gaming-1080"], [800, "office"], [2000, "editing"], [3000, "gaming-4k"], [2500, "streaming"]];
    for (const [b, u] of cases) expect(buildForMe(b, u, cat), `${u} @ ${b}`).not.toBeNull();
  });
  it("office builds skip the graphics card and use a CPU with graphics", () => {
    const r = buildForMe(900, "office", cat)!;
    expect(r.build.gpu).toBeNull();
    expect(resolve(r.build, cat).cpu!.specs.igpu).toBe(true);
  });
  it("more budget never gives a weaker graphics card for 1440p", () => {
    const tier = (b: number) => resolve(buildForMe(b, "gaming-1440", cat)!.build, cat).gpu?.specs.perf_tier ?? 0;
    expect(tier(3000)).toBeGreaterThanOrEqual(tier(2000));
  });
  it("editing builds get at least 32 GB of RAM", () => {
    const r = buildForMe(2500, "editing", cat)!;
    expect(resolve(r.build, cat).ram!.part.specs.capacity_gb * r.build.ram!.qty).toBeGreaterThanOrEqual(32);
  });
  it("never mentions FPS", () => {
    for (const u of USE_CASES) {
      const r = buildForMe(2000, u.id, cat);
      for (const p of r?.picks ?? []) expect(p.why).not.toMatch(/fps|frames per second/i);
    }
  });
  it("office builds pick an inexpensive CPU, not the fastest one", () => {
    const r = buildForMe(1500, "office", cat)!;
    expect(resolve(r.build, cat).cpu!.price_usd!).toBeLessThan(300);
  });
  it("gaming builds don't pay for more than 8 cores when an X3D chip fits", () => {
    const rb = resolve(buildForMe(3000, "gaming-1440", cat)!.build, cat);
    expect((rb.cpu!.specs.cores ?? 0) <= 8 || /X3D/.test(rb.cpu!.model)).toBe(true);
  });
  it("suggests a budget that works when the asked one is too low", () => {
    const b = suggestBudget(1000, "gaming-1440", cat);
    expect(b).not.toBeNull();
    expect(buildForMe(b!, "gaming-1440", cat)).not.toBeNull();
  });
  it("returns null for an impossible budget", () => {
    expect(buildForMe(150, "gaming-4k", cat)).toBeNull();
  });
});
