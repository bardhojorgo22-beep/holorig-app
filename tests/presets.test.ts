/**
 * Starter builds: every preset is complete, compatible and fully priced (every part has a current price and isn't
 * out of stock), and stays that way when prices age: presetBuild() swaps in the closest priced part, or the preset
 * isn't offered at all. Data updates that break a preset fail here instead of shipping a broken starter build.
 */
import { describe, expect, it } from "vitest";
import { resolve, Catalog } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import { classOf } from "../src/logic/classes";
import { availablePresets, fullyPriced, PRESETS, presetBuild, starterBuild, STARTER_PRESET } from "../src/logic/presets";
import { pricedVersion } from "../src/logic/priced";
import { buyable, priceBuild, defaultPriceProvider } from "../src/logic/prices";
import type { Build, Part } from "../src/logic/types";
import { cat, TODAY } from "./helpers";

/** Heads-ups a preset may carry: "check the BIOS version" notes that no part swap can remove. */
const ALLOWED_WARNINGS = /^CPU-.*BIOS$/;

function expectGood(b: Build | null, label: string, c: Catalog = cat, today = TODAY) {
  expect(b, `${label}: offered`).not.toBeNull();
  const ev = evaluate(b!, c);
  const errors = ev.issues.filter((i) => i.severity === "error").map((i) => `${i.code}: ${i.message}`);
  expect(errors, label).toEqual([]);
  const warnings = ev.issues.filter((i) => i.severity === "warning" && !ALLOWED_WARNINGS.test(i.code)).map((i) => `${i.code}: ${i.message}`);
  expect(warnings, label).toEqual([]);
  expect(ev.issues.some((i) => i.code === "MISSING"), `${label}: complete`).toBe(false);
  const rb = resolve(b!, c);
  expect(rb.cpu && rb.motherboard && rb.ram && rb.gpu && rb.psu && rb.case && rb.storage.length, label).toBeTruthy();
  expect(rb.cooler !== null || rb.cpu!.specs.cooler_included === true, `${label}: cooled`).toBe(true);
  expect(fullyPriced(b!, c, today), `${label}: every part priced`).toBe(true);
}

describe("presets today", () => {
  for (const p of PRESETS) {
    it(`${p.label}: as written, complete, compatible and fully priced`, () => {
      expect(p.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expectGood(p.build, p.label);
      expect(priceBuild(resolve(p.build, cat), defaultPriceProvider).unpricedCount).toBe(0);
      // written with priced parts, so nothing needs swapping on its check date
      expect(pricedVersion(p.build, cat, TODAY).swaps).toEqual([]);
      expect(presetBuild(p, cat, TODAY)).toEqual(p.build);
    });
  }
  it("all six presets are offered (Small form factor is back since the 2026-12-17 price pass)", () => {
    expect(availablePresets(cat, TODAY).map((x) => x.preset.id)).toEqual(["budget", "1080p", "1440p", "4k", "workstation", "sff"]);
  });
  it("Small form factor is really small: Mini-ITX, SFX, a low-profile cooler and a case under 20 litres", () => {
    const rb = resolve(presetBuild(PRESETS.find((p) => p.id === "sff")!, cat, TODAY)!, cat);
    expect(rb.motherboard!.specs.form_factor).toBe("Mini-ITX");
    expect(rb.psu!.specs.form_factor).toBe("SFX");
    expect(rb.cooler!.specs.low_profile).toBe(true);
    expect(rb.case!.specs.volume_l).toBeLessThan(20);
  });
  it("Budget is AM5 with DDR5 (it fits under $1,500 since DDR5 16 GB kits are priced)", () => {
    const b = presetBuild(PRESETS.find((p) => p.id === "budget")!, cat, TODAY)!;
    const rb = resolve(b, cat);
    expect(rb.cpu!.specs.socket).toBe("AM5");
    expect(rb.ram!.part.specs.type).toBe("DDR5");
    expect(priceBuild(rb, defaultPriceProvider).total).toBeLessThan(1500);
  });
  it("every offered preset is good, and the starter build is the 1440p one", () => {
    for (const { preset, build } of availablePresets(cat, TODAY)) expectGood(build, preset.label);
    expect(starterBuild(cat, TODAY)).toEqual(PRESETS.find((p) => p.id === STARTER_PRESET)!.build);
  });
  it("the gaming presets step up in price, and from 1080p up in power; Budget is the cheapest", () => {
    const ids = ["budget", "1080p", "1440p", "4k"];
    const builds = ids.map((id) => presetBuild(PRESETS.find((p) => p.id === id)!, cat, TODAY)!);
    const totals = builds.map((b) => priceBuild(resolve(b, cat), defaultPriceProvider).total);
    expect([...totals].sort((a, b) => a - b)).toEqual(totals);
    const loads = builds.slice(1).map((b) => evaluate(b, cat).power.loadW);
    expect([...loads].sort((a, b) => a - b)).toEqual(loads);
  });
});

describe("presets as prices age", () => {
  // a week and three weeks on: some or all prices go stale
  for (const day of ["2026-12-26", "2027-01-07"]) {
    it(`on ${day}: every offered preset is still complete, compatible and fully priced`, () => {
      for (const { preset, build } of availablePresets(cat, day)) expectGood(build, `${preset.label} @ ${day}`, cat, day);
    });
  }
  it("when a preset part loses its price, the closest priced part takes its place", () => {
    // pretend the 1440p graphics card went out of stock
    const p = PRESETS.find((x) => x.id === "1440p")!;
    const gpuId = p.build.gpu!;
    const parts = cat.all().map((x) => (x.id === gpuId ? ({ ...x, in_stock: false } as Part) : x));
    const c2 = new Catalog(parts);
    const b = presetBuild(p, c2, TODAY)!;
    expectGood(b, "1440p, card out of stock", c2);
    expect(b.gpu).not.toBe(gpuId);
    // the same performance class (the only other priced cards in that class are Radeons), and still 12 GB or more
    expect(classOf(c2.get(b.gpu, "gpu")!)).toBe(classOf(cat.get(gpuId, "gpu")!));
    expect(c2.get(b.gpu, "gpu")!.specs.vram_gb).toBeGreaterThanOrEqual(12);
  });
  it("an optional fan pack with no priced alternative is dropped, not kept unpriced", () => {
    const base = PRESETS.find((x) => x.id === "4k")!;
    const p = { ...base, build: { ...base.build, fan: { id: cat.list("fan")[0].id, qty: 1 } } };
    expect(buyable(cat.get(p.build.fan.id)!, TODAY)).toBe(false);
    const b = presetBuild(p, cat, TODAY)!;
    expect(b.fan).toBeNull();
    expectGood(b, "4K with an unpriced fan pack");
  });
});
