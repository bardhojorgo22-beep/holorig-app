/**
 * One-click preset builds (grown from the Lens' HoloRigPresets: Budget / Mid-range / High-end).
 * Every preset must evaluate with zero errors and zero warnings: tests/presets.test.ts enforces it,
 * so a data update that breaks a preset fails the build instead of shipping a broken preset.
 */
import type { Build } from "./types";

export interface Preset {
  id: "budget" | "1080p" | "1440p" | "4k" | "workstation";
  label: string;
  blurb: string;
  build: Build;
}

export const PRESETS: Preset[] = [
  {
    id: "budget",
    label: "Budget",
    blurb: "A solid first gaming PC: 6 cores, an RTX 5060 and room to upgrade.",
    build: {
      cpu: "amd-ryzen-5-7600x",
      cooler: "cooler-thermalright-peerless-assassin-120-se",
      motherboard: "mb-asus-rog-strix-b650-a-gaming-wifi",
      ram: { id: "corsair-vengeance-ddr5-6000-cl36-16gb", qty: 1 },
      gpu: "gpu-nvidia-asus-dual-rtx5060-o8g",
      storage: ["wd-black-sn7100-1tb"],
      psu: "psu-thermaltake-toughpower-gt-850w",
      case: "case-montech-xr-black",
      fans: null,
    },
  },
  {
    id: "1080p",
    label: "1080p gaming",
    blurb: "High settings at 1080p in modern games, quiet air cooling.",
    build: {
      cpu: "cpu-r5-9600x",
      cooler: "cooler-thermalright-phantom-spirit-120-se",
      motherboard: "mb-asus-tuf-gaming-b850-plus-wifi",
      ram: { id: "gskill-flare-x5-ddr5-6000-cl36-32gb", qty: 1 },
      gpu: "gpu-amd-radeon-rx-9060-xt-8gb",
      storage: ["wd-black-sn7100-1tb"],
      psu: "psu-msi-mpg-a850gs-pcie5",
      case: "case-nzxt-h5-flow-2024",
      fans: null,
    },
  },
  {
    id: "1440p",
    label: "1440p gaming",
    blurb: "A 3D V-Cache gaming CPU and an RTX 5070 for high-refresh 1440p.",
    build: {
      cpu: "amd-ryzen-7-7800x3d",
      cooler: "cooler-deepcool-ak620-g2",
      motherboard: "mb-asus-tuf-gaming-b850-plus-wifi",
      ram: { id: "gskill-flare-x5-ddr5-6000-cl36-32gb", qty: 1 },
      gpu: "gpu-nvidia-asus-prime-rtx5070-o12g",
      storage: ["samsung-9100-pro-2tb"],
      psu: "psu-850w-gold",
      case: "case-corsair-frame-4000d-rs-argb",
      fans: { id: "fans-lian-li-uni-fan-sl120-v2-3pack", qty: 1 },
    },
  },
  {
    id: "4k",
    label: "4K gaming",
    blurb: "The fastest gaming CPU, an RTX 5080 and a 360 mm liquid cooler.",
    build: {
      cpu: "cpu-r7-9800x3d",
      cooler: "cooler-deepcool-lt720",
      motherboard: "mb-asus-tuf-gaming-x870-plus-wifi",
      ram: { id: "gskill-flare-x5-ddr5-6000-cl36-32gb", qty: 1 },
      gpu: "gpu-nvidia-asus-tuf-rtx5080-o16g",
      storage: ["samsung-9100-pro-2tb"],
      psu: "psu-bequiet-power-zone-2-1000w",
      case: "case-lian-li-vector-v100rx",
      fans: { id: "fans-corsair-icue-link-rx120-rgb-3pack", qty: 1 },
    },
  },
  {
    id: "workstation",
    label: "Workstation",
    blurb: "16 cores, 96 GB of RAM and 8 TB of fast storage for video, 3D and code.",
    build: {
      cpu: "amd-ryzen-9-9950x",
      cooler: "cooler-lian-li-galahad-ii-trinity-360",
      motherboard: "mb-x870e-hero",
      ram: { id: "gskill-trident-z5-neo-rgb-ddr5-6000-cl28-96gb", qty: 1 },
      gpu: "gpu-nvidia-asus-prime-rtx5070-o12g",
      storage: ["samsung-9100-pro-4tb", "wd-black-sn8100-4tb"],
      psu: "psu-850w-gold",
      case: "case-meshify-2",
      fans: { id: "fans-thermalright-tl-c12c-3pack", qty: 1 },
    },
  },
];

export function getPreset(id: string): Preset | null {
  return PRESETS.find((p) => p.id === id) ?? null;
}

/** The starter build the builder opens with (no URL / saved build). */
export const STARTER_PRESET = "1440p";
