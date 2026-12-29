/** A review site must never stand under "the maker's own pages" (scripts/content/sources.ts). */
import { describe, expect, it } from "vitest";
import { facts } from "../scripts/content/facts";
import { partPage } from "../scripts/content/part-page";
import { MAKER_SITES, OTHER_SITES, site, sourcesOf, splitSources } from "../scripts/content/sources";
import { cat } from "./helpers";

describe("where the specs come from", () => {
  it("every source is a known maker's site or on the short list of others", () => {
    for (const p of cat.all()) for (const u of sourcesOf(p)) expect(MAKER_SITES.has(site(u)) || site(u) in OTHER_SITES, `${p.id}: ${u}`).toBe(true);
    for (const s of Object.keys(OTHER_SITES)) expect(MAKER_SITES.has(s), s).toBe(false);
  });
  it("a part with a source that isn't a maker has a value marked unverified, and its main source is a maker", () => {
    for (const p of cat.all()) {
      expect(MAKER_SITES.has(site(p.source_url!)), p.id).toBe(true);
      if (splitSources(p).other.length) expect(p.unverified.length, p.id).toBeGreaterThan(0);
    }
  });
  it("the part's page lists the two kinds apart, and credits counts them apart", () => {
    const p = cat.all().find((x) => splitSources(x).other.length)!, html = partPage(p);
    const [makers, others] = html.split("Not the maker");
    expect(makers).not.toContain(splitSources(p).other[0]);
    expect(others).toContain(splitSources(p).other[0]);
    const f = facts(cat);
    expect(f.SPEC_SITES).not.toMatch(/kitguru/i);
    expect(f.OTHER_SITES).toContain("KitGuru");
  });
  it("the counts add up", () => {
    const f = facts(cat);
    expect(+f.SOLD_COUNT + +f.OLD_COUNT).toBe(+f.PART_COUNT);
    expect(+f.SOLD_COUNT).toBe(cat.all().filter((p) => !p.discontinued).length);
  });
});
