/**
 * One-click preset builds (grown from the Lens' HoloRigPresets: Budget / Mid-range / High-end).
 * Every preset must evaluate with zero errors and zero warnings: tests/presets.test.ts enforces it,
 * so a data update that breaks a preset fails the build instead of shipping a broken preset.
 */
import type { Build } from "./types";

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
    blurb: "A first gaming PC: 6 cores with the cooler in the box, an RTX 5060 and room to upgrade.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-5-7600",
      cooler: null,
      motherboard: "gigabyte-a620m-gaming-x-ax",
      ram: { id: "kingston-fury-beast-ddr5-16gb-5600-cl40-kf556c40bbk2-16", qty: 1 },
      gpu: "msi-geforce-rtx-5060-8g-ventus-2x-oc",
      storage: ["kingston-nv3-1tb"],
      psu: "corsair-cx650",
      case: "montech-air-100-argb",
      fan: null,
    },
  },
  {
    id: "1080p",
    label: "1080p gaming",
    blurb: "High settings at 1080p, quiet air cooling, a compact Micro-ATX case.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-5-9600x",
      cooler: "thermalright-phantom-spirit-120-se",
      motherboard: "asrock-b850m-pro-rs-wifi",
      ram: { id: "teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-ff3d532g6000hc30dc01", qty: 1 },
      gpu: "sapphire-pulse-radeon-rx-9060-xt-16gb",
      storage: ["samsung-990-evo-plus-1tb"],
      psu: "msi-mag-a750gl-pcie5",
      case: "asus-prime-ap201",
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
      gpu: "asus-prime-geforce-rtx-5070-12gb-oc",
      storage: ["samsung-990-pro-2tb"],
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
      case: "lian-li-o11-vision-compact",
      fan: { id: "lian-li-uni-fan-tl-120-3-pack", qty: 1 },
    },
  },
  {
    id: "workstation",
    label: "Creator",
    blurb: "16 cores, 64 GB of memory and 4 TB for video editing and 3D work.",
    checked: "2026-12-17",
    build: {
      cpu: "amd-ryzen-9-9950x",
      cooler: "noctua-nh-d15-g2",
      motherboard: "asus-rog-crosshair-x870e-hero",
      ram: { id: "kingston-fury-beast-ddr5-64gb-6000-cl30-kf560c30bbek2-64", qty: 1 },
      gpu: "asus-tuf-gaming-geforce-rtx-5070-ti-16gb-oc",
      storage: ["samsung-990-pro-4tb"],
      psu: "corsair-rm1000e-2025",
      case: "fractal-design-north-xl",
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
