/** Shared data shapes. Mirrors data/parts/*.json (schema in PLAN.md). Pure: no DOM, no three.js. */

export type Category = "cpu" | "cooler" | "motherboard" | "ram" | "gpu" | "storage" | "psu" | "case" | "fans";

/** Part-list order in the builder. */
export const CATEGORIES: Category[] = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fans"];

export type FormFactor = "E-ATX" | "ATX" | "mATX" | "ITX";
export type PsuFormFactor = "ATX" | "SFX" | "SFX-L";
export type MemoryType = "DDR4" | "DDR5";

export interface CpuSpecs {
  socket: string;
  cores?: number;
  threads?: number;
  boost_ghz?: number;
  tdp_w: number;
  memory_types: MemoryType[];
  supported_chipsets: string[];
  bios_update_chipsets?: string[];
  perf_tier: number | null;
  igpu: boolean;
  box_cooler: boolean | null;
  /** Intel Maximum Turbo Power (W), when published. */
  max_turbo_w?: number | null;
  /** Official max memory speed per type (MT/s), e.g. { DDR5: 5600 }. */
  mem_max_mts?: Partial<Record<MemoryType, number>> | null;
}
export interface CoolerSpecs {
  type: "air" | "aio";
  style?: "tower" | "dual-tower" | "low-profile" | "aio";
  sockets: string[] | null;
  fans?: number;
  fan_count?: number | null;
  fan_size_mm?: number;
  rgb?: boolean | null;
  /** Cooling capacity the maker publishes (W), if any. */
  tdp_rating_w?: number | null;
}
export interface MotherboardSpecs {
  socket: string;
  chipset: string;
  form_factor: FormFactor;
  memory_type: MemoryType;
  ram_slots: number;
  ram_max_gb: number | null;
  m2_slots: number;
  pcie_gen?: string;
  /** Highest memory speed the board lists (MT/s, incl. OC). */
  ram_max_mts?: number | null;
  sata_ports?: number | null;
  /** Plain note on M.2/SATA lane sharing from the spec page or manual. */
  lane_sharing?: string | null;
  wifi?: boolean | null;
}
export interface RamSpecs {
  memory_type: MemoryType;
  capacity_gb: number;
  modules: number;
  module_gb: number;
  speed_mts?: number;
  cas?: number;
  rgb?: boolean | null;
  profile?: "XMP" | "EXPO" | "XMP+EXPO" | null;
}
export interface GpuSpecs {
  vram_gb: number;
  board_power_w: number;
  psu_min_w: number | null;
  psu_min_vendor?: string | null;
  board_psu_w?: number | null;
  power_connectors: { pin16: number; pin8: number } | null;
  pcie?: string | null;
  perf_tier: number | null;
  family_only?: boolean;
  /** Slot width (e.g. 2.5). */
  slots?: number | null;
  /** Number of fans on the cooler (1-3). */
  fans?: number | null;
}
export interface StorageSpecs {
  interface: "nvme" | "sata";
  gen: number | null;
  capacity_gb: number;
  form_factor: "m2" | "2.5";
  read_mbps?: number;
  write_mbps?: number;
}
export interface PsuSpecs {
  wattage_w: number;
  efficiency?: string;
  form_factor: PsuFormFactor;
  atx_version?: string;
  modular?: string;
  pcie5_16pin: number | null;
  /** 6+2-pin PCIe connectors. */
  pcie8_count?: number | null;
}
export interface CaseSpecs {
  form_factor: FormFactor;
  supports_form_factors: FormFactor[];
  max_gpu_length_mm: number | null;
  gpu_length_restricted_mm?: number | null;
  gpu_restricted_layout?: string | null;
  max_cooler_mm: number | null;
  max_radiator_mm: number | null;
  radiator_note?: string | null;
  radiator_top_mm?: number | null;
  radiator_front_mm?: number | null;
  /** Some cases mount the main radiator at the side or bottom (O11-style, small cases). */
  radiator_side_mm?: number | null;
  radiator_bottom_mm?: number | null;
  /** GPU thickness limit in mm, for cases that state it that way (SFF). */
  max_gpu_thickness_mm?: number | null;
  psu_form_factors?: PsuFormFactor[] | null;
  max_psu_length_mm?: number | null;
  expansion_slots?: number | null;
  max_gpu_slots?: number | null;
  /** Total 120 mm fan positions. */
  fan_mounts?: number | null;
  fans_included?: number | null;
  size_class?: "ITX" | "mATX" | "Mid tower" | "Full tower" | null;
}
export interface FanSpecs {
  size_mm: number;
  pack_count: number;
  max_rpm?: number | null;
  airflow_cfm?: number | null;
  noise_dba?: number | null;
  static_pressure_mmh2o?: number | null;
  rgb: boolean | null;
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
  fans: FanSpecs;
}

export interface Part<C extends Category = Category> {
  id: string;
  category: C;
  brand: string;
  model: string;
  specs: SpecsByCategory[C];
  dimensions: { length_mm?: number | null; height_mm?: number | null; thickness_mm?: number | null; depth_mm?: number | null; radiator_mm?: number | null; radiator_thickness_mm?: number | null };
  price_usd: number | null;
  price_checked: string | null;
  price_source: string | null;
  source_url: string;
  data_source: "techfuelhq" | "holorig";
  notes?: string;
  price_url?: string | null;
  sources?: string[];
  /** Some specs couldn't be confirmed on a maker page. */
  unverified?: boolean;
  unverified_fields?: string[];
  connector_source?: string;
  radiator_source?: string;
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
  fans: { id: string; qty: number } | null;
}

export function emptyBuild(): Build {
  return { cpu: null, cooler: null, motherboard: null, ram: null, gpu: null, storage: [], psu: null, case: null, fans: null };
}

export function copyBuild(b: Build): Build {
  return {
    ...b,
    ram: b.ram ? { ...b.ram } : null,
    fans: b.fans ? { ...b.fans } : null,
    storage: b.storage.slice(),
  };
}

/** Max items for the multi-pick categories. */
export const MAX_STORAGE = 4;
export const MAX_RAM_KITS = 2;
export const MAX_FAN_PACKS = 4;
