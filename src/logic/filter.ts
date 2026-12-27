/** Picker search, filters and sorting. Pure. */
import type { Category, Part } from "./types";
import { unconfirmedCompatFields } from "./types";
import { partName } from "./catalog";
import { classOf } from "./classes";
import { shownPrice } from "./prices";

export type SortKey = "price-asc" | "price-desc" | "name" | "perf" | "watts" | "capacity" | "litres" | "speed";

export interface Filters {
  q: string;
  brands: string[];
  sockets: string[];
  memory: string[];
  forms: string[];
  vram: number[];
  /** Memory: MT/s. */
  speeds: number[];
  /** Memory kits and drives: total GB. */
  sizes: number[];
  /** PSU: minimum wattage. */
  minWatts: number | null;
  /** Price ceiling (USD); null = any. Parts without a current price are hidden unless hideUnpriced is off. */
  maxPrice: number | null;
  hideUnpriced: boolean;
  /** Cases: largest volume in litres (SFF mode); null = any. */
  maxLitres: number | null;
  /** Hide parts with fields the maker didn't confirm. */
  hideUnconfirmed: boolean;
  sort: SortKey;
}

export function defaultFilters(): Filters {
  return { q: "", brands: [], sockets: [], memory: [], forms: [], vram: [], speeds: [], sizes: [], minWatts: null, maxPrice: null, hideUnpriced: true, maxLitres: null, hideUnconfirmed: false, sort: "price-asc" };
}

const sockets = (p: Part): string[] => {
  const s = p.specs as unknown as Record<string, any>;
  if (p.category === "cooler") return s.supported_sockets ?? [];
  return s.socket ? [s.socket] : [];
};
const memory = (p: Part): string[] => {
  const s = p.specs as unknown as Record<string, any>;
  if (p.category === "ram") return [s.type];
  return p.category === "cpu" ? s.memory_types : s.memory_type ? [s.memory_type] : [];
};
const form = (p: Part): string | null => {
  const s = p.specs as unknown as Record<string, any>;
  if (p.category === "motherboard" || p.category === "psu") return s.form_factor;
  if (p.category === "case") return s.type;
  if (p.category === "cooler") return s.type === "aio" ? "Liquid (AIO)" : s.low_profile ? "Low profile" : "Air tower";
  if (p.category === "storage") return s.type;
  return null;
};

/** Which filter facets a category offers, with their values from the data. */
export function facets(parts: Part[], category: Category) {
  const uniq = <T>(xs: T[]) => [...new Set(xs)].sort() as T[];
  const prices = parts.map((p) => shownPrice(p)).filter((x): x is number => x !== null);
  const nums = (key: string) => uniq(parts.map((p) => (p.specs as any)[key] as number).filter((x) => x > 0)).sort((a, b) => a - b);
  return {
    speeds: category === "ram" ? nums("speed_mts") : [],
    sizes: category === "ram" || category === "storage" ? nums("capacity_gb") : [],
    brands: uniq(parts.map((p) => p.brand)),
    sockets: ["cpu", "motherboard", "cooler"].includes(category) ? uniq(parts.flatMap(sockets)) : [],
    memory: ["ram", "motherboard"].includes(category) ? uniq(parts.flatMap(memory)) : [],
    forms: uniq(parts.map(form).filter((x): x is string => !!x)),
    vram: category === "gpu" ? uniq(parts.map((p) => (p.specs as any).vram_gb as number)).sort((a, b) => a - b) : [],
    watts: category === "psu" ? uniq(parts.map((p) => (p.specs as any).wattage_w as number)).sort((a, b) => a - b) : [],
    maxPrice: prices.length ? Math.ceil(Math.max(...prices) / 50) * 50 : 0,
  };
}

const perf = (p: Part) => classOf(p) ?? 0;
const watts = (p: Part) => (p.specs as any).wattage_w ?? (p.specs as any).board_power_w ?? (p.specs as any).tdp_w ?? 0;
const cap = (p: Part) => (p.specs as any).capacity_gb ?? (p.specs as any).vram_gb ?? (p.specs as any).cores ?? 0;

export function applyFilters(parts: Part[], f: Filters): Part[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = parts.filter((p) => {
    if (words.length) {
      const hay = `${partName(p)} ${Object.values(p.specs).join(" ")}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (f.brands.length && !f.brands.includes(p.brand)) return false;
    if (f.sockets.length && !sockets(p).some((s) => f.sockets.includes(s))) return false;
    if (f.memory.length && !memory(p).some((m) => f.memory.includes(m))) return false;
    if (f.forms.length && !f.forms.includes(form(p) ?? "")) return false;
    if (f.vram.length && !f.vram.includes((p.specs as any).vram_gb)) return false;
    if (f.speeds.length && !f.speeds.includes((p.specs as any).speed_mts)) return false;
    if (f.sizes.length && !f.sizes.includes((p.specs as any).capacity_gb)) return false;
    if (f.minWatts !== null && ((p.specs as any).wattage_w ?? 0) < f.minWatts) return false;
    if (f.maxLitres !== null && p.category === "case" && ((p.specs as any).volume_l ?? Infinity) > f.maxLitres) return false;
    if (f.hideUnconfirmed && unconfirmedCompatFields(p).length) return false;
    const pr = shownPrice(p);
    if (pr === null) return !f.hideUnpriced;
    if (f.maxPrice !== null && pr > f.maxPrice) return false;
    return true;
  });
  const price = (p: Part, dir: 1 | -1) => { const v = shownPrice(p); return v === null ? Infinity : v * dir; };
  const by: Record<SortKey, (a: Part, b: Part) => number> = {
    "price-asc": (a, b) => price(a, 1) - price(b, 1),
    "price-desc": (a, b) => price(a, -1) - price(b, -1),
    name: (a, b) => partName(a).localeCompare(partName(b)),
    perf: (a, b) => perf(b) - perf(a) || price(a, 1) - price(b, 1),
    watts: (a, b) => watts(b) - watts(a),
    capacity: (a, b) => cap(b) - cap(a),
    speed: (a, b) => ((b.specs as any).speed_mts ?? 0) - ((a.specs as any).speed_mts ?? 0) || price(a, 1) - price(b, 1),
    litres: (a, b) => ((a.specs as any).volume_l ?? Infinity) - ((b.specs as any).volume_l ?? Infinity),
  };
  return out.sort((a, b) => by[f.sort](a, b) || partName(a).localeCompare(partName(b)));
}

/** The groups of filter buttons. */
export const CHIP_KEYS = ["brands", "sockets", "memory", "forms", "vram", "speeds", "sizes"] as const;
export type ChipKey = (typeof CHIP_KEYS)[number];

/** How many filters are narrowing the list (search and sorting don't count). */
export const activeFilters = (f: Filters): number => CHIP_KEYS.reduce((n, k) => n + f[k].length, 0) + (f.minWatts !== null ? 1 : 0) + (f.maxPrice !== null ? 1 : 0);

export function sortOptions(category: Category): { key: SortKey; label: string }[] {
  const base: { key: SortKey; label: string }[] = [
    { key: "price-asc", label: "Price: low to high" },
    { key: "price-desc", label: "Price: high to low" },
    { key: "name", label: "Name" },
  ];
  if (category === "cpu" || category === "gpu") base.push({ key: "perf", label: "Performance class" });
  if (category === "ram") base.push({ key: "speed", label: "Fastest first" });
  if (category === "psu") base.push({ key: "watts", label: "Wattage" });
  if (category === "case") base.push({ key: "litres", label: "Smallest first (litres)" });
  if (category === "ram" || category === "storage" || category === "gpu" || category === "cpu") base.push({ key: "capacity", label: category === "cpu" ? "Cores" : category === "gpu" ? "VRAM" : "Capacity" });
  return base;
}
