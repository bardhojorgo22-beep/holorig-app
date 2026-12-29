import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import { PRESETS } from "../src/logic/presets";
import { decodeBuild, encodeBuild, buildFromHash, exportMarkdown, shareUrl, shortCode, encodeShort, decodeShort } from "../src/logic/share";
import { defaultPriceProvider, priceBuild, storeSearchLinks } from "../src/logic/prices";
import { listSaved, saveBuild, deleteSaved, KV } from "../src/logic/saved";
import { CATEGORIES, Build } from "../src/logic/types";
import { cat, TODAY } from "./helpers";
import { buyable, priceHiddenReason, shownPrice, STALE_DAYS } from "../src/logic/prices";
import { classOf } from "../src/logic/classes";

const goodBuild = (): Build => structuredClone(PRESETS.find((p) => p.id === "1440p")!.build);

describe("real catalog", () => {
  it("has every category with parts", () => {
    for (const c of CATEGORIES) expect(cat.list(c).length, c).toBeGreaterThanOrEqual(8);
  });
  it("has a DDR4 platform, so the DDR4/DDR5 check is reachable", () => {
    expect(cat.list("motherboard").some((m) => m.specs.memory_type === "DDR4")).toBe(true);
    expect(cat.list("ram").some((r) => r.specs.type === "DDR4")).toBe(true);
  });
  it("has 365 parts (358 after Vision pass 3 + 7 for small builds), each with a source link and an unverified list", () => {
    expect(cat.all().length).toBe(365);
    for (const p of cat.all()) {
      expect(p.source_url, p.id).toMatch(/^https:\/\//);
      expect(Array.isArray(p.unverified), p.id).toBe(true);
    }
  });
  it("every buyable CPU and graphics card has a performance class (else Build for me can't use it)", () => {
    for (const p of [...cat.list("cpu"), ...cat.list("gpu")]) if (buyable(p, TODAY)) expect(classOf(p), p.id).not.toBeNull();
  });
  it("discontinued / marketplace-only parts have no price, a reason, and stay out of Build for me and presets", () => {
    const gone = cat.all().filter((p) => p.discontinued);
    expect(gone.length).toBeGreaterThan(30);
    for (const p of gone) {
      expect(p.price_usd, p.id).toBeNull();
      expect(["discontinued", "marketplace-only"], p.id).toContain(p.discontinued_reason);
      expect(buyable(p, TODAY), p.id).toBe(false);
    }
    for (const p of cat.all().filter((x) => !x.discontinued)) expect(p.discontinued_reason ?? null, p.id).toBeNull();
  });
  it("motherboard video_outputs is text or null (SCHEMA, 2026-12-18), and null is listed as unverified", () => {
    for (const b of cat.list("motherboard")) {
      const v = b.specs.video_outputs;
      expect(v === null || typeof v === "string", b.id).toBe(true);
      if (v === null) expect(b.unverified, b.id).toContain("specs.video_outputs");
    }
  });
  it("never uses PCPartPicker as a source", () => {
    for (const p of cat.all()) for (const u of [p.source_url, p.price_url, ...p.extra_sources]) expect(u ?? "", p.id).not.toMatch(/pcpartpicker/i);
  });
});

// presets: tests/presets.test.ts

describe("share links", () => {
  it("round-trips a build through the URL code", () => {
    const b = PRESETS[4].build;
    expect(decodeBuild(encodeBuild(b), cat)).toEqual(b);
  });
  it("reads the build from a #b= hash", () => {
    const url = shareUrl(PRESETS[0].build, "https://example.org");
    expect(buildFromHash(new URL(url).hash, cat)).toEqual(PRESETS[0].build);
  });
  it("drops unknown ids and clamps quantities instead of failing", () => {
    const ramId = goodBuild().ram!.id;
    const b = { ...goodBuild(), cpu: "no-such-cpu", ram: { id: ramId, qty: 99 } };
    const out = decodeBuild(encodeBuild(b), cat)!;
    expect(out.cpu).toBeNull();
    expect(out.ram).toEqual({ id: ramId, qty: 2 });
  });
  it("rejects garbage", () => {
    expect(decodeBuild("not-a-build!!")).toBeNull();
  });
  it("exports a Reddit table with dated prices and the compatibility notes", () => {
    const b = PRESETS[2].build;
    const md = exportMarkdown(b, cat, evaluate(b, cat), defaultPriceProvider, "https://x.test/builder/#b=1");
    expect(md).toContain("| Type | Item | Price |");
    expect(md).toMatch(/\w{3} \d+, 2026|Check price/);
    expect(md).toContain("No compatibility problems found.");
    expect(md).toContain("not live");
    expect(md).not.toMatch(/\bfps\b/i);
  });
});

describe("prices", () => {
  it("totals only shown prices and counts the rest as 'check price'", () => {
    const rb = resolve(goodBuild(), cat);
    const s = priceBuild(rb, defaultPriceProvider);
    const parts = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case].filter(Boolean);
    const shown = parts.map((p) => shownPrice(p!)).filter((x): x is number => x !== null);
    expect(s.total).toBeCloseTo(shown.reduce((a, b) => a + b, 0), 2);
    expect(s.unpricedCount).toBe(parts.length - shown.length);
  });
  it("multiplies by quantity", () => {
    const priced = cat.list("ram").find((r) => shownPrice(r) !== null)!;
    const s = priceBuild(resolve({ ...goodBuild(), ram: { id: priced.id, qty: 2 } }, cat), defaultPriceProvider);
    expect(s.lines.find((l) => l.part.category === "ram")?.total).toBeCloseTo(2 * priced.price_usd!, 2);
  });
  it(`hides prices older than ${STALE_DAYS} days, and parts with no price`, () => {
    const p = { ...cat.list("gpu").find((g) => g.price_usd !== null)! };
    expect(priceHiddenReason({ ...p, price_checked: TODAY })).toBeNull();
    expect(priceHiddenReason({ ...p, price_checked: "2026-12-04" }, TODAY)).toBeNull(); // exactly 14 days
    expect(priceHiddenReason({ ...p, price_checked: "2026-12-03" }, TODAY)).toBe("stale");
    expect(priceHiddenReason({ ...p, price_usd: null })).toBe("none");
    expect(shownPrice({ ...p, price_checked: "2026-10-01" }, TODAY)).toBeNull();
  });
  it("never shows Amazon or Walmart prices (only allowed from their official APIs)", () => {
    const p = { ...cat.list("gpu").find((g) => g.price_usd !== null)!, price_checked: TODAY };
    expect(priceHiddenReason({ ...p, price_source: "Amazon" })).toBe("api-only");
    expect(priceHiddenReason({ ...p, price_source: "Walmart" })).toBe("api-only");
  });
  it("never claims a price is live and has no EUR prices yet", () => {
    const p = cat.list("gpu").find((g) => shownPrice(g) !== null)!;
    expect(defaultPriceProvider.quote(p, "USD")?.live).toBe(false);
    expect(defaultPriceProvider.quote(p, "EUR")).toBeNull();
  });
  it("store links are plain searches for the part name", () => {
    const p = cat.get("amd-ryzen-5-9600x")!;
    const links = storeSearchLinks(p);
    expect(links.map((l) => l.store)).toEqual(["Amazon", "Newegg", "B&H", "eBay"]);
    for (const l of links) {
      expect(l.url).toContain(encodeURIComponent("Ryzen 5 9600X"));
      expect(l.url).not.toMatch(/[?&](tag|affid|campid|aff)=/i); // no affiliate tags yet
    }
  });
});

describe("saved builds", () => {
  const mem = (): KV => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  };
  it("saves, lists newest first and deletes", () => {
    const kv = mem();
    const a = saveBuild("First", goodBuild(), kv)!;
    saveBuild("Second", goodBuild(), kv);
    expect(listSaved(kv).map((s) => s.name)).toEqual(["Second", "First"]);
    deleteSaved(a.id, kv);
    expect(listSaved(kv).map((s) => s.name)).toEqual(["Second"]);
  });
});

describe("short share codes", () => {
  it("gives every part in the catalog a unique code", () => {
    const codes = new Map<string, string>();
    for (const p of cat.all()) {
      const c = shortCode(p.id);
      expect(codes.get(c), `${p.id} collides with ${codes.get(c)}`).toBeUndefined();
      codes.set(c, p.id);
    }
  });
  it("is stable: the code depends only on the id", () => {
    expect(shortCode("cpu-r7-7800x3d")).toBe(shortCode("cpu-r7-7800x3d"));
    expect(shortCode("a")).toHaveLength(5);
  });
  it("round-trips every preset", () => {
    for (const p of PRESETS) expect(decodeShort(encodeShort(p.build), cat)).toEqual(p.build);
  });
  it("round-trips quantities and several drives", () => {
    const b = { ...PRESETS[4].build, ram: { id: PRESETS[4].build.ram!.id, qty: 2 }, storage: PRESETS[4].build.storage.slice(0, 2) };
    expect(decodeShort(encodeShort(b), cat)).toEqual(b);
  });
  it("makes links much shorter than v1", () => {
    const b = PRESETS[4].build;
    expect(shareUrl(b, "https://holorig.pages.dev").length).toBeLessThan(110);
    expect(encodeShort(b).length * 3).toBeLessThan(encodeBuild(b).length);
  });
  it("still opens old #b= links", () => {
    const b = PRESETS[1].build;
    expect(buildFromHash("#b=" + encodeBuild(b), cat)).toEqual(b);
    expect(buildFromHash("#s=" + encodeShort(b), cat)).toEqual(b);
  });
  it("drops unknown codes instead of failing", () => {
    const out = decodeShort("2.zzzzz..", cat)!;
    expect(out.cpu).toBeNull();
    expect(decodeShort("9.abc", cat)).toBeNull();
  });
});

describe("compare + rename", () => {
  it("compares two presets row by row", async () => {
    const { compareBuilds } = await import("../src/logic/compare");
    const rows = compareBuilds(PRESETS[0].build, PRESETS[3].build, cat);
    const labels = rows.map((r) => r.label);
    for (const l of ["Total", "Compatibility", "Estimated load", "Recommended PSU", "Graphics card length", "CPU", "Graphics", "Memory", "Storage", "Motherboard", "Power supply", "Case", "Cooling"]) expect(labels).toContain(l);
    expect(rows.find((r) => r.label === "Graphics")!.better).toBe("b");
    expect(rows.find((r) => r.label === "Total")!.better).toBe("a");
    // green means better: a cheaper total, fewer problems or a faster chip. More space or fewer watts is only different
    expect(rows.filter((r) => r.better).every((r) => ["Total", "Compatibility", "CPU", "Graphics"].includes(r.label))).toBe(true);
    // every part says what it costs, and those prices make the total
    const usd = (t: string) => +t.replace(/[^\d.]/g, "");
    for (const side of ["a", "b"] as const) expect(rows.reduce((t, r) => t + (r[`${side}Price`] ? usd(r[`${side}Price`]) : 0), 0)).toBeCloseTo(usd(rows.find((r) => r.label === "Total")![side]), 2);
    expect(rows.find((r) => r.label === "Graphics card length")!.a).toMatch(/mm spare/);
  });
  it("calls identical builds a tie", async () => {
    const { compareBuilds } = await import("../src/logic/compare");
    expect(compareBuilds(PRESETS[1].build, PRESETS[1].build, cat).every((r) => r.better === null)).toBe(true);
  });
  it("renames a saved build", async () => {
    const { saveBuild, renameSaved, listSaved } = await import("../src/logic/saved");
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const s = saveBuild("Old", PRESETS[0].build, kv)!;
    expect(renameSaved(s.id, "  New name  ", kv)).toBe(true);
    expect(listSaved(kv)[0].name).toBe("New name");
    expect(renameSaved(s.id, "   ", kv)).toBe(false);
    expect(renameSaved("nope", "x", kv)).toBe(false);
  });
});

describe("page claims match the engine", () => {
  // about/ and credits/ quote %RULE_COUNT% and %PART_COUNT%, filled in from the data at build time (scripts/content/facts.ts)
  const quoted = (html: string, f: Record<string, string>) => html.replace(/%([A-Z_]+)%/g, (all, k: string) => f[k] ?? all);
  it("the number of checks on the home and about pages is the number of rules", async () => {
    const { readFileSync } = await import("node:fs");
    const { RULE_IDS } = await import("../src/logic/compat");
    const { facts } = await import("../scripts/content/facts");
    for (const f of ["index.html", "about/index.html"]) {
      const html = quoted(readFileSync(f, "utf8"), facts(cat));
      const m = [...html.matchAll(/(\d+) (?:compatibility )?checks/g)].map((x) => +x[1]);
      expect(m.length, f).toBeGreaterThan(0);
      for (const n of m) expect(n, f).toBe(RULE_IDS.length);
    }
  });
  it("part counts, shops and spec sources on the about and credits pages come from the catalog", async () => {
    const { readFileSync } = await import("node:fs");
    const { facts } = await import("../scripts/content/facts");
    const f = facts(cat), all = CATEGORIES.reduce((s, c) => s + cat.list(c).length, 0);
    for (const page of ["about/index.html", "credits/index.html"]) {
      const html = quoted(readFileSync(page, "utf8"), f);
      const n = [...html.matchAll(/(\d+) parts/g)].map((x) => +x[1]);
      expect(n.length, page).toBeGreaterThan(0);
      for (const x of n) expect(x, page).toBe(all);
      expect(html, page).not.toMatch(/%(?!SITE_URL)[A-Z_]+%/);
    }
    for (const p of cat.all()) if (p.price_usd !== null) expect(f.SHOPS.replaceAll("&amp;", "&").split(", ")).toContain(p.price_source);
  });
});
