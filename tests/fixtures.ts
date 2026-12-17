/** A small hand-made catalog so each rule can be tested in isolation, independent of the real data. */
import { Catalog } from "../src/logic/catalog";
import type { Build, Category, Part } from "../src/logic/types";

export function part<C extends Category>(category: C, id: string, specs: Part<C>["specs"], extra: Partial<Part<C>> = {}): Part<C> {
  return {
    id, category, brand: "Test", model: id, specs, dimensions: {}, price_usd: 100, price_checked: "2026-12-10",
    price_source: "test", source_url: "https://example.com/" + id, data_source: "holorig", ...extra,
  } as Part<C>;
}

export const P = {
  cpuAm5: part("cpu", "cpu-am5", { socket: "AM5", tdp_w: 120, memory_types: ["DDR5"], supported_chipsets: ["X870", "B650"], bios_update_chipsets: ["B650"], perf_tier: 4, igpu: true, box_cooler: false }),
  cpuAm5Mid: part("cpu", "cpu-am5-mid", { socket: "AM5", tdp_w: 65, memory_types: ["DDR5"], supported_chipsets: ["X870", "B650"], perf_tier: 2, igpu: true, box_cooler: true }, { price_usd: 150 }),
  cpuLga1700: part("cpu", "cpu-1700", { socket: "LGA1700", tdp_w: 181, memory_types: ["DDR4", "DDR5"], supported_chipsets: ["B760", "Z790"], perf_tier: 2, igpu: true, box_cooler: null }),
  cpuLga1700F: part("cpu", "cpu-1700-f", { socket: "LGA1700", tdp_w: 253, memory_types: ["DDR4", "DDR5"], supported_chipsets: ["B760", "Z790"], perf_tier: 1, igpu: false, box_cooler: null }),
  cpuOldChipset: part("cpu", "cpu-am5-old", { socket: "AM5", tdp_w: 65, memory_types: ["DDR5"], supported_chipsets: ["X870"], perf_tier: 2, igpu: true, box_cooler: null }),

  mbAm5: part("motherboard", "mb-am5", { socket: "AM5", chipset: "X870", form_factor: "ATX", memory_type: "DDR5", ram_slots: 4, ram_max_gb: 192, m2_slots: 2 }),
  mbAm5B650: part("motherboard", "mb-am5-b650", { socket: "AM5", chipset: "B650", form_factor: "ATX", memory_type: "DDR5", ram_slots: 4, ram_max_gb: 192, m2_slots: 3 }, { price_usd: 130 }),
  mbAm5Itx: part("motherboard", "mb-am5-itx", { socket: "AM5", chipset: "X870", form_factor: "ITX", memory_type: "DDR5", ram_slots: 2, ram_max_gb: 96, m2_slots: 1 }, { price_usd: 250 }),
  mb1700Ddr4: part("motherboard", "mb-1700-ddr4", { socket: "LGA1700", chipset: "B760", form_factor: "mATX", memory_type: "DDR4", ram_slots: 4, ram_max_gb: 128, m2_slots: 2 }),

  ramDdr5: part("ram", "ram-ddr5-32", { memory_type: "DDR5", capacity_gb: 32, modules: 2, module_gb: 16 }),
  ramDdr5Big: part("ram", "ram-ddr5-128", { memory_type: "DDR5", capacity_gb: 128, modules: 2, module_gb: 64 }),
  ramDdr4: part("ram", "ram-ddr4-32", { memory_type: "DDR4", capacity_gb: 32, modules: 2, module_gb: 16 }, { price_usd: 60 }),

  gpuMid: part("gpu", "gpu-mid", { vram_gb: 12, board_power_w: 250, psu_min_w: 650, board_psu_w: 750, power_connectors: { pin16: 1, pin8: 0 }, perf_tier: 3 }, { dimensions: { length_mm: 304 } }),
  gpuBig: part("gpu", "gpu-big", { vram_gb: 16, board_power_w: 360, psu_min_w: 850, power_connectors: { pin16: 1, pin8: 0 }, perf_tier: 4 }, { dimensions: { length_mm: 358 } }),
  gpuShort: part("gpu", "gpu-short", { vram_gb: 8, board_power_w: 145, psu_min_w: 550, power_connectors: { pin16: 0, pin8: 1 }, perf_tier: 1 }, { dimensions: { length_mm: 228 }, price_usd: 299 }),
  gpuFamily: part("gpu", "gpu-family", { vram_gb: 16, board_power_w: 300, psu_min_w: 750, power_connectors: null, perf_tier: 3, family_only: true }, { dimensions: { length_mm: null } }),

  ssdM2: part("storage", "ssd-m2", { interface: "nvme", gen: 4, capacity_gb: 1000, form_factor: "m2" }),
  ssdM2b: part("storage", "ssd-m2-b", { interface: "nvme", gen: 5, capacity_gb: 2000, form_factor: "m2" }),
  ssdSata: part("storage", "ssd-sata", { interface: "sata", gen: null, capacity_gb: 2000, form_factor: "2.5" }),

  psu550: part("psu", "psu-550", { wattage_w: 550, form_factor: "ATX", pcie5_16pin: 0 }, { price_usd: 60 }),
  psu750: part("psu", "psu-750", { wattage_w: 750, form_factor: "ATX", pcie5_16pin: 1 }),
  psu850: part("psu", "psu-850", { wattage_w: 850, form_factor: "ATX", pcie5_16pin: 1 }, { price_usd: 120 }),
  psu1000NoPin: part("psu", "psu-1000-old", { wattage_w: 1000, form_factor: "ATX", pcie5_16pin: 0 }, { price_usd: 150 }),

  caseAtx: part("case", "case-atx", { form_factor: "ATX", supports_form_factors: ["ATX", "mATX", "ITX"], max_gpu_length_mm: 400, max_cooler_mm: 170, max_radiator_mm: 360 }),
  caseItx: part("case", "case-itx", { form_factor: "ITX", supports_form_factors: ["ITX"], max_gpu_length_mm: 330, max_cooler_mm: 70, max_radiator_mm: 120 }, { price_usd: 90 }),
  caseRestricted: part("case", "case-restricted", { form_factor: "ATX", supports_form_factors: ["ATX", "mATX", "ITX"], max_gpu_length_mm: 360, gpu_length_restricted_mm: 341, gpu_restricted_layout: "with the front fan", max_cooler_mm: 160, max_radiator_mm: null }),

  coolerTower: part("cooler", "cooler-tower", { type: "air", sockets: ["AM4", "AM5", "LGA1700", "LGA1851"] }, { dimensions: { height_mm: 155 } }),
  coolerTall: part("cooler", "cooler-tall", { type: "air", sockets: ["AM5", "LGA1700"] }, { dimensions: { height_mm: 168 } }),
  coolerLow: part("cooler", "cooler-low", { type: "air", sockets: ["AM5", "LGA1700"] }, { dimensions: { height_mm: 47 }, price_usd: 40 }),
  coolerIntelOnly: part("cooler", "cooler-intel", { type: "air", sockets: ["LGA1700", "LGA1851"] }, { dimensions: { height_mm: 150 } }),
  coolerUnknown: part("cooler", "cooler-unknown", { type: "air", sockets: null }, { dimensions: { height_mm: null } }),
  aio360: part("cooler", "aio-360", { type: "aio", sockets: ["AM5", "LGA1700"] }, { dimensions: { radiator_mm: 360 } }),

  fans3: part("fans", "fans-3", { size_mm: 120, pack_count: 3, rgb: true }),
};

export const testCatalog = new Catalog(Object.values(P) as Part[]);

/** A complete, fully compatible AM5 build. */
export function goodBuild(): Build {
  return {
    cpu: "cpu-am5", cooler: "cooler-tower", motherboard: "mb-am5", ram: { id: "ram-ddr5-32", qty: 1 }, gpu: "gpu-mid",
    storage: ["ssd-m2"], psu: "psu-850", case: "case-atx", fans: null,
  };
}
