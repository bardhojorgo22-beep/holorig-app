/**
 * One-click preset builds (grown from the Lens' HoloRigPresets: Budget / Mid-range / High-end).
 * Starter builds use priced parts only. Each preset is written with parts that had a current price on its
 * `checked` date; when one of them later loses its price (older than 14 days, or out of stock), presetBuild()
 * swaps in the closest priced part that keeps the build compatible (src/logic/priced.ts). A preset that can't be
 * made complete, compatible and fully priced is not offered. tests/presets.test.ts checks all of this.
 */
import type { Build } from "./types";
import { copyBuild } from "./types";
import type { Catalog } from "./catalog";
import { catalog, resolve } from "./catalog";
import { evaluate } from "./compat";
import { pricedVersion } from "./priced";
import { buyable, priceToday } from "./prices";

export interface Preset {
  id: "budget" | "1080p" | "1440p" | "4k" | "workstation" | "sff";
  label: string;
  blurb: string;
  /** When the build and its parts were last checked against the catalog (shown as "last checked"). */
  checked: string;
  build: Build;
}

export const PRESETS: Preset[] = [
  {
    id: "budget",
    label: "Budget",
    blurb: "A first gaming PC: 6 cores with the cooler in the box, an Intel Arc B580 with 12 GB and room to upgrade.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-5-5600x",
      cooler: null,
      motherboard: "asus-tuf-gaming-b550-plus-wifi-ii",
      ram: { id: "corsair-vengeance-lpx-ddr4-16gb-3200-cl16-cmk16gx4m2e3200c16", qty: 1 },
      gpu: "asrock-intel-arc-b580-challenger-12gb-oc",
      storage: ["samsung-990-evo-plus-1tb"],
      psu: "be-quiet-pure-power-13-m-750w",
      case: "nzxt-h6-flow",
      fan: null,
    },
  },
  {
    id: "1080p",
    label: "1080p gaming",
    blurb: "High settings at 1080p, quiet air cooling and a 16 GB card in an airy mid-tower.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-5-9600x",
      cooler: "thermalright-phantom-spirit-120-se",
      motherboard: "asrock-x870-steel-legend-wifi",
      ram: { id: "teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-ff3d532g6000hc30dc01", qty: 1 },
      gpu: "sapphire-pulse-radeon-rx-9060-xt-16gb",
      storage: ["samsung-990-evo-plus-1tb"],
      psu: "msi-mag-a750gl-pcie5",
      case: "fractal-design-pop-air",
      fan: null,
    },
  },
  {
    id: "1440p",
    label: "1440p gaming",
    blurb: "A 3D V-Cache gaming CPU and an RTX 5070 for high-refresh 1440p.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-7-9800x3d",
      cooler: "thermalright-phantom-spirit-120-se",
      motherboard: "msi-mag-x870e-tomahawk-wifi",
      ram: { id: "kingston-fury-beast-rgb-ddr5-32gb-6000-cl30-kf560c30bbeak2-32", qty: 1 },
      gpu: "msi-geforce-rtx-5070-12g-ventus-2x-oc",
      storage: ["samsung-990-evo-plus-2tb"],
      psu: "corsair-rm850e-2025",
      case: "lian-li-lancool-207",
      fan: null,
    },
  },
  {
    id: "4k",
    label: "4K gaming",
    blurb: "An RTX 5080 and a 360 mm liquid cooler in a glass showcase case.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-7-9850x3d",
      cooler: "be-quiet-light-loop-360",
      motherboard: "gigabyte-x870e-aorus-elite-wifi7",
      ram: { id: "teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl28-white-ff4d532g6000hc28adc01", qty: 1 },
      gpu: "asus-prime-geforce-rtx-5080-16gb-oc",
      storage: ["samsung-9100-pro-2tb"],
      psu: "be-quiet-power-zone-2-1000w",
      case: "hyte-y70",
      fan: null,
    },
  },
  {
    id: "workstation",
    label: "Creator",
    blurb: "16 cores, a 16 GB card and 4 TB of fast storage for video editing and 3D work.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-9-9950x",
      cooler: "noctua-nh-d15-g2",
      motherboard: "asus-rog-crosshair-x870e-hero",
      ram: { id: "corsair-vengeance-ddr5-32gb-6000-cl30-cmk32gx5m2b6000c30", qty: 1 },
      gpu: "msi-geforce-rtx-5070-ti-16g-gaming-trio-oc",
      storage: ["samsung-990-pro-4tb"],
      psu: "corsair-rm1000e-2025",
      case: "fractal-design-torrent",
      fan: null,
    },
  },
  {
    id: "sff",
    label: "Small form factor",
    blurb: "A Mini-ITX gaming PC under 13 litres: SFX power and a short card.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-7-9700x",
      cooler: "id-cooling-is-55-argb",
      motherboard: "asus-rog-strix-b850-i-gaming-wifi",
      ram: { id: "kingston-fury-beast-ddr5-32gb-6000-cl30-kf560c30bbek2-32", qty: 1 },
      gpu: "nvidia-geforce-rtx-5070-founders-edition",
      storage: ["samsung-990-pro-2tb"],
      psu: "corsair-sf750-2024",
      case: "fractal-design-ridge",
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
 * one. Null when that can't give a complete, error-free, fully priced build (the preset is then not offered).
 */
export function presetBuild(p: Preset, cat: Catalog = catalog(), today = priceToday()): Build | null {
  const key = `${p.id}|${today}`;
  if (cat === catalog() && memo.has(key)) return memo.get(key) ? copyBuild(memo.get(key)!) : null;
  const { build } = pricedVersion(p.build, cat, today);
  const ev = evaluate(build, cat);
  const ok = ev.errorCount === 0 && !ev.issues.some((i) => i.code === "MISSING") && fullyPriced(build, cat, today);
  if (cat === catalog()) memo.set(key, ok ? build : null);
  return ok ? copyBuild(build) : null;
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
