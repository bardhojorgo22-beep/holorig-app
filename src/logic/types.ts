/**
 * Part data types. These follow research/holorig/data/SCHEMA.md exactly (field names, units, null = not stated
 * by the maker), plus the nullable NEW FIELDS docs/compatibility-rules.md asks for (marked NEW), which
 * scripts/build-data.mjs adds. Units: mm, W, GHz, MT/s, GB, USD.
 */

export type Category = "cpu" | "cooler" | "motherboard" | "ram" | "gpu" | "storage" | "psu" | "case" | "fan";

/** Order used everywhere (part list, share codes, presets). */
export const CATEGORIES: Category[] = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fan"];

export type Socket = "AM5" | "AM4" | "LGA1700" | "LGA1851";
export type MemoryType = "DDR4" | "DDR5";
export type BoardFormFactor = "ATX" | "Micro-ATX" | "Mini-ITX" | "E-ATX";
export type PsuFormFactor = "ATX" | "SFX" | "SFX-L";
export type CpuFamily = "Ryzen 9000" | "Ryzen 8000" | "Ryzen 7000" | "Ryzen 5000" | "Ryzen 5000G" | "Core 12th Gen" | "Core 13th Gen" | "Core 14th Gen" | "Core Ultra 200S" | "Core Ultra 200S Plus";

export interface CpuSpecs {
  socket: Socket;
  series: string;
  cores: number;
  threads: number;
  base_clock_ghz: number | null;
  boost_clock_ghz: number | null;
  /** AMD default TDP / Intel Processor Base Power. */
  tdp_w: number;
  /** AMD PPT if listed / Intel Maximum Turbo Power. */
  max_power_w: number | null;
  integrated_graphics: boolean;
  igpu_name: string | null;
  memory_types: MemoryType[];
  max_memory_speed_ddr4: number | null;
  max_memory_speed_ddr5: number | null;
  cooler_included: boolean | null;
  cooler_name: string | null;
  pcie_version: string | null;
  part_number: string | null;
  /** NEW: normalised generation, read from the model name (for the BIOS / chipset tables). */
  family: CpuFamily | null;
  /** NEW */
  max_memory_gb: number | null;
  /** NEW: official speed with 2 DIMMs per channel. */
  max_memory_speed_2dpc: number | null;
}

export interface CoolerSpecs {
  type: "air" | "aio";
  low_profile: boolean;
  supported_sockets: string[];
  height_mm: number | null;
  radiator_mm: number | null;
  radiator_thickness_mm: number | null;
  tdp_rating_w: number | null;
  fan_count: number | null;
  fan_size_mm: number | null;
  rgb: boolean | null;
  ram_clearance_mm: number | null;
  part_number?: string | null;
}

export interface M2Slot {
  name: string;
  pcie_gen: number;
  lanes: number;
  source: "CPU" | "Chipset" | string;
  sizes: string;
  /** NEW: slot also takes M.2 SATA drives (null = not stated). */
  sata: boolean | null;
  /** NEW: CPU families or model fragments this slot doesn't work with (e.g. "Ryzen 8000", "8500G"). */
  unavailable_with: string[] | null;
  /** NEW: "front" | "back" (null = not stated). */
  location: "front" | "back" | null;
}

export interface PcieSlot {
  name: string;
  pcie_gen: number;
  electrical_lanes: number;
  source: string;
}

export type LaneEffect = "x8" | "x4" | "x2" | "half_bandwidth" | "disabled";
export interface LaneRule {
  when_used: string;
  /** A slot name, "USB4_REAR", or "SATA_5,SATA_6". */
  affects: string;
  effect: LaneEffect;
  /** Only when the drive in when_used is an M.2 SATA drive. */
  only_sata_drive?: boolean;
}

export interface MotherboardSpecs {
  socket: Socket;
  chipset: string;
  form_factor: BoardFormFactor;
  memory_type: MemoryType;
  dimm_slots: number;
  max_memory_gb: number | null;
  max_memory_speed_mts: number | null;
  m2_slots: M2Slot[];
  sata_ports: number | null;
  pcie_x16_slots: PcieSlot[];
  lane_sharing_notes: string[];
  wifi: string | null;
  bluetooth: string | null;
  lan: string | null;
  bios_flashback: boolean | null;
  cpu_support: string[];
  bios_update_notes: string | null;
  /** CPU models the maker lists as supported from the board's very first BIOS, so no update is ever needed; null = not known. */
  first_bios_cpus: string[] | null;
  /** The lowest BIOS the maker's CPU list names per CPU model ("beta" = only a test BIOS so far). Only CPUs the list names. */
  min_bios: Record<string, string> | null;
  usb_c_front_header: boolean | null;
  part_number: string | null;
  /** NEW */
  lane_sharing_rules: LaneRule[] | null;
  /** NEW */
  cudimm_support: boolean | null;
  /** Rear display outputs as the maker lists them, e.g. "1x HDMI 2.1, 1x DisplayPort 1.4", or "none"; null = not confirmed. */
  video_outputs: string | null;
}

export interface RamSpecs {
  type: MemoryType;
  capacity_gb: number;
  sticks: number;
  capacity_per_stick_gb: number;
  speed_mts: number;
  cas_latency: number | null;
  timings: string | null;
  voltage_v: number | null;
  height_mm: number | null;
  rgb: boolean | null;
  profiles: string[];
  part_number: string | null;
  /** NEW */
  cudimm: boolean | null;
}

export interface GpuSpecs {
  chip_maker: "NVIDIA" | "AMD" | "Intel";
  chip: string;
  board_partner: string;
  vram_gb: number;
  vram_type: string | null;
  length_mm: number | null;
  slot_thickness: number | null;
  fan_count: number | null;
  board_power_w: number;
  recommended_psu_w: number | null;
  power_connectors: string[];
  pcie_interface: string | null;
  factory_oc: boolean | null;
  outputs: string | null;
  part_number: string | null;
  /** NEW (parsed from power_connectors) */
  pcie_8pin_needed: number;
  pcie_6pin_needed: number;
  connector_16pin_needed: number;
  /** NEW: the 16-pin cable rating the card needs (300/450/600), null = not stated. */
  connector_16pin_watts: number | null;
  /** NEW: 8-pin plugs on the adapter in the box, if stated. */
  adapter_8pin_count: number | null;
}

export interface StorageSpecs {
  type: "NVMe SSD" | "SATA SSD" | "HDD";
  interface: string;
  pcie_gen: number | null;
  capacity_gb: number;
  form_factor: string;
  read_mbps: number | null;
  write_mbps: number | null;
  rpm: number | null;
  cache: string | null;
  tbw: number | null;
  heatsink: boolean | null;
  part_number: string | null;
}

export interface PsuSpecs {
  wattage_w: number;
  form_factor: PsuFormFactor;
  efficiency: string | null;
  cybenetics: string | null;
  modular: "full" | "semi" | "none" | null;
  pcie_8pin_count: number | null;
  connector_12v2x6_count: number | null;
  connector_16pin_type: "12V-2x6" | "12VHPWR" | null;
  atx_version: string | null;
  pcie_version: string | null;
  fan_mm: number | null;
  warranty_years: number | null;
  part_number: string | null;
  /** NEW */
  connector_16pin_watts: number | null;
  /** NEW: separate PCIe cables, when a PSU lists "x connectors on y cables". */
  pcie_8pin_cables: number | null;
}

export type RadPosition = "front" | "top" | "rear" | "side" | "bottom";

export interface CaseSpecs {
  type: "Mini-ITX" | "Micro-ATX" | "Mid Tower" | "Full Tower" | "SFF";
  motherboard_support: string[];
  max_gpu_length_mm: number | null;
  /** With everything the case comes with in place. */
  max_cooler_height_mm: number | null;
  /** Taller limit once the side fan bracket is left out (Fractal North). */
  max_cooler_height_no_bracket_mm?: number | null;
  radiator_support: Partial<Record<RadPosition, number[]>>;
  psu_form_factor: PsuFormFactor[];
  max_psu_length_mm: number | null;
  expansion_slots: number | null;
  included_fans: string | null;
  fan_mounts: number | null;
  /** Most drives of each size. When bays take either size, mixes lists what fits together as [3.5", 2.5"] pairs. */
  drive_bays: { "3.5"?: number | null; "2.5"?: number | null; mixes?: [number, number][] } | null;
  front_usb_c: boolean | null;
  side_panel: string | null;
  part_number: string | null;
  /** NEW: litres, from the outer dimensions. */
  volume_l: number | null;
  /** NEW */
  max_gpu_thickness_mm: number | null;
  /** NEW: card height off the slot. */
  max_gpu_width_mm: number | null;
  /** NEW */
  max_gpu_length_with_front_rad_mm: number | null;
  /** NEW: per position, radiator + fan thickness limit. */
  radiator_max_thickness_mm: Partial<Record<RadPosition, number>> | null;
  /** Cases with a movable middle wall: each position's room in mm for the CPU cooler and the card (thickness, and height off the slot). */
  layouts?: { cooler: number; gpu: number; gpu_tall: number }[] | null;
  /** What changes when a full-size ATX power supply goes in a case that normally takes SFX (Lian Li Q58). */
  with_atx_psu?: Pick<CaseSpecs, "radiator_support" | "drive_bays"> | null;
}

export interface FanSpecs {
  size_mm: number;
  rpm_max: number | null;
  rpm_min: number | null;
  airflow_cfm: number | null;
  static_pressure_mmh2o: number | null;
  noise_dba: number | null;
  rgb: boolean | null;
  pwm: boolean | null;
  pack_count: number;
  connector: string | null;
  part_number: string | null;
}

export interface SpecsByCategory {
  cpu: CpuSpecs;
  cooler: CoolerSpecs;
  motherboard: MotherboardSpecs;
  ram: RamSpecs;
  gpu: GpuSpecs;
  storage: StorageSpecs;
  psu: PsuSpecs;
  case: CaseSpecs;
  fan: FanSpecs;
}

export interface Dimensions {
  length_mm?: number | null;
  width_mm?: number | null;
  height_mm?: number | null;
  depth_mm?: number | null;
  thickness_mm?: number | null;
  radiator_length_mm?: number | null;
  radiator_width_mm?: number | null;
}

export interface Part<C extends Category = Category> {
  id: string;
  category: C;
  brand: string;
  model: string;
  specs: SpecsByCategory[C];
  dimensions: Dimensions;
  price_usd: number | null;
  price_checked: string | null;
  price_source: string | null;
  /** Exact retailer listing for this price (no affiliate tags); null = none on file, store searches are shown. */
  price_url: string | null;
  /** Stock at price_source when the price was checked; null = not recorded. */
  in_stock: boolean | null;
  /** Listing page the price was read on, when it differs from price_url (kept for the record, never a button). */
  price_read_on?: string | null;
  /** Caveat about the price (sale, old stored copy) or why there's none. */
  price_note?: string | null;
  /** No allowed shop sells it new any more, or only marketplace sellers do (data/overlays/availability.json). */
  discontinued?: boolean;
  discontinued_reason?: "discontinued" | "marketplace-only" | null;
  /** Manufacturer spec page (or official manual PDF). */
  source_url: string;
  extra_sources: string[];
  /** Dotted paths of fields not confirmed on an official source, e.g. "specs.height_mm". */
  unverified: string[];
  notes?: string;
}

/** A whole build. Ids refer to catalog parts; null / empty = not picked yet. */
export interface Build {
  cpu: string | null;
  cooler: string | null;
  motherboard: string | null;
  ram: { id: string; qty: number } | null;
  gpu: string | null;
  storage: string[];
  psu: string | null;
  case: string | null;
  fan: { id: string; qty: number } | null;
}

export function emptyBuild(): Build {
  return { cpu: null, cooler: null, motherboard: null, ram: null, gpu: null, storage: [], psu: null, case: null, fan: null };
}

export function copyBuild(b: Build): Build {
  return {
    ...b,
    ram: b.ram ? { ...b.ram } : null,
    fan: b.fan ? { ...b.fan } : null,
    storage: b.storage.slice(),
  };
}

/** Max items for the multi-pick categories. */
export const MAX_STORAGE = 4;
export const MAX_RAM_KITS = 2;
export const MAX_FAN_PACKS = 4;

/** True when the part's maker page didn't confirm this dotted path (e.g. "specs.height_mm"). */
export function isUnverified(p: Part | null | undefined, path: string): boolean {
  return !!p && p.unverified.includes(path);
}

/**
 * Fields the compatibility checks rely on. A part gets the "Unconfirmed" badge only when one of these is in its
 * unverified list: trivia such as a part number or a boxed cooler's name doesn't earn a badge (the spec table
 * still marks every unconfirmed row).
 */
// specs.video_outputs is left out on purpose: it matters only for builds without a graphics card, where the
// IGPU-BOARD-OUTPUT check says "unconfirmed" itself (DECISIONS 56).
export const COMPAT_FIELDS = new Set([
  "specs.socket", "specs.tdp_w", "specs.max_power_w", "specs.memory_types", "specs.max_memory_speed_ddr5", "specs.max_memory_speed_ddr4",
  "specs.integrated_graphics", "specs.cooler_included", "specs.series",
  "specs.supported_sockets", "specs.height_mm", "specs.radiator_mm", "specs.radiator_thickness_mm", "specs.ram_clearance_mm", "specs.tdp_rating_w", "specs.low_profile",
  "specs.chipset", "specs.form_factor", "specs.memory_type", "specs.dimm_slots", "specs.max_memory_gb", "specs.m2_slots", "specs.sata_ports",
  "specs.pcie_x16_slots", "specs.lane_sharing_rules", "specs.bios_flashback", "specs.usb_c_front_header", "specs.wifi",
  "specs.type", "specs.capacity_gb", "specs.sticks", "specs.speed_mts", "specs.profiles", "specs.cudimm",
  "specs.length_mm", "specs.slot_thickness", "specs.board_power_w", "specs.recommended_psu_w", "specs.power_connectors", "specs.connector_16pin_watts", "specs.pcie_interface",
  "specs.pcie_gen", "specs.heatsink",
  "specs.wattage_w", "specs.connector_12v2x6_count", "specs.pcie_8pin_count", "specs.atx_version", "specs.modular",
  "specs.motherboard_support", "specs.max_gpu_length_mm", "specs.max_cooler_height_mm", "specs.max_cooler_height_no_bracket_mm", "specs.radiator_support", "specs.psu_form_factor",
  "specs.max_psu_length_mm", "specs.expansion_slots", "specs.fan_mounts", "specs.drive_bays", "specs.front_usb_c", "specs.pack_count", "specs.size_mm",
]);

/** Unverified fields that matter for compatibility (drives the "Unconfirmed" badge). */
/**
 * Each desktop chipset exists for exactly one socket, so a board's socket is settled by its chipset even when the
 * maker's page didn't state the socket in words (the data still lists it as unverified; DECISIONS 31).
 */
const CHIPSET_SOCKET: [RegExp, string][] = [
  [/^(X870E?|B8[45]0|B650E?|X670E?|A620)$/, "AM5"],
  [/^(X570|B550|A520|B450|X470|A320|X370|B350)$/, "AM4"],
  [/^(Z890|B860|H810|Q870|W880)$/, "LGA1851"],
  [/^(Z790|B760|H770|H610|Z690|B660|H670)$/, "LGA1700"],
];
export function chipsetSocket(chipset: string | null | undefined): string | null {
  const c = (chipset ?? "").trim().toUpperCase();
  return CHIPSET_SOCKET.find(([re]) => re.test(c))?.[1] ?? null;
}
export function settledByChipset(p: Part, path: string): boolean {
  if (p.category !== "motherboard" || path !== "specs.socket") return false;
  const s = (p as Part<"motherboard">).specs;
  return !!s.socket && chipsetSocket(s.chipset) === s.socket && !p.unverified.includes("specs.chipset");
}
export function unconfirmedCompatFields(p: Part): string[] {
  return p.unverified.filter((x) => (COMPAT_FIELDS.has(x) || x.startsWith("dimensions.")) && !settledByChipset(p, x));
}
