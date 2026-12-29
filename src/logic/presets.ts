/**
 * One-click preset builds (grown from the Lens' HoloRigPresets: Budget / Mid-range / High-end).
 * Starter builds use priced parts only. Each preset is written with parts that had a current price on its
 * `checked` date; when one of them later loses its price (older than 14 days, or out of stock), presetBuild()
 * swaps in the closest priced part that keeps the build compatible (src/logic/priced.ts). When too few prices are
 * current for that, or a swap would break what the name promises (a price, a size), the preset is offered as written and the total says how many parts are unpriced: a good list
 * of parts beats an empty page. tests/presets.test.ts checks all of this.
 */
import type { Build } from "./types";
import { copyBuild } from "./types";
import type { Catalog } from "./catalog";
import { catalog, resolve } from "./catalog";
import { evaluate } from "./compat";
import { foundersNote } from "./founders";
import { pricedVersion } from "./priced";
import { buyable, priceToday, shownPrice, formatMoney } from "./prices";
import { currentShop } from "./shop";
import type { Part } from "./types";

export interface Preset {
  id: "budget" | "1080p" | "1440p" | "4k" | "workstation" | "sff" | "sff-value";
  label: string;
  blurb: string;
  /** When the build and its parts were last checked against the catalog (shown as "last checked"). */
  checked: string;
  build: Build;
  /** What the name promises. A swapped part may never push the build past it: then you see its own parts, some with an old price and no total. */
  maxUsd?: number;
  maxLitres?: number;
}

export const PRESETS: Preset[] = [
  {
    id: "budget",
    label: "Budget",
    blurb: "A first gaming PC: a 6-core Ryzen 5 5600X with its boxed cooler, 16 GB of DDR4, Wi-Fi and a 10 GB Intel Arc B570.",
    checked: "2026-12-29",
    maxUsd: 1155,
    build: {
      cpu: "amd-ryzen-5-5600x",
      cooler: null,
      motherboard: "asus-prime-b550m-k-wifi",
      ram: { id: "pny-performance-ddr4-16gb-3200-cl22-md16gk2d43200-tb", qty: 1 },
      gpu: "asrock-intel-arc-b570-challenger-10gb-oc",
      storage: ["sandisk-optimus-5100-500gb"],
      psu: "asrock-pro-650g",
      case: "phanteks-eclipse-g370a-black",
      fan: null,
    },
  },
  {
    id: "1080p",
    label: "1080p gaming",
    blurb: "High settings at 1080p: a 10-core Core Ultra 5 225F with its boxed cooler, a 12 GB Intel Arc B580, DDR5 and a 1 TB SSD on a current Intel socket.",
    checked: "2026-12-29",
    build: {
      cpu: "intel-core-ultra-5-225f",
      cooler: null,
      motherboard: "asrock-b860-challenger-wifi",
      ram: { id: "corsair-vengeance-ddr5-16gb-6000-cl36-cmk16gx5m2e6000z36", qty: 1 },
      gpu: "asrock-intel-arc-b580-challenger-12gb-oc",
      storage: ["kingston-nv3-1tb"],
      psu: "asrock-pro-650g",
      case: "phanteks-eclipse-g370a-black",
      fan: null,
    },
  },
  {
    id: "1440p",
    label: "1440p gaming",
    blurb: "A 3D V-Cache gaming CPU, an RTX 5070 Founders Edition and 32 GB of DDR5 for high-refresh 1440p.",
    checked: "2026-12-18",
    build: {
      cpu: "amd-ryzen-7-7800x3d",
      cooler: "thermalright-peerless-assassin-120-se",
      motherboard: "asrock-x870-steel-legend-wifi",
      ram: { id: "corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", qty: 1 },
      gpu: "nvidia-geforce-rtx-5070-founders-edition",
      storage: ["sandisk-optimus-5100-2tb"],
      psu: "corsair-rm750e-2025",
      case: "lian-li-lancool-207",
      fan: null,
    },
  },
  {
    id: "4k",
    label: "4K gaming",
    blurb: "The fastest gaming CPU and an RTX 5090 Founders Edition with 32 GB of video memory, on a 1000 W power supply.",
    checked: "2026-12-29",
    build: {
      cpu: "amd-ryzen-7-9800x3d",
      cooler: "thermalright-peerless-assassin-120-se",
      motherboard: "asrock-x870-steel-legend-wifi",
      ram: { id: "corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", qty: 1 },
      gpu: "nvidia-geforce-rtx-5090-founders-edition",
      storage: ["sandisk-optimus-5100-2tb"],
      psu: "corsair-rm1000e-2025",
      case: "lian-li-lancool-217",
      fan: null,
    },
  },
  {
    id: "workstation",
    label: "Creator",
    blurb: "16 cores under a 360 mm liquid cooler, 64 GB of DDR5, a 16 GB RTX 5080 and 4 TB of fast storage over two drives.",
    checked: "2026-12-18",
    build: {
      cpu: "amd-ryzen-9-9950x",
      cooler: "arctic-liquid-freezer-iii-360",
      motherboard: "asrock-x870-steel-legend-wifi",
      ram: { id: "corsair-vengeance-rgb-ddr5-64gb-6000-cl40-cmh64gx5m2d6000z40", qty: 1 },
      gpu: "nvidia-geforce-rtx-5080-founders-edition",
      storage: ["samsung-990-pro-2tb", "sandisk-optimus-5100-2tb"],
      psu: "corsair-rm1000e-2025",
      case: "corsair-frame-4000d-rs-black",
      fan: null,
    },
  },
  {
    id: "sff",
    label: "Small form factor",
    maxLitres: 20,
    blurb: "An 11-litre Mini-ITX gaming PC: a 65 W 10-core Core Ultra 5 225F with its boxed cooler, SFX power and an RTX 5070 Founders Edition.",
    checked: "2026-12-18",
    build: {
      cpu: "intel-core-ultra-5-225f",
      cooler: null,
      motherboard: "asus-rog-strix-b860-i-gaming-wifi",
      ram: { id: "corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", qty: 1 },
      gpu: "nvidia-geforce-rtx-5070-founders-edition",
      storage: ["sandisk-optimus-5100-2tb"],
      psu: "corsair-sf750-2024",
      case: "fractal-design-terra",
      fan: null,
    },
  },
  {
    id: "sff-value",
    label: "Small & affordable",
    maxUsd: 1155, // Joani's limit; his own parts may pass it when their prices rise, a swap may not
    maxLitres: 40,
    blurb: "A cheap, compact gaming PC: a 34-litre Micro-ATX case (no Mini-ITX or SFX premium), a 10-core Core Ultra 5 225F, a 10 GB Intel Arc B570, 16 GB of DDR5 and a 1 TB SSD.",
    checked: "2026-12-18",
    build: {
      cpu: "intel-core-ultra-5-225f",
      cooler: "cooler-master-hyper-212-black",
      motherboard: "gigabyte-b860m-d3hp",
      ram: { id: "corsair-vengeance-ddr5-16gb-6000-cl36-cmk16gx5m2e6000z36", qty: 1 },
      gpu: "asrock-intel-arc-b570-challenger-10gb-oc",
      storage: ["sandisk-optimus-5100-1tb"],
      psu: "asrock-pro-650g",
      case: "cooler-master-q300l-v3",
      fan: null,
    },
  },
];

export function getPreset(id: string): Preset | null {
  return PRESETS.find((p) => p.id === id) ?? null;
}

/** The starter build the builder opens with (no URL / saved build). */
export const STARTER_PRESET = "1440p";

const memo = new Map<string, Build | null>();

/** True when every part in the build has a current price and isn't marked out of stock. */
export function fullyPriced(b: Build, cat: Catalog = catalog(), today = priceToday()): boolean {
  const rb = resolve(b, cat);
  const parts = [rb.cpu, rb.cooler, rb.motherboard, rb.ram?.part, rb.gpu, ...rb.storage, rb.psu, rb.case, rb.fan?.part].filter((p) => !!p);
  return parts.every((p) => buyable(p!, today));
}

/**
 * The build a preset loads today: its own parts, with any part that lost its price swapped for the closest priced
 * one; its parts as written when that can't give a complete, error-free, fully priced build. Null (not offered) only
 * when the parts as written don't work together either.
 */
export function presetBuild(p: Preset, cat: Catalog = catalog(), today = priceToday()): Build | null {
  const key = `${p.id}|${today}`;
  if (cat === catalog() && memo.has(key)) return memo.get(key) ? copyBuild(memo.get(key)!) : null;
  const works = (b: Build) => { const ev = evaluate(b, cat); return ev.errorCount === 0 && !ev.issues.some((i) => i.code === "MISSING"); };
  const priced = pricedVersion(p.build, cat, today).build, rb = resolve(priced, cat);
  const cost = [rb.cpu, rb.cooler, rb.motherboard, rb.gpu, ...rb.storage, rb.psu, rb.case].reduce((t, x) => t + (x ? shownPrice(x, today) ?? 0 : 0), 0)
    + [rb.ram, rb.fan].reduce((t, x) => t + (x ? (shownPrice(x.part, today) ?? 0) * x.qty : 0), 0);
  const kept = cost <= (p.maxUsd ?? Infinity) && (!p.maxLitres || (rb.case?.specs.volume_l ?? Infinity) <= p.maxLitres);
  const build = works(priced) && fullyPriced(priced, cat, today) && kept ? priced : works(p.build) ? p.build : null;
  if (cat === catalog()) memo.set(key, build);
  return build ? copyBuild(build) : null;
}

/** Presets that can be offered today, with the build each one loads. */
export function availablePresets(cat: Catalog = catalog(), today = priceToday()): { preset: Preset; build: Build }[] {
  return PRESETS.flatMap((preset) => {
    const build = presetBuild(preset, cat, today);
    return build ? [{ preset, build }] : [];
  });
}

/** The starter build: the 1440p preset, else the first preset that can be offered, else its parts as written. */
export function starterBuild(cat: Catalog = catalog(), today = priceToday()): Build {
  return presetBuild(getPreset(STARTER_PRESET)!, cat, today) ?? availablePresets(cat, today)[0]?.build ?? copyBuild(getPreset(STARTER_PRESET)!.build);
}

/**
 * What a DDR4 kit in a build saves over the cheapest buyable DDR5 kit of the same size and stick count, rounded to
 * $10, from today's data (never hard-coded). Null when the build has no DDR4 kit or there's no DDR5 kit to compare.
 */
export function ddr4Saving(b: Build, cat: Catalog = catalog(), today = priceToday()): number | null {
  const kit = b.ram ? (cat.get(b.ram.id, "ram") as Part<"ram"> | null) : null;
  if (!kit || kit.specs.type !== "DDR4") return null;
  const own = shownPrice(kit, today);
  if (own === null) return null;
  const ddr5 = (cat.list("ram") as Part<"ram">[])
    .filter((r) => r.specs.type === "DDR5" && r.specs.capacity_gb === kit.specs.capacity_gb && r.specs.sticks === kit.specs.sticks && buyable(r, today))
    .map((r) => shownPrice(r, today)!);
  if (!ddr5.length) return null;
  const save = Math.round((Math.min(...ddr5) - own) * b.ram!.qty / 10) * 10;
  return save > 0 ? save : null;
}

/**
 * Short note shown with a preset: what its total rests on when that's NVIDIA's own card at list price (with the price of
 * the next one, as "Build for me" says it), or "DDR4 saves ~$150 right now" for DDR4 builds. Else null.
 */
export function presetNote(b: Build, cat: Catalog = catalog(), today = priceToday()): string | null {
  const own = currentShop() ? null : foundersNote(b, cat, today);
  if (own) return own.short;
  const s = ddr4Saving(b, cat, today);
  return s ? `DDR4 saves ~${formatMoney(s)} right now` : null;
}
