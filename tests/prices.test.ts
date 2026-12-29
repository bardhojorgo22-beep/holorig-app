/** Prices on the page: unpriced parts hidden by default, "$X + N unpriced" totals, exact listings and stock. */
import { describe, expect, it } from "vitest";
import { resolve } from "../src/logic/catalog";
import { evaluate, suggestFixes, withPart } from "../src/logic/compat";
import { applyFilters, defaultFilters } from "../src/logic/filter";
import { buyable, defaultPriceProvider, inStock, isPriced, partLinks, priceBuild, totalText } from "../src/logic/prices";
import { exportMarkdown } from "../src/logic/share";
import { compareBuilds } from "../src/logic/compare";
import type { Part } from "../src/logic/types";
import { cat, mk, RULES_BASE, TODAY } from "./helpers";

const priced = () => cat.all().find((p) => isPriced(p, TODAY) && p.price_url)!;
const unpriced = (c: Part["category"] = "gpu") => cat.list(c).find((p) => !isPriced(p, TODAY))!;

describe("unpriced parts are hidden by default", () => {
  it("the picker filter hides them unless asked", () => {
    const all = cat.list("gpu");
    const shown = applyFilters(all, defaultFilters());
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((p) => isPriced(p))).toBe(true);
    expect(applyFilters(all, { ...defaultFilters(), hideUnpriced: false }).length).toBe(all.length);
  });
  it("one-click fixes only suggest priced parts unless asked", () => {
    // a card too long for a small case: fixes swap the card or the case
    const b = withPart(RULES_BASE, "case", "fractal-design-terra");
    const issue = evaluate(b, cat).issues.find((i) => i.severity === "error" && i.fix.length)!;
    expect(issue).toBeDefined();
    const fixes = suggestFixes(b, issue, cat, { limit: 8, pricedOnly: true });
    expect(fixes.length).toBeGreaterThan(0);
    expect(fixes.every((f) => isPriced(cat.get(f.partId)!))).toBe(true);
  });
});

describe("totals with unpriced parts", () => {
  it('reads "$X + N unpriced"', () => {
    expect(totalText(1234, 0)).toBe("$1,234");
    expect(totalText(1234.5, 2)).toBe("$1,234.50 + 2 unpriced");
  });
  it("an old share link with an unpriced part counts it next to the total, never as $0", () => {
    const b = { ...RULES_BASE, gpu: unpriced().id };
    const sum = priceBuild(resolve(b, cat), defaultPriceProvider);
    expect(sum.unpricedCount).toBeGreaterThanOrEqual(1);
    const md = exportMarkdown(b, cat, evaluate(b, cat), defaultPriceProvider, "https://x.test/");
    // never a sum that reads like the price of the PC, and never "coming soon": nobody promised one
    expect(md).toContain(`Not complete: ${sum.unpricedCount} of ${sum.lines.length} parts have no current price`);
    expect(md).toContain("| No current price |");
    expect(md).not.toMatch(/coming soon/i);
    expect(md).not.toMatch(/check price/i);
    const row = compareBuilds(b, RULES_BASE, cat).find((r) => r.label === "Total")!;
    expect(row.a).toContain("unpriced");
  });
});

describe("price_url and in_stock", () => {
  it('the exact listing comes first as "View at <store>", then searches at the other stores', () => {
    const p = priced();
    const links = partLinks(p);
    expect(links[0]).toEqual({ store: p.price_source, url: p.price_url, exact: true });
    expect(links.slice(1).every((l) => !l.exact && l.store !== p.price_source)).toBe(true);
    expect(defaultPriceProvider.links(p)[0].exact).toBe(true);
  });
  it("without a listing, only store searches (no affiliate tags)", () => {
    const p = { ...priced(), price_url: null };
    const links = partLinks(p);
    expect(links.some((l) => l.exact)).toBe(false);
    for (const l of links) expect(l.url).not.toMatch(/[?&](tag|affid|ref|utm_\w+)=/);
  });
  it("every listing on file is https with no tracking or affiliate parameters", () => {
    for (const p of cat.all()) if (p.price_url) expect(p.price_url, p.id).toMatch(/^https:\/\/[^?]*(\?(?!.*\b(tag|affid|utm_\w+)=).*)?$/);
  });
  it("in_stock: null or true is fine; false keeps the price but keeps the part out of starter builds and the wizard", () => {
    const p = priced();
    expect(inStock({ ...p, in_stock: null })).toBe(true);
    expect(inStock({ ...p, in_stock: true })).toBe(true);
    const oos = { ...p, in_stock: false };
    expect(inStock(oos)).toBe(false);
    expect(isPriced(oos, TODAY)).toBe(true);
    expect(buyable(oos, TODAY)).toBe(false);
  });
  it("every part carries both fields (null until the price pass fills them)", () => {
    for (const p of cat.all()) {
      expect(p, p.id).toHaveProperty("price_url");
      expect(p, p.id).toHaveProperty("in_stock");
      expect([true, false, null], p.id).toContain(p.in_stock);
    }
  });
  it("mk() copies parts with the new fields intact", () => {
    expect(mk(priced().id)).toHaveProperty("in_stock");
  });
});
