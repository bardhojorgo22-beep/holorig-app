/** PSU wattage (doc section 6): worked examples plus property-based checks of the formula. */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { estimatePower, roundUpTo50, cpuPower, FACTOR_ATX3, FACTOR_OTHER, REST_CAP_W } from "../src/logic/power";
import type { ResolvedBuild } from "../src/logic/catalog";
import type { Part } from "../src/logic/types";
import { base, mk } from "./helpers";

const only = (over: Partial<ResolvedBuild>): ResolvedBuild => ({
  cpu: null, cooler: null, motherboard: null, ram: null, gpu: null, storage: [], psu: null, case: null, fan: null, ...over,
});

describe("doc sanity examples", () => {
  it("RTX 5070 + Ryzen 7 9700X → 650 W recommended (NVIDIA's figure wins over the formula)", () => {
    const p = estimatePower(only({ cpu: mk("amd-ryzen-7-9700x"), gpu: mk("nvidia-geforce-rtx-5070-founders-edition"), storage: [mk("samsung-990-pro-2tb")] }));
    expect(p.cpuW).toBe(88); // 65 W TDP × 1.35, AMD doesn't list PPT
    expect(p.cpuSource).toBe("amd-ppt-estimate");
    expect(p.gpuW).toBe(250);
    expect(p.recommendedW).toBe(650);
  });
  it("RTX 5090 + i9-14900K on an ATX 3.1 PSU → 1150 W", () => {
    const p = estimatePower(only({ cpu: mk("intel-core-i9-14900k"), gpu: mk("nvidia-geforce-rtx-5090-founders-edition"), psu: mk("corsair-rm1000e-2025"), storage: [mk("samsung-990-pro-2tb")] }));
    expect(p.cpuW).toBe(253);
    expect(p.factor).toBe(FACTOR_ATX3);
    expect(p.recommendedW).toBe(1150);
  });
  it("Intel without a listed max power falls back to base power × 2", () => {
    expect(cpuPower(mk("intel-core-i5-14600k", { specs: { max_power_w: null } }))).toEqual({ w: 250, source: "intel-estimate" });
  });
  it("uses 1.4 headroom for a non-ATX3 PSU and 1.25 for ATX 3.x", () => {
    expect(estimatePower({ ...base(), psu: mk("corsair-cx650") }).factor).toBe(FACTOR_OTHER);
    expect(estimatePower(base()).factor).toBe(FACTOR_ATX3);
  });
  it("shows a breakdown that adds up to the load", () => {
    const p = estimatePower(base());
    expect(p.breakdown.reduce((a, l) => a + l.watts, 0)).toBe(p.loadW);
  });
  it("is zero for an empty build", () => {
    expect(estimatePower(only({})).recommendedW).toBe(0);
  });
});

describe("wattage properties (fast-check)", () => {
  const cpus = ["amd-ryzen-7-9700x", "amd-ryzen-9-9950x", "intel-core-i9-14900k", "intel-core-ultra-5-245k", "amd-ryzen-5-5600"].map((id) => mk<"cpu">(id));
  const gpus = ["nvidia-geforce-rtx-5070-founders-edition", "asus-rog-astral-geforce-rtx-5090-32gb-oc", "sapphire-pulse-radeon-rx-9060-xt-16gb", "asrock-intel-arc-b580-challenger-12gb-oc"].map((id) => mk<"gpu">(id));
  const psus = ["corsair-rm850e-2025", "corsair-cx650", "lian-li-sp750"].map((id) => mk<"psu">(id));
  const drive = mk<"storage">("samsung-990-pro-2tb");
  const fanPart = base().fan ?? null;
  const arb = fc.record({
    cpu: fc.option(fc.constantFrom(...cpus), { nil: null }),
    gpu: fc.option(fc.constantFrom(...gpus), { nil: null }),
    psu: fc.option(fc.constantFrom(...psus), { nil: null }),
    drives: fc.integer({ min: 0, max: 4 }),
    gpuW: fc.integer({ min: 30, max: 700 }),
    rec: fc.option(fc.integer({ min: 300, max: 1600 }), { nil: null }),
  });
  type X = { cpu: Part<"cpu"> | null; gpu: Part<"gpu"> | null; psu: Part<"psu"> | null; drives: number; gpuW: number; rec: number | null };
  const make = (x: X) =>
    only({
      cpu: x.cpu,
      gpu: x.gpu ? { ...x.gpu, specs: { ...x.gpu.specs, board_power_w: x.gpuW, recommended_psu_w: x.rec } } : null,
      psu: x.psu,
      storage: Array.from({ length: x.drives }, () => drive),
      fan: fanPart,
    });

  it("recommended is a multiple of 50, at least load × factor and at least the card maker's figure", () => {
    fc.assert(fc.property(arb, (x) => {
      const p = estimatePower(make(x));
      if (p.loadW === 0) return p.recommendedW === 0;
      return p.recommendedW % 50 === 0 && p.recommendedW >= p.loadW * p.factor && p.recommendedW >= (x.gpu ? x.rec ?? 0 : 0) && p.recommendedW - Math.max(p.loadW * p.factor, p.gpuRecW) < 50;
    }));
  });
  it("load is CPU + GPU + rest, and the rest never goes over 100 W", () => {
    fc.assert(fc.property(arb, (x) => {
      const p = estimatePower(make(x));
      return p.loadW === p.cpuW + p.gpuW + p.restW && p.restW <= REST_CAP_W && p.restW >= 0;
    }));
  });
  it("a hungrier graphics card never lowers the recommendation", () => {
    fc.assert(fc.property(arb, fc.integer({ min: 1, max: 300 }), (x, extra) => {
      if (!x.gpu) return true;
      const a = estimatePower(make(x)).recommendedW;
      const b = estimatePower(make({ ...x, gpuW: x.gpuW + extra })).recommendedW;
      return b >= a;
    }));
  });
  it("an ATX 3.x PSU never needs more headroom than an older one", () => {
    fc.assert(fc.property(arb, (x) => {
      const atx3 = estimatePower(make({ ...x, psu: psus[0] })).recommendedW;
      const old = estimatePower(make({ ...x, psu: psus[1] })).recommendedW;
      return atx3 <= old;
    }));
  });
  it("roundUpTo50 rounds up to the next multiple of 50", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 5000 }), (w) => {
      const r = roundUpTo50(w);
      return r % 50 === 0 && r >= w && r - w < 50;
    }));
  });
});
