/**
 * Starter builds: every preset is complete, compatible and fully priced (every part has a current price and isn't
 * out of stock), and stays that way when prices age: presetBuild() swaps in the closest priced part, or the preset
 * isn't offered at all. Data updates that break a preset fail here instead of shipping a broken starter build.
 */
import { unconfirmedOn } from "../src/logic/price-note";
import { describe, expect, it } from "vitest";
import { resolve, Catalog } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import { classOf } from "../src/logic/classes";
import { availablePresets, ddr4Saving, fullyPriced, presetNote, PRESETS, presetBuild, starterBuild, STARTER_PRESET } from "../src/logic/presets";
import { pricedVersion } from "../src/logic/priced";
import { buyable, formatMoney, priceBuild, defaultPriceProvider } from "../src/logic/prices";
import { riskyPrice } from "../src/logic/priceRisk";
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

/**
 * Dated exceptions (2026-12-29): builds that today's real prices pushed over their limit. The limits have NOT moved and
 * no part was swapped; each waits for a decision. The exact total is pinned, so any price change fails here until
 * someone looks again, and a build that is back under its limit fails until its line is deleted.
 */
const WAITING: Record<string, { total: number; why: string }> = {
};

function expectWithin(id: string, total: number, limit: number) {
  const w = WAITING[id];
  if (!w) return expect(total, id).toBeLessThanOrEqual(limit);
  expect(total, `${id}: ${w.why}`).toBe(w.total);
  expect(total, `${id} is within $${limit} again: delete its line in WAITING`).toBeGreaterThan(limit);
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
  it("all seven presets are offered (Small & affordable added in Vision pass 3)", () => {
    expect(availablePresets(cat, TODAY).map((x) => x.preset.id)).toEqual(["budget", "1080p", "1440p", "4k", "workstation", "sff", "sff-value"]);
  });
  it("Small form factor is really small: Mini-ITX, SFX, the boxed or a low-profile cooler and a case under 20 litres", () => {
    for (const id of ["sff"]) {
      const rb = resolve(presetBuild(PRESETS.find((p) => p.id === id)!, cat, TODAY)!, cat);
      expect(rb.motherboard!.specs.form_factor, id).toBe("Mini-ITX");
      expect(rb.psu!.specs.form_factor, id).toBe("SFX");
      expect(rb.cooler ? rb.cooler.specs.low_profile : rb.cpu!.specs.cooler_included, id).toBe(true);
      expect(rb.case!.specs.volume_l, id).toBeLessThan(20);
    }
  });
  it("Small & affordable (Joani, 2026-12-18): a compact Micro-ATX build of about $900-1,100, never over $1,155", () => {
    const rb = resolve(presetBuild(PRESETS.find((p) => p.id === "sff-value")!, cat, TODAY)!, cat);
    const total = priceBuild(rb, defaultPriceProvider).total;
    expect(total).toBeGreaterThanOrEqual(900);
    expectWithin("sff-value", total, 1155);
    expect(rb.motherboard!.specs.form_factor).toBe("Micro-ATX");
    expect(rb.case!.specs.motherboard_support).not.toContain("ATX"); // a Micro-ATX case, not a mid-tower
    expect(rb.case!.specs.volume_l).toBeLessThan(40);
    expect(rb.psu!.specs.form_factor).toBe("ATX"); // a standard PSU: no SFX premium
    expect(rb.storage[0].specs.capacity_gb).toBeGreaterThanOrEqual(1000);
  });
  it("names keep their promise: a preset called budget / affordable / cheap / value is one of the cheapest and under $1,155", () => {
    const totals = PRESETS.map((p) => ({ p, t: priceBuild(resolve(presetBuild(p, cat, TODAY)!, cat), defaultPriceProvider).total }));
    const cheapest3 = [...totals].sort((a, b) => a.t - b.t).slice(0, 3).map((x) => x.p.id);
    for (const { p, t } of totals.filter((x) => /budget|afford|cheap|value|entry/i.test(x.p.label + " " + x.p.blurb))) {
      expectWithin(p.id, t, 1155);
      expect(cheapest3, p.label).toContain(p.id);
    }
  });
  it("price targets (Joani, 2026-12-18): Budget about $700-800, 1080p $1,000-1,200", () => {
    const t = (id: string) => priceBuild(resolve(presetBuild(PRESETS.find((p) => p.id === id)!, cat, TODAY)!, cat), defaultPriceProvider).total;
    // Budget: $834 with the 2026-12-18 prices (board with Wi-Fi and no BIOS update). The $90 Ryzen 5 5500F would make it $730, but MSI's CPU lists say it needs the
    // newest beta BIOS on B550 boards, and the cheap boards have no Flashback (DECISIONS 60)
    expect(t("budget")).toBeGreaterThanOrEqual(700);
    // $882 with the 2026-12-28 prices: the Arc B570 went from $250 to $290, the G370A case from $50 to $70 (DECISIONS 83, 84)
    expect(t("budget")).toBeLessThanOrEqual(890);
    expect(t("1080p")).toBeGreaterThanOrEqual(1000);
    expectWithin("1080p", t("1080p"), 1290); // $1,274: its memory went from $250 to $280 on 2026-12-29, so it uses the cooler in the CPU's box and a cheaper 1 TB drive
  });
  it("Budget uses DDR4 and says what that saves, computed from the data", () => {
    const b = presetBuild(PRESETS.find((p) => p.id === "budget")!, cat, TODAY)!;
    expect(resolve(b, cat).ram!.part.specs.type).toBe("DDR4");
    const kit = cat.get(b.ram!.id, "ram")!;
    const ddr5 = cat.list("ram").filter((r) => r.specs.type === "DDR5" && r.specs.capacity_gb === kit.specs.capacity_gb && r.specs.sticks === kit.specs.sticks && buyable(r, TODAY));
    const expected = Math.round((Math.min(...ddr5.map((r) => r.price_usd!)) - kit.price_usd!) / 10) * 10;
    expect(ddr4Saving(b, cat, TODAY)).toBe(expected);
    expect(presetNote(b, cat, TODAY)).toBe(`DDR4 saves ~$${expected} right now`);
    // not hard-coded: a cheaper DDR5 kit shrinks the saving
    const cheapest = ddr5.sort((x, y) => x.price_usd! - y.price_usd!)[0];
    const c2 = new Catalog(cat.all().map((x) => (x.id === cheapest.id ? ({ ...x, price_usd: kit.price_usd! + 40 } as Part) : x)));
    expect(ddr4Saving(b, c2, TODAY)).toBe(40);
    // DDR5 builds get no note about it
    expect(ddr4Saving(PRESETS.find((p) => p.id === "1440p")!.build, cat, TODAY)).toBeNull();
    expect(presetNote(PRESETS.find((p) => p.id === "1080p")!.build, cat, TODAY)).toBeNull();
  });
  it("a total that rests on a price Build for me wouldn't count on says so, with the price of the next card", () => {
    for (const { preset, build } of availablePresets(cat, TODAY)) {
      const risk = riskyPrice(cat.get(build.gpu), cat, TODAY), note = presetNote(build, cat, TODAY) ?? "";
      if (risk) expect(note, preset.id).toContain(`Next cheapest: ${formatMoney(risk.nextPrice)}`);
      else expect(note, preset.id).not.toContain("Next cheapest");
      expect(riskyPrice(cat.get(build.cpu), cat, TODAY), `${preset.id}: no starter rests on a CPU price we doubt`).toBeNull();
    }
  });
  it("the 4K build's power supply is what NVIDIA asks for, and enough for all of it", () => {
    const b = PRESETS.find((p) => p.id === "4k")!.build, w = cat.get(b.psu, "psu")!.specs.wattage_w, p = evaluate(b, cat).power;
    expect(w).toBeGreaterThanOrEqual(Math.max(p.gpuRecW, p.recommendedW));
  });
  it("every preset opens with no warning (Budget too since 2026-12-26: its board supports the 5600X from its first BIOS)", () => {
    for (const { preset, build } of availablePresets(cat, TODAY)) {
      const w = evaluate(build, cat).issues.filter((i) => i.severity === "warning").map((i) => i.code);
      expect(w, preset.id).toEqual([]);
    }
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
    it(`on ${day}: all seven are offered, fully priced or else exactly as written`, () => {
      const offered = availablePresets(cat, day);
      expect(offered.length).toBe(PRESETS.length);
      for (const { preset, build } of offered) {
        if (fullyPriced(build, cat, day)) expectGood(build, `${preset.label} @ ${day}`, cat, day);
        else expect(build, `${preset.label} @ ${day}`).toEqual(preset.build);
      }
    });
  }
  it("a swap never breaks what the name promises: on any day of the next month it's within its price and size, or its own parts", () => {
    for (let d = 0; d < 34; d++) {
      const day = new Date(Date.parse("2026-12-29") + d * 864e5).toISOString().slice(0, 10);
      for (const { preset: p, build } of availablePresets(cat, day)) {
        if (JSON.stringify(build) === JSON.stringify(p.build)) continue;
        const rb = resolve(build, cat), sum = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case].reduce((t, x) => t + (x ? x.price_usd! : 0), 0);
        if (p.maxUsd) expect(sum, `${p.id} @ ${day}`).toBeLessThanOrEqual(p.maxUsd);
        if (p.maxLitres) expect(rb.case!.specs.volume_l, `${p.id} @ ${day}`).toBeLessThanOrEqual(p.maxLitres);
      }
    }
    // the case that made this a rule: from 2 January its board has no price, and the only other small one makes it $1,263
    const now = PRESETS.find((p) => p.id === "sff-value")!;
    const small = { ...now, id: "sff-value-before" as typeof now.id, build: { ...now.build, cpu: "intel-core-ultra-5-225f", motherboard: "gigabyte-b860m-d3hp", ram: { id: "corsair-vengeance-ddr5-16gb-6000-cl36-cmk16gx5m2e6000z36", qty: 1 } } }; // its parts until 29 December
    expect(presetBuild(small, cat, "2027-01-02")).toEqual(small.build);
    expect(fullyPriced(small.build, cat, "2027-01-02")).toBe(false);
  });
  it("no total rests on a price we tried to confirm and couldn't, today or on any day of the next month", () => {
    for (let d = 0; d < 34; d++) {
      const day = new Date(Date.parse("2026-12-29") + d * 864e5).toISOString().slice(0, 10);
      for (const { preset: p, build } of availablePresets(cat, day)) {
        if (!fullyPriced(build, cat, day)) continue; // no total is shown
        const rb = resolve(build, cat), shaky = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case, rb.fan?.part].filter((x) => x && unconfirmedOn(x));
        expect(shaky.map((x) => x!.id), `${p.id} @ ${day}`).toEqual([]);
      }
    }
  });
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
