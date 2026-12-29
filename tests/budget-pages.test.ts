/** The money pages: hand-written opinions next to parts the builder picks. When the picks change, the words must still be true. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { budgetBuild, budgetPage, BUDGETS, CLAIMS, claimsFor, costPage, partsOf, reuse, starts, underPage } from "../scripts/content/budget-pages";
import { cat } from "../scripts/content/kit";
import { moneyOf } from "../scripts/content/money";
import { evaluate } from "../src/logic/compat";
import { formatMoney, setPriceToday, shownPrice } from "../src/logic/prices";
import { smoothAt } from "../src/logic/wizard";

const NEWEST = cat.all().map((p) => p.price_checked ?? "").sort().at(-1)!;
beforeAll(() => setPriceToday(NEWEST));
afterAll(() => setPriceToday(null));
const sum = (l: { price_usd: number | null }[]) => l.reduce((a, p) => a + p.price_usd!, 0);

describe("gaming PCs for a budget", () => {
  for (const b of BUDGETS) it(`${formatMoney(b.usd)}: fits, stays under budget, and the text still has enough to say`, () => {
    const r = budgetBuild(b.usd, b.use), parts = partsOf(r.build), html = budgetPage(b);
    expect(evaluate(r.build, cat).errorCount).toBe(0);
    if (r.under) expect(sum(parts)).toBeLessThanOrEqual(b.usd);
    expect(html).toContain(`<b>${formatMoney(Math.round(sum(parts) * 100) / 100)}</b> for the parts`);
    for (const p of parts) expect(html, p.id).toContain(`/parts/${p.id}/`);
    // if this fails, the picks have changed so much that the hand-written opinions no longer say anything: write new claims
    const say = claimsFor(r.build);
    expect(say.good.length, say.ids.join()).toBeGreaterThanOrEqual(3);
    expect(say.bad.length, say.ids.join()).toBeGreaterThanOrEqual(2);
  });
  it("a claim is only printed for a build it is true for", () => {
    for (const b of BUDGETS) {
      const r = budgetBuild(b.usd, b.use), rb = { board: cat.get(r.build.motherboard!)!, gpu: cat.get(r.build.gpu!)!, ram: cat.get(r.build.ram!.id)! } as unknown as Record<string, { specs: Record<string, unknown> }>, ids = claimsFor(r.build).ids;
      expect(ids.includes("am4-end")).toBe(rb.board.specs.socket === "AM4");
      expect(ids.includes("am5")).toBe(rb.board.specs.socket === "AM5");
      expect(ids.includes("arc")).toBe(rb.gpu.specs.chip_maker === "Intel");
      expect(ids.includes("ram16")).toBe(rb.ram.specs.capacity_gb === 16);
      if (ids.includes("gpu-first")) { const l = moneyOf(partsOf(r.build)); expect(Math.max(...l.map((s) => s.usd))).toBe(l[0].usd); }
    }
    expect(new Set(CLAIMS.map((c) => c.id)).size).toBe(CLAIMS.length);
  });
});

describe("what a gaming PC costs", () => {
  it("each starting price is a PC that is smooth at that resolution, and dearer screens cost more", () => {
    const s = starts();
    expect(s.map((x) => smoothAt(cat.get(x.step.build.gpu!)))).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(s[0].step.total).toBeLessThan(s[1].step.total);
    expect(s[1].step.total).toBeLessThan(s[2].step.total);
    const html = costPage();
    for (const x of s) expect(html).toContain(formatMoney(Math.round(x.step.total)));
    // "the graphics card is the biggest part of it"
    for (const x of s) { const l = moneyOf(partsOf(x.step.build)); expect(l.find((m) => m.name === "Graphics card")!.usd, x.name).toBe(Math.max(...l.map((m) => m.usd))); }
  });
  it("under $800: says yes only when it is possible, and every shortcut really is under $800", () => {
    const html = underPage(), possible = starts()[0].step.total <= 800;
    expect(html.includes("Yes, just.")).toBe(possible);
    expect(html.includes("not quite")).toBe(!possible);
    expect(reuse().filter((h) => h.s.total <= 800).length).toBeGreaterThanOrEqual(2);
  });
  it("without current prices: the parts stay, the sums go", () => {
    setPriceToday("2027-06-01");
    try {
      const html = budgetPage(BUDGETS[0]);
      expect(html).toContain("there's no total today".replace("'", "&#39;").replace("&#39;", "'"));
      expect(html).not.toMatch(/\$\d+\.\d\d/);
      for (const p of partsOf(budgetBuild(BUDGETS[0].usd, BUDGETS[0].use).build)) { expect(shownPrice(p)).toBeNull(); expect(html).toContain(`/parts/${p.id}/`); }
    } finally { setPriceToday(NEWEST); }
  });
});
