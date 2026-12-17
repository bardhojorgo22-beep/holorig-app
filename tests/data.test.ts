import { describe, expect, it } from "vitest";
import { catalog, resolve } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import { PRESETS } from "../src/logic/presets";
import { decodeBuild, encodeBuild, buildFromHash, exportMarkdown, shareUrl, shortCode, encodeShort, decodeShort } from "../src/logic/share";
import { defaultPriceProvider, priceBuild, storeSearchLinks } from "../src/logic/prices";
import { listSaved, saveBuild, deleteSaved, KV } from "../src/logic/saved";
import { CATEGORIES } from "../src/logic/types";
import { goodBuild, testCatalog } from "./fixtures";

const cat = catalog();

describe("real catalog", () => {
  it("has every category with parts", () => {
    for (const c of CATEGORIES) expect(cat.list(c).length, c).toBeGreaterThanOrEqual(8);
  });
  it("has a DDR4 platform, so the DDR4/DDR5 check is reachable", () => {
    expect(cat.list("motherboard").some((m) => m.specs.memory_type === "DDR4")).toBe(true);
    expect(cat.list("ram").some((r) => r.specs.memory_type === "DDR4")).toBe(true);
  });
});

describe("presets", () => {
  for (const p of PRESETS) {
    it(`${p.label} is complete and fully compatible (no errors, no warnings)`, () => {
      const ev = evaluate(p.build, cat);
      const bad = ev.issues.filter((i) => i.severity !== "info").map((i) => `${i.code}: ${i.message}`);
      expect(bad).toEqual([]);
      expect(ev.status).toBe("ok");
      const rb = resolve(p.build, cat);
      expect(rb.cpu && rb.motherboard && rb.ram && rb.gpu && rb.psu && rb.case && rb.cooler && rb.storage.length).toBeTruthy();
    });
  }
  it("presets are ordered by price", () => {
    const totals = PRESETS.slice(0, 4).map((p) => priceBuild(resolve(p.build, cat), defaultPriceProvider).total);
    expect([...totals].sort((a, b) => a - b)).toEqual(totals);
  });
});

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
    const b = { ...goodBuild(), cpu: "no-such-cpu", ram: { id: "ram-ddr5-32", qty: 99 } };
    const out = decodeBuild(encodeBuild(b), testCatalog)!;
    expect(out.cpu).toBeNull();
    expect(out.ram).toEqual({ id: "ram-ddr5-32", qty: 2 });
  });
  it("rejects garbage", () => {
    expect(decodeBuild("not-a-build!!")).toBeNull();
  });
  it("exports a Reddit table with dated prices and the compatibility notes", () => {
    const b = PRESETS[2].build;
    const md = exportMarkdown(b, cat, evaluate(b, cat), defaultPriceProvider, "https://x.test/builder/#b=1");
    expect(md).toContain("| Type | Item | Price |");
    expect(md).toMatch(/checked \w{3} \d+, 2026/);
    expect(md).toContain("No compatibility problems found.");
    expect(md).toContain("not live");
  });
});

describe("prices", () => {
  it("totals only priced parts and counts the unpriced ones", () => {
    const s = priceBuild(resolve(goodBuild(), testCatalog), defaultPriceProvider);
    expect(s.total).toBe(820); // 7 parts at $100 + an $120 PSU
    expect(s.unpricedCount).toBe(0);
  });
  it("multiplies by quantity", () => {
    const s = priceBuild(resolve({ ...goodBuild(), ram: { id: "ram-ddr5-32", qty: 2 } }, testCatalog), defaultPriceProvider);
    expect(s.lines.find((l) => l.part.category === "ram")?.total).toBe(200);
  });
  it("never claims a price is live and has no EUR prices yet", () => {
    const p = cat.list("gpu").find((g) => g.price_usd !== null)!;
    expect(defaultPriceProvider.quote(p, "USD")?.live).toBe(false);
    expect(defaultPriceProvider.quote(p, "EUR")).toBeNull();
  });
  it("store links are plain searches for the part name", () => {
    const links = storeSearchLinks(cat.list("cpu")[0]);
    expect(links.map((l) => l.store)).toEqual(["Amazon", "Newegg", "B&H", "eBay"]);
    expect(links[0].url).toContain(encodeURIComponent("Ryzen 5 9600X"));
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
    expect(rows.map((r) => r.label)).toEqual(["Total", "Compatibility", "Estimated draw", "CPU", "Graphics", "Memory", "Storage", "Power supply", "Case", "Cooling"]);
    expect(rows.find((r) => r.label === "Graphics")!.better).toBe("b");
    expect(rows.find((r) => r.label === "Estimated draw")!.better).toBe("a");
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
