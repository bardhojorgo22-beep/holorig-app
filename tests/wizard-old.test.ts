/** "Build for me" once prices have expired: still a build that fits, honest dates, no amounts. */
import { afterAll, describe, expect, it } from "vitest";
import { evaluate } from "../src/logic/compat";
import { ageDays, isPriced, priceToday, pretendToday, setPriceToday, shownPrice } from "../src/logic/prices";
import { buildForMe, MAX_OLD_DAYS, oldPriceBuild, suggestOldBudget, USE_CASES } from "../src/logic/wizard";
import { Catalog } from "../src/logic/catalog";
import { cat, TODAY } from "./helpers";

const LATER = "2027-02-10";
afterAll(() => setPriceToday(TODAY));

describe("build for me with expired prices", () => {
  it("isn't used while every price is current", () => {
    setPriceToday(TODAY);
    const current = new Catalog(cat.all().filter((p) => isPriced(p)));
    expect(buildForMe(2500, "gaming-1440", current)).not.toBeNull();
    expect(oldPriceBuild(2500, "gaming-1440", current)).toBeNull();
  });
  for (const u of USE_CASES) it(`${u.id}: compatible, with the dates of the prices it used and no amounts`, () => {
    setPriceToday(LATER);
    expect(buildForMe(4000, u.id, cat)).toBeNull();
    const r = oldPriceBuild(4000, u.id, cat)!;
    expect(evaluate(r.build, cat).errorCount).toBe(0);
    expect(r.expired.length).toBeGreaterThan(0);
    for (const id of r.expired) {
      expect(shownPrice(cat.get(id)!)).toBeNull();
      expect(cat.get(id)!.price_checked! >= r.oldest && cat.get(id)!.price_checked! <= r.newest).toBe(true);
    }
    expect(r).not.toHaveProperty("totalUsd");
    for (const p of r.picks) expect(p.why).not.toMatch(/\$|best-priced|lowest price|fits your budget/);
  });
  it("suggests a budget when the one given is too low, and gives up once prices are ancient", () => {
    setPriceToday(LATER);
    expect(oldPriceBuild(600, "gaming-4k", cat)).toBeNull();
    const s = suggestOldBudget(600, "gaming-4k", cat)!;
    expect(s).toBeGreaterThan(600);
    expect(oldPriceBuild(s, "gaming-4k", cat)).not.toBeNull();
    expect(oldPriceBuild(s - 10, "gaming-4k", cat)).toBeNull();
    expect(suggestOldBudget(1500, "gaming-4k", cat), "a budget that already works is kept").toBe(1500);
    setPriceToday("2027-06-01");
    expect(ageDays("2026-12-26")).toBeGreaterThan(MAX_OLD_DAYS);
    expect(oldPriceBuild(4000, "gaming-1440", cat)).toBeNull();
  });
  it("the test date only moves forward and ignores nonsense", () => {
    setPriceToday("2026-12-26");
    for (const s of ["?today=2020-01-01", "?today=2027-99-99", "?today=soon", ""]) { pretendToday(s); expect(priceToday()).toBe("2026-12-26"); }
    pretendToday("?low=1&today=2027-01-10");
    expect(priceToday()).toBe("2027-01-10");
  });
});
