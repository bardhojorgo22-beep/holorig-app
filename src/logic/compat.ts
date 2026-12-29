/**
 * Compatibility engine: every rule in research/holorig/docs/compatibility-rules.md, with its rule id,
 * severity and plain-English wording. Pure: no DOM, no three.js, no state.
 *
 * - Each issue has a "why it matters" line, a "how to fix" line and the categories a one-click fix may swap.
 * - Unverified rule: when a check depends on a field in that part's "unverified" list, an error becomes a
 *   warning marked "unconfirmed spec".
 * - Fit checks also return clearance margins in mm ("22 mm spare" / "too long by 12 mm").
 * - Storage uses the doc's slot-assignment algorithm and says which M.2 slot each drive goes in.
 * Three helper ids are not in the doc: MISSING (build incomplete), UNKNOWN (data not on file, can't check)
 * and PAIRING (the rough-guide CPU/GPU class hint; never FPS or a percentage).
 */
import { CATEGORIES } from "./types";
import type { Catalog, ResolvedBuild } from "./catalog";
import { resolve, partName } from "./catalog";
import type { Build, Category, LaneRule, M2Slot, Part, RadPosition } from "./types";
import { copyBuild, settledByChipset } from "./types";
import { cpuPower, estimatePower, isAtx3, PowerEstimate } from "./power";
import { classOf } from "./classes";
import { shownPrice } from "./prices";

export type Severity = "error" | "warning" | "info";

export const RULE_IDS = [
  "CPU-SOCKET", "CPU-AM5-BIOS", "CPU-AM5-RYZEN8000-LANES", "CPU-AM4-MATRIX", "CPU-AM4-300-BETA", "CPU-AM4-5000-BIOS",
  "CPU-LGA1700-BIOS", "CPU-LGA1700-0X12B", "CPU-LGA1851-PLUS-BIOS", "BIOS-FLASHBACK",
  "RAM-TYPE", "RAM-STICKS", "RAM-CAPACITY", "RAM-MIXED-KITS", "RAM-SPEED-OVER-SPEC", "RAM-PROFILE-MISMATCH", "RAM-A620-OC", "RAM-4DIMM", "RAM-CUDIMM",
  "STO-M2-COUNT", "STO-M2-SIZE", "STO-M2-SATA", "STO-SATA-PORTS", "STO-GEN5-HEATSINK", "STO-GEN-DOWN", "LANE-GPU-X8", "LANE-USB4", "LANE-OTHER",
  "PWR-GPU-8PIN", "PWR-GPU-16PIN", "PWR-GPU-PIGTAIL", "PWR-GPU-16PIN-SEAT", "PSU-ATX3-RECOMMEND", "PSU-WATT-ERROR", "PSU-WATT-LOW", "PSU-WATT-GPU-REC", "PSU-WATT-HIGH",
  "COOL-SOCKET", "COOL-HEIGHT", "COOL-RAM", "COOL-STOCK", "COOL-TDP",
  "AIO-FIT", "AIO-POSITION", "AIO-THICKNESS", "AIO-GPU-LENGTH", "AIO-PUMP-HIGH",
  "CASE-MB", "CASE-GPU-LEN", "CASE-GPU-SLOTS", "CASE-GPU-WIDTH", "CASE-PSU-FF", "CASE-PSU-LEN", "CASE-FANS", "CASE-DRIVES", "CASE-USBC",
  "ITX-M2-BACK", "ITX-COOLER-POWER", "ITX-THERMALS", "ITX-CABLES",
  "IGPU-NEEDED", "IGPU-BOARD-OUTPUT", "WIFI", "OS-TPM", "GPU-PCIE-GEN", "GPU-REBAR",
] as const;
export type RuleId = (typeof RULE_IDS)[number] | "MISSING" | "UNKNOWN" | "PAIRING";

export interface Issue {
  code: RuleId;
  severity: Severity;
  /** Short headline, e.g. "CPU doesn't fit this motherboard". */
  title: string;
  /** What's wrong, with the numbers. */
  message: string;
  /** Why it matters, one line. */
  why: string;
  /** How to fix it, one line (the one-click swaps come from suggestFixes). */
  howTo: string;
  /** Categories involved: these glow in 3D (red for errors, amber for warnings). */
  parts: Category[];
  /** Categories a one-click fix may swap, most useful first. Empty = no automatic fix. */
  fix: Category[];
  /** The check relied on a spec the maker's page didn't confirm (an error became a warning). */
  unconfirmed?: boolean;
  /** The maker's own words behind it (a board's whole BIOS list): long, for a "show the full list" link. */
  details?: string;
  /** It would be an error if that spec is right: "probably won't work", never "compatible". */
  likelyError?: boolean;
}

export interface Clearance {
  id: "gpu-length" | "cooler-height" | "psu-length" | "ram-cooler" | "gpu-thickness" | "gpu-slots" | "gpu-width";
  label: string;
  /** The part's size. */
  value: number;
  /** The limit it has to fit in. */
  limit: number;
  unit: "mm" | "slots";
  /** limit - value: positive = spare room, negative = too big by that much. */
  spare: number;
  /** Where the limit came from when it's not the plain spec (e.g. "with a front radiator"). */
  note?: string;
}

export interface DriveSlot {
  driveId: string;
  /** M.2 slot name, "SATA" for a SATA port, or null when it doesn't fit anywhere. */
  slot: string | null;
  /** The slot's PCIe generation (M.2), for "runs at Gen4". */
  slotGen?: number;
}

export type BuildStatus = "ok" | "warning" | "error" | "incomplete";

export interface Evaluation {
  issues: Issue[];
  power: PowerEstimate;
  clearances: Clearance[];
  drives: DriveSlot[];
  /** Where the AIO radiator goes, when there is one. */
  radiator: { mount: RadPosition | null; options: RadPosition[] } | null;
  status: BuildStatus;
  errorCount: number;
  warningCount: number;
  /** Warnings that are errors if the unconfirmed spec behind them is right (counted in warningCount too). */
  likelyErrorCount: number;
}

export interface EvalOptions {
  /** The user ticked "I need Wi-Fi" (WIFI rule). */
  wantWifi?: boolean;
}

/** Spare room below which a fit counts as tight (doc: GPU 10 mm, cooler 3 mm, PSU 20 mm). */
export const GPU_TIGHT_MM = 10;
export const COOLER_TIGHT_MM = 3;
export const PSU_TIGHT_MM = 20;
/** Fan thickness assumed on a radiator (doc AIO-THICKNESS / AIO-GPU-LENGTH). */
export const RAD_FAN_MM = 25;
/** One expansion slot is 20.32 mm (0.8 in). */
export const SLOT_MM = 20.32;
/** Above this a CPU counts as very hot: the "around 250 W" chips and the 219-230 W ones, not a 181 W Core i5-14600K. */
export const HOT_CPU_W = 200;
/** An air cooler at least this deep (fans included) has two towers or two fans. */
export const TWO_TOWER_MM = 100;
/** CPU and GPU classes this far apart get the rough-guide pairing hint. */
export const PAIRING_GAP = 2;

const REQUIRED: { cat: Category; label: string }[] = [
  { cat: "cpu", label: "a CPU" },
  { cat: "motherboard", label: "a motherboard" },
  { cat: "ram", label: "memory (RAM)" },
  { cat: "storage", label: "a storage drive" },
  { cat: "psu", label: "a power supply" },
  { cat: "case", label: "a case" },
];

const RAD_ORDER: RadPosition[] = ["top", "front", "side", "bottom", "rear"];

// ---------------------------------------------------------------------------------------------- helpers
const mm = (n: number) => `${Math.round(n * 10) / 10} mm`;
const name = (p: Part) => partName(p);
const fam = (cpu: Part<"cpu"> | null) => cpu?.specs.family ?? null;

/** A dependency on one field of one part, for the unverified rule. */
type Dep = [Part | null | undefined, string];
const anyUnverified = (deps: Dep[]) => deps.some(([p, path]) => !!p && p.unverified.includes(path) && !settledByChipset(p, path));

class Collector {
  issues: Issue[] = [];
  add(i: Issue, deps: Dep[] = []): Issue {
    const issue: Issue = { ...i };
    if (anyUnverified(deps)) {
      issue.unconfirmed = true;
      if (issue.severity === "error") {
        issue.severity = "warning";
        issue.likelyError = true;
        issue.title = `${issue.title} (unconfirmed spec)`;
        issue.message += " The maker's page didn't confirm one of the specs this check uses, so treat it as a strong warning and check before you buy.";
      }
    }
    this.issues.push(issue);
    return issue;
  }
}

/** Over the limit by so much that no correction of an unconfirmed size would make it fit: stays an error. */
export const farOver = (size: number, limit: number) => size > limit * 1.1;

const chipsetNum = (c: string) => +(/\d{3}/.exec(c)?.[0] ?? 0);
const pcieGen = (s: string | null | undefined) => {
  const m = /PCIe\s*(\d)/.exec(s ?? "");
  return m ? +m[1] : null;
};
const isM2 = (p: Part<"storage">) => /^M\.2/i.test(p.specs.form_factor);
const isSataDrive = (p: Part<"storage">) => p.specs.type !== "NVMe SSD";
const m2Length = (p: Part<"storage">) => /M\.2\s*(\d{4,5})/.exec(p.specs.form_factor)?.[1] ?? null;
const driveBay = (p: Part<"storage">): "3.5" | "2.5" | null => (isM2(p) ? null : /3\.5/.test(p.specs.form_factor) ? "3.5" : /2\.5/.test(p.specs.form_factor) ? "2.5" : null);

function slotUnavailable(slot: M2Slot, cpu: Part<"cpu"> | null): boolean {
  if (!cpu || !slot.unavailable_with?.length) return false;
  return slot.unavailable_with.some((w) => w === cpu.specs.family || cpu.model.includes(w));
}

/** Radiators are rows of 120 or 140 mm fans, so a longer mount also takes a shorter radiator with the same fans. */
const RAD_ALSO_FITS: Record<number, number[]> = { 120: [240, 360, 480], 140: [280, 420], 240: [360, 480], 280: [420], 360: [480] };
/** Where a radiator of r mm can go in this case, best position first (doc AIO-POSITION order). */
export function radiatorOptions(c: Part<"case">, r: number | null): RadPosition[] {
  if (!r) return [];
  const rs = c.specs.radiator_support ?? {}, ok = [r, ...(RAD_ALSO_FITS[r] ?? [])];
  return RAD_ORDER.filter((pos) => (rs[pos] ?? []).some((x) => ok.includes(x)));
}

// ------------------------------------------------------------------------------------- AM4 matrix [S3]
type Am4Col = "1000" | "2000" | "2000G" | "3000" | "3000G" | "4000" | "5000";
const Y = "y", N = "n", B = "beta";
const AM4: Record<string, Record<Am4Col, string>> = {
  X570: { "1000": N, "2000": Y, "2000G": N, "3000": Y, "3000G": Y, "4000": Y, "5000": Y },
  B550: { "1000": N, "2000": N, "2000G": N, "3000": Y, "3000G": N, "4000": Y, "5000": Y },
  A520: { "1000": N, "2000": N, "2000G": N, "3000": Y, "3000G": N, "4000": Y, "5000": Y },
  X470: { "1000": Y, "2000": Y, "2000G": Y, "3000": Y, "3000G": Y, "4000": Y, "5000": Y },
  B450: { "1000": N, "2000": Y, "2000G": N, "3000": Y, "3000G": Y, "4000": Y, "5000": Y },
  X370: { "1000": Y, "2000": Y, "2000G": Y, "3000": B, "3000G": Y, "4000": B, "5000": B },
  B350: { "1000": Y, "2000": Y, "2000G": Y, "3000": B, "3000G": Y, "4000": B, "5000": B },
  A320: { "1000": Y, "2000": Y, "2000G": Y, "3000": N, "3000G": Y, "4000": B, "5000": B },
};
/** AM4 matrix column: from the family, else from the model number (e.g. "Ryzen 5 3600" → 3000, "3400G" → 3000G). */
export function am4Col(cpu: Part<"cpu">): Am4Col | null {
  if (cpu.specs.family === "Ryzen 5000" || cpu.specs.family === "Ryzen 5000G") return "5000";
  const m = /\b([1-5])\d{3}(X3D|XT|X|GE|G)?\b/.exec(cpu.model);
  if (!m) return null;
  const gen = `${m[1]}000`;
  const g = m[2] === "G" || m[2] === "GE";
  if (gen === "5000") return "5000";
  if (gen === "4000") return "4000";
  if (gen === "1000") return "1000";
  return (g ? `${gen}G` : gen) as Am4Col;
}
const AM4_CHIPSET = (c: string) => c.replace(/S$/, ""); // X570S behaves as X570

// ---------------------------------------------------------------------------------------------- rules
function cpuRules(rb: ResolvedBuild, out: Collector): void {
  const { cpu, motherboard: mb } = rb;
  // The chips Intel gave two extra years of warranty for it (support article 000024255): every i7 and i9, and of the
  // i5 only the 13600K/KF and 14600K/KF. The other i5 and the i3 aren't on that list.
  if (cpu && (cpu.specs.family === "Core 13th Gen" || cpu.specs.family === "Core 14th Gen") && /\bi[79]\b|\bi5-1[34]600KF?\b/.test(cpu.model)) {
    out.add({
      code: "CPU-LGA1700-0X12B", severity: "warning", title: "Update the BIOS for this CPU's stability fix",
      message: `The ${name(cpu)} is one of the 13th and 14th gen chips with a known fault that can slowly make them unstable. A BIOS update (microcode 0x12B or newer) prevents it.`,
      why: "The update prevents the fault, but it can't repair a chip that's already unstable.",
      howTo: "Install the board maker's newest BIOS as soon as the PC starts, before you play or work on it.",
      parts: ["cpu"], fix: [],
    }, [[cpu, "specs.series"]]);
  }
  if (!cpu || !mb) return;
  const cs = cpu.specs, ms = mb.specs;
  if (cs.socket !== ms.socket) {
    out.add({
      code: "CPU-SOCKET", severity: "error", title: "CPU doesn't fit this motherboard",
      message: `The ${name(cpu)} uses the ${cs.socket} socket, but the ${name(mb)} has ${ms.socket}. A CPU only goes into its own socket.`,
      why: "A CPU only fits a board with the same socket; it won't go in at all.",
      howTo: `Pick a motherboard with the ${cs.socket} socket, or a CPU for ${ms.socket}.`,
      parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
    }, [[cpu, "specs.socket"], [mb, "specs.socket"]]);
    return;
  }
  const family = fam(cpu);
  const chip = ms.chipset;
  if (cs.socket === "AM5" && family === "Ryzen 8000") {
    const off = (ms.m2_slots ?? []).filter((s) => slotUnavailable(s, cpu)).map((s) => s.name);
    out.add({
      code: "CPU-AM5-RYZEN8000-LANES", severity: "info", title: "Ryzen 8000 chips have fewer data lanes",
      message: `With the ${name(cpu)}, the graphics card slot runs at ${/\b8[35]00/.test(cpu.model) ? "x4" : "x8"} instead of x16${off.length ? `, and ${andList(off)} ${off.length > 1 ? "don't" : "doesn't"} work` : ""}.`,
      why: "Ryzen 8000 chips have fewer PCIe lanes than Ryzen 7000/9000.", howTo: "Fine for most builds. For a fast graphics card or many drives, pick a Ryzen 7000 or 9000.",
      parts: ["cpu", "motherboard"], fix: ["cpu"],
    });
  }
  // the maker lists this CPU from the board's very first BIOS: nothing to update
  if (ms.first_bios_cpus?.includes(cpu.model) && !mb.unverified.includes("specs.first_bios_cpus")) return;

  const biosWarnings: Issue[] = [];
  const min = ms.min_bios?.[cpu.model]; // from the maker's CPU list
  const needs = min === "beta" ? " So far the board's maker only lists a beta (test) BIOS for this CPU." : min ? ` This CPU needs BIOS ${min} or newer on this board.` : "";
  const details = ms.bios_update_notes ?? undefined;
  const OLD_BIOS = "The BIOS is the board's built-in software. With an old one, the PC won't start with this CPU.";
  const UPDATE = "Ask the shop which BIOS the board has, or update it before you fit the CPU.";
  const warn = (code: RuleId, title: string, message: string, howTo: string, extra: Partial<Issue> = {}) => biosWarnings.push(out.add({
    code, severity: "warning", title, message: message + needs, why: OLD_BIOS, howTo, parts: ["motherboard", "cpu"], fix: ["motherboard"], details, ...extra,
  }, [[mb, "specs.chipset"]]));

  if (cs.socket === "AM5") {
    if (/^(A620|B650E?|X670E?)$/.test(chip) && (family === "Ryzen 8000" || family === "Ryzen 9000")) {
      warn("CPU-AM5-BIOS", "This board may need a BIOS update", `${chip} boards came out before ${family} CPUs, so an older one may need a BIOS update first.`,
        `${UPDATE} Or pick an 800-series board (B850, X870).`);
    } else if (min) {
      // The board already runs this CPU family from the start; the maker's list names a later BIOS for this chip.
      // Boards on sale have had it for a while, so it's a note, not a warning (DECISIONS 58).
      out.add({
        code: "CPU-AM5-BIOS", severity: "info", title: "Check the BIOS version for this CPU",
        message: `The board maker's CPU list names a minimum BIOS for this CPU: ${min}. Boards sold today usually ship with it.`,
        why: OLD_BIOS,
        howTo: `If the PC doesn't start, update the BIOS.${ms.bios_flashback ? " This board has BIOS Flashback, so you can do it from a USB stick without a working CPU." : ""}`,
        parts: ["motherboard", "cpu"], fix: [], details,
      }, [[mb, "specs.bios_update_notes"]]);
    }
  }
  if (cs.socket === "AM4") {
    const col = am4Col(cpu);
    const row = AM4[AM4_CHIPSET(chip)];
    const v = col && row ? row[col] : null;
    if (v === N) {
      out.add({
        code: "CPU-AM4-MATRIX", severity: "error", title: "This board's chipset can't run this CPU",
        message: `AMD's own table says ${chip} boards don't support the ${name(cpu)}.`,
        why: "It fits the socket, but the PC won't start.", howTo: "Pick a B550 or X570 board, or another CPU.",
        parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
      }, [[mb, "specs.chipset"]]);
    } else if (v === B) {
      warn("CPU-AM4-300-BETA", "Needs a special BIOS from the board maker", `${chip} boards are older than this CPU, and not every one got a BIOS for it.`,
        "Look for this CPU on the board's CPU support list, or pick a B550 or X570 board.");
    } else if (v === Y && col === "5000" && /^(X470|B450|X570|B550|A520)$/.test(AM4_CHIPSET(chip))) {
      warn("CPU-AM4-5000-BIOS", "May need a BIOS update for Ryzen 5000", `${chip} boards made before Ryzen 5000 came out may need a BIOS update first.`, UPDATE);
    }
  }
  if (cs.socket === "LGA1700") {
    const n = chipsetNum(chip);
    const late = family === "Core 13th Gen" || family === "Core 14th Gen";
    if (n >= 600 && n < 700 && late) {
      warn("CPU-LGA1700-BIOS", "Needs a BIOS update before this CPU will start", `Intel says ${chip} boards need a BIOS update to start with ${family} CPUs.`,
        `${UPDATE} Or pick a 700-series board (B760, Z790).`);
    } else if (n >= 700 && n < 800 && family === "Core 14th Gen") {
      warn("CPU-LGA1700-BIOS", "May need a BIOS update", `The first ${chip} boards are older than 14th gen CPUs, so an early one may need a BIOS update first.`, UPDATE);
    }
  }
  if (cs.socket === "LGA1851" && family === "Core Ultra 200S Plus") {
    warn("CPU-LGA1851-PLUS-BIOS", "Update the BIOS first", "Core Ultra 200S Plus CPUs need a newer BIOS on 800-series boards (from about March 2026).", UPDATE);
  }
  if (!biosWarnings.length) return;
  const fb = ms.bios_flashback;
  const msg = fb === true
    ? "This board has BIOS Flashback, so you can update it from a USB stick before the CPU works."
    : fb === false
      ? "This board has no BIOS Flashback, so updating an old one takes an older CPU that already works in it, or a shop."
      : "We don't know if this board has BIOS Flashback (updating from a USB stick without a working CPU).";
  for (const w of biosWarnings) w.howTo += ` ${msg}`;
  out.add({
    code: "BIOS-FLASHBACK", severity: "info",
    title: fb ? "You can update this board without a CPU" : fb === false ? "No BIOS Flashback on this board" : "BIOS Flashback not confirmed",
    message: msg,
    why: "A BIOS update normally needs a CPU the board already knows.",
    howTo: fb ? "Put the BIOS file on a USB stick, plug it into the marked port on the back and press the Flashback button." : fb === false ? "Ask the shop to update it, or pick a board with BIOS Flashback." : "Look for a Flashback button on the board maker's page, or ask the shop to update it.",
    parts: ["motherboard"], fix: fb ? [] : ["motherboard"],
  });
}

function ramRules(rb: ResolvedBuild, out: Collector): void {
  const { cpu, motherboard: mb } = rb;
  const kit = rb.ram;
  if (!kit) return;
  const r = kit.part, rs = r.specs;
  const sticks = rs.sticks * kit.qty;
  const totalGb = rs.capacity_gb * kit.qty;
  if (kit.qty > 1) {
    out.add({
      code: "RAM-MIXED-KITS", severity: "warning", title: "Two kits instead of one",
      message: `You have ${kit.qty} kits. Mixing kits isn't guaranteed to work, even if they're the same model.`,
      why: "Kits are tested as a set; two kits may not run at the rated speed together.",
      howTo: `Buy one kit that has all ${totalGb} GB in the box instead.`,
      parts: ["ram"], fix: ["ram"],
    });
  }
  // the board's own limit (its fastest listed memory, overclocked): faster kits work, but slower than you paid for
  const boardMax = mb && mb.specs.memory_type === rs.type ? mb.specs.max_memory_speed_mts : null;
  const overBoard = boardMax != null && rs.speed_mts > boardMax;
  if (mb) {
    const ms = mb.specs;
    if (rs.type !== ms.memory_type) {
      out.add({
        code: "RAM-TYPE", severity: "error", title: "Wrong memory type for this board",
        message: `This kit is ${rs.type}, but the ${name(mb)} takes ${ms.memory_type}. DDR4 and DDR5 don't fit each other's slots.`,
        why: "The sticks won't physically go in.", howTo: `Pick a ${ms.memory_type} kit.`,
        parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
      }, [[r, "specs.type"], [mb, "specs.memory_type"]]);
    }
    if (sticks > ms.dimm_slots) {
      out.add({
        code: "RAM-STICKS", severity: "error", title: "Too many memory sticks",
        message: `${sticks} sticks, but the board has ${ms.dimm_slots} slots.`,
        why: "There's nowhere to put the extra sticks.", howTo: `Pick a kit with ${ms.dimm_slots} sticks or fewer. For more GB, get bigger sticks.`,
        parts: ["ram", "motherboard"], fix: ["ram"],
      }, [[mb, "specs.dimm_slots"]]);
    }
    if (ms.max_memory_gb != null && totalGb > ms.max_memory_gb) {
      out.add({
        code: "RAM-CAPACITY", severity: "error", title: "More memory than the board supports",
        message: `${totalGb} GB, but the board supports up to ${ms.max_memory_gb} GB.`,
        why: "The PC may not start with more than that.", howTo: `Pick ${ms.max_memory_gb} GB or less.`,
        parts: ["ram", "motherboard"], fix: ["ram"],
      }, [[mb, "specs.max_memory_gb"]]);
    }
    if (overBoard) {
      out.add({
        code: "RAM-SPEED-OVER-SPEC", severity: "warning", title: "Memory is faster than this board can run",
        message: `This kit is ${rs.speed_mts} MT/s, but the board only goes up to ${boardMax} MT/s. It works, at the slower speed.`,
        why: "You'd pay for speed this board can't use.", howTo: `Pick a ${boardMax} MT/s kit, or a board that lists ${rs.speed_mts} MT/s.`,
        parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
      }, [[mb, "specs.max_memory_speed_mts"]]);
    }
    if (ms.chipset === "A620" && cpu) {
      const spec = rs.type === "DDR5" ? cpu.specs.max_memory_speed_ddr5 : cpu.specs.max_memory_speed_ddr4;
      if (spec && rs.speed_mts > spec) {
        out.add({
          code: "RAM-A620-OC", severity: "info", title: "This memory may run slower on an A620 board",
          message: `AMD says only some A620 boards can run memory above the CPU's official speed (EXPO). This ${rs.speed_mts} MT/s kit may run at ${spec} MT/s.`,
          why: "It still works, just slower than the box says.", howTo: "Look for EXPO on the board maker's page, or pick a B650 or B850 board.",
          parts: ["ram", "motherboard"], fix: ["motherboard"],
        });
      }
    }
    if (rs.cudimm === true) {
      if (ms.socket !== "LGA1851") {
        out.add({
          code: "RAM-CUDIMM", severity: "info", title: "This memory is made for Core Ultra CPUs",
          message: "It's a CUDIMM kit: its sticks have an extra clock chip that only Core Ultra PCs use. Elsewhere it runs without it, if the board supports it.",
          why: "You'd pay for a feature this PC doesn't use.", howTo: "Pick a regular DDR5 kit. It does the same job here.",
          parts: ["ram"], fix: ["ram"],
        });
      } else if (ms.cudimm_support === false) {
        out.add({
          code: "RAM-CUDIMM", severity: "warning", title: "This board doesn't list this kind of memory",
          message: "This is a CUDIMM kit (sticks with an extra clock chip), and the board's maker doesn't list CUDIMM support.",
          why: "It may run slower than the box says, or not at all.", howTo: "Pick a regular DDR5 kit, or a board that lists CUDIMM.",
          parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
        });
      }
    }
  }
  if (!cpu) return;
  const cs = cpu.specs;
  if (!cs.memory_types.includes(rs.type)) {
    out.add({
      code: "RAM-TYPE", severity: "error", title: "CPU doesn't support this memory type",
      message: `The ${name(cpu)} supports ${cs.memory_types.join(" and ")}, not ${rs.type}.`,
      why: "The CPU can't use it, so the PC won't start.", howTo: `Pick a ${cs.memory_types.join(" or ")} kit.`,
      parts: ["ram", "cpu"], fix: ["ram"],
    }, [[cpu, "specs.memory_types"]]);
  }
  if (cs.max_memory_gb != null && totalGb > cs.max_memory_gb) {
    out.add({
      code: "RAM-CAPACITY", severity: "error", title: "More memory than the CPU supports",
      message: `${totalGb} GB, but the CPU supports up to ${cs.max_memory_gb} GB.`,
      why: "The PC may not start with more than that.", howTo: `Pick ${cs.max_memory_gb} GB or less.`,
      parts: ["ram", "cpu"], fix: ["ram"],
    }, [[cpu, "specs.max_memory_gb"]]);
  }
  const amd = cpu.brand === "AMD";
  const has = (p: RegExp) => rs.profiles.some((x) => p.test(x));
  const spec = rs.type === "DDR5" ? cs.max_memory_speed_ddr5 : cs.max_memory_speed_ddr4;
  if (spec && rs.speed_mts > spec && !overBoard) {
    const profile = amd && has(/EXPO/) ? "EXPO" : has(/XMP/) ? "XMP" : "EXPO/XMP";
    out.add({
      code: "RAM-SPEED-OVER-SPEC", severity: "info", title: `Turn on ${profile} for the full speed`,
      message: `This kit is faster than the CPU's official ${rs.type}-${spec}. Turn on its ${profile} profile in the BIOS to get ${rs.speed_mts} MT/s. Speeds above the official one usually work, but aren't guaranteed.`,
      why: "Until you do, the memory runs at a slower, safe speed.", howTo: `Press Del or F2 when the PC starts, turn on ${profile}, then save and restart.`,
      parts: ["ram"], fix: [],
    });
  }
  // EXPO only exists for DDR5; on AM4 every kit is XMP and that's normal
  if (rs.type === "DDR5" && rs.profiles.length && (amd ? !has(/EXPO/) : !has(/XMP/))) {
    out.add({
      code: "RAM-PROFILE-MISMATCH", severity: "info", title: amd ? "This memory is tuned for Intel" : "This memory is tuned for AMD",
      message: amd ? "It has a speed profile for Intel (XMP) but none for AMD (EXPO). Most XMP kits work on AMD, but EXPO kits are tested for it." : "It has a speed profile for AMD (EXPO) but none for Intel (XMP). Most EXPO kits work on Intel, but XMP kits are tested for it.",
      why: "The full speed may not work on the first try.", howTo: amd ? "If you haven't bought it yet, prefer a kit with EXPO." : "If you haven't bought it yet, prefer a kit with XMP.",
      parts: ["ram", "cpu"], fix: ["ram"],
    });
  }
  if (sticks >= 4) {
    const four = cs.max_memory_speed_2dpc ?? (cs.family === "Ryzen 9000" ? 3600 : null);
    if (four ? rs.speed_mts > four : spec ? rs.speed_mts > spec : false) {
      out.add({
        code: "RAM-4DIMM", severity: "warning", title: "Four sticks run slower",
        message: four
          ? `With 4 sticks the CPU's official speed is ${rs.type}-${four}. Expect to run well below the kit's ${rs.speed_mts} MT/s.`
          : `With 4 sticks, expect to run below the kit's ${rs.speed_mts} MT/s.`,
        why: "More sticks are harder for the CPU to run fast.", howTo: "Pick a kit with 2 bigger sticks for the same number of GB.",
        parts: ["ram"], fix: ["ram"],
      });
    }
  }
}

/** M.2 speed as one number, so "Gen4 x2" and "Gen3 x4" compare (each generation doubles, x2 halves). */
const laneSpeed = (gen: number, lanes: number) => (2 ** gen * lanes) / 4;
/** Does this slot have a screw point for the drive? 25 mm wide slots (2580) take 22 mm drives of the same length. */
const takesLength = (s: M2Slot, len: string | null) => !len || s.sizes.split("/").some((x) => x === len || (x.startsWith("25") && `22${x.slice(2)}` === len));
/** A drive shorter than the slot goes in, but needs a screw point (or an adapter) nearer the plug. */
const shorterThanSlot = (s: M2Slot, len: string) => s.sizes.split("/").some((x) => +x.slice(2) > +len.slice(2));
const EFFECT_ORDER = ["disabled", "x2", "x4", "half_bandwidth", "x8"];

/** One M.2 drive and the slot it gets (null = left out). */
interface Seat { drive: Part<"storage">; slot: M2Slot | null; /** The slot's PCIe generation with this CPU. */ gen: number; lenOk: boolean; sataOk: boolean }

/**
 * The best slot for every M.2 drive at once. Placing them one by one can give away the only slot another drive fits,
 * or switch off something for nothing, so this tries every way (a build has at most 4 drives) and keeps the best one.
 * Most important first: no drive left out (else the slowest one), enough SATA ports left, no adapter needed, nothing taken from the graphics
 * card or USB4, full drive speed, nothing else switched off, no slot on the back. Ties go to the board's first slots,
 * fastest drive first, so the order you add drives in never matters.
 */
function seatDrives(rb: ResolvedBuild, usable: M2Slot[], rules: LaneRule[], m2: Part<"storage">[]): Seat[] {
  const ports = rb.motherboard!.specs.sata_ports;
  const sataNeeded = rb.storage.length - m2.length;
  const cpuGen = pcieGen(rb.cpu?.specs.pcie_version) ?? 9;
  const seat = (drive: Part<"storage">, slot: M2Slot | null): Seat | null => {
    if (!slot) return { drive, slot, gen: 0, lenOk: true, sataOk: true };
    const len = m2Length(drive), lenOk = takesLength(slot, len), sataOk = !isSataDrive(drive) || slot.sata === true;
    if (!(lenOk || shorterThanSlot(slot, len!)) || !(sataOk || slot.sata === null)) return null;
    return { drive, slot, gen: slot.source === "CPU" ? Math.min(slot.pcie_gen, cpuGen) : slot.pcie_gen, lenOk, sataOk };
  };
  const cost = (seats: Seat[]): number[] => {
    const fired = rules.length ? firedRules(seats, rules) : rules;
    const costly = (r: LaneRule) => r.affects === "USB4_REAR" || slowsGpu(rb, r);
    const kinds = (want: boolean) => !fired.length ? 0 : new Set(fired.filter((r) => costly(r) === want).map((r) => r.affects)).size;
    return [
      seats.reduce((t, s) => t + (s.slot ? 0 : laneSpeed(s.drive.specs.pcie_gen ?? 0, 4)), 0),
      ports === null ? 0 : Math.max(0, sataNeeded - (ports - switchedOff(fired, ports))),
      seats.filter((s) => s.slot && !(s.lenOk && s.sataOk)).length,
      kinds(true),
      seats.reduce((t, s) => t + (s.slot && !isSataDrive(s.drive) ? Math.max(0, laneSpeed(s.drive.specs.pcie_gen ?? 0, 4) - laneSpeed(s.gen, s.slot.lanes)) : 0), 0),
      kinds(false),
      seats.filter((s) => s.slot?.location === "back").length,
    ];
  };
  const less = (a: number[], b: number[]) => { const i = a.findIndex((x, k) => x !== b[k]); return i >= 0 && a[i] < b[i]; };
  let best: Seat[] | null = null, bestCost: number[] = [];
  const walk = (i: number, seats: Seat[], out: number) => {
    if (i === m2.length) {
      const c = cost(seats);
      if (!best || less(c, bestCost)) { best = seats.slice(); bestCost = c; }
      return;
    }
    for (const slot of usable) {
      if (seats.some((s) => s.slot === slot)) continue;
      const s = seat(m2[i], slot);
      if (s) walk(i + 1, [...seats, s], out);
    }
    if (out > 0) walk(i + 1, [...seats, seat(m2[i], null)!], out - 1);
  };
  // leave out as few drives as possible: none, then one, and so on
  for (let out = 0; !best; out++) walk(0, [], out);
  return best;
}

/** The sharing rules these drives set off. */
function firedRules(seats: Seat[], rules: LaneRule[]): LaneRule[] {
  return rules.filter((r) => seats.some((s) => s.slot?.name === r.when_used && (!r.only_sata_drive || isSataDrive(s.drive))));
}
/** SATA ports the drives switch off. Ports keep the maker's numbers (a 4-port MSI board has SATA_5 to SATA_8). */
function switchedOff(fired: LaneRule[], ports: number): number {
  const off = new Set(fired.filter((r) => r.affects.startsWith("SATA") && r.effect === "disabled").flatMap((r) => r.affects.split(",")));
  return Math.min(off.size, ports);
}
/** Cards that only use 8 lanes lose nothing when the slot drops to x8. */
function slowsGpu(rb: ResolvedBuild, r: LaneRule): boolean {
  return !!rb.gpu && r.affects === rb.motherboard?.specs.pcie_x16_slots?.[0]?.name && !(r.effect === "x8" && /\bx8\b/.test(rb.gpu.specs.pcie_interface ?? ""));
}
/** "a 750 W", "an 850 W": said aloud, 8, 80 and 800 start with a vowel. */
const aWatts = (w: number) => `${/^8/.test(String(w)) ? "an" : "a"} ${w} W`;
const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function storageRules(rb: ResolvedBuild, out: Collector, drivesOut: DriveSlot[]): void {
  const { motherboard: mb, cpu } = rb;
  const drives = rb.storage;
  for (const d of drives) {
    if (d.specs.pcie_gen === 5 && d.specs.heatsink === true) {
      out.add({
        code: "STO-GEN5-HEATSINK", severity: "warning", title: "Check there's room for this drive's heatsink",
        message: `The ${name(d)} has its own heatsink. It goes in place of the board's M.2 cover, and can bump into a big air cooler or the graphics card.`,
        why: "Heatsinks on Gen5 drives are tall.", howTo: "Put it in an M.2 slot away from the CPU cooler, or pick the version without a heatsink.",
        parts: ["storage"], fix: [],
      });
    }
  }
  if (!mb) return;
  const ms = mb.specs;
  const slots = ms.m2_slots ?? [];
  const usable = slots.filter((s) => !slotUnavailable(s, cpu));
  const offByCpu = slots.length - usable.length;
  const rules = ms.lane_sharing_rules ?? [];
  const primary = ms.pcie_x16_slots?.[0]?.name ?? null;
  // fastest first, then by id: the same drives in another order get the same slots
  const m2 = drives.filter(isM2).sort((a, b) => (b.specs.pcie_gen ?? 0) - (a.specs.pcie_gen ?? 0) || a.id.localeCompare(b.id));
  const sataNeeded = drives.length - m2.length;
  const seats = seatDrives(rb, usable, rules, m2);

  for (const { drive: d, slot, gen, lenOk, sataOk } of seats) {
    if (!slot) continue;
    const len = m2Length(d);
    if (!lenOk) {
      out.add({
        code: "STO-M2-SIZE", severity: "warning", title: "Short drive: check the screw point",
        message: `The ${name(d)} is ${+len!.slice(2)} mm long, and ${slot.name} lists screw points for M.2 ${slot.sizes}. It only stays flat with a ${len} screw point or an adapter.`,
        why: "Without a screw the drive pops up and comes loose.", howTo: `Look for "${len}" next to the slot, or buy a small ${len}-to-2280 adapter.`,
        parts: ["storage", "motherboard"], fix: ["storage"],
      }, [[mb, "specs.m2_slots"]]);
    }
    if (!sataOk) {
      out.add({
        code: "STO-M2-SATA", severity: "warning", title: "Check that the M.2 slot takes this drive",
        message: `This is an M.2 SATA drive, and the board's maker doesn't say if ${slot.name} works with SATA drives.`,
        why: "Many M.2 slots only work with NVMe drives. A SATA one stays invisible in them.", howTo: "Look up \"M.2 SATA\" in the board's manual, or pick an NVMe drive.",
        parts: ["storage", "motherboard"], fix: ["storage"], unconfirmed: true,
      });
    }
    const want = d.specs.pcie_gen ?? 0;
    if (!isSataDrive(d) && laneSpeed(want, 4) > laneSpeed(gen, slot.lanes)) {
      const half = want <= gen; // the generation is fine, the slot has fewer lanes
      out.add({
        code: "STO-GEN-DOWN", severity: "info", title: half ? "This M.2 slot runs the drive at half speed" : `Runs at PCIe ${gen}.0 speed`,
        message: half
          ? `The ${name(d)} is in ${slot.name}, which has half the usual lanes (x${slot.lanes}). It works, at about half its top speed.`
          : gen < slot.pcie_gen
            ? `The ${name(d)} is a Gen${want} drive, and this CPU runs ${slot.name} at Gen${gen}. It works, at Gen${gen} speed.`
            : `The ${name(d)} is a Gen${want} drive, and slot ${slot.name.replace(/ \(.*\)$/, "")} is Gen${gen}. It works, at Gen${gen} speed.`,
        why: "Newer drives work in older slots; the slot sets the speed.",
        howTo: `Nothing to do: you'd only notice when copying very large files.${gen === 4 && want === 5 ? " If you haven't bought it yet, a Gen4 drive usually costs less." : ""}`,
        parts: ["storage"], fix: ["storage"],
      });
    }
    if (slot.location === "back") {
      out.add({
        code: "ITX-M2-BACK", severity: "info", title: "This M.2 slot is on the back of the board",
        message: `${slot.name} is on the back, so fit the drive before you screw the board into the case.`,
        why: "You can't reach it once the board is in.", howTo: "Fit this drive first. There's little airflow there, so a cool-running drive is best.",
        parts: ["storage", "motherboard"], fix: [],
      });
    }
  }

  // drives without a slot: the drive fits no slot on this board, or the slots are used up
  const noSlot = seats.filter((s) => !s.slot).map((s) => s.drive);
  const fitsSomewhere = (d: Part<"storage">) => usable.some((s) => (takesLength(s, m2Length(d)) || shorterThanSlot(s, m2Length(d)!)) && (!isSataDrive(d) || s.sata !== false));
  const full = m2.length > usable.length;
  if (full && noSlot.some(fitsSomewhere) || (noSlot.length && !usable.length)) {
    out.add({
      code: "STO-M2-COUNT", severity: "error", title: "More M.2 drives than slots",
      message: `${m2.length} M.2 drive${m2.length === 1 ? "" : "s"}, but the board has ${usable.length} usable M.2 slot${usable.length === 1 ? "" : "s"}${offByCpu ? ` (${offByCpu} more ${offByCpu === 1 ? "doesn't" : "don't"} work with this CPU)` : ""}.`,
      why: "Each M.2 drive needs its own slot.", howTo: "Use fewer, bigger drives, or a board with more M.2 slots.",
      parts: ["storage", "motherboard"], fix: ["motherboard", "storage"],
    }, [[mb, "specs.m2_slots"]]);
  }
  const free = usable.filter((s) => !seats.some((x) => x.slot === s));
  for (const d of usable.length ? noSlot : []) {
    if (full && fitsSomewhere(d)) continue;
    const pool = free.length ? free : usable;
    const tooLong = !pool.some((s) => takesLength(s, m2Length(d)) || shorterThanSlot(s, m2Length(d)!));
    out.add(!tooLong
      ? {
        code: "STO-M2-SATA", severity: "error", title: "No M.2 slot takes this drive",
        message: `The ${name(d)} is an M.2 SATA drive, and no free M.2 slot on this board works with SATA drives.`,
        why: "It plugs in, but the PC won't see it.", howTo: "Pick an NVMe M.2 drive instead.", parts: ["storage", "motherboard"], fix: ["storage", "motherboard"],
      }
      : {
        code: "STO-M2-SIZE", severity: "error", title: "Drive is too long for the M.2 slots",
        message: `The ${name(d)} is ${d.specs.form_factor}; the free slots take ${[...new Set(pool.map((s) => s.sizes))].join(", ")}.`,
        why: "There's no screw point that far out.", howTo: "Pick an M.2 2280 drive.", parts: ["storage", "motherboard"], fix: ["storage"],
      }, [[mb, "specs.m2_slots"]]);
  }

  // SATA drives on the ports that are left
  const fired = firedRules(seats, rules);
  const off = ms.sata_ports === null ? 0 : switchedOff(fired, ms.sata_ports);
  const portsLeft = ms.sata_ports === null ? null : ms.sata_ports - off;
  if (portsLeft !== null && sataNeeded > portsLeft) {
    out.add({
      code: "STO-SATA-PORTS", severity: "error", title: "Not enough SATA ports",
      message: `${sataNeeded} SATA drive${sataNeeded > 1 ? "s" : ""}, but only ${portsLeft} usable SATA port${portsLeft === 1 ? "" : "s"}${off ? ` (${off} switched off by an M.2 drive)` : ""}.`,
      why: "Each SATA drive plugs into its own port on the board.", howTo: "Swap a SATA drive for an M.2 one, or pick a board with more SATA ports.",
      parts: ["storage", "motherboard"], fix: ["storage", "motherboard"],
    }, [[mb, "specs.sata_ports"]]);
  } else if (portsLeft === null && sataNeeded) {
    out.add({
      code: "UNKNOWN", severity: "info", title: "Can't check the SATA ports", message: "We don't have this board's number of SATA ports on file.",
      why: "Each SATA drive plugs into its own port on the board.", howTo: "Count the SATA ports on the board maker's page.", parts: ["storage", "motherboard"], fix: [],
    });
  }

  // one entry per drive, in the build's order
  const left = seats.slice();
  let sataUsed = 0;
  for (const d of drives) {
    if (!isM2(d)) { drivesOut.push({ driveId: d.id, slot: portsLeft === null || sataUsed++ < portsLeft ? "SATA" : null }); continue; }
    const s = left.splice(left.findIndex((x) => x.drive.id === d.id), 1)[0];
    drivesOut.push(s.slot ? { driveId: d.id, slot: s.slot.name, slotGen: s.gen } : { driveId: d.id, slot: null });
  }

  // what the used slots switch off or slow down: once per thing, the worst effect when two drives hit the same one
  for (const affects of new Set(fired.map((r) => r.affects))) {
    const same = fired.filter((r) => r.affects === affects);
    const effect = EFFECT_ORDER.find((e) => same.some((r) => r.effect === e))!;
    const from = andList([...new Set(same.map((r) => r.when_used))]);
    const drive = same.length > 1 ? `Drives in ${from} share` : `A drive in ${from} shares`;
    const deps: Dep[] = [[mb, "specs.lane_sharing_rules"]];
    if (affects === primary) {
      if (!rb.gpu || !slowsGpu(rb, same.find((r) => r.effect === effect)!)) continue;
      out.add({
        code: "LANE-GPU-X8", severity: "info", title: `Graphics card runs at ${effect}`,
        message: `${drive} data lanes with the graphics card's slot (${primary}), so the card runs at ${effect} instead of x16.`,
        why: "The board splits the CPU's data lanes between them.", howTo: "Fine for most people: the difference in games is usually small. With fewer M.2 drives the card keeps all its lanes.",
        parts: ["storage", "motherboard", "gpu"], fix: [],
      }, deps);
    } else if (affects === "USB4_REAR") {
      out.add({
        code: "LANE-USB4", severity: "info", title: "Rear USB4 ports run at half speed",
        message: `${drive} data lanes with the fast USB4 ports on the back, so both run at half speed.`,
        why: "They use the same data lanes.", howTo: "Only matters if you use fast USB4 drives or docks. A BIOS setting can give the drive full speed, but it turns those ports off.",
        parts: ["storage", "motherboard"], fix: [],
      }, deps);
    } else {
      const sata = affects.startsWith("SATA"), many = affects.includes(",");
      const what = sata ? `SATA port${many ? "s" : ""} ${andList(affects.replace(/SATA_/g, "").split(","))}` : `slot ${affects}`;
      out.add({
        code: "LANE-OTHER", severity: "info", title: `${from} ${effect === "disabled" ? "switch" : "slow"}${same.length > 1 ? "" : effect === "disabled" ? "es" : "s"} ${effect === "disabled" ? "off" : "down"} ${what}`,
        message: `With a drive in ${from}, ${what} ${effect === "disabled" ? (many ? "are disabled" : "is disabled") : `${many ? "run" : "runs"} at ${effect === "half_bandwidth" ? "half speed" : effect}`}.`,
        why: "The board shares its data lanes between them.",
        howTo: sata && sataNeeded ? "Plug your SATA drives into the other SATA ports." : "Only matters if you plan to use that slot or port.",
        parts: ["storage", "motherboard"], fix: [],
      }, deps);
    }
  }
}

function powerRules(rb: ResolvedBuild, power: PowerEstimate, out: Collector): void {
  const { gpu, psu } = rb;
  if (gpu) {
    const g = gpu.specs;
    // 8-pin plugs actually used: the card's own, or the adapter's when the PSU has no native 16-pin cable
    const usesAdapter = !!g.connector_16pin_needed && !!psu && (psu.specs.connector_12v2x6_count ?? 0) < 1;
    const adapterPlugs = g.adapter_8pin_count ?? Math.ceil((g.connector_16pin_watts ?? g.board_power_w) / 150);
    const own = g.pcie_8pin_needed + g.pcie_6pin_needed;
    const plugs = own || (usesAdapter ? adapterPlugs : 0);
    if (g.connector_16pin_needed) {
      out.add({
        code: "PWR-GPU-16PIN-SEAT", severity: "info", title: "Push the 16-pin plug in fully",
        message: "Push the 16-pin plug in all the way until it clicks, with no gap.", why: "A half-seated 16-pin plug can overheat.",
        howTo: "Look at it again after you've tidied the cables.", parts: ["gpu"], fix: [],
      });
    }
    // only when the PSU has a cable for each plug; if not, the problem below says so
    const ownCables = psu ? (psu.specs.pcie_8pin_cables ?? psu.specs.pcie_8pin_count ?? plugs) : plugs;
    if (g.board_power_w > 225 && plugs >= 2 && ownCables >= plugs) {
      out.add({
        code: "PWR-GPU-PIGTAIL", severity: "info", title: "Use a separate cable for each 8-pin plug",
        message: `This card draws ${g.board_power_w} W. Use a separate PSU cable for each 8-pin plug${usesAdapter ? " on the adapter" : ""}; don't use both ends of one cable.`,
        why: "One cable can get too hot with this much power. Seasonic advises separate cables for cards above 225 W.", howTo: "Run one cable from the power supply to each plug.", parts: ["gpu", "psu"], fix: [],
      });
    }
    if (psu) {
      const p = psu.specs;
      // plugs on all cables together, and cables that run on their own (a cable can carry two plugs)
      const psuPlugs = p.pcie_8pin_count ?? p.pcie_8pin_cables, cables = p.pcie_8pin_cables ?? p.pcie_8pin_count;
      if (own > 0) {
        const s = own > 1 ? "s" : "";
        if (psuPlugs == null || cables == null) {
          out.add({ code: "UNKNOWN", severity: "info", title: "Can't check the PSU's PCIe plugs", message: "We don't have this power supply's number of 8-pin PCIe plugs on file.", why: `The card needs ${own} PCIe plug${s}.`, howTo: "Count the PCIe (or VGA) plugs on the PSU maker's page.", parts: ["psu", "gpu"], fix: [] });
        } else if (psuPlugs < own) {
          out.add({
            code: "PWR-GPU-8PIN", severity: "error", title: "Not enough PCIe power plugs",
            message: `The card needs ${own} PCIe plug${s} (${g.power_connectors.join(", ")}); the PSU has ${psuPlugs}.`,
            why: "Without every plug connected, the card won't start.", howTo: `Pick a power supply with at least ${own} PCIe 8-pin plug${s}.`,
            parts: ["psu", "gpu"], fix: ["psu"],
          }, [[psu, "specs.pcie_8pin_count"], [gpu, "specs.power_connectors"]]);
        } else if (cables < own && g.board_power_w > 225) {
          out.add({
            code: "PWR-GPU-8PIN", severity: "warning", title: "Two plugs would share one cable",
            message: `The card needs ${own} PCIe plugs, and this PSU has ${psuPlugs} plugs on ${cables} cable${cables === 1 ? "" : "s"}.`,
            why: `One cable can get too hot with a ${g.board_power_w} W card.`, howTo: `Pick a power supply with ${own} separate PCIe cables.`,
            parts: ["psu", "gpu"], fix: ["psu"],
          }, [[psu, "specs.pcie_8pin_cables"]]);
        }
      }
      if (g.connector_16pin_needed) {
        const need = g.connector_16pin_watts;
        if (!usesAdapter) {
          if (need && p.connector_16pin_watts != null && p.connector_16pin_watts < need) {
            out.add({
              code: "PWR-GPU-16PIN", severity: "error", title: "The PSU's 16-pin cable is too weak for this card",
              message: `The card needs ${aWatts(need)} 16-pin cable; this PSU's is rated ${p.connector_16pin_watts} W.`,
              why: "The card slows down or won't start on a weaker cable.", howTo: `Pick a power supply with a ${need > 450 ? 600 : need} W 16-pin (12V-2x6) cable.`,
              parts: ["psu", "gpu"], fix: ["psu"],
            }, [[psu, "specs.connector_16pin_watts"]]);
          }
        } else {
          const deps: Dep[] = [[psu, "specs.connector_12v2x6_count"], [psu, "specs.pcie_8pin_count"], [gpu, "specs.connector_16pin_watts"]];
          if (cables != null && cables >= adapterPlugs) {
            out.add({
              code: "PWR-GPU-16PIN", severity: "warning", title: "You'll need the 16-pin adapter from the card's box",
              message: `The card has a 16-pin plug and this PSU has no 16-pin cable. The adapter in the card's box needs ${adapterPlugs} separate 8-pin cables (the PSU has ${cables}).`,
              why: "It works, but adapters are bulky and must be pushed in fully.", howTo: "Easier: pick a power supply with its own 16-pin (12V-2x6) cable.",
              parts: ["psu", "gpu"], fix: ["psu"],
            }, deps);
          } else {
            out.add({
              code: "PWR-GPU-16PIN", severity: "error", title: "PSU can't power this card's 16-pin plug",
              message: `This PSU has no 16-pin cable, and the adapter in the card's box needs ${adapterPlugs} separate 8-pin cables${cables == null ? "" : ` (the PSU has ${cables})`}.`,
              why: "The card won't get enough power to start.", howTo: "Pick a power supply with its own 16-pin (12V-2x6) cable.",
              parts: ["psu", "gpu"], fix: ["psu"],
            }, deps);
          }
        }
      }
      if (g.board_power_w >= 300 && !isAtx3(psu)) {
        out.add({
          code: "PSU-ATX3-RECOMMEND", severity: "info", title: "A newer (ATX 3) power supply is safer here",
          message: `This card draws ${g.board_power_w} W with short spikes above that. ATX 3.0 and 3.1 power supplies are built for those spikes; this one isn't listed as ATX 3.`,
          why: "On an older design, a big spike can switch the PC off.", howTo: "If you haven't bought it yet, pick an ATX 3.1 power supply.",
          parts: ["psu", "gpu"], fix: ["psu"],
        }, [[psu, "specs.atx_version"]]);
      }
    }
  }
  if (psu && power.loadW > 0) {
    const w = psu.specs.wattage_w;
    const gpuRec = gpu?.specs.recommended_psu_w;
    // The CPU figure is an estimate for most AMD chips (unverified). It only makes the check "unconfirmed" when it
    // decides the outcome: a PSU below the load with the CPU at its listed TDP, or far below the card maker's figure,
    // is too weak whatever the CPU's real maximum is.
    const cpuDecides = w >= power.gpuW + power.restW + (rb.cpu?.specs.tdp_w ?? 0) && w >= 0.8 * (gpuRec ?? 0);
    const deps: Dep[] = [...(cpuDecides ? ([[rb.cpu, "specs.max_power_w"]] as Dep[]) : []), [gpu, "specs.board_power_w"]];
    const breakdown = power.breakdown.map((l) => `${l.label} ${l.watts} W`).join(" + ");
    if (w < power.loadW) {
      out.add({
        code: "PSU-WATT-ERROR", severity: "error", title: "Power supply is too weak",
        message: `Your parts can draw about ${power.loadW} W (${breakdown}), but the PSU gives ${w} W.`,
        why: "The PC can switch off while you play, or not start at all.", howTo: `Pick at least ${aWatts(power.recommendedW)} power supply.`,
        parts: ["psu", "gpu", "cpu"], fix: ["psu"],
      }, deps);
    } else {
      if (gpu && gpuRec && w < gpuRec) {
        out.add({
          code: "PSU-WATT-GPU-REC", severity: "warning", title: "Below the card maker's PSU size",
          message: `The card's maker recommends ${aWatts(gpuRec)} power supply; this one is ${w} W.`,
          why: "Card makers leave room for short power spikes and the rest of the PC.", howTo: `Pick ${aWatts(Math.max(gpuRec, power.recommendedW))} power supply.`,
          parts: ["psu", "gpu"], fix: ["psu"],
        }, [[gpu, "specs.recommended_psu_w"]]);
      } else if (w < power.recommendedW) {
        out.add({
          code: "PSU-WATT-LOW", severity: "warning", title: "Not much power to spare",
          message: `Your parts can draw about ${power.loadW} W. With room to spare that takes ${power.recommendedW} W; this PSU is ${w} W.`,
          why: "Graphics cards spike above their rating, and a PSU near its limit gets loud or shuts off.", howTo: `Pick ${aWatts(power.recommendedW)} power supply.`,
          parts: ["psu"], fix: ["psu"],
        }, deps);
      }
      if (w > 2.5 * power.loadW) {
        out.add({
          code: "PSU-WATT-HIGH", severity: "info", title: "Much bigger power supply than needed",
          message: `${w} W for parts that draw about ${power.loadW} W. It works fine, but a smaller one may cost less.`,
          // nobody sells good ATX units much smaller than this
          why: "The PC only takes the watts its parts need. The rest isn't used.", howTo: `${aWatts(Math.max(450, power.recommendedW)).replace("a", "A")} unit is enough, unless you plan a bigger graphics card later.`,
          parts: ["psu"], fix: ["psu"],
        });
      }
    }
  }
}

/** The case's cooler limit that counts for this height: a side fan bracket can be left out when the cooler needs the room. */
export const coolerLimit = (pc: Part<"case">, h: number | null): number | null => {
  const { max_cooler_height_mm: max, max_cooler_height_no_bracket_mm: bare } = pc.specs;
  return bare != null && max != null && h != null && h > max ? bare : max;
};

/**
 * Height of the coolers that come in a CPU's box. Intel: "up to 47 mm" (support articles 000089190 and 000100172).
 * AMD's own listing gives the Wraith Prism 93 mm; it publishes no height for the Stealth (54 mm as measured by
 * reviewers), so checks that depend on that one only warn.
 */
const BOXED_COOLER_MM: Record<string, { mm: number; confirmed: boolean }> = {
  "Intel Laminar RM1": { mm: 47, confirmed: true }, "Intel Laminar RM2": { mm: 47, confirmed: true },
  "AMD Wraith Prism": { mm: 93, confirmed: true }, "AMD Wraith Stealth": { mm: 54, confirmed: false },
};
/** The air cooler in this build: the picked one, or the one from the CPU's box. */
function airCooler(rb: ResolvedBuild): { height: number | null; boxed: string | null; confirmed: boolean } | null {
  const { cpu, cooler } = rb;
  if (cooler) return cooler.specs.type === "air" ? { height: cooler.specs.height_mm, boxed: null, confirmed: !cooler.unverified.includes("specs.height_mm") } : null;
  if (!cpu || cpu.specs.cooler_included !== true) return null;
  const known = BOXED_COOLER_MM[cpu.specs.cooler_name ?? ""];
  return { height: known?.mm ?? null, boxed: cpu.specs.cooler_name ?? "boxed cooler", confirmed: !!known?.confirmed };
}
/** How thick a card is: the maker's mm figure, else its slot count. */
const gpuThickness = (gpu: Part<"gpu">) => gpu.dimensions.thickness_mm ?? (gpu.specs.slot_thickness ? gpu.specs.slot_thickness * SLOT_MM : null);
/** Slots a card covers: the maker's figure, else from its thickness (a 41 mm card still sits in 2 slots). */
function gpuSlots(gpu: Part<"gpu">): { need: number; text: string } | null {
  const { slot_thickness: s } = gpu.specs, th = gpu.dimensions.thickness_mm;
  if (s != null) return { need: Math.ceil(s - 1e-6), text: `The card takes ${Math.round(s * 10) / 10} slots` };
  return th ? { need: Math.ceil(th / SLOT_MM - 0.1), text: `The card is ${mm(th)} thick, about ${Math.round((th / SLOT_MM) * 10) / 10} slots` } : null;
}

function coolerRules(rb: ResolvedBuild, out: Collector, clear: Clearance[]): void {
  const { cpu, cooler, case: pc } = rb;
  const cpuW = cpuPower(cpu).w;
  if (cpu && !cooler) {
    const ci = cpu.specs.cooler_included;
    if (ci === false) {
      out.add({
        code: "COOL-STOCK", severity: "error", title: "This CPU doesn't come with a cooler",
        message: `The ${name(cpu)} has no cooler in the box. Add one.`,
        why: "A CPU can't run without a cooler.", howTo: `Add a CPU cooler that lists ${cpu.specs.socket}.`,
        parts: ["cpu", "cooler"], fix: ["cooler"],
      }, [[cpu, "specs.cooler_included"]]);
    } else if (ci === true) {
      out.add({
        code: "COOL-STOCK", severity: "info", title: "Uses the boxed cooler",
        message: `The ${name(cpu)} comes with ${cpu.specs.cooler_name ? `the ${cpu.specs.cooler_name} cooler` : "a cooler"}. Fine for normal use; a bigger cooler runs quieter.`,
        why: "Boxed coolers are basic.", howTo: "Optional: add a tower cooler.", parts: ["cooler"], fix: [],
      });
    } else {
      out.add({
        code: "COOL-STOCK", severity: "warning", title: "Check if a cooler comes in the box",
        message: `The maker's page doesn't say whether the ${name(cpu)} comes with a cooler. Most fast CPUs don't.`,
        why: "Without a cooler the CPU can't run.", howTo: "Add a CPU cooler to be safe.",
        parts: ["cpu", "cooler"], fix: ["cooler"], unconfirmed: true,
      });
    }
  }
  if (cooler && cpu) {
    const k = cooler.specs, sock = cpu.specs.socket;
    if (!k.supported_sockets.includes(sock)) {
      const am = sock === "AM5" && k.supported_sockets.includes("AM4");
      const lga = sock === "LGA1851" && k.supported_sockets.includes("LGA1700");
      if (am || lga) {
        out.add({
          code: "COOL-SOCKET", severity: "warning", title: `Check that the cooler fits ${sock}`,
          message: am ? "Most AM4 coolers also fit AM5, but this one's maker doesn't list AM5." : "Most LGA1700 coolers also fit LGA1851, but this one's maker doesn't list LGA1851.",
          why: "If the mounting kit doesn't fit, the cooler can't be used.", howTo: `Ask the cooler's maker, or pick a cooler that lists ${sock}.`,
          parts: ["cooler", "cpu"], fix: ["cooler"],
        }, [[cooler, "specs.supported_sockets"]]);
      } else {
        out.add({
          code: "COOL-SOCKET", severity: "error", title: "Cooler doesn't fit this CPU socket",
          message: `The cooler supports ${k.supported_sockets.join(", ")}, not ${sock}.`,
          why: "It can't be mounted on this CPU.", howTo: `Pick a cooler that lists ${sock}.`,
          parts: ["cooler", "cpu"], fix: ["cooler"],
        }, [[cooler, "specs.supported_sockets"]]);
      }
    }
    // no maker rating says how small is too small, so this is the rule of thumb from our own cooler guide
    const small = k.type === "aio" ? (k.radiator_mm ?? 240) < 240 : (k.fan_count ?? 1) < 2 && (cooler.dimensions.depth_mm ?? 0) < TWO_TOWER_MM;
    if (cpuW > HOT_CPU_W && small && !k.low_profile) {
      out.add({
        code: "COOL-TDP", severity: "warning", title: "Small cooler on a very hot CPU",
        message: `This CPU can draw about ${cpuW} W at full load. As a rule of thumb, that needs a bigger cooler than this one.`,
        why: "The CPU gets hot, the fan gets loud, and the CPU slows itself down.", howTo: "Pick a big air cooler with two towers, or a 280 or 360 mm liquid cooler.",
        parts: ["cooler", "cpu"], fix: ["cooler"],
      });
    } else if (k.tdp_rating_w != null && k.tdp_rating_w < cpuW) {
      out.add({
        code: "COOL-TDP", severity: "info", title: "Cooler may get loud with this CPU",
        message: `The cooler is rated ${k.tdp_rating_w} W; the CPU can draw about ${cpuW} W. Cooler ratings aren't standardised, so treat this as a rough guide.`,
        why: "With a small cooler the fan gets loud and the CPU slows down a little.", howTo: "Fine for games. For hours of rendering or exporting, pick a bigger cooler.",
        parts: ["cooler", "cpu"], fix: ["cooler"],
      });
    }
    if (k.low_profile && cpuW > 150) {
      out.add({
        code: "ITX-COOLER-POWER", severity: "warning", title: "Small cooler on a power-hungry CPU",
        message: `A low cooler on a CPU that can draw about ${cpuW} W will run hot and loud.`,
        why: "Small coolers can't move that much heat, so the CPU slows itself down.", howTo: "Pick a CPU that uses less power, or a bigger cooler if the case has room.",
        parts: ["cooler", "cpu"], fix: ["cooler", "cpu"],
      });
    }
  }
  const air = airCooler(rb);
  if (air && pc) {
    const { height: h, boxed } = air, strict = pc.specs.max_cooler_height_mm, max = coolerLimit(pc, h);
    const what = boxed ? "Boxed cooler" : "Cooler", parts: Category[] = [boxed ? "cpu" : "cooler", "case"];
    if (h != null && max != null) {
      const spare = Math.round((max - h) * 10) / 10;
      clear.push({ id: "cooler-height", label: "Cooler height", value: h, limit: max, unit: "mm", spare });
      const unsure = (i: Issue) => { if (!air.confirmed) { i.unconfirmed = true; if (i.severity === "error") { i.severity = "warning"; i.likelyError = true; } } return i; };
      const deps: Dep[] = [[boxed ? null : cooler, "specs.height_mm"], [pc, "specs.max_cooler_height_mm"], [pc, "specs.max_cooler_height_no_bracket_mm"]];
      if (spare < 0) {
        const i = out.add({
          code: "COOL-HEIGHT", severity: "error", title: boxed ? "The CPU's boxed cooler is too tall for this case" : "Cooler is too tall for the case",
          message: `${what} ${mm(h)} / case max ${mm(max)}: too tall by ${mm(-spare)}.`,
          why: "The side panel won't close.", howTo: boxed ? `Add a cooler of ${mm(strict ?? max)} or less, or pick a wider case.` : `Pick a cooler of ${mm(strict ?? max)} or less, or a wider case.`,
          parts, fix: ["cooler", "case"],
        }, farOver(h, max) ? [] : deps);
        if (boxed) unsure(i);
      } else if (strict != null && h > strict) {
        out.add({
          code: "COOL-HEIGHT", severity: "warning", title: "Cooler fits only without the side fan bracket",
          message: `${what} ${mm(h)} / case max ${mm(strict)} with its side fan bracket, ${mm(max)} without it.`,
          why: "The bracket holds extra fans at the side, right where a tall cooler ends.",
          howTo: `Leave the bracket out, so no fans or radiator go there. Or pick a cooler of ${mm(strict)} or less.`,
          parts, fix: ["cooler", "case"],
        }, deps);
      } else if (spare <= COOLER_TIGHT_MM && !boxed) {
        out.add({
          code: "COOL-HEIGHT", severity: "warning", title: "Cooler fits, but only just",
          message: `Cooler ${mm(h)} / case max ${mm(max)} = ${mm(spare)} spare.`,
          why: "The side panel may press on the cooler.", howTo: "A slightly shorter cooler is safer.",
          parts, fix: ["cooler"],
        }, deps);
      }
    } else if (h == null && (max == null || max < 170)) {
      out.add({ code: "UNKNOWN", severity: "info", title: "Can't check cooler height", message: `We don't have the ${boxed ? "boxed cooler" : "cooler"}'s height on file, so we can't check it fits the case.`, why: "A cooler that's too tall stops the side panel closing.", howTo: `Compare the cooler's height with the case's limit${max ? ` (${mm(max)})` : ""} on the makers' pages.`, parts, fix: [] });
    } else if (h != null && max == null) {
      out.add({ code: "UNKNOWN", severity: "info", title: "Can't check cooler height", message: `We don't have this case's cooler limit on file. The cooler is ${mm(h)} tall.`, why: "A cooler that's too tall stops the side panel closing.", howTo: "Look up the case's maximum cooler height on the maker's page.", parts, fix: [] });
    }
  }
  const ram = rb.ram?.part, k = cooler?.specs;
  if (ram && k?.type === "air" && k.ram_clearance_mm != null && ram.specs.height_mm != null) {
    const spare = Math.round((k.ram_clearance_mm - ram.specs.height_mm) * 10) / 10;
    clear.push({ id: "ram-cooler", label: "RAM under the cooler", value: ram.specs.height_mm, limit: k.ram_clearance_mm, unit: "mm", spare });
    if (spare < 0) {
      out.add({
        code: "COOL-RAM", severity: "warning", title: "Memory is taller than the space under the cooler",
        message: `Memory ${mm(ram.specs.height_mm)} / room under the cooler ${mm(k.ram_clearance_mm)}: ${mm(-spare)} too tall. You can move the cooler's fan up, but then the cooler gets taller too.`,
        why: "The cooler's fan hangs over the memory slots.", howTo: "Pick memory without tall fins, or a cooler with more room.",
        parts: ["ram", "cooler"], fix: ["ram", "cooler"],
      }, [[ram, "specs.height_mm"], [cooler, "specs.ram_clearance_mm"]]);
    }
  }
}

function aioAndCaseRules(rb: ResolvedBuild, out: Collector, clear: Clearance[]): Evaluation["radiator"] {
  const { cooler, case: pc, gpu, motherboard: mb, psu } = rb;
  let radiator: Evaluation["radiator"] = null;
  let frontRad = false;
  if (cooler?.specs.type === "aio" && pc) {
    const r = cooler.specs.radiator_mm;
    const opts = radiatorOptions(pc, r);
    const mount = opts[0] ?? null;
    const rs = pc.specs.radiator_support;
    radiator = { mount, options: opts };
    if (r == null || !rs || Object.values(rs).every((x) => x == null)) {
      out.add({
        code: "UNKNOWN", severity: "info", title: "Can't check that the radiator fits", message: r == null ? "We don't have this cooler's radiator size on file." : "We don't have this case's radiator sizes on file.",
        why: "A liquid cooler's radiator needs a mount of its size.", howTo: "Look up which radiators the case takes on the maker's page.", parts: ["cooler", "case"], fix: [],
      });
    } else if (!mount) {
      const takes = describeRads(pc), atx = atxInSmallCase(rb);
      const parts: Category[] = atx ? ["cooler", "psu", "case"] : ["cooler", "case"];
      out.add({
        code: "AIO-FIT", severity: "error", title: "No room for this radiator",
        message: `${atx ? WITH_ATX + "the" : "The"} case has no mount for a ${r} mm radiator (${takes ? `it takes ${takes}` : "it takes none"}).`,
        why: "The radiator has to be screwed to a fan mount of its size.",
        howTo: atx ? "Pick a small SFX power supply, or an air cooler." : `Pick ${takes ? "a liquid cooler with a smaller radiator, " : ""}an air cooler, or a case that takes ${r} mm.`,
        parts, fix: parts,
      }, [[pc, "specs.radiator_support"], [cooler, "specs.radiator_mm"]]);
    } else {
      out.add({
        code: "AIO-POSITION", severity: "info", title: `Radiator goes at the ${mount}`,
        message: `Fits at: ${opts.join(", ")}.${mount === "top" ? " Top mount is usually best." : ""}`,
        why: "The radiator needs a mount of its size.", howTo: "The 3D view shows it in the best spot.", parts: ["cooler", "case"], fix: [],
      });
      if (mount === "front" || mount === "bottom") {
        out.add({
          code: "AIO-PUMP-HIGH", severity: "info", title: mount === "front" ? "Front radiator: tubes at the bottom" : "Bottom radiator: the pump may get noisy",
          message: mount === "front" ? "Mount it with the tubes at the bottom, and don't make the pump the highest point of the loop." : "With the radiator at the bottom, air bubbles rise into the pump on the CPU.",
          why: "Air collects at the highest point; if that's the pump, it gets noisy.", howTo: mount === "front" ? "Turn the radiator so the tubes come out at the bottom." : "If the case allows it, use the top or the side instead.", parts: ["cooler"], fix: [],
        });
      }
      frontRad = mount === "front";
      const t = pc.specs.radiator_max_thickness_mm?.[mount];
      const radT = cooler.specs.radiator_thickness_mm;
      if (t != null && radT != null && radT + RAD_FAN_MM > t) {
        out.add({
          code: "AIO-THICKNESS", severity: "warning", title: "Radiator and fans may be too thick",
          message: `Radiator ${mm(radT)} + fans ${RAD_FAN_MM} mm = ${mm(radT + RAD_FAN_MM)}; the case allows ${mm(t)} at the ${mount}.`,
          why: "It can hit the motherboard or the memory.", howTo: "Pick a liquid cooler with a thinner radiator, or another case.",
          parts: ["cooler", "case"], fix: ["cooler", "case"],
        });
      }
    }
  }
  if (!pc) return radiator;
  const cs = pc.specs;
  const small = cs.type === "SFF" || cs.type === "Mini-ITX";
  if (mb && !cs.motherboard_support.includes(mb.specs.form_factor)) {
    const takes = cs.motherboard_support.filter((x) => /^(E-ATX|ATX|Micro-ATX|Mini-ITX)$/.test(x));
    out.add({
      code: "CASE-MB", severity: "error", title: "Motherboard doesn't fit this case",
      message: `${mb.specs.form_factor} board; the case takes ${takes.join(", ")}.`,
      why: "The screw holes and the size don't match.", howTo: `Pick a ${takes.join(" or ")} board, or a bigger case.`,
      parts: ["motherboard", "case"], fix: ["case", "motherboard"],
    }, [[mb, "specs.form_factor"], [pc, "specs.motherboard_support"]]);
  }
  if (gpu) {
    const len = gpu.specs.length_mm ?? gpu.dimensions.length_mm ?? null;
    let limit = cs.max_gpu_length_mm;
    let note: string | undefined;
    let estimatedFront = false;
    if (frontRad && limit != null) {
      if (cs.max_gpu_length_with_front_rad_mm != null) { limit = cs.max_gpu_length_with_front_rad_mm; note = "with a front radiator"; }
      else { limit = limit - (cooler!.specs.radiator_thickness_mm ?? 27) - RAD_FAN_MM; note = "estimated, with a front radiator and fans"; estimatedFront = true; }
    }
    if (len != null && limit != null) {
      const spare = Math.round((limit - len) * 10) / 10;
      clear.push({ id: "gpu-length", label: "Graphics card length", value: len, limit, unit: "mm", spare, note });
      const deps: Dep[] = [[gpu, "specs.length_mm"], [pc, "specs.max_gpu_length_mm"]];
      // without the front radiator the card would fit: a shorter card or another cooler both solve it
      const radiatorsFault = frontRad && len <= cs.max_gpu_length_mm!;
      if (spare < 0 && estimatedFront && radiatorsFault) {
        out.add({
          code: "AIO-GPU-LENGTH", severity: "warning", title: "Front radiator may hit the graphics card",
          message: `Card ${mm(len)}; case max ${mm(cs.max_gpu_length_mm!)}, about ${mm(limit)} with a front radiator and fans: ${mm(-spare)} short.`,
          why: "A front radiator takes space from the graphics card.", howTo: `Pick a card of ${mm(Math.floor(limit))} or less, or an air cooler.`,
          parts: ["gpu", "cooler", "case"], fix: ["gpu", "cooler"],
        });
      } else if (spare < 0) {
        out.add({
          code: radiatorsFault ? "AIO-GPU-LENGTH" : "CASE-GPU-LEN", severity: "error", title: radiatorsFault ? "The front radiator leaves too little room for the graphics card" : "Graphics card is too long for the case",
          message: `GPU ${mm(len)} / case max ${mm(limit)}${note ? ` (${note})` : ""}: too long by ${mm(-spare)}.`,
          why: "The card won't fit between the slot and the front of the case.", howTo: `Pick a card of ${mm(limit)} or less, ${radiatorsFault ? "an air cooler" : "or a bigger case"}${radiatorsFault ? ", or a bigger case" : ""}.`,
          parts: radiatorsFault ? ["gpu", "cooler", "case"] : ["gpu", "case"], fix: radiatorsFault ? ["gpu", "cooler", "case"] : ["gpu", "case"],
        }, farOver(len, limit) ? [] : deps);
      } else if (spare < GPU_TIGHT_MM) {
        out.add({
          code: "CASE-GPU-LEN", severity: "warning", title: "Graphics card fits, but it's tight",
          message: `GPU ${mm(len)} / case max ${mm(limit)} = ${mm(spare)} spare. The power cable may need room.`,
          why: "It's harder to get in, and air has less room to flow.", howTo: "A shorter card or a roomier case is easier to build in.",
          parts: ["gpu", "case"], fix: ["gpu"],
        }, deps);
      }
    } else {
      out.add({
        code: "UNKNOWN", severity: "info", title: "Can't check the graphics card's length", message: len == null ? "We don't have this card's length on file." : `We don't have this case's graphics card limit on file. The card is ${mm(len)} long.`,
        why: "Long cards don't fit small cases.", howTo: "Compare the card's length with the case's limit on the makers' pages.", parts: ["gpu", "case"], fix: [],
      });
    }
    const th = gpu.dimensions.thickness_mm, maxTh = cs.max_gpu_thickness_mm;
    const slots = gpuSlots(gpu);
    let tooThick = false;
    if (th != null && maxTh != null) {
      // the case maker's mm limit is exact; the slot count is only a stand-in for it
      const spare = Math.round((maxTh - th) * 10) / 10;
      clear.push({ id: "gpu-thickness", label: "Graphics card thickness", value: th, limit: maxTh, unit: "mm", spare });
      if (spare < 0) {
        tooThick = true;
        out.add({
          code: "CASE-GPU-SLOTS", severity: "error", title: "Graphics card is too thick for the case",
          message: `Card ${mm(th)} / case max ${mm(maxTh)}: too thick by ${mm(-spare)}.`,
          why: "The card's cooler won't fit.", howTo: `Pick a card up to ${mm(maxTh)} thick, or a bigger case.`, parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, [[gpu, "dimensions.thickness_mm"], [pc, "specs.max_gpu_thickness_mm"]]);
      }
    } else if (slots && cs.expansion_slots != null) {
      const { need, text } = slots;
      clear.push({ id: "gpu-slots", label: "Graphics card slots", value: need, limit: cs.expansion_slots, unit: "slots", spare: cs.expansion_slots - need });
      if (need > cs.expansion_slots) {
        tooThick = true;
        out.add({
          code: "CASE-GPU-SLOTS", severity: "error", title: "Graphics card is too thick for the case",
          message: `${text}; the case has room for ${cs.expansion_slots}.`,
          why: "The card's cooler won't fit.", howTo: `Pick a card of ${cs.expansion_slots} slots or less, or a bigger case.`,
          parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, [[gpu, gpu.specs.slot_thickness != null ? "specs.slot_thickness" : "dimensions.thickness_mm"], [pc, "specs.expansion_slots"]]);
      }
    } else if (small) {
      out.add({
        code: "UNKNOWN", severity: "info", title: "Can't check the graphics card's thickness", message: "We don't have this card's thickness on file, and small cases only take slim cards.",
        why: "A thick card's cooler won't fit.", howTo: "Compare the card's thickness with the case's limit on the makers' pages.", parts: ["gpu", "case"], fix: [],
      });
    }
    const wd = gpu.dimensions.width_mm;
    if (wd != null && cs.max_gpu_width_mm != null) {
      const spare = Math.round((cs.max_gpu_width_mm - wd) * 10) / 10;
      clear.push({ id: "gpu-width", label: "Graphics card height", value: wd, limit: cs.max_gpu_width_mm, unit: "mm", spare });
      if (spare < 0) {
        out.add({
          code: "CASE-GPU-WIDTH", severity: "error", title: "Graphics card is too tall for the case",
          message: `Card ${mm(wd)} / case max ${mm(cs.max_gpu_width_mm)}: too tall by ${mm(-spare)}, measured up from the motherboard.`,
          why: "The side panel won't close over it.", howTo: `Pick a card up to ${mm(cs.max_gpu_width_mm)} tall, or a wider case.`, parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, [[gpu, "dimensions.width_mm"], [pc, "specs.max_gpu_width_mm"]]);
      }
    }
    // cases with a movable middle wall: room given to the card is taken from the CPU cooler
    const h = airCooler(rb)?.height, t = gpuThickness(gpu);
    if (cs.layouts && h != null && t != null && !tooThick && h <= (cs.max_cooler_height_mm ?? 0) && !cs.layouts.some((l) => h <= l.cooler && t <= l.gpu && (wd ?? 0) <= l.gpu_tall)) {
      const room = Math.max(...cs.layouts.filter((l) => t <= l.gpu && (wd ?? 0) <= l.gpu_tall).map((l) => l.cooler), 0);
      out.add({
        code: "COOL-HEIGHT", severity: "error", title: "The cooler and the graphics card don't both fit",
        message: `This case shares its width between them. With this ${mm(t)} thick card there's ${mm(room)} left for the cooler, which is ${mm(h)} tall.`,
        why: "You can move the case's middle wall, but one of the two will always be in the way.", howTo: room ? `Pick a cooler of ${mm(room)} or less, or a slimmer card.` : "Pick a slimmer card.",
        parts: [cooler ? "cooler" : "cpu", "gpu", "case"], fix: ["cooler", "gpu", "case"],
      }, [[pc, "specs.layouts"], [cooler, "specs.height_mm"], [gpu, "dimensions.thickness_mm"]]);
    }
  }
  if (psu) {
    const ff = psu.specs.form_factor;
    const ok = cs.psu_form_factor ?? [];
    if (ok.length && !ok.includes(ff)) {
      if ((ff === "SFX" || ff === "SFX-L") && ok.includes("ATX")) {
        out.add({
          code: "CASE-PSU-FF", severity: "warning", title: "Needs an SFX-to-ATX bracket",
          message: `An ${ff} power supply is smaller than this case's ATX opening, so it needs an adapter bracket (often in the PSU's box).`,
          why: "Without the bracket there's nothing to screw it to.", howTo: "Check that the PSU comes with an SFX-to-ATX bracket, buy one, or pick an ATX power supply.",
          parts: ["psu", "case"], fix: ["psu"],
        });
      } else {
        out.add({
          code: "CASE-PSU-FF", severity: "error", title: "Power supply doesn't fit this case",
          message: `The case takes ${ok.join(" or ")} power supplies; this one is ${ff}.`,
          why: ff === "ATX" ? "It's too big for the space." : "It's the wrong shape for the space.", howTo: `Pick an ${ok.join(" or ")} power supply.`,
          parts: ["psu", "case"], fix: ["psu", "case"],
        }, [[pc, "specs.psu_form_factor"], [psu, "specs.form_factor"]]);
      }
    } else if (!ok.length && (small || ff !== "ATX")) {
      out.add({
        code: "UNKNOWN", severity: "info", title: "Can't check the power supply's shape", message: `The case's page doesn't say which power supplies fit. This one is ${ff}.`,
        why: "ATX, SFX and SFX-L power supplies have different sizes.", howTo: "Check the power supply type on the case maker's page.", parts: ["psu", "case"], fix: [],
      });
    }
    const depth = psu.dimensions.depth_mm;
    if (depth != null && cs.max_psu_length_mm != null) {
      const spare = Math.round((cs.max_psu_length_mm - depth) * 10) / 10;
      clear.push({ id: "psu-length", label: "Power supply length", value: depth, limit: cs.max_psu_length_mm, unit: "mm", spare });
      const deps: Dep[] = [[psu, "dimensions.depth_mm"], [pc, "specs.max_psu_length_mm"]];
      if (spare < 0) {
        out.add({
          code: "CASE-PSU-LEN", severity: "error", title: "Power supply is too long for the case",
          message: `PSU ${mm(depth)} / case max ${mm(cs.max_psu_length_mm)}: too long by ${mm(-spare)}.`,
          why: "It won't fit in its space.", howTo: `Pick a power supply of ${mm(cs.max_psu_length_mm)} or less, or a bigger case.`,
          parts: ["psu", "case"], fix: ["psu", "case"],
        }, farOver(depth, cs.max_psu_length_mm) ? [] : deps);
      } else if (spare < PSU_TIGHT_MM && !small) {
        out.add({
          code: "CASE-PSU-LEN", severity: "warning", title: "Little room for the PSU's cables",
          message: `PSU ${mm(depth)} / case max ${mm(cs.max_psu_length_mm)} = ${mm(spare)} spare for cables.`,
          why: "Cables need room to bend where they leave the power supply.", howTo: "It fits, but a shorter power supply is easier to build with.",
          parts: ["psu", "case"], fix: ["psu"],
        }, deps);
      }
    } else if (depth != null && small && !(ok.length && !ok.includes(ff)) && !(ok.includes("SFX-L") && depth <= 130) && !(ok.includes("SFX") && depth <= 100)) {
      // a case made for SFX or SFX-L takes the standard's own length: 100 and 130 mm
      out.add({
        code: "UNKNOWN", severity: "info", title: "Can't check the power supply's length", message: `We don't have this case's power supply limit on file. The PSU is ${mm(depth)} long.`,
        why: "Small cases only take short power supplies.", howTo: "Look up the longest power supply that fits on the case maker's page.", parts: ["psu", "case"], fix: [],
      });
    }
    if (small && psu.specs.modular === "none") {
      out.add({
        code: "ITX-CABLES", severity: "info", title: "Fixed cables in a small case",
        message: "This power supply's cables don't come off, and small cases have no place to hide the spare ones.", why: "Loose cables block the air and can touch a fan.",
        howTo: "Pick a fully modular power supply: you only plug in the cables you need.", parts: ["psu", "case"], fix: ["psu"],
      });
    }
  }
  // case fans + radiator fans against the case's fan positions
  if (cs.fan_mounts != null) {
    const caseFans = rb.fan ? rb.fan.part.specs.pack_count * rb.fan.qty : 0;
    const radFans = cooler?.specs.type === "aio" && cooler.specs.radiator_mm ? Math.round(cooler.specs.radiator_mm / (cooler.specs.fan_size_mm ?? 120)) : 0;
    if (rb.fan && caseFans + radFans > cs.fan_mounts) {
      out.add({
        code: "CASE-FANS", severity: "warning", title: "More fans than fan positions",
        message: `${caseFans} case fan${caseFans === 1 ? "" : "s"}${radFans ? ` + ${radFans} on the radiator` : ""}; the case has ${cs.fan_mounts} fan position${cs.fan_mounts === 1 ? "" : "s"}.`,
        why: "The extra fans have nowhere to go.", howTo: "Pick fewer fans. Many cases already come with some.",
        parts: ["fan", "case"], fix: ["fan"],
      }, [[pc, "specs.fan_mounts"]]);
    }
  }
  bayRules(rb, out);
  if (mb && cs.front_usb_c === true && mb.specs.usb_c_front_header === false) {
    out.add({
      code: "CASE-USBC", severity: "info", title: "Front USB-C port won't work",
      message: "The case's front USB-C port needs a USB-C connector on the board, and this board has none.",
      why: "That connector is what links the port to the board.", howTo: "Fine if you don't need it. Otherwise pick a board with a front USB-C connector.",
      parts: ["case", "motherboard"], fix: ["motherboard"],
    });
  }
  return radiator;
}

const WITH_ATX = "With a full-size ATX power supply, ";
/** A case that gives up radiator and drive room for an ATX power supply, with one in it. */
const atxInSmallCase = (rb: ResolvedBuild): boolean => rb.psu?.specs.form_factor === "ATX" && !!rb.case?.specs.with_atx_psu;

/** 3.5" and 2.5" drives against the case's bays. Some bays take either size, so both sizes are checked together. */
function bayRules(rb: ResolvedBuild, out: Collector): void {
  const pc = rb.case!, bays = pc.specs.drive_bays;
  const n = (size: "3.5" | "2.5") => rb.storage.filter((d) => driveBay(d) === size).length;
  const n35 = n("3.5"), n25 = n("2.5");
  if (!n35 && !n25) return;
  const have35 = bays?.["3.5"], have25 = bays?.["2.5"];
  if ((n35 && have35 == null) || (n25 && have25 == null)) {
    out.add({
      code: "UNKNOWN", severity: "info", title: "Can't check the drive bays", message: "The case's page doesn't say how many drives fit.",
      why: "2.5\" and 3.5\" drives each need a place to screw them to.", howTo: "Look for drive bays in the case's manual.", parts: ["storage", "case"], fix: [],
    });
    return;
  }
  const deps: Dep[] = [[pc, "specs.drive_bays"]];
  const atx = atxInSmallCase(rb), cats: Category[] = atx ? ["storage", "psu", "case"] : ["storage", "case"];
  const full = {
    why: "Each drive needs a bay or mount.", parts: cats, fix: cats,
    howTo: `Swap one for an M.2 drive (it goes on the motherboard), or pick ${atx ? "a small SFX power supply" : "a case with more bays"}.`,
  };
  let ok = true;
  for (const [size, need, have] of [["3.5", n35, have35], ["2.5", n25, have25]] as const) {
    if (!need || need <= have!) continue;
    ok = false;
    out.add({
      code: "CASE-DRIVES", severity: "error", title: `Not enough ${size}" drive bays`,
      message: `${atx ? WITH_ATX + "this" : "This"} case has ${have || "no"} bay${have === 1 ? "" : "s"} for ${size}" drives, and you picked ${need}.`, ...full,
    }, deps);
  }
  const mixes = bays!.mixes;
  if (ok && mixes && !mixes.some(([a, b]) => n35 <= a && n25 <= b)) {
    out.add({
      code: "CASE-DRIVES", severity: "error", title: "Not enough drive bays for this mix",
      message: `You picked ${n35} of 3.5" and ${n25} of 2.5". Some of this case's bays take one or the other, not both.`, ...full,
    }, deps);
  }
}

function describeRads(pc: Part<"case">): string {
  const rs = pc.specs.radiator_support ?? {};
  return RAD_ORDER.filter((p) => (rs[p] ?? []).length).map((p) => `${p} ${(rs[p] ?? []).join("/")} mm`).join(", ");
}

/** "none" when the board's back panel has no display output, "unknown" when not confirmed, else "some". */
export function boardOutputs(mb: Part<"motherboard">): "none" | "unknown" | "some" {
  const v = mb.specs.video_outputs;
  if (v == null || !v.trim() || mb.unverified.includes("specs.video_outputs")) return "unknown";
  return /^(none|no(ne)?\b|n\/a|-)/i.test(v.trim()) ? "none" : "some";
}

function miscRules(rb: ResolvedBuild, out: Collector, opts: EvalOptions): void {
  const { cpu, gpu, motherboard: mb } = rb;
  if (cpu && !gpu) {
    if (!cpu.specs.integrated_graphics) {
      out.add({
        code: "IGPU-NEEDED", severity: "error", title: "Nothing to plug the monitor into",
        message: `The ${name(cpu)} has no built-in graphics, and there's no graphics card.`,
        why: "Without either, the screen stays black.", howTo: "Add a graphics card, or pick a CPU with built-in graphics.",
        parts: ["cpu", "gpu"], fix: ["gpu", "cpu"],
      }, [[cpu, "specs.integrated_graphics"]]);
    } else if (mb && boardOutputs(mb) === "none") {
      out.add({
        code: "IGPU-BOARD-OUTPUT", severity: "warning", title: "Board has no place for a monitor cable",
        message: "The CPU has built-in graphics, but this board has no HDMI or DisplayPort on the back.",
        why: "There's nowhere to plug in the monitor.", howTo: "Add a graphics card, or pick a board with HDMI or DisplayPort.",
        parts: ["motherboard", "gpu"], fix: ["gpu", "motherboard"],
      });
    } else if (mb && boardOutputs(mb) === "unknown") {
      // most boards with an iGPU-capable socket have HDMI/DP, but the maker's page wasn't read for it yet: a
      // warning, never an error (a missing fact isn't a fault)
      out.add({
        code: "IGPU-BOARD-OUTPUT", severity: "warning", title: "Display outputs unconfirmed",
        message: `There's no graphics card, so the monitor plugs into the board, and we haven't confirmed that the ${name(mb)} has HDMI or DisplayPort on the back.`,
        why: "Without a video output on the board, the CPU's graphics can't reach a monitor.",
        howTo: "Look at the photo of the board's back panel on the maker's page, or add a graphics card.",
        parts: ["motherboard", "gpu"], fix: ["gpu", "motherboard"], unconfirmed: true,
      });
    }
  }
  if (mb) {
    if (opts.wantWifi && !mb.specs.wifi) {
      out.add({
        code: "WIFI", severity: "warning", title: "Board has no Wi-Fi",
        message: "You said you need Wi-Fi, and this board has none built in.", why: "Without it you need a network cable.",
        howTo: "Pick a board with Wi-Fi, or add a USB or PCIe Wi-Fi adapter.", parts: ["motherboard"], fix: ["motherboard"],
      }, [[mb, "specs.wifi"]]);
    }
    out.add({
      code: "OS-TPM", severity: "info", title: "Windows 11: turn on TPM if needed",
      message: "Windows 11 needs TPM 2.0 and Secure Boot. All AM4, AM5, LGA1700 and LGA1851 boards have firmware TPM (AMD fTPM / Intel PTT), which may need turning on in the BIOS.",
      why: "Windows 11 setup checks for it.", howTo: "If setup complains, enable fTPM/PTT in the BIOS.", parts: ["motherboard"], fix: [],
    });
    if (gpu && /\bArc\b/.test(gpu.model)) {
      out.add({
        code: "GPU-REBAR", severity: "info", title: "Turn on Resizable BAR for this card",
        message: "Intel says Arc cards run best with Resizable BAR on. It's a setting in the BIOS.", why: "Games can run slower on an Arc card without it.",
        howTo: "In the BIOS, turn on Above 4G Decoding and Resizable BAR (some boards call it Smart Access Memory).", parts: ["gpu", "motherboard"], fix: [],
      });
    }
    if (gpu) {
      const card = pcieGen(gpu.specs.pcie_interface);
      const slot = mb.specs.pcie_x16_slots?.[0]?.pcie_gen ?? null, chip = pcieGen(cpu?.specs.pcie_version);
      // the graphics slot is wired to the CPU, so an older CPU limits it too
      const runs = slot && chip ? Math.min(slot, chip) : slot;
      if (card && runs && card > runs) {
        const byCpu = runs < slot!;
        out.add({
          code: "GPU-PCIE-GEN", severity: "info", title: `Card runs at PCIe ${runs}.0`,
          message: `The card is PCIe ${card}.0 and ${byCpu ? "this CPU" : "the board's graphics slot"} is PCIe ${runs}.0. It works; games are usually only a little slower.`,
          why: "PCIe versions work together, at the speed of the older one.", howTo: "Nothing to do.", parts: ["gpu", byCpu ? "cpu" : "motherboard"], fix: [],
        });
      }
    }
    if (mb.specs.form_factor === "Mini-ITX" && cpu && cpuPower(cpu).w >= 200) {
      out.add({
        code: "ITX-THERMALS", severity: "info", title: "Small board, power-hungry CPU",
        message: "Small boards have smaller power circuits. Expect them to get hot when the CPU works flat out.", why: "Hot power circuits make the CPU slow down a little.",
        howTo: "Pick a case with good airflow.", parts: ["motherboard", "cpu"], fix: [],
      });
    }
  }
}

function pairingHint(rb: ResolvedBuild, out: Collector): void {
  const { cpu, gpu } = rb;
  if (!cpu || !gpu) return;
  const c = classOf(cpu), g = classOf(gpu);
  if (c == null || g == null) return;
  if (g - c >= PAIRING_GAP) {
    out.add({
      code: "PAIRING", severity: "info", title: "Rough guide: the CPU may hold this card back",
      message: "This graphics card is in a much higher class than the CPU. In CPU-heavy games the CPU may limit it. A rough guide, not a benchmark: check real reviews for your games.",
      why: "You get the most for your money when the two are close.", howTo: "Pick a stronger CPU, or save money on the card.", parts: ["cpu", "gpu"], fix: [],
    });
  } else if (c - g >= PAIRING_GAP) {
    out.add({
      code: "PAIRING", severity: "info", title: "Rough guide: the card is the weaker part",
      message: "The CPU is in a much higher class than the graphics card. For gaming, a stronger card usually helps more. A rough guide, not a benchmark.",
      why: "You get the most for your money when the two are close.", howTo: "Pick a cheaper CPU and put the money into the card.", parts: ["cpu", "gpu"], fix: [],
    });
  }
}

// ---------------------------------------------------------------------------------------------- public
export function checkBuild(rb: ResolvedBuild, opts: EvalOptions = {}): { issues: Issue[]; clearances: Clearance[]; drives: DriveSlot[]; radiator: Evaluation["radiator"]; power: PowerEstimate } {
  // the case as it is with this power supply in it; every check below reads it from here
  if (atxInSmallCase(rb)) rb = { ...rb, case: { ...rb.case!, specs: { ...rb.case!.specs, ...rb.case!.specs.with_atx_psu } } };
  const out = new Collector();
  const clearances: Clearance[] = [];
  const drives: DriveSlot[] = [];
  const power = estimatePower(rb);
  const missing = REQUIRED.filter(({ cat }) => (cat === "storage" ? rb.storage.length === 0 : !rb[cat as Exclude<Category, "storage">]));
  // A CPU that needs a cooler or a graphics card: while other parts are still to come, that's one more to add. Once
  // everything else is there it's a fault, with a one-tap fix (COOL-STOCK, IGPU-NEEDED).
  // No CPU yet: count both, so the number only goes down as you pick (some CPUs then save you one of them).
  const early = missing.length > 0;
  if (early && !rb.cooler && (!rb.cpu || rb.cpu.specs.cooler_included === false)) missing.push({ cat: "cooler", label: "a CPU cooler" });
  if (early && !rb.gpu && !rb.cpu?.specs.integrated_graphics) missing.push({ cat: "gpu", label: "a graphics card" });
  // the order of the parts list
  missing.sort((a, b) => CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat));
  if (missing.length) {
    out.add({
      code: "MISSING", severity: "info", title: missing.length === 1 ? `Add ${missing[0].label}` : `${missing.length} parts to go`,
      message: `Still needed: ${missing.map((m) => m.label).join(", ")}.`, why: "A PC needs all of these to run.",
      howTo: "Pick them in the list.", parts: missing.map((m) => m.cat), fix: [],
    });
  }
  cpuRules(rb, out);
  ramRules(rb, out);
  storageRules(rb, out, drives);
  powerRules(rb, power, out);
  coolerRules(rb, out, clearances);
  const radiator = aioAndCaseRules(rb, out, clearances);
  miscRules(rb, out, opts);
  pairingHint(rb, out);
  const rank = { error: 0, warning: 1, info: 2 } as const;
  const later = (x: Issue) => early && x.severity === "error" && (x.code === "COOL-STOCK" || x.code === "IGPU-NEEDED");
  const issues = out.issues.filter((x) => !later(x)).map((x, i) => ({ x, i })).sort((a, b) => rank[a.x.severity] - rank[b.x.severity] || a.i - b.i).map((v) => v.x);
  return { issues, clearances, drives, radiator, power };
}

export function evaluate(build: Build, cat: Catalog, opts: EvalOptions = {}): Evaluation {
  const rb = resolve(build, cat);
  const r = checkBuild(rb, opts);
  const errorCount = r.issues.filter((i) => i.severity === "error").length;
  const warningCount = r.issues.filter((i) => i.severity === "warning").length;
  const incomplete = r.issues.some((i) => i.code === "MISSING");
  const status: BuildStatus = errorCount ? "error" : incomplete ? "incomplete" : warningCount ? "warning" : "ok";
  return { ...r, status, errorCount, warningCount, likelyErrorCount: r.issues.filter((i) => i.likelyError).length };
}

export function withPart(build: Build, cat: Category, id: string, storageSlot = 0): Build {
  const b = copyBuild(build);
  switch (cat) {
    case "ram": b.ram = { id, qty: b.ram?.qty ?? 1 }; break;
    case "fan": b.fan = { id, qty: b.fan?.qty ?? 1 }; break;
    case "storage": {
      if (b.storage.length === 0) b.storage = [id];
      else b.storage[Math.min(storageSlot, b.storage.length - 1)] = id;
      break;
    }
    default: (b as unknown as Record<string, string | null>)[cat] = id;
  }
  return b;
}

export interface FixSuggestion {
  category: Category;
  partId: string;
  /** Which drive to swap (storage only, else 0): the one that causes the problem, not always the last. */
  slot: number;
  /** Errors left after the swap (0 = this swap fixes everything). */
  errorsAfter: number;
  priceUsd: number | null;
}

/** True when `to` is a hard drive and `from` isn't: a fix must never trade an SSD for something many times slower. */
export function slowerDrive(from: Part | null, to: Part): boolean {
  const hdd = (p: Part) => (p as Part<"storage">).specs.type === "HDD";
  return !!from && from.category === "storage" && to.category === "storage" && hdd(to) && !hdd(from);
}
/** True when `to` gives you less than `from`: less memory or storage, a lower class of CPU or card, or no Wi-Fi any more. */
export function stepDown(from: Part | null | undefined, to: Part): boolean {
  if (!from || from.category !== to.category) return false;
  switch (to.category) {
    case "ram": case "storage": return (to as Part<"ram" | "storage">).specs.capacity_gb < 0.9 * (from as Part<"ram" | "storage">).specs.capacity_gb;
    case "cpu": case "gpu": return (classOf(to) ?? 9) < (classOf(from) ?? 0);
    case "motherboard": return !!(from as Part<"motherboard">).specs.wifi && !(to as Part<"motherboard">).specs.wifi;
    default: return false;
  }
}

const PSU_ISSUE = /^(PSU|PWR)-/;
/** One power supply that clears every power warning in a build that otherwise fits, cheapest first. Null if none does. */
export function psuSwap(build: Build, cat: Catalog, opts: EvalOptions = {}): Part<"psu"> | null {
  const bad = (b: Build) => evaluate(b, cat, opts).issues.filter((i) => i.severity !== "info");
  const now = bad(build);
  if (!build.psu || !now.some((i) => PSU_ISSUE.test(i.code) && i.fix.includes("psu"))) return null;
  const others = now.filter((i) => !PSU_ISSUE.test(i.code)).length;
  const good = (cat.list("psu") as Part<"psu">[]).filter((p) => p.id !== build.psu && p.in_stock !== false && !p.discontinued)
    .sort((a, b) => (shownPrice(a) ?? Infinity) - (shownPrice(b) ?? Infinity) || a.specs.wattage_w - b.specs.wattage_w);
  return good.find((p) => { const l = bad(withPart(build, "psu", p.id)); return l.length <= others && !l.some((i) => PSU_ISSUE.test(i.code)); }) ?? null;
}

const wifiOf = (b: Build, cat: Catalog) => !!cat.get(b.motherboard ?? "", "motherboard")?.specs.wifi;

/**
 * One-click fixes for an issue: single swaps that make it go away and leave nothing worse behind. A fix never adds an
 * error or a warning and never costs you Wi-Fi, so errors and warnings only ever go down and fixes can't go round in
 * circles. Notes ("nothing to fix") get none. `opts` must be the options the issue was found with ("I need Wi-Fi").
 * Best first: no errors left, nothing you lose (see stepDown), then the cheapest, unpriced last.
 * `avoid` moves a category to the back (e.g. swap the board, not the CPU the user just picked).
 */
export function suggestFixes(build: Build, issue: Issue, cat: Catalog, opts: { limit?: number; avoid?: Category | null; pricedOnly?: boolean } & EvalOptions = {}): FixSuggestion[] {
  if (issue.severity === "info") return [];
  const limit = opts.limit ?? 4, isError = issue.severity === "error";
  // the same problem in another part of the build (two drives without a slot) may stay; this one must go. An error that
  // only turned "unconfirmed" isn't gone either.
  const same = (e: Evaluation) => e.issues.filter((i) => i.code === issue.code && (i.severity === "error" || (i.severity === "warning" && (!isError || i.likelyError))));
  const before = evaluate(build, cat, opts), had = same(before).length;
  const warned = new Set(before.issues.filter((i) => i.severity === "warning").map((i) => i.code));
  const cats = issue.fix.slice().sort((a, b) => (a === opts.avoid ? 1 : 0) - (b === opts.avoid ? 1 : 0));
  const hadWifi = wifiOf(build, cat);
  const out: FixSuggestion[] = [];
  for (const c of cats) {
    const found: (FixSuggestion & { down: boolean })[] = [];
    // last added first: when any drive could go, it's the one you just picked
    const slots = c === "storage" ? build.storage.map((_, i) => build.storage.length - 1 - i) : [0];
    for (const p of cat.list(c)) {
      // the builder only suggests parts with a current price unless "Show unpriced parts" is on
      // out-of-stock and discontinued parts are never offered as a fix (DECISIONS 42, 57), whatever the switch says
      if (p.in_stock === false || p.discontinued) continue;
      const price = shownPrice(p);
      if (opts.pricedOnly && price === null) continue;
      for (const slot of slots) {
        const from = cat.get((c === "storage" ? build.storage[slot] : c === "ram" || c === "fan" ? build[c]?.id : build[c]) ?? "") ?? null;
        if (from?.id === p.id || (c === "storage" && slowerDrive(from, p))) continue;
        const next = withPart(build, c, p.id, slot), ev = evaluate(next, cat, opts);
        const left = same(ev);
        if (left.length >= had || left.some((i) => i.message === issue.message)) continue;
        if (ev.errorCount > before.errorCount - (isError ? 1 : 0) || ev.warningCount > before.warningCount - (isError ? 0 : 1)) continue;
        if (ev.issues.some((i) => i.severity === "warning" && !warned.has(i.code)) || (hadWifi && !wifiOf(next, cat))) continue;
        // a swap for a warning must fit everything itself, whatever else is still wrong
        if (!isError && ev.issues.some((i) => i.severity === "error" && i.parts.includes(c))) continue;
        found.push({ category: c, partId: p.id, slot, errorsAfter: ev.errorCount, priceUsd: price, down: stepDown(from, p) });
        break;
      }
    }
    found.sort((a, b) => a.errorsAfter - b.errorsAfter || Number(a.down) - Number(b.down) || (a.priceUsd ?? Infinity) - (b.priceUsd ?? Infinity) || a.partId.localeCompare(b.partId));
    out.push(...found.slice(0, limit).map(({ down: _d, ...f }) => f));
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
