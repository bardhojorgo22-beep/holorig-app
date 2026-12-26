/** The written pages: every starter build has one, links between guides and builds work, and no part is left unexplained. */
import { describe, expect, it } from "vitest";
import { BUILD_PAGES } from "../scripts/content/builds";
import { GUIDES } from "../scripts/content/guides";
import { PRESETS } from "../src/logic/presets";
import { repairBuild } from "../src/logic/repair";
import { evaluate } from "../src/logic/compat";
import type { Category, Part } from "../src/logic/types";
import { Catalog } from "../src/logic/catalog";
import { cat } from "./helpers";

const slugs = new Set(GUIDES.map((g) => g.slug));

describe("written pages", () => {
  it("guides: 16, unique, with titles and descriptions a search result can show", () => {
    expect(GUIDES.length).toBe(16);
    expect(slugs.size).toBe(16);
    for (const g of GUIDES) {
      expect(g.title.length, g.slug).toBeLessThanOrEqual(65);
      expect(g.description.length, g.slug).toBeGreaterThan(60);
      expect(g.description.length, g.slug).toBeLessThanOrEqual(210);
    }
  });
  it("links from guides go to pages that exist", () => {
    for (const g of GUIDES) for (const [, dir, id] of g.html.matchAll(/href="\/(guides|builds)\/([^/"]+)\/"/g))
      expect(dir === "guides" ? slugs.has(id) : PRESETS.some((p) => p.id === id), `${g.slug} -> ${dir}/${id}`).toBe(true);
  });
  it("every starter build explains every part it has, and nothing it doesn't", () => {
    for (const p of PRESETS) {
      const c = BUILD_PAGES[p.id], b = p.build;
      const has = (["cpu", "gpu", "motherboard", "psu", "case", "cooler", "ram", "fan"] as const).filter((k) => b[k]) as Category[];
      expect(Object.keys(c.why).sort(), p.id).toEqual([...has, "storage"].sort());
      for (const g of c.guides) expect(slugs.has(g), `${p.id} -> ${g}`).toBe(true);
    }
  });
});

describe("when every price has run out", () => {
  it("Fix it for me still finds a repair, and doesn't invent a price change", () => {
    const old = new Catalog(cat.all().map((p) => ({ ...p, price_usd: null, price_checked: null }) as Part));
    const b = { ...PRESETS.find((p) => p.id === "1440p")!.build, cpu: "intel-core-ultra-5-225f" };
    expect(evaluate(b, old).errorCount).toBeGreaterThan(0);
    const fix = repairBuild(b, old, "cpu")!;
    expect(evaluate(fix.build, old).errorCount).toBe(0);
    expect(fix.build.cpu).toBe(b.cpu);
    expect(fix.delta).toBeNull();
  });
});
