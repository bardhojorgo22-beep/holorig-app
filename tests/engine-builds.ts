/** Real PCs with the verdict they must get. The reason stands next to each; none of it is copied from the engine's output. */
import { evaluate as evaluateIn, type EvalOptions, type Evaluation, type RuleId } from "../src/logic/compat";
import type { Build } from "../src/logic/types";
import { cat } from "./helpers";

export const evaluate = (b: Build, o: EvalOptions = {}): Evaluation => evaluateIn(b, cat, o);
export const firstCodes = (e: Evaluation, s: "error" | "warning") => [...new Set(e.issues.filter((i) => i.severity === s).map((i) => i.code))].sort();

const D5 = "kingston-fury-beast-ddr5-32gb-6000-cl30-kf560c30bbek2-32", D4 = "corsair-vengeance-lpx-ddr4-32gb-3200-cl16-cmk32gx4m2e3200c16";
/** A roomy, compatible AM5 PC; each entry changes what it is about. */
const AM5: Build = {
  cpu: "amd-ryzen-7-9800x3d", cooler: "thermalright-peerless-assassin-120-se", motherboard: "msi-mag-x870e-tomahawk-wifi", ram: { id: D5, qty: 1 },
  gpu: "asus-prime-geforce-rtx-5070-12gb-oc", storage: ["samsung-990-pro-2tb"], psu: "corsair-rm850e-2025", case: "lian-li-lancool-217", fan: null,
};
const AM4: Build = { ...AM5, cpu: "amd-ryzen-5-5600x", motherboard: "asus-prime-b550m-k-wifi", ram: { id: D4, qty: 1 }, gpu: "asrock-intel-arc-b580-challenger-12gb-oc" };
const L1700: Build = { ...AM5, cpu: "intel-core-i5-12400f", motherboard: "gigabyte-b760m-ds3h-ddr4", ram: { id: D4, qty: 1 }, gpu: "gigabyte-geforce-rtx-5060-windforce-oc-8g" };
const L1851: Build = { ...AM5, cpu: "intel-core-ultra-7-265k", motherboard: "msi-mag-z890-tomahawk-wifi" };
/** Mini-ITX with a 240 mm liquid cooler: the PC the A4-H2O was made for. */
const ITX: Build = { ...AM5, cpu: "amd-ryzen-7-7800x3d", motherboard: "msi-mpg-b650i-edge-wifi", cooler: "deepcool-lt520", gpu: "nvidia-geforce-rtx-5070-founders-edition", psu: "corsair-sf750-2024", case: "lian-li-a4-h2o" };

export interface Known { name: string; build: Build; errors: RuleId[]; /** Exact warnings, when they matter. */ warnings?: RuleId[] }
export const KNOWN: Known[] = [
  // ------------------------------------------------------------------------------------------ fits
  { name: "9800X3D, X870E, RTX 5070, 850 W", build: AM5, errors: [], warnings: [] },
  { name: "9950X with a 360 mm liquid cooler and an RTX 5080 on 1000 W", build: { ...AM5, cpu: "amd-ryzen-9-9950x", cooler: "arctic-liquid-freezer-iii-360", gpu: "nvidia-geforce-rtx-5080-founders-edition", psu: "corsair-rm1000e-2025" }, errors: [], warnings: [] },
  { name: "7800X3D on a B650 board (in AM5 from the start)", build: { ...AM5, cpu: "amd-ryzen-7-7800x3d", motherboard: "msi-b650-gaming-plus-wifi" }, errors: [], warnings: [] },
  { name: "9700X on a B650 board: fits, but an old one needs a BIOS update", build: { ...AM5, cpu: "amd-ryzen-7-9700x", motherboard: "msi-b650-gaming-plus-wifi" }, errors: [], warnings: ["CPU-AM5-BIOS"] },
  { name: "8700G without a graphics card", build: { ...AM5, cpu: "amd-ryzen-7-8700g", gpu: null }, errors: [] },
  { name: "5600X with its boxed cooler and an Arc B580", build: { ...AM4, cooler: null }, errors: [], warnings: [] },
  { name: "5600X on an older-style B550 board: may need a BIOS update", build: { ...AM4, motherboard: "msi-b550-a-pro" }, errors: [], warnings: ["CPU-AM4-5000-BIOS"] },
  { name: "i5-12400F with DDR4 on B760", build: L1700, errors: [], warnings: [] },
  { name: "i5-12400F with DDR5 on a DDR5 B760 board (12th gen runs both)", build: { ...L1700, motherboard: "msi-mag-b760-tomahawk-wifi", ram: { id: D5, qty: 1 } }, errors: [], warnings: [] },
  { name: "i7-14700K: fits, with Intel's BIOS advice", build: { ...L1700, cpu: "intel-core-i7-14700k", motherboard: "asrock-b760m-pro-rs-wifi", ram: { id: D5, qty: 1 }, cooler: "arctic-liquid-freezer-iii-360" }, errors: [], warnings: ["CPU-LGA1700-0X12B", "CPU-LGA1700-BIOS"] },
  { name: "Core Ultra 7 265K on Z890", build: L1851, errors: [], warnings: [] },
  { name: "Core Ultra 5 225F on B860 with its boxed cooler", build: { ...L1851, cpu: "intel-core-ultra-5-225f", motherboard: "asrock-b860-challenger-wifi", cooler: null }, errors: [], warnings: [] },
  { name: "A4-H2O with a 240 mm liquid cooler, SFX power and an RTX 5070 FE", build: ITX, errors: [], warnings: [] },
  { name: "four M.2 drives on a four-slot board", build: { ...AM5, storage: ["samsung-990-pro-2tb", "samsung-990-pro-1tb", "kingston-nv3-1tb", "kingston-nv3-2tb"] }, errors: [] },
  { name: "Lian Li Q58 with a 240 mm liquid cooler and an SFX power supply", build: { ...ITX, case: "lian-li-q58" }, errors: [] },
  { name: "360 mm liquid cooler in the NZXT H7 (three 120 mm fan mounts at the top)", build: { ...AM5, cooler: "deepcool-ls720-se", case: "nzxt-h7" }, errors: [] },
  { name: "Peerless Assassin (155 mm) in the Fractal North: 145 mm with the side fan bracket, 170 mm without", build: { ...AM5, case: "fractal-design-north" }, errors: [], warnings: ["COOL-HEIGHT"] },
  { name: "RTX 5070 Prime in the Fractal North with a 360 mm radiator at the front (Fractal: up to 300 mm)", build: { ...AM5, cooler: "deepcool-ls720-se", case: "fractal-design-north" }, errors: ["AIO-GPU-LENGTH"] },
  { name: "Lian Li Q58 with a 240 mm liquid cooler and a full-size power supply", build: { ...ITX, case: "lian-li-q58", psu: "corsair-rm750e-2025" }, errors: ["AIO-FIT"] },
  { name: "Mini-ITX board in a big tower", build: { ...AM5, cpu: "amd-ryzen-7-7800x3d", motherboard: "msi-mpg-b650i-edge-wifi" }, errors: [] },
  { name: "RTX 5090 FE on 1200 W in a big case", build: { ...AM5, gpu: "nvidia-geforce-rtx-5090-founders-edition", psu: "nzxt-c1200-gold-atx-3-1" }, errors: [], warnings: [] },
  { name: "RX 9070 XT with three 8-pin plugs on a 1000 W unit", build: { ...AM5, gpu: "powercolor-red-devil-radeon-rx-9070-xt-16gb", psu: "corsair-rm1000e-2025" }, errors: [] },
  // ------------------------------------------------------------------------------------------ doesn't fit
  { name: "AM5 CPU on an AM4 board", build: { ...AM4, cpu: "amd-ryzen-7-9800x3d" }, errors: ["CPU-SOCKET", "RAM-TYPE"] },
  { name: "AM4 CPU on an AM5 board", build: { ...AM5, cpu: "amd-ryzen-5-5600x" }, errors: ["CPU-SOCKET", "RAM-TYPE"] },
  { name: "14th gen on an LGA1851 board", build: { ...L1851, cpu: "intel-core-i5-14600k" }, errors: ["CPU-SOCKET"] },
  { name: "Core Ultra on a Z790 board", build: { ...L1700, cpu: "intel-core-ultra-9-285k", motherboard: "gigabyte-z790-aorus-elite-ax", ram: { id: D5, qty: 1 } }, errors: ["CPU-SOCKET"] },
  { name: "DDR4 on an AM5 board", build: { ...AM5, ram: { id: D4, qty: 1 } }, errors: ["RAM-TYPE"] },
  { name: "DDR5 on a DDR4 B760 board", build: { ...L1700, ram: { id: D5, qty: 1 } }, errors: ["RAM-TYPE"] },
  { name: "four sticks in a two-slot Mini-ITX board", build: { ...ITX, ram: { id: D5, qty: 2 } }, errors: ["RAM-STICKS"] },
  { name: "168 mm tower cooler in the Fractal Terra", build: { ...ITX, cooler: "noctua-nh-d15-g2", case: "fractal-design-terra" }, errors: ["COOL-HEIGHT"] },
  { name: "360 mm radiator in a case made for 240 mm", build: { ...ITX, cooler: "arctic-liquid-freezer-iii-360" }, errors: ["AIO-FIT"] },
  { name: "358 mm RTX 5090 in the Fractal Terra (322 mm)", build: { ...ITX, cooler: "noctua-nh-l9a-am5", case: "fractal-design-terra", gpu: "asus-rog-astral-geforce-rtx-5090-32gb-oc" }, errors: ["CASE-GPU-LEN", "CASE-GPU-SLOTS", "CASE-GPU-WIDTH", "PSU-WATT-ERROR"] },
  { name: "ATX board in the NR200P (Mini-ITX)", build: { ...AM5, case: "cooler-master-masterbox-nr200p-v2", cooler: "deepcool-lt520", psu: "corsair-sf750-2024" }, errors: ["CASE-MB"] },
  { name: "ATX power supply in the A4-H2O (SFX only)", build: { ...ITX, psu: "corsair-rm750e-2025" }, errors: ["CASE-PSU-FF"] },
  { name: "RTX 5090 on 650 W", build: { ...AM5, gpu: "nvidia-geforce-rtx-5090-founders-edition", psu: "montech-century-ii-650w" }, errors: ["PSU-WATT-ERROR"] },
  { name: "RTX 5090 on 750 W", build: { ...AM5, gpu: "nvidia-geforce-rtx-5090-founders-edition", psu: "corsair-rm750e-2025" }, errors: ["PSU-WATT-ERROR"] },
  { name: "RTX 5090 on an old 750 W unit without a 16-pin cable", build: { ...AM5, gpu: "nvidia-geforce-rtx-5090-founders-edition", psu: "be-quiet-system-power-11-450w" }, errors: ["PSU-WATT-ERROR", "PWR-GPU-16PIN"] },
  { name: "9800X3D without a cooler (none in the box)", build: { ...AM5, cooler: null }, errors: ["COOL-STOCK"] },
  { name: "5600X without a graphics card (no built-in graphics)", build: { ...AM4, gpu: null }, errors: ["IGPU-NEEDED"] },
  { name: "225F without a graphics card (F = no graphics)", build: { ...L1851, cpu: "intel-core-ultra-5-225f", gpu: null }, errors: ["IGPU-NEEDED"] },
  { name: "AM5-only low cooler on an Intel CPU", build: { ...L1851, cpu: "intel-core-ultra-5-225f", cooler: "noctua-nh-l9a-am5" }, errors: ["COOL-SOCKET"] },
  { name: "three M.2 drives on a two-slot board", build: { ...AM4, storage: ["samsung-990-pro-2tb", "kingston-nv3-1tb", "kingston-nv3-2tb"] }, errors: ["STO-M2-COUNT"] },
  { name: "hard drive in the A4-H2O (no 3.5\" bay)", build: { ...ITX, storage: ["samsung-990-pro-2tb", "seagate-barracuda-2tb"] }, errors: ["CASE-DRIVES"] },
  { name: "14900K on a small one-fan tower: works, but warns", build: { ...L1700, cpu: "intel-core-i9-14900k", motherboard: "asrock-b760m-pro-rs-wifi", ram: { id: D5, qty: 1 }, cooler: "cooler-master-hyper-212-black" }, errors: [], warnings: ["COOL-TDP", "CPU-LGA1700-0X12B", "CPU-LGA1700-BIOS"] },
  { name: "SFX power supply in an ATX case: needs a bracket", build: { ...AM5, psu: "corsair-sf750-2024" }, errors: [], warnings: ["CASE-PSU-FF"] },
];
