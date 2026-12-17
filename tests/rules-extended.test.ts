/** The rules added for the overnight brief: RAM speed, SATA, lane sharing, GPU slots, cooler TDP, radiator positions,
 * PSU form factor, 8-pin counts, fan mounts, no display. Each rule: triggers, doesn't trigger, and unknown data. */
import { describe, expect, it } from "vitest";
import { Catalog } from "../src/logic/catalog";
import { checkBuild, evaluate, radiatorFit, suggestFixes } from "../src/logic/compat";
import { resolve } from "../src/logic/catalog";
import type { Build, Part } from "../src/logic/types";
import { P, part, goodBuild } from "./fixtures";

const X = {
  // RAM speed
  ram8000: part("ram", "ram-8000", { memory_type: "DDR5", capacity_gb: 32, modules: 2, module_gb: 16, speed_mts: 8000, profile: "XMP" }),
  ram6000: part("ram", "ram-6000", { memory_type: "DDR5", capacity_gb: 32, modules: 2, module_gb: 16, speed_mts: 6000, profile: "EXPO" }),
  ram5200: part("ram", "ram-5200", { memory_type: "DDR5", capacity_gb: 32, modules: 2, module_gb: 16, speed_mts: 5200 }),
  cpuSpeedCap: part("cpu", "cpu-am5-speed", { socket: "AM5", tdp_w: 120, memory_types: ["DDR5"], supported_chipsets: ["X870"], perf_tier: 3, igpu: true, box_cooler: false, mem_max_mts: { DDR5: 5600 } }),
  mbSlow: part("motherboard", "mb-slow", { socket: "AM5", chipset: "X870", form_factor: "ATX", memory_type: "DDR5", ram_slots: 4, ram_max_gb: 192, m2_slots: 2, ram_max_mts: 7200, sata_ports: 4 }),
  // SATA / lanes
  mbNoSata: part("motherboard", "mb-nosata", { socket: "AM5", chipset: "X870", form_factor: "ITX", memory_type: "DDR5", ram_slots: 2, ram_max_gb: 96, m2_slots: 2, sata_ports: 0 }),
  mbTwoSata: part("motherboard", "mb-2sata", { socket: "AM5", chipset: "X870", form_factor: "ATX", memory_type: "DDR5", ram_slots: 4, ram_max_gb: 192, m2_slots: 3, sata_ports: 2, lane_sharing: "M.2_3 shares bandwidth with SATA ports 1-2" }),
  sata2: part("storage", "ssd-sata-2", { interface: "sata", gen: null, capacity_gb: 1000, form_factor: "2.5" }),
  sata3: part("storage", "ssd-sata-3", { interface: "sata", gen: null, capacity_gb: 4000, form_factor: "2.5" }),
  // GPU slots
  gpuThick: part("gpu", "gpu-thick", { vram_gb: 16, board_power_w: 300, psu_min_w: 750, power_connectors: { pin16: 1, pin8: 0 }, perf_tier: 3, slots: 3.5, fans: 3 }, { dimensions: { length_mm: 300 } }),
  gpuSlim: part("gpu", "gpu-slim", { vram_gb: 8, board_power_w: 145, psu_min_w: 550, power_connectors: { pin16: 0, pin8: 1 }, perf_tier: 1, slots: 2, fans: 2 }, { dimensions: { length_mm: 228 } }),
  gpu3x8: part("gpu", "gpu-3x8", { vram_gb: 24, board_power_w: 355, psu_min_w: 800, power_connectors: { pin16: 0, pin8: 3 }, perf_tier: 4, slots: 2.5, fans: 3 }, { dimensions: { length_mm: 320 } }),
  caseSff: part("case", "case-sff", { form_factor: "ITX", supports_form_factors: ["ITX"], max_gpu_length_mm: 330, max_cooler_mm: 155, max_radiator_mm: 280, radiator_top_mm: 0, radiator_front_mm: 280, max_gpu_slots: 3, expansion_slots: 3, psu_form_factors: ["SFX", "SFX-L"], fan_mounts: 3, fans_included: 2 }, { price_usd: 99 }),
  caseTwoSlot: part("case", "case-2slot", { form_factor: "ITX", supports_form_factors: ["ITX"], max_gpu_length_mm: 335, max_cooler_mm: 70, max_radiator_mm: null, expansion_slots: 2, max_gpu_slots: null, psu_form_factors: ["SFX"], fan_mounts: 2 }),
  caseBig: part("case", "case-big", { form_factor: "ATX", supports_form_factors: ["ATX", "mATX", "ITX"], max_gpu_length_mm: 420, max_cooler_mm: 185, max_radiator_mm: 360, radiator_top_mm: 360, radiator_front_mm: 360, psu_form_factors: ["ATX"], expansion_slots: 7, fan_mounts: 10, fans_included: 4 }, { price_usd: 110 }),
  // cooler TDP
  coolerWeak: part("cooler", "cooler-weak", { type: "air", sockets: ["AM5", "LGA1700"], tdp_rating_w: 150 }, { dimensions: { height_mm: 150 } }),
  coolerStrong: part("cooler", "cooler-strong", { type: "air", sockets: ["AM5", "LGA1700"], tdp_rating_w: 260 }, { dimensions: { height_mm: 158 }, price_usd: 70 }),
  aio280: part("cooler", "aio-280", { type: "aio", sockets: ["AM5", "LGA1700"] }, { dimensions: { radiator_mm: 280 } }),
  // PSU form + connectors
  psuSfx: part("psu", "psu-sfx", { wattage_w: 850, form_factor: "SFX", pcie5_16pin: 1, pcie8_count: 2 }, { price_usd: 170 }),
  psuAtx2x8: part("psu", "psu-atx-2x8", { wattage_w: 1000, form_factor: "ATX", pcie5_16pin: 1, pcie8_count: 2 }),
  psuAtx4x8: part("psu", "psu-atx-4x8", { wattage_w: 1000, form_factor: "ATX", pcie5_16pin: 1, pcie8_count: 4 }, { price_usd: 160 }),
  // fans
  fans5: part("fans", "fans-5", { size_mm: 120, pack_count: 5, rgb: false }),
  fans1: part("fans", "fans-1", { size_mm: 120, pack_count: 1, rgb: false }, { price_usd: 20 }),
};

const cat = new Catalog([...(Object.values(P) as Part[]), ...(Object.values(X) as Part[])]);
const issues = (b: Build) => checkBuild(resolve(b, cat));
const codes = (b: Build) => issues(b).map((i) => `${i.code}:${i.severity}`);
const B = (o: Partial<Build>): Build => ({ ...goodBuild(), ...o });

describe("RAM speed", () => {
  it("warns when the kit is faster than the board lists", () => {
    expect(codes(B({ motherboard: "mb-slow", ram: { id: "ram-8000", qty: 1 } }))).toContain("ram-speed:warning");
  });
  it("is quiet at or under the board's max", () => {
    expect(codes(B({ motherboard: "mb-slow", ram: { id: "ram-6000", qty: 1 } })).filter((c) => c.startsWith("ram-speed:warning"))).toEqual([]);
  });
  it("is never an error", () => {
    expect(issues(B({ motherboard: "mb-slow", ram: { id: "ram-8000", qty: 1 } })).every((i) => i.code !== "ram-speed" || i.severity !== "error")).toBe(true);
  });
  it("notes EXPO/XMP when only the CPU's official speed is exceeded", () => {
    const i = issues(B({ cpu: "cpu-am5-speed", motherboard: "mb-slow", ram: { id: "ram-6000", qty: 1 } })).find((x) => x.code === "ram-speed");
    expect(i?.severity).toBe("info");
    expect(i?.title).toContain("EXPO");
  });
  it("says nothing for a kit at the CPU's official speed", () => {
    expect(codes(B({ cpu: "cpu-am5-speed", ram: { id: "ram-5200", qty: 1 } })).some((c) => c.startsWith("ram-speed"))).toBe(false);
  });
  it("skips the check when the speed or limits are unknown", () => {
    expect(codes(goodBuild()).some((c) => c.startsWith("ram-speed"))).toBe(false);
  });
});

describe("SATA ports and lane sharing", () => {
  it("errors when there are more SATA drives than ports", () => {
    expect(codes(B({ motherboard: "mb-2sata", storage: ["ssd-m2", "ssd-sata", "ssd-sata-2", "ssd-sata-3"] }))).toContain("sata-ports:error");
  });
  it("errors for any SATA drive on a board without SATA", () => {
    const i = issues(B({ motherboard: "mb-nosata", case: "case-atx", storage: ["ssd-sata"] })).find((x) => x.code === "sata-ports");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("no SATA ports");
  });
  it("allows SATA drives up to the port count", () => {
    expect(codes(B({ motherboard: "mb-2sata", storage: ["ssd-m2", "ssd-sata", "ssd-sata-2"] }))).not.toContain("sata-ports:error");
  });
  it("skips the check when the port count is unknown", () => {
    expect(codes(B({ storage: ["ssd-m2", "ssd-sata", "ssd-sata-2", "ssd-sata-3"] }))).not.toContain("sata-ports:error");
  });
  it("warns about lane sharing with several M.2 drives plus SATA", () => {
    const i = issues(B({ motherboard: "mb-2sata", storage: ["ssd-m2", "ssd-m2-b", "ssd-sata"] })).find((x) => x.code === "lane-sharing");
    expect(i?.severity).toBe("warning");
    expect(i?.message).toContain("M.2_3");
  });
  it("doesn't warn about lane sharing with a single drive", () => {
    expect(codes(B({ motherboard: "mb-2sata", storage: ["ssd-m2"] }))).not.toContain("lane-sharing:warning");
  });
});

describe("GPU thickness", () => {
  it("errors when the card is thicker than the case allows", () => {
    expect(codes(B({ gpu: "gpu-thick", case: "case-sff", motherboard: "mb-am5-itx", psu: "psu-sfx" }))).toContain("gpu-slots:error");
  });
  it("uses the expansion slot count when no GPU-width limit is listed", () => {
    const i = issues(B({ gpu: "gpu-3x8", case: "case-2slot", motherboard: "mb-am5-itx" })).find((x) => x.code === "gpu-slots");
    expect(i?.message).toContain("2 expansion slots");
  });
  it("passes a 2-slot card in a 2-slot case", () => {
    expect(codes(B({ gpu: "gpu-slim", case: "case-2slot", motherboard: "mb-am5-itx" }))).not.toContain("gpu-slots:error");
  });
  it("checks a thickness limit given in mm", () => {
    const thinCase = part("case", "case-mm", { form_factor: "ITX", supports_form_factors: ["ITX"], max_gpu_length_mm: 335, max_cooler_mm: 70, max_radiator_mm: null, max_gpu_thickness_mm: 57 });
    const c2 = new Catalog([...(Object.values(P) as Part[]), ...(Object.values(X) as Part[]), thinCase as Part]);
    const thick = checkBuild(resolve(B({ gpu: "gpu-thick", case: "case-mm", motherboard: "mb-am5-itx" }), c2)).find((i) => i.code === "gpu-slots");
    expect(thick?.message).toContain("57 mm");
    const slim = checkBuild(resolve(B({ gpu: "gpu-slim", case: "case-mm", motherboard: "mb-am5-itx" }), c2)).find((i) => i.code === "gpu-slots");
    expect(slim).toBeUndefined();
  });
  it("skips when the card's thickness is unknown", () => {
    expect(codes(B({ case: "case-2slot", motherboard: "mb-am5-itx" }))).not.toContain("gpu-slots:error");
  });
});

describe("cooler TDP rating", () => {
  it("warns when the CPU can put out more heat than the cooler is rated for", () => {
    expect(codes(B({ cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 }, cooler: "cooler-weak" }))).toContain("cooler-tdp:warning");
  });
  it("is quiet when the rating covers the CPU", () => {
    expect(codes(B({ cooler: "cooler-strong" }))).not.toContain("cooler-tdp:warning");
  });
  it("skips coolers without a published rating", () => {
    expect(codes(B({ cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 } }))).not.toContain("cooler-tdp:warning");
  });
  it("offers a stronger cooler as the fix", () => {
    const b = B({ cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 }, cooler: "cooler-weak" });
    const issue = issues(b).find((i) => i.code === "cooler-tdp")!;
    expect(suggestFixes(b, issue, cat).map((f) => f.partId)).toContain("cooler-strong");
  });
});

describe("radiator positions", () => {
  it("puts a radiator at the top when it fits there", () => {
    expect(radiatorFit(X.caseBig.specs, 360).mount).toBe("top");
  });
  it("falls back to the front when the top has no radiator mount", () => {
    expect(radiatorFit(X.caseSff.specs, 280).mount).toBe("front");
  });
  it("errors when neither position fits, naming the positions", () => {
    const i = issues(B({ cooler: "aio-360", case: "case-sff", motherboard: "mb-am5-itx", psu: "psu-sfx", gpu: "gpu-slim" })).find((x) => x.code === "radiator");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("280 mm at the front");
  });
  it("uses the single max figure when positions aren't on file", () => {
    expect(radiatorFit(P.caseAtx.specs, 360).mount).toBe("any");
    expect(radiatorFit(P.caseAtx.specs, 420).mount).toBe(null);
  });
  it("uses a side or bottom mount when that's where the case takes radiators", () => {
    const o11 = { ...P.caseAtx.specs, radiator_top_mm: 360, radiator_front_mm: 0, radiator_side_mm: 360, radiator_bottom_mm: 360 };
    expect(radiatorFit(o11, 360).mount).toBe("top");
    const sff = { ...P.caseItx.specs, radiator_top_mm: 0, radiator_front_mm: 0, radiator_side_mm: 280, radiator_bottom_mm: 240 };
    expect(radiatorFit(sff, 280).mount).toBe("side");
    expect(radiatorFit(sff, 360).mount).toBe(null);
  });
  it("says it couldn't check when nothing is on file", () => {
    expect(radiatorFit(P.caseRestricted.specs, 240)).toEqual({ max: null, mount: null });
  });
});

describe("PSU form factor", () => {
  it("errors for an ATX PSU in an SFX-only case", () => {
    expect(codes(B({ case: "case-sff", motherboard: "mb-am5-itx", gpu: "gpu-slim", psu: "psu-850" }))).toContain("psu-form:error");
  });
  it("accepts an SFX PSU in an SFX case", () => {
    expect(codes(B({ case: "case-sff", motherboard: "mb-am5-itx", gpu: "gpu-slim", psu: "psu-sfx" }))).not.toContain("psu-form:error");
  });
  it("notes the bracket for an SFX PSU in an ATX case", () => {
    expect(codes(B({ case: "case-big", psu: "psu-sfx" }))).toContain("psu-form:info");
  });
  it("skips when the case's PSU support isn't on file", () => {
    expect(codes(B({ psu: "psu-sfx" })).some((c) => c.startsWith("psu-form"))).toBe(false);
  });
});

describe("PSU connector counts", () => {
  it("errors when the card needs more 8-pin plugs than the PSU has", () => {
    const i = issues(B({ gpu: "gpu-3x8", psu: "psu-atx-2x8" })).find((x) => x.code === "psu-connector" && x.severity === "error");
    expect(i?.message).toContain("3 separate 8-pin");
  });
  it("passes with enough 8-pin plugs", () => {
    expect(codes(B({ gpu: "gpu-3x8", psu: "psu-atx-4x8" }))).not.toContain("psu-connector:error");
  });
  it("suggests a PSU with enough plugs as the fix", () => {
    const b = B({ gpu: "gpu-3x8", psu: "psu-atx-2x8" });
    const issue = issues(b).find((i) => i.code === "psu-connector" && i.severity === "error")!;
    expect(suggestFixes(b, issue, cat).map((f) => f.partId)).toContain("psu-atx-4x8");
  });
  it("skips the 8-pin count when the PSU's count isn't on file", () => {
    expect(codes(B({ gpu: "gpu-3x8", psu: "psu-1000-old" }))).not.toContain("psu-connector:error");
  });
});

describe("fan mounts", () => {
  it("errors when there are more fans than positions", () => {
    expect(codes(B({ case: "case-sff", motherboard: "mb-am5-itx", gpu: "gpu-slim", psu: "psu-sfx", fans: { id: "fans-5", qty: 1 } }))).toContain("fan-mounts:error");
  });
  it("counts radiator fans against the positions", () => {
    const i = issues(B({ case: "case-sff", motherboard: "mb-am5-itx", gpu: "gpu-slim", psu: "psu-sfx", cooler: "aio-280", fans: { id: "fans-1", qty: 2 } })).find((x) => x.code === "fan-mounts");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("plus 2 on the radiator");
  });
  it("notes when included fans have to come out", () => {
    expect(codes(B({ case: "case-sff", motherboard: "mb-am5-itx", gpu: "gpu-slim", psu: "psu-sfx", fans: { id: "fans-1", qty: 2 } }))).toContain("fan-mounts:info");
  });
  it("is quiet in a roomy case", () => {
    expect(codes(B({ case: "case-big", fans: { id: "fans-1", qty: 3 } })).some((c) => c.startsWith("fan-mounts"))).toBe(false);
  });
});

describe("no display", () => {
  it("errors for a CPU without graphics and no graphics card", () => {
    const i = issues(B({ cpu: "cpu-1700-f", motherboard: "mb-1700-ddr4", ram: { id: "ram-ddr4-32", qty: 1 }, gpu: null })).find((x) => x.code === "no-gpu");
    expect(i?.severity).toBe("error");
    expect(i?.message).toContain("screen stays black");
  });
  it("is just a note for a CPU with graphics", () => {
    expect(codes(B({ gpu: null }))).toContain("no-gpu:info");
  });
});

describe("every message", () => {
  it("is plain English (no raw codes, ends with punctuation) for a messy build", () => {
    const b = B({ cpu: "cpu-1700-f", motherboard: "mb-nosata", ram: { id: "ram-8000", qty: 2 }, gpu: "gpu-3x8", psu: "psu-atx-2x8", case: "case-sff", cooler: "aio-360", storage: ["ssd-sata", "ssd-m2", "ssd-m2-b", "ssd-m2"], fans: { id: "fans-5", qty: 1 } });
    const ev = evaluate(b, cat);
    expect(ev.errorCount).toBeGreaterThan(5);
    for (const i of ev.issues) {
      expect(i.message).toMatch(/[.!)]$/);
      expect(i.message).not.toMatch(/undefined|null|NaN|\[object/);
      expect(i.title.length).toBeLessThan(60);
    }
  });
});
