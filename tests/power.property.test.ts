/** Property-based tests (fast-check) for the wattage math in src/logic/power.ts. */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { estimatePower, HEADROOM, SYSTEM_OVERHEAD_W } from "../src/logic/power";
import type { ResolvedBuild } from "../src/logic/catalog";
import type { Part } from "../src/logic/types";

function rb(cpuW: number | null, gpuW: number | null, psuMin: number | null = null, boardPsu: number | null = null): ResolvedBuild {
  const cpu = cpuW === null ? null : ({ specs: { tdp_w: cpuW } } as unknown as Part<"cpu">);
  const gpu = gpuW === null ? null : ({ specs: { board_power_w: gpuW, psu_min_w: psuMin, board_psu_w: boardPsu, psu_min_vendor: "Vendor" } } as unknown as Part<"gpu">);
  return { cpu, gpu, cooler: null, motherboard: null, ram: null, storage: [], psu: null, case: null, fans: null } as unknown as ResolvedBuild;
}

const watts = fc.integer({ min: 15, max: 600 });

describe("power estimate (property-based)", () => {
  it("draw = CPU + GPU + 100 W overhead", () => {
    fc.assert(fc.property(watts, watts, (c, g) => estimatePower(rb(c, g)).drawW === c + g + SYSTEM_OVERHEAD_W));
  });
  it("recommendation is a multiple of 50 W", () => {
    fc.assert(fc.property(watts, watts, (c, g) => estimatePower(rb(c, g)).recommendedW % 50 === 0));
  });
  it("recommendation always covers draw x 1.35", () => {
    fc.assert(fc.property(watts, watts, (c, g) => {
      const p = estimatePower(rb(c, g));
      return p.recommendedW >= p.drawW * HEADROOM;
    }));
  });
  it("recommendation is at most 50 W above draw x 1.35 (when no GPU minimum applies)", () => {
    fc.assert(fc.property(watts, watts, (c, g) => {
      const p = estimatePower(rb(c, g));
      return p.recommendedW < p.drawW * HEADROOM + 50;
    }));
  });
  it("never recommends less than the GPU maker's minimum", () => {
    fc.assert(fc.property(watts, watts, fc.integer({ min: 300, max: 1600 }), (c, g, min) => estimatePower(rb(c, g, min)).recommendedW >= min));
  });
  it("uses the larger of the chip maker's and the card maker's minimum", () => {
    fc.assert(fc.property(fc.integer({ min: 300, max: 1200 }), fc.integer({ min: 300, max: 1200 }), (chip, board) => {
      const p = estimatePower(rb(100, 200, chip, board));
      return p.gpuMinW === Math.max(chip, board);
    }));
  });
  it("is monotonic: more GPU power never lowers the recommendation", () => {
    fc.assert(fc.property(watts, watts, fc.integer({ min: 0, max: 300 }), (c, g, extra) =>
      estimatePower(rb(c, g + extra)).recommendedW >= estimatePower(rb(c, g)).recommendedW));
  });
  it("is monotonic in CPU power too", () => {
    fc.assert(fc.property(watts, watts, fc.integer({ min: 0, max: 300 }), (c, g, extra) =>
      estimatePower(rb(c + extra, g)).recommendedW >= estimatePower(rb(c, g)).recommendedW));
  });
  it("an empty build draws nothing and needs nothing", () => {
    const p = estimatePower(rb(null, null));
    expect(p.drawW).toBe(0);
    expect(p.recommendedW).toBe(0);
  });
  it("a CPU-only build still counts the system overhead", () => {
    fc.assert(fc.property(watts, (c) => estimatePower(rb(c, null)).drawW === c + SYSTEM_OVERHEAD_W));
  });
});
