/**
 * "Build for me" never gives a worse PC for more money, for any use, in $50 steps from $600 to $6,000. The measures here
 * are worked out from the parts, not read from the search's own score.
 */
import { describe, expect, it } from "vitest";
import { resolve, type ResolvedBuild } from "../src/logic/catalog";
import { evaluate } from "../src/logic/compat";
import type { Wishes } from "../src/logic/guide-link";
import { cpuPower, estimatePower } from "../src/logic/power";
import { chipKey, riskyPrice } from "../src/logic/priceRisk";
import { buyable, shownPrice } from "../src/logic/prices";
import { buildForMe, caseFans, coolingW, cpuStep, gpuStep, ladder, luckyBuild, SMALL_LITRES, smoothAt, startsAt, USE_CASES, type UseCase } from "../src/logic/wizard";
import { cat } from "./helpers";

const SWEEP = Array.from({ length: 109 }, (_, i) => 600 + i * 50);
const WISHES: Wishes[] = [{}, { wifi: true }, { small: true }, { quiet: true }, { have: ["gpu"] }, { have: ["storage", "case", "psu"] }, { small: true, quiet: true, wifi: true }];
const uses = USE_CASES.map((u) => u.id);
const results = (u: UseCase, w: Wishes = {}, risky = false) => SWEEP.flatMap((b) => { const r = buildForMe(b, u, cat, w, risky); return r ? [{ b, r, rb: resolve(r.build, cat) }] : []; });
/** What matters most to the person who pays for it. */
const measures = (rb: ResolvedBuild, u: UseCase): Record<string, number> => ({
  "graphics card": rb.gpu ? gpuStep(rb.gpu) : 0,
  memory: rb.ram?.part.specs.capacity_gb ?? 0,
  storage: rb.storage[0]?.specs.capacity_gb ?? 0,
  "Wi-Fi": rb.motherboard!.specs.wifi ? 1 : 0,
  // games want a quick CPU, exports want many cores
  ...(u === "editing" ? { CPU: rb.cpu!.specs.cores + (rb.cpu!.specs.threads ?? 0) } : u === "streaming" ? {} : { CPU: cpuStep(rb.cpu!) }),
});

describe("more money never gives a worse PC", () => {
  for (const u of uses) it(u, () => {
    for (const w of WISHES) for (const risky of [false, true]) {
      const l = results(u, w, risky), at = (i: number) => `${u} ${JSON.stringify(w)}${risky ? " with unsure prices" : ""} $${l[i - 1].b} -> $${l[i].b}`;
      expect(l.length, `${u} ${JSON.stringify(w)}`).toBeGreaterThan(40);
      for (let i = 1; i < l.length; i++) {
        expect(l[i].r.score, at(i)).toBeGreaterThanOrEqual(l[i - 1].r.score);
        const a = measures(l[i - 1].rb, u), b = measures(l[i].rb, u);
        for (const k in a) expect(b[k], `${at(i)}: ${k}`).toBeGreaterThanOrEqual(a[k]);
      }
    }
  });
  it("and asking for more never lowers the card: 4K gets at least the 1440p card, 1440p at least the 1080p one", () => {
    for (const b of SWEEP) {
      const [a, m, z] = (["gaming-1080", "gaming-1440", "gaming-4k"] as const).map((u) => { const r = buildForMe(b, u, cat); return r ? gpuStep(resolve(r.build, cat).gpu!) : 0; });
      expect(m, `$${b}: 1440p against 1080p`).toBeGreaterThanOrEqual(a);
      expect(z, `$${b}: 4K against 1440p`).toBeGreaterThanOrEqual(m);
    }
  });
});

describe("every step of every ladder", () => {
  it("fits together, is complete, and costs what it says", () => {
    for (const u of uses) for (const w of WISHES) for (const s of ladder(u, cat, w)) {
      const ev = evaluate(s.build, cat), where = `${u} ${JSON.stringify(w)} $${s.total}`, own = new Set(w.have);
      const bad = ev.issues.filter((i) => i.severity === "error" && !(own.size && (i.code === "MISSING" || (i.code === "IGPU-NEEDED" && own.has("gpu")))));
      expect(bad.map((i) => i.code), where).toEqual([]);
      const rb = resolve(s.build, cat), parts = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case].filter((p) => !!p);
      expect(parts.every((p) => buyable(p)), where).toBe(true);
      expect(Math.abs(parts.reduce((t, p) => t + shownPrice(p)!, 0) - s.total), where).toBeLessThan(0.01);
      expect(rb.gpu === null, `${where}: card`).toBe(own.has("gpu") || u === "office");
      expect(rb.storage.length, `${where}: drive`).toBe(own.has("storage") ? 0 : 1);
      expect([rb.case === null, rb.psu === null], where).toEqual([own.has("case"), own.has("psu")]);
    }
  });
  it("uses the cheapest card of its chip that we can count on", () => {
    for (const u of uses) for (const s of ladder(u, cat)) {
      const g = resolve(s.build, cat).gpu;
      if (!g) continue;
      const same = cat.list("gpu").filter((x) => chipKey(x as typeof g) === chipKey(g) && buyable(x) && !riskyPrice(x, cat));
      expect(shownPrice(g), `${u} $${s.total}: ${g.id}`).toBe(Math.min(...same.map((x) => shownPrice(x)!)));
    }
  });
  it("hot parts get the cooling, airflow, board and power supply they need", () => {
    for (const u of uses) for (const w of [{}, { quiet: true }] as Wishes[]) for (const risky of [false, true]) for (const s of ladder(u, cat, w, risky)) {
      const rb = resolve(s.build, cat), cpuW = cpuPower(rb.cpu!).w, gpuW = rb.gpu?.specs.board_power_w ?? 0, where = `${u} $${s.total}`, load = estimatePower(rb).loadW;
      if (rb.cooler) expect(coolingW(rb.cooler), `${where}: ${rb.cooler.id} on ${rb.cpu!.id}`).toBeGreaterThanOrEqual(cpuW);
      expect(rb.psu!.specs.wattage_w, `${where}: power supply`).toBeGreaterThanOrEqual(load * 1.25);
      if (gpuW >= 300) {
        expect(caseFans(rb.case!) ?? 0, `${where}: fans in ${rb.case!.id}`).toBeGreaterThanOrEqual(3);
        expect(rb.psu!.specs.warranty_years ?? 0, `${where}: ${rb.psu!.id}`).toBeGreaterThanOrEqual(5);
        expect(rb.motherboard!.specs.chipset, where).not.toMatch(/^(A\d20|H\d10)/);
        expect(rb.motherboard!.specs.m2_slots.length, where).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it("cheaper steps have at most one heads-up", () => {
    for (const u of uses) for (const s of ladder(u, cat)) if (s.total < 1500) expect(s.warnings, `${u} $${s.total}: ${evaluate(s.build, cat).issues.filter((i) => i.severity === "warning").map((i) => i.code)}`).toBeLessThanOrEqual(1);
  });
  it("without a graphics card, the board's own video output is confirmed", () => {
    for (const s of ladder("office", cat)) expect(evaluate(s.build, cat).issues.map((i) => i.code)).not.toContain("IGPU-BOARD-OUTPUT");
  });
});

describe("the biggest cards", () => {
  it("4K at $4,000 with NVIDIA's own card: an RTX 5090 with 1000 W or more, ATX 3, and nothing to fix about power", () => {
    const r = buildForMe(4000, "gaming-4k", cat, {}, true)!, rb = resolve(r.build, cat);
    expect(rb.gpu!.specs.chip).toContain("5090");
    expect(rb.psu!.specs.wattage_w).toBeGreaterThanOrEqual(1000);
    expect(rb.psu!.specs.atx_version).toMatch(/3\./);
    expect(evaluate(r.build, cat).issues.filter((i) => i.code.startsWith("PSU-") && i.severity !== "info").map((i) => i.code)).toEqual([]);
  });
});

describe("a small budget for a big screen", () => {
  it("names what the PC is, and where a real one starts", () => {
    for (const [u, res, want] of [["gaming-1440", "1440p", 2], ["gaming-4k", "4K", 3]] as [UseCase, string, number][]) {
      const start = startsAt(u, cat)!, low = buildForMe(1000, u, cat)!;
      expect(smoothAt(cat.get(low.build.gpu, "gpu") ?? null)).toBeLessThan(want);
      expect(low.notes.join(" ")).toContain(`This isn't a ${res} PC yet`);
      expect(low.notes.join(" ")).toMatch(new RegExp(`A PC for ${res} starts at about \\$[\\d,]+ today`));
      const there = buildForMe(Math.ceil(start.total), u, cat)!;
      expect(smoothAt(cat.get(there.build.gpu, "gpu") ?? null), res).toBeGreaterThanOrEqual(want);
      expect(there.notes.join(" ")).not.toContain("yet");
    }
  });
});

describe("wishes", () => {
  const each = (w: Wishes, f: (rb: ResolvedBuild, where: string) => void) => { for (const u of uses) for (const s of ladder(u, cat, w)) f(resolve(s.build, cat), `${u} $${s.total}`); };
  it("Wi-Fi: always on the board", () => each({ wifi: true }, (rb, at) => expect(rb.motherboard!.specs.wifi, at).toBeTruthy()));
  it(`small: a case of at most ${SMALL_LITRES} litres`, () => each({ small: true }, (rb, at) => expect(rb.case!.specs.volume_l, at).toBeLessThanOrEqual(SMALL_LITRES)));
  it("quiet: never the small cooler from the box, and a power supply with an A for noise", () => each({ quiet: true }, (rb, at) => { expect(rb.cooler, at).not.toBeNull(); expect(rb.psu!.specs.cybenetics, at).toMatch(/Noise A/); }));
  it("your own graphics card: a cheaper PC, with power for a card of up to 300 W", () => {
    for (const u of uses.filter((x) => x !== "office")) {
      expect(ladder(u, cat, { have: ["gpu"] })[0].total, u).toBeLessThan(ladder(u, cat)[0].total);
      for (const s of ladder(u, cat, { have: ["gpu"] })) expect(resolve(s.build, cat).psu!.specs.wattage_w, u).toBeGreaterThanOrEqual(estimatePower(resolve(s.build, cat)).loadW + 300);
    }
  });
  it("a monitor or Windows you have changes nothing in the PC itself", () => expect(buildForMe(1000, "gaming-1080", cat, { have: ["monitor", "windows"] })!.build).toEqual(buildForMe(1000, "gaming-1080", cat)!.build));
});

describe("money left over", () => {
  it("is right, and the next real change up costs more than the budget", () => {
    for (const u of uses) for (const { b, r } of results(u)) {
      expect(r.leftUsd).toBeCloseTo(b - r.totalUsd, 2);
      if (r.stronger) expect(r.stronger.total, `${u} $${b}`).toBeGreaterThan(b);
      if (r.cheaper) expect(r.cheaper.total, `${u} $${b}`).toBeLessThan(r.totalUsd);
    }
  });
  it("$6,000 for 1080p buys a sensible PC, not the dearest one", () => expect(buildForMe(6000, "gaming-1080", cat)!.totalUsd).toBeLessThan(3200));
});

describe("prices we can't count on", () => {
  it("never carry a total: no such card or CPU in any result", () => {
    for (const u of uses) for (const w of WISHES) for (const s of ladder(u, cat, w)) for (const id of [s.build.gpu, s.build.cpu]) if (id) expect(riskyPrice(cat.get(id), cat), `${u} $${s.total}: ${id}`).toBeNull();
    expect(buildForMe(1500, "gaming-1440", cat)!.risks).toEqual([]);
  });
  it("are offered as a tip when they'd give a clearly better PC, with the price of plan B", () => {
    const tip = luckyBuild(1500, "gaming-1440", cat)!, safe = buildForMe(1500, "gaming-1440", cat)!;
    expect(tip.build.gpu).toContain("founders");
    expect(gpuStep(cat.get(tip.build.gpu, "gpu")!)).toBeGreaterThan(gpuStep(cat.get(safe.build.gpu, "gpu")!));
    expect(tip.risks[0].nextTotal! - tip.totalUsd).toBeCloseTo(tip.risks[0].nextPrice - tip.risks[0].price, 2);
    expect(luckyBuild(900, "gaming-1080", cat), "no such card in reach").toBeNull();
    expect(luckyBuild(900, "office", cat)).toBeNull();
  });
  it("are only called better when nothing in the PC is slower, or as good for less", () => {
    let better = 0, same = 0;
    for (const u of uses) for (const w of WISHES) for (let money = 800; money <= 4000; money += 100) {
      const safe = buildForMe(money, u, cat, w), tip = luckyBuild(money, u, cat, w), at = `${u} $${money} ${JSON.stringify(w)}`;
      if (!safe || !tip) continue;
      const a = safe.quality, b = tip.quality;
      expect(tip.totalUsd, at).toBeLessThanOrEqual(money);
      for (const k of [0, 1, 2, 4]) expect(b[k], `${at}: quality ${k}`).toBeGreaterThanOrEqual(a[k]);
      if (b[0] > a[0] || b[1] > a[1]) better++;
      else { same++; expect(b[3], at).toBeGreaterThanOrEqual(a[3]); expect(safe.totalUsd - tip.totalUsd, at).toBeGreaterThanOrEqual(100); }
    }
    expect(better).toBeGreaterThan(0);
    expect(same).toBeGreaterThan(0);
  });
});
