/** "Build for me" on the real catalog: always compatible, always on budget, sensible per use case. */
import { describe, expect, it } from "vitest";
import { resolve } from "../src/logic/catalog";
import { cat } from "./helpers";
import { classOf } from "../src/logic/classes";
import { buyable, shownPrice } from "../src/logic/prices";
import { evaluate } from "../src/logic/compat";
import { betaBiosModels, buildForMe, suggestBudget, USE_CASES, UseCase } from "../src/logic/wizard";

const BUDGETS = [700, 1000, 1500, 2000, 3000, 4500];
/** Every $100 from $600 to $6,000 (the wizard's slider range). */
const SWEEP = Array.from({ length: 55 }, (_, i) => 600 + i * 100);

describe("build for me: budget sweep", () => {
  // lowest $100 step that gives a full, compatible, priced build with the 2026-12-18 prices (Vision pass 3 budget
  // parts: DDR4, Arc B570). Exact, not just a ceiling: a higher one means a price or wizard change made it worse, a
  // lower one means re-pin it (and say so in REPORT.md).
  // office went from 600 to 800 and streaming from 1100 to 1200 on 2026-12-26: boards that may need a BIOS update without Flashback are left out
  // 1440p, 4K, streaming and editing each went up by 100 on 2026-12-28: shop prices rose (DECISIONS 83)
  // new search on 2026-12-29: 1440p, 4K, streaming and editing start 200 to 300 lower, because a small budget now gets
  // the best PC it can buy, with a note that it isn't a 1440p or 4K PC yet, and the real minimum is found.
  // office went from 800 to 900: 16 GB of DDR5 rose to $280, so the total is $800.46, and its board now has to have a
  // confirmed HDMI or DisplayPort (it was $789.94 with a board where we couldn't say). Back to 800 once the makers' pages
  // for the cheaper boards were read and their monitor plugs confirmed.
  const MINIMUM: Record<UseCase, number> = { "gaming-1080": 900, "gaming-1440": 900, "gaming-4k": 900, streaming: 1000, editing: 1100, office: 800 };
  for (const u of USE_CASES) {
    it(`${u.id}, $600-$6,000: complete, compatible, fully priced, on budget; always a build above the first that works`, () => {
      let first: number | null = null;
      for (const budget of SWEEP) {
        const where = `${u.id} @ $${budget}`;
        const r = buildForMe(budget, u.id, cat);
        if (!r) {
          expect(first, `${where}: nothing, though $${first} worked`).toBeNull();
          continue;
        }
        first ??= budget;
        const ev = evaluate(r.build, cat);
        expect(ev.errorCount, `${where}: ${ev.issues.filter((i) => i.severity === "error").map((i) => i.code).join(", ")}`).toBe(0);
        expect(ev.issues.some((i) => i.code === "MISSING"), `${where}: complete`).toBe(false);
        expect(r.unpriced, where).toBe(0);
        expect(r.totalUsd, where).toBeLessThanOrEqual(budget);
        const rb = resolve(r.build, cat);
        for (const p of [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case, rb.fan?.part]) if (p) expect(buyable(p), `${where}: ${p.id} priced`).toBe(true);
        expect(rb.cooler !== null || rb.cpu!.specs.cooler_included === true, `${where}: cooled`).toBe(true);
        // 16 GB only at the very bottom (a last resort when no 32 GB build fits); never traded for a bigger card
        if (budget >= MINIMUM[u.id] + 300) expect(rb.ram!.part.specs.capacity_gb, `${where}: RAM`).toBeGreaterThanOrEqual(u.id === "office" ? 16 : 32);
      }
      expect(first, `${u.id}: some budget up to $6,000 works`).not.toBeNull();
      expect(first!, `${u.id}: first working budget`).toBe(MINIMUM[u.id]);
      // below that, the wizard names the smallest budget that works: not a rounded-up guess
      const s = suggestBudget(600, u.id, cat)!;
      expect(buildForMe(s, u.id, cat), `${u.id}: $${s} works`).not.toBeNull();
      expect(buildForMe(s - 10, u.id, cat), `${u.id}: and $10 less doesn't`).toBeNull();
    });
  }
});

describe("build for me", () => {
  for (const u of USE_CASES) {
    for (const budget of BUDGETS) {
      it(`${u.id} @ $${budget}: compatible and within budget (or honestly nothing)`, () => {
        const r = buildForMe(budget, u.id, cat);
        if (!r) return;
        const ev = evaluate(r.build, cat);
        expect(ev.errorCount, ev.issues.filter((i) => i.severity === "error").map((i) => i.title).join("; ")).toBe(0);
        expect(r.totalUsd).toBeLessThanOrEqual(budget);
        expect(ev.issues.some((i) => i.code === "MISSING")).toBe(false);
        for (const p of r.picks) expect(p.why.length).toBeGreaterThan(20);
      });
    }
  }
  // Budgets reflect the December 2026 reference prices (DDR5 kits cost $250+ during the DRAM shortage).
  it("finds a build for common budgets", () => {
    const cases: [number, UseCase][] = [[2000, "gaming-1440"], [1500, "gaming-1080"], [1500, "office"], [2000, "editing"], [3000, "gaming-4k"], [2500, "streaming"]];
    for (const [b, u] of cases) expect(buildForMe(b, u, cat), `${u} @ ${b}`).not.toBeNull();
  });
  it("office builds skip the graphics card and use a CPU with graphics", () => {
    const r = buildForMe(1500, "office", cat)!;
    expect(r.build.gpu).toBeNull();
    expect(resolve(r.build, cat).cpu!.specs.integrated_graphics).toBe(true);
  });
  it("more budget never gives a weaker graphics card for 1440p", () => {
    const tier = (b: number) => classOf(resolve(buildForMe(b, "gaming-1440", cat)!.build, cat).gpu!) ?? 0;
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
    expect(shownPrice(resolve(r.build, cat).cpu!)!).toBeLessThan(300);
  });
  it("gaming builds don't pay extra for cores: a many-core non-X3D pick must cost less than any X3D chip", () => {
    const x3d = cat.list("cpu").filter((c) => /X3D/.test(c.model)).map((c) => shownPrice(c)).filter((x): x is number => x !== null);
    for (const budget of [2000, 3000, 4500]) {
      const rb = resolve(buildForMe(budget, "gaming-1440", cat)!.build, cat);
      if ((rb.cpu!.specs.cores ?? 0) > 8 && !/X3D/.test(rb.cpu!.model)) expect(shownPrice(rb.cpu!)!).toBeLessThan(Math.min(...x3d));
    }
  });
  it("only picks parts with a current price", () => {
    for (const u of USE_CASES) {
      const r = buildForMe(2500, u.id, cat);
      if (!r) continue;
      const rb = resolve(r.build, cat);
      const all = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case].filter(Boolean);
      expect(all.filter((p) => shownPrice(p!) === null)).toEqual([]);
      expect(r.unpriced).toBe(0);
    }
  });
  it("suggests a budget that works when the asked one is too low", () => {
    const b = suggestBudget(1000, "gaming-1440", cat);
    expect(b).not.toBeNull();
    expect(buildForMe(b!, "gaming-1440", cat)).not.toBeNull();
  });
  it("never picks a CPU a board maker says needs a beta BIOS (Ryzen 5 5500F on MSI B550 boards)", () => {
    const beta = betaBiosModels(cat);
    expect(beta).toContain("Ryzen 5 5500F");
    for (const u of USE_CASES) for (const b of [700, 900, 1200, 2000]) {
      const r = buildForMe(b, u.id, cat);
      if (r) expect(beta.some((m) => resolve(r.build, cat).cpu!.model.endsWith(m)), `${u.id} @ ${b}`).toBe(false);
    }
  });
  it("big gaming budgets get a 3D V-Cache CPU and DDR5, not an old platform", () => {
    for (const u of ["gaming-1440", "gaming-4k"] as UseCase[]) {
      const rb = resolve(buildForMe(4500, u, cat)!.build, cat);
      expect(rb.cpu!.model, u).toMatch(/X3D/);
      expect(rb.ram!.part.specs.type, u).toBe("DDR5");
    }
  });
  it("gaming builds pair the CPU and card sensibly: the CPU is at most one class below the card", () => {
    for (const u of ["gaming-1080", "gaming-1440", "gaming-4k", "streaming"] as UseCase[]) for (let b = 1500; b <= 6000; b += 500) {
      const r = buildForMe(b, u, cat);
      if (!r) continue;
      const rb = resolve(r.build, cat);
      expect(classOf(rb.cpu!)!, `${u} @ ${b}: ${rb.cpu!.id} + ${rb.gpu!.id}`).toBeGreaterThanOrEqual(classOf(rb.gpu!)! - 1);
    }
  });
  it("never picks an out-of-stock part", () => {
    for (const u of USE_CASES) for (const b of [800, 1500, 3000]) {
      const r = buildForMe(b, u.id, cat);
      if (!r) continue;
      const rb = resolve(r.build, cat);
      for (const p of [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case]) if (p) expect(p.in_stock, p.id).not.toBe(false);
    }
  });
  it("returns null for an impossible budget", () => {
    expect(buildForMe(150, "gaming-4k", cat)).toBeNull();
  });
});
