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
  "IGPU-NEEDED", "IGPU-BOARD-OUTPUT", "WIFI", "OS-TPM", "GPU-PCIE-GEN",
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
        issue.title = `${issue.title} (unconfirmed spec)`;
        issue.message += " The maker's page didn't confirm one of the specs this check uses, so treat it as a strong warning and check before you buy.";
      }
    }
    this.issues.push(issue);
    return issue;
  }
}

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

/** Where a radiator of r mm can go in this case, best position first (doc AIO-POSITION order). */
export function radiatorOptions(c: Part<"case">, r: number | null): RadPosition[] {
  if (!r) return [];
  const rs = c.specs.radiator_support ?? {};
  return RAD_ORDER.filter((pos) => (rs[pos] ?? []).includes(r));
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
  if (cpu && (cpu.specs.family === "Core 13th Gen" || cpu.specs.family === "Core 14th Gen")) {
    out.add({
      code: "CPU-LGA1700-0X12B", severity: "warning", title: "Update the BIOS for this CPU's stability fix",
      message: `Intel says every 13th and 14th gen desktop Core CPU, including the ${name(cpu)}, needs a BIOS with microcode 0x12B or newer to prevent the "Vmin Shift" instability.`,
      why: "Without the update, these CPUs can become unstable over time.",
      howTo: "Install the board maker's latest BIOS (with microcode 0x12B or newer) before you use the PC.",
      parts: ["cpu"], fix: [],
    }, [[cpu, "specs.series"]]);
  }
  if (!cpu || !mb) return;
  const cs = cpu.specs, ms = mb.specs;
  if (cs.socket !== ms.socket) {
    out.add({
      code: "CPU-SOCKET", severity: "error", title: "CPU doesn't fit this motherboard",
      message: `The ${name(cpu)} uses the ${cs.socket} socket, but the ${name(mb)} has ${ms.socket}. Different sockets are physically different.`,
      why: "A CPU only fits a board with the same socket; it won't go in at all.",
      howTo: `Pick a motherboard with the ${cs.socket} socket, or a CPU for ${ms.socket}.`,
      parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
    }, [[cpu, "specs.socket"], [mb, "specs.socket"]]);
    return;
  }
  const biosWarnings: Issue[] = [];
  const family = fam(cpu);
  const chip = ms.chipset;
  const notesMention = !!ms.bios_update_notes && (family ? ms.bios_update_notes.includes(family.replace(" Gen", "")) || ms.bios_update_notes.includes(cpu.model.replace(/^\S+ \S+ /, "")) : false);
  const biosNote = ms.bios_update_notes ? ` The board maker says: "${ms.bios_update_notes}"` : "";
  if (cs.socket === "AM5") {
    if (["A620", "B650", "B650E", "X670", "X670E"].includes(chip) && (family === "Ryzen 8000" || family === "Ryzen 9000")) {
      biosWarnings.push(out.add({
        code: "CPU-AM5-BIOS", severity: "warning", title: "This board may need a BIOS update",
        message: `${chip} boards came out before ${family} CPUs. AMD says 600-series boards may need a BIOS update for them. Check the board's CPU support list for the minimum BIOS.${biosNote}`,
        why: "With an older BIOS the PC won't start with this CPU.", howTo: "Update the BIOS before installing the CPU, or pick an 800-series board (B850, X870).",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.chipset"]]));
    } else if (notesMention && /^(X870E?|B850|B840)$/.test(chip)) {
      // 800-series boards launched with Ryzen 7000/9000 support; the makers' CPU lists (Vision pass 3) name the first
      // BIOS for every CPU, so a mention is a "check the version" note, not a warning (DECISIONS 58)
      out.add({
        code: "CPU-AM5-BIOS", severity: "info", title: "Check the BIOS version for this CPU",
        message: `The board maker's CPU list names a minimum BIOS for this CPU. Boards sold today almost always ship with it.${biosNote}`,
        why: "With an older BIOS the PC won't start with this CPU.",
        howTo: `If the PC doesn't start, update the BIOS.${ms.bios_flashback ? " This board has BIOS Flashback, so you can do it from a USB stick without a working CPU." : ""}`,
        parts: ["motherboard", "cpu"], fix: [],
      }, [[mb, "specs.bios_update_notes"]]);
    } else if (notesMention) {
      biosWarnings.push(out.add({
        code: "CPU-AM5-BIOS", severity: "warning", title: "This board may need a BIOS update",
        message: `The board maker lists a minimum BIOS for this CPU.${biosNote}`,
        why: "With an older BIOS the PC won't start with this CPU.", howTo: "Update the BIOS before installing the CPU.",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.bios_update_notes"]]));
    }
    if (family === "Ryzen 8000") {
      out.add({
        code: "CPU-AM5-RYZEN8000-LANES", severity: "info", title: "Fewer PCIe lanes with Ryzen 8000",
        message: "Some M.2 slots and full graphics-card bandwidth aren't available with Ryzen 8000 APUs on this board. Check the manual.",
        why: "Ryzen 8000 chips have fewer PCIe lanes than Ryzen 7000/9000.", howTo: "Fine for most builds; for many drives or a fast GPU, pick a Ryzen 7000/9000.",
        parts: ["cpu", "motherboard"], fix: ["cpu"],
      });
    }
  }
  if (cs.socket === "AM4") {
    const col = am4Col(cpu);
    const row = AM4[AM4_CHIPSET(chip)];
    const v = col && row ? row[col] : null;
    if (v === N) {
      out.add({
        code: "CPU-AM4-MATRIX", severity: "error", title: "AMD doesn't support this CPU on this chipset",
        message: `AMD's AM4 table marks ${family} as unsupported on ${chip} boards.`,
        why: "The board's BIOS can't run this CPU.", howTo: "Pick a board with a newer AM4 chipset (B550, X570).",
        parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
      }, [[mb, "specs.chipset"]]);
    } else if (v === B) {
      biosWarnings.push(out.add({
        code: "CPU-AM4-300-BETA", severity: "warning", title: "Needs a special BIOS from the board maker",
        message: `${chip} boards need a specific BIOS for ${family}. Not every 300-series board got one. Check this exact board's CPU support list.${biosNote}`,
        why: "Without that BIOS the PC won't start.", howTo: "Check the board's CPU list, or pick a B550/X570 board.",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.chipset"]]));
    } else if (v === Y && col === "5000" && !ms.first_bios_cpus?.includes(cpu.model) && /^(X470|B450|X570|B550|A520)$/.test(AM4_CHIPSET(chip))) {
      biosWarnings.push(out.add({
        code: "CPU-AM4-5000-BIOS", severity: "warning", title: "May need a BIOS update for Ryzen 5000",
        message: `${chip} boards made before Ryzen 5000 came out may need a BIOS update first.${biosNote}`,
        why: "An old BIOS won't start with a Ryzen 5000 CPU.", howTo: "Check the BIOS version (shops often list it) or update it first.",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.chipset"]]));
    }
  }
  if (cs.socket === "LGA1700") {
    const n = chipsetNum(chip);
    const gen13or14 = family === "Core 13th Gen" || family === "Core 14th Gen";
    if (n >= 600 && n < 700 && gen13or14) {
      biosWarnings.push(out.add({
        code: "CPU-LGA1700-BIOS", severity: "warning", title: "Needs a BIOS update before this CPU will boot",
        message: `Intel says ${chip} boards need a BIOS update to boot ${family} CPUs. Update before installing the new CPU.${biosNote}`,
        why: "With the old BIOS the PC won't start.", howTo: "Update the BIOS first, or pick a 700-series board.",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.chipset"]]));
    } else if (n >= 700 && n < 800 && family === "Core 14th Gen") {
      biosWarnings.push(out.add({
        code: "CPU-LGA1700-BIOS", severity: "warning", title: "May need a BIOS update",
        message: `Early ${chip} boards predate 14th gen CPUs and may need a BIOS update first.${biosNote}`,
        why: "With an old BIOS the PC won't start.", howTo: "Check the board's BIOS version or update it first.",
        parts: ["motherboard", "cpu"], fix: ["motherboard"],
      }, [[mb, "specs.chipset"]]));
    }
  }
  if (cs.socket === "LGA1851" && family === "Core Ultra 200S Plus") {
    biosWarnings.push(out.add({
      code: "CPU-LGA1851-PLUS-BIOS", severity: "warning", title: "Update the BIOS first",
      message: `Core Ultra 200S Plus CPUs need an updated BIOS on 800-series boards (released from about March 2026).${biosNote}`,
      why: "Boards with an older BIOS won't start with this CPU.", howTo: "Update the BIOS before installing the CPU.",
      parts: ["motherboard", "cpu"], fix: ["motherboard"],
    }, [[mb, "specs.chipset"]]));
  }
  if (biosWarnings.length) {
    const fb = ms.bios_flashback;
    const msg = fb === true
      ? "This board has BIOS Flashback, so you can update it from a USB stick without a compatible CPU."
      : fb === false
        ? "This board has no BIOS Flashback. You'd need an older supported CPU, or a shop, to update it, unless it already ships with a new BIOS."
        : "We don't know if this board has BIOS Flashback. Check before you buy.";
    for (const w of biosWarnings) w.howTo += ` ${msg}`;
    out.add({
      code: "BIOS-FLASHBACK", severity: "info", title: fb ? "BIOS Flashback: you can update without a CPU" : "No BIOS Flashback on this board",
      message: msg,
      why: "A BIOS update normally needs a CPU the old BIOS already supports.",
      howTo: fb ? "Put the BIOS file on a USB stick, plug it into the marked port and press the Flashback button." : "Ask the shop to update it, or pick a board with BIOS Flashback.",
      parts: ["motherboard"], fix: fb ? [] : ["motherboard"],
    }, [[mb, "specs.bios_flashback"]]);
  }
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
      howTo: `Buy one kit with all ${sticks} sticks (${totalGb} GB) instead.`,
      parts: ["ram"], fix: ["ram"],
    });
  }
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
        why: "There's nowhere to put the extra sticks.", howTo: `Use a kit with ${ms.dimm_slots} sticks or fewer (bigger sticks for more GB).`,
        parts: ["ram", "motherboard"], fix: ["ram"],
      }, [[mb, "specs.dimm_slots"]]);
    }
    if (ms.max_memory_gb != null && totalGb > ms.max_memory_gb) {
      out.add({
        code: "RAM-CAPACITY", severity: "error", title: "More memory than the board supports",
        message: `${totalGb} GB, but the board supports up to ${ms.max_memory_gb} GB.`,
        why: "The board can't use memory over its limit.", howTo: `Stay at ${ms.max_memory_gb} GB or less.`,
        parts: ["ram", "motherboard"], fix: ["ram"],
      }, [[mb, "specs.max_memory_gb"]]);
    }
    if (ms.chipset === "A620" && cpu) {
      const spec = rs.type === "DDR5" ? cpu.specs.max_memory_speed_ddr5 : cpu.specs.max_memory_speed_ddr4;
      if (spec && rs.speed_mts > spec) {
        out.add({
          code: "RAM-A620-OC", severity: "info", title: "A620 boards: EXPO only on some models",
          message: `AMD says A620 supports memory overclocking (EXPO) only on select boards. This ${rs.speed_mts} MT/s kit may run at ${spec} MT/s.`,
          why: "Without EXPO the kit runs at the CPU's official speed.", howTo: "Check the board supports EXPO, or pick a B650/B850 board.",
          parts: ["ram", "motherboard"], fix: ["motherboard"],
        });
      }
    }
    if (rs.cudimm === true) {
      if (ms.socket !== "LGA1851") {
        out.add({
          code: "RAM-CUDIMM", severity: "info", title: "CUDIMM memory on a non-Core Ultra platform",
          message: "CUDIMM kits on other platforms run without the clock driver's benefit (bypass mode), if supported. Check the board's memory list (QVL).",
          why: "You pay for a feature this platform doesn't use.", howTo: "A regular DDR5 kit does the same job here.",
          parts: ["ram"], fix: ["ram"],
        });
      } else if (ms.cudimm_support === false) {
        out.add({
          code: "RAM-CUDIMM", severity: "warning", title: "Board doesn't list CUDIMM support",
          message: "This kit is CUDIMM, but the board doesn't list CUDIMM support.",
          why: "It may not run at its rated speed, or at all.", howTo: "Pick a board with CUDIMM support, or a regular DDR5 kit.",
          parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
        });
      }
    }
  }
  if (cpu) {
    const cs = cpu.specs;
    if (!cs.memory_types.includes(rs.type)) {
      out.add({
        code: "RAM-TYPE", severity: "error", title: "CPU doesn't support this memory type",
        message: `The ${name(cpu)} supports ${cs.memory_types.join(" and ")}, not ${rs.type}.`,
        why: "The CPU's memory controller can't use it.", howTo: `Pick a ${cs.memory_types.join(" or ")} kit.`,
        parts: ["ram", "cpu"], fix: ["ram"],
      }, [[cpu, "specs.memory_types"]]);
    }
    if (cs.max_memory_gb != null && totalGb > cs.max_memory_gb) {
      out.add({
        code: "RAM-CAPACITY", severity: "error", title: "More memory than the CPU supports",
        message: `${totalGb} GB, but the CPU supports up to ${cs.max_memory_gb} GB.`,
        why: "The CPU can't use memory over its limit.", howTo: `Stay at ${cs.max_memory_gb} GB or less.`,
        parts: ["ram", "cpu"], fix: ["ram"],
      }, [[cpu, "specs.max_memory_gb"]]);
    }
    const spec = rs.type === "DDR5" ? cs.max_memory_speed_ddr5 : cs.max_memory_speed_ddr4;
    if (spec && rs.speed_mts > spec) {
      out.add({
        code: "RAM-SPEED-OVER-SPEC", severity: "info", title: "Turn on EXPO/XMP for the full speed",
        message: `This kit runs above the CPU's official ${rs.type}-${spec}. Turn on its EXPO/XMP profile in the BIOS to reach ${rs.speed_mts} MT/s. The rated speed isn't guaranteed.`,
        why: "New memory starts at a safe default speed.", howTo: "One BIOS setting: EXPO (AMD) or XMP (Intel).",
        parts: ["ram"], fix: [],
      });
    }
    const profiles = rs.profiles.join(" ");
    const amd = cpu.brand === "AMD";
    if (rs.profiles.length && (amd ? !/EXPO/.test(profiles) : !/XMP/.test(profiles))) {
      out.add({
        code: "RAM-PROFILE-MISMATCH", severity: "info", title: amd ? "XMP-only kit on AMD" : "EXPO-only kit on Intel",
        message: amd ? "Most XMP kits work on AMD, but EXPO kits are tested for it." : "Most EXPO kits work on Intel boards, but XMP kits are tested for them.",
        why: "The speed profile may not load cleanly on the other platform.", howTo: amd ? "Prefer a kit with EXPO." : "Prefer a kit with XMP.",
        parts: ["ram", "cpu"], fix: ["ram"],
      });
    }
    if (sticks >= 4) {
      const twoDpc = cs.max_memory_speed_2dpc ?? (cs.family === "Ryzen 9000" ? 3600 : null);
      if (twoDpc ? rs.speed_mts > twoDpc : spec ? rs.speed_mts > spec : false) {
        out.add({
          code: "RAM-4DIMM", severity: "warning", title: "Four sticks run slower",
          message: twoDpc
            ? `With 4 sticks the official speed is ${rs.type}-${twoDpc}. Expect to run well below the kit's ${rs.speed_mts} MT/s.`
            : `With 4 sticks, expect to run well below the kit's ${rs.speed_mts} MT/s. Intel says extra sticks per channel may lower the maximum speed.`,
          why: "Two sticks per channel load the memory controller more.", howTo: "Use a 2-stick kit with bigger sticks for the same capacity.",
          parts: ["ram"], fix: ["ram"],
        });
      }
    }
  }
}

function storageRules(rb: ResolvedBuild, out: Collector, drivesOut: DriveSlot[]): void {
  const { motherboard: mb, cpu } = rb;
  const drives = rb.storage;
  for (const d of drives) {
    if (d.specs.pcie_gen === 5 && d.specs.heatsink === true) {
      out.add({
        code: "STO-GEN5-HEATSINK", severity: "warning", title: "Check room for this drive's heatsink",
        message: `The ${name(d)} has its own heatsink. It may replace the board's and can clash with a large air cooler or the graphics card.`,
        why: "Gen5 drive heatsinks are tall.", howTo: "Put it in a slot away from the CPU cooler, or pick the version without a heatsink.",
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
  const m2Drives = drives.filter(isM2).sort((a, b) => (b.specs.pcie_gen ?? 0) - (a.specs.pcie_gen ?? 0));
  const sataBayDrives = drives.filter((d) => !isM2(d));
  const sataNeeded = sataBayDrives.length;

  // Step 1: M.2 drives, best slot each
  const taken = new Set<string>();
  const fired: { rule: LaneRule; drive: Part<"storage"> }[] = [];
  const penalty = (slot: M2Slot, drive: Part<"storage">) => {
    let p = 0;
    for (const r of rules.filter((x) => x.when_used === slot.name && (!x.only_sata_drive || isSataDrive(drive)))) {
      const hitsGpu = r.affects === primary && !!rb.gpu;
      const hitsSata = r.affects.startsWith("SATA") && sataNeeded > 0;
      p = Math.max(p, hitsGpu || hitsSata ? 2 : 1);
    }
    return p;
  };
  for (const d of m2Drives) {
    const len = m2Length(d);
    const sata = isSataDrive(d);
    const candidates = usable
      .filter((s) => !taken.has(s.name))
      .map((s) => ({ s, sizeOk: !len || s.sizes.split("/").includes(len), sataOk: !sata || s.sata === true }))
      .filter((c) => (c.sizeOk || len === "2230") && (c.sataOk || (sata && c.s.sata === null)));
    candidates.sort((a, b) =>
      Number(b.sizeOk) - Number(a.sizeOk) || Number(b.sataOk) - Number(a.sataOk) || penalty(a.s, d) - penalty(b.s, d) ||
      Number(b.s.pcie_gen >= (d.specs.pcie_gen ?? 0)) - Number(a.s.pcie_gen >= (d.specs.pcie_gen ?? 0)) || b.s.pcie_gen - a.s.pcie_gen);
    const pick = candidates[0];
    if (!pick) {
      drivesOut.push({ driveId: d.id, slot: null });
      continue;
    }
    taken.add(pick.s.name);
    drivesOut.push({ driveId: d.id, slot: pick.s.name, slotGen: pick.s.pcie_gen });
    for (const r of rules) if (r.when_used === pick.s.name && (!r.only_sata_drive || sata)) fired.push({ rule: r, drive: d });
    if (!pick.sizeOk) {
      out.add({
        code: "STO-M2-SIZE", severity: "warning", title: "Short 2230 drive needs a mount",
        message: `${pick.s.name} lists ${pick.s.sizes}, not 2230. A 2230 drive only fits with a 2230 standoff position or an adapter.`,
        why: "Without a screw point the drive can't be held down.", howTo: "Check the board for a 2230 position, or use a 2230-to-2280 adapter.",
        parts: ["storage", "motherboard"], fix: ["storage"],
      });
    }
    if (sata && pick.s.sata !== true) {
      out.add({
        code: "STO-M2-SATA", severity: "warning", title: "Unconfirmed: M.2 SATA support (unconfirmed spec)",
        message: `This is an M.2 SATA drive, and the board doesn't say whether ${pick.s.name} supports SATA mode.`,
        why: "A SATA M.2 drive isn't detected in an NVMe-only slot.", howTo: "Check the manual, or use an NVMe drive.",
        parts: ["storage", "motherboard"], fix: ["storage"], unconfirmed: true,
      });
    }
    if ((d.specs.pcie_gen ?? 0) > pick.s.pcie_gen && !sata) {
      out.add({
        code: "STO-GEN-DOWN", severity: "info", title: `Runs at PCIe ${pick.s.pcie_gen}.0 speed`,
        message: `The ${name(d)} is a Gen${d.specs.pcie_gen} drive in a Gen${pick.s.pcie_gen} slot (${pick.s.name}). It works, at Gen${pick.s.pcie_gen} speed.`,
        why: "PCIe is backward compatible; the slot sets the speed.",
        howTo: `Nothing to do: you'd only notice when copying very large files.${pick.s.pcie_gen === 4 ? " If you haven't bought it yet, a Gen4 drive usually costs less." : ""}`,
        parts: ["storage"], fix: ["storage"],
      });
    }
    if (pick.s.location === "back") {
      out.add({
        code: "ITX-M2-BACK", severity: "info", title: "This M.2 slot is on the back of the board",
        message: `${pick.s.name} is on the back. Install the drive before mounting the board. There's no airflow there, so pick a cool-running drive.`,
        why: "You can't reach it once the board is in the case.", howTo: "Fit the drive first.",
        parts: ["storage", "motherboard"], fix: [],
      });
    }
  }
  // Step 4: too many M.2 drives
  const unplaced = drivesOut.filter((x) => x.slot === null);
  if (unplaced.length) {
    const tooMany = m2Drives.length > usable.length;
    const wrong = m2Drives.filter((d) => unplaced.some((u) => u.driveId === d.id));
    if (tooMany) {
      out.add({
        code: "STO-M2-COUNT", severity: "error", title: "More M.2 drives than slots",
        message: `${m2Drives.length} M.2 drives, but the board has ${usable.length} usable M.2 slot${usable.length === 1 ? "" : "s"}${offByCpu ? ` (${offByCpu} more ${offByCpu === 1 ? "is" : "are"} unavailable with this CPU)` : ""}.`,
        why: "Each M.2 drive needs its own slot.", howTo: "Use fewer, bigger drives, or a board with more M.2 slots.",
        parts: ["storage", "motherboard"], fix: ["motherboard", "storage"],
      }, [[mb, "specs.m2_slots"]]);
    } else {
      for (const d of wrong) {
        const sata = isSataDrive(d);
        out.add(sata
          ? { code: "STO-M2-SATA", severity: "error", title: "No M.2 slot takes SATA drives", message: `The ${name(d)} is an M.2 SATA drive, and no free slot on this board supports SATA mode.`, why: "The drive won't be detected.", howTo: "Use an NVMe M.2 drive instead.", parts: ["storage", "motherboard"], fix: ["storage", "motherboard"] }
          : { code: "STO-M2-SIZE", severity: "error", title: "Drive is too long for the M.2 slots", message: `The ${name(d)} is ${d.specs.form_factor}; the free slots take ${usable.filter((s) => !taken.has(s.name)).map((s) => s.sizes).join(", ") || "nothing"}.`, why: "There's no screw point that far out.", howTo: "Pick an M.2 2280 drive.", parts: ["storage", "motherboard"], fix: ["storage"] },
          [[mb, "specs.m2_slots"]]);
      }
    }
  }
  // Step 2: SATA drives on the ports left
  const disabledSata = new Set<number>();
  for (const { rule } of fired) if (rule.affects.startsWith("SATA") && rule.effect === "disabled") for (const x of rule.affects.split(",")) disabledSata.add(+x.replace(/\D/g, ""));
  if (ms.sata_ports != null) {
    const usablePorts = ms.sata_ports - [...disabledSata].filter((n) => n <= ms.sata_ports!).length;
    if (sataNeeded > usablePorts) {
      out.add({
        code: "STO-SATA-PORTS", severity: "error", title: "Not enough SATA ports",
        message: `${sataNeeded} SATA drive${sataNeeded > 1 ? "s" : ""}, but only ${usablePorts} usable SATA port${usablePorts === 1 ? "" : "s"}${disabledSata.size ? ` (${disabledSata.size} switched off by an M.2 drive)` : ""}.`,
        why: "Each SATA drive needs its own port.", howTo: "Use an M.2 drive instead of a SATA one, or a board with more SATA ports.",
        parts: ["storage", "motherboard"], fix: ["storage", "motherboard"],
      }, [[mb, "specs.sata_ports"]]);
    }
    for (const d of sataBayDrives) drivesOut.push({ driveId: d.id, slot: "SATA" });
  }
  // Steps 3 and 5: tell the user what the chosen slots switch off
  const seen = new Set<string>();
  for (const { rule } of fired) {
    const key = `${rule.when_used}>${rule.affects}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const deps: Dep[] = [[mb, "specs.lane_sharing_rules"]];
    if (rule.affects === primary && /x\d/.test(rule.effect) && rb.gpu) {
      out.add({
        code: "LANE-GPU-X8", severity: "info", title: `Graphics slot runs at ${rule.effect}`,
        message: `A drive in ${rule.when_used} shares lanes with the main graphics slot (${primary}), so it runs at ${rule.effect}.`,
        why: "The board splits the CPU's lanes between them.", howTo: "The performance hit is usually small on PCIe 5.0. Move the drive to another slot to keep x16.",
        parts: ["storage", "motherboard", "gpu"], fix: [],
      }, deps);
    } else if (rule.affects === "USB4_REAR") {
      out.add({
        code: "LANE-USB4", severity: "info", title: "Rear USB4 ports share bandwidth",
        message: `A drive in ${rule.when_used} shares bandwidth with the rear USB 40Gbps ports: both run at half speed (or the BIOS can give the drive full speed and switch the ports off).`,
        why: "They share the same PCIe lanes.", howTo: "Use another M.2 slot if you need full USB4 speed.",
        parts: ["storage", "motherboard"], fix: [],
      }, deps);
    } else {
      const what = rule.affects.startsWith("SATA") ? `SATA ports ${rule.affects.replace(/SATA_/g, "").replace(",", " and ")}` : `slot ${rule.affects}`;
      out.add({
        code: "LANE-OTHER", severity: "info", title: `${rule.when_used} ${rule.effect === "disabled" ? "switches off" : "slows down"} ${what}`,
        message: `With a drive in ${rule.when_used}, ${what} ${rule.effect === "disabled" ? "is disabled" : rule.effect === "half_bandwidth" ? "runs at half bandwidth" : `runs at ${rule.effect}`}.`,
        why: "The board shares lanes between them.", howTo: "Only matters if you plan to use that slot or port.",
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
    const plugs = g.pcie_8pin_needed + g.pcie_6pin_needed || (usesAdapter ? g.adapter_8pin_count ?? Math.ceil((g.connector_16pin_watts ?? g.board_power_w) / 150) : 0);
    if (g.connector_16pin_needed) {
      out.add({
        code: "PWR-GPU-16PIN-SEAT", severity: "info", title: "Seat the 16-pin plug fully",
        message: "Push the 16-pin plug in all the way until it clicks, with no gap.", why: "A half-seated 16-pin plug can overheat.",
        howTo: "Check it again after cable management.", parts: ["gpu"], fix: [],
      });
    }
    if (g.board_power_w > 225 && plugs >= 2) {
      out.add({
        code: "PWR-GPU-PIGTAIL", severity: "info", title: "Use separate cables for each 8-pin plug",
        message: `This card draws ${g.board_power_w} W. Use a separate PSU cable for each 8-pin plug${usesAdapter ? " on the adapter" : ""}; don't use both ends of one daisy-chained cable.`,
        why: "Seasonic recommends separate PCIe cables for cards above 225 W.", howTo: "Run one cable per plug.", parts: ["gpu", "psu"], fix: [],
      });
    }
    if (psu) {
      const p = psu.specs;
      const cables = p.pcie_8pin_cables ?? p.pcie_8pin_count;
      const needed8 = g.pcie_8pin_needed + g.pcie_6pin_needed;
      if (needed8 > 0) {
        if (cables == null) {
          out.add({ code: "UNKNOWN", severity: "info", title: "Can't check the PSU's PCIe cables", message: "We don't have this power supply's 8-pin PCIe count on file.", why: "The card needs " + needed8 + " PCIe plugs.", howTo: "Check the PSU's cable list.", parts: ["psu", "gpu"], fix: ["psu"] });
        } else if (cables < needed8) {
          out.add({
            code: "PWR-GPU-8PIN", severity: "error", title: "Not enough PCIe power cables",
            message: `The card needs ${needed8} PCIe plug${needed8 > 1 ? "s" : ""} (${g.power_connectors.join(", ")}); the PSU has ${cables}.`,
            why: "Without every plug connected, the card won't start.", howTo: `Pick a power supply with at least ${needed8} PCIe 8-pin cables.`,
            parts: ["psu", "gpu"], fix: ["psu"],
          }, [[psu, "specs.pcie_8pin_count"], [gpu, "specs.power_connectors"]]);
        }
      }
      if (g.connector_16pin_needed) {
        const need = g.connector_16pin_watts;
        if ((p.connector_12v2x6_count ?? 0) >= 1) {
          if (need && p.connector_16pin_watts != null && p.connector_16pin_watts < need) {
            out.add({
              code: "PWR-GPU-16PIN", severity: "error", title: "The PSU's 16-pin cable is rated too low",
              message: `The card needs a ${need} W 16-pin cable; this PSU's is rated ${p.connector_16pin_watts} W.`,
              why: "The card limits itself or won't start on a lower-rated cable.", howTo: "Pick a PSU with a 600 W 12V-2x6 cable.",
              parts: ["psu", "gpu"], fix: ["psu"],
            }, [[psu, "specs.connector_16pin_watts"]]);
          }
        } else {
          const adapterPlugs = g.adapter_8pin_count ?? Math.ceil((need ?? g.board_power_w) / 150);
          const deps: Dep[] = [[psu, "specs.connector_12v2x6_count"], [psu, "specs.pcie_8pin_count"], [gpu, "specs.connector_16pin_watts"]];
          if (cables != null && cables >= adapterPlugs) {
            out.add({
              code: "PWR-GPU-16PIN", severity: "warning", title: "Use the 16-pin adapter from the box",
              message: `The card has a 16-pin plug and this PSU has no native 16-pin cable. Use the adapter in the box with ${adapterPlugs} separate 8-pin cables (the PSU has ${cables}).`,
              why: "It works, but adapters are bulky and must be fully seated.", howTo: "Or pick an ATX 3.1 PSU with a native 12V-2x6 cable.",
              parts: ["psu", "gpu"], fix: ["psu"],
            }, deps);
          } else {
            out.add({
              code: "PWR-GPU-16PIN", severity: "error", title: "PSU can't power this card's 16-pin plug",
              message: `No native 16-pin cable, and ${cables ?? "an unknown number of"} 8-pin cables where the adapter needs ${adapterPlugs}.`,
              why: "The card won't get enough power to start.", howTo: "Pick a power supply with a native 12V-2x6 cable.",
              parts: ["psu", "gpu"], fix: ["psu"],
            }, deps);
          }
        }
      }
      if (g.board_power_w >= 300 && !isAtx3(psu)) {
        out.add({
          code: "PSU-ATX3-RECOMMEND", severity: "info", title: "An ATX 3.x PSU is recommended",
          message: "For a card this power-hungry, an ATX 3.x PSU with a native 12V-2x6 cable is recommended. NVIDIA recommends PCIe CEM 5.1 power supplies.",
          why: "ATX 3.x units are built for the short power spikes modern cards create.", howTo: "Pick an ATX 3.1 power supply.",
          parts: ["psu", "gpu"], fix: ["psu"],
        }, [[psu, "specs.atx_version"]]);
      }
    }
  }
  if (psu && power.loadW > 0) {
    const w = psu.specs.wattage_w;
    // The CPU figure is an estimate for most AMD chips (unverified). It only makes the check "unconfirmed" when
    // it decides the outcome: if the graphics card plus the rest already exceed the PSU, the CPU doesn't matter.
    const cpuDecides = w >= power.gpuW + power.restW;
    const deps: Dep[] = [...(cpuDecides ? ([[rb.cpu, "specs.max_power_w"]] as Dep[]) : []), [gpu, "specs.board_power_w"]];
    const breakdown = power.breakdown.map((l) => `${l.label} ${l.watts} W`).join(" + ");
    if (w < power.loadW) {
      out.add({
        code: "PSU-WATT-ERROR", severity: "error", title: "Power supply is too weak",
        message: `Estimated load ~${power.loadW} W (${breakdown}), but the PSU is ${w} W.`,
        why: "The PC can shut down under load or not start.", howTo: `Pick at least a ${power.recommendedW} W power supply.`,
        parts: ["psu", "gpu", "cpu"], fix: ["psu"],
      }, deps);
    } else {
      const gpuRec = gpu?.specs.recommended_psu_w;
      if (gpuRec && w < gpuRec) {
        out.add({
          code: "PSU-WATT-GPU-REC", severity: "warning", title: "Below the card maker's PSU size",
          message: `${gpu ? name(gpu) : "The card"}'s maker recommends a ${gpuRec} W power supply; this one is ${w} W.`,
          why: "Makers size this for power spikes and a typical system.", howTo: `Pick a ${Math.max(gpuRec, power.recommendedW)} W power supply.`,
          parts: ["psu", "gpu"], fix: ["psu"],
        }, [[gpu, "specs.recommended_psu_w"]]);
      } else if (w < power.recommendedW) {
        out.add({
          code: "PSU-WATT-LOW", severity: "warning", title: "Not much power headroom",
          message: `Estimated load ~${power.loadW} W × ${power.factor} headroom = ${power.recommendedW} W recommended; this PSU is ${w} W.`,
          why: "Graphics cards spike above their rating, and PSUs run best well below their limit.", howTo: `Pick a ${power.recommendedW} W power supply.`,
          parts: ["psu"], fix: ["psu"],
        }, deps);
      }
      if (w > 2.5 * power.loadW) {
        out.add({
          code: "PSU-WATT-HIGH", severity: "info", title: "Much bigger power supply than needed",
          message: `${w} W for a ~${power.loadW} W load. Fine, but it costs more and runs at low load.`,
          why: "You pay for watts you won't use.", howTo: `A ${power.recommendedW} W unit is enough.`,
          parts: ["psu"], fix: ["psu"],
        });
      }
    }
  }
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
        why: "A CPU can't run without a cooler.", howTo: "Add a CPU cooler that lists this socket.",
        parts: ["cpu", "cooler"], fix: ["cooler"],
      }, [[cpu, "specs.cooler_included"]]);
    } else if (ci === true) {
      out.add({
        code: "COOL-STOCK", severity: "info", title: "Uses the boxed cooler",
        message: `The ${name(cpu)} comes with ${cpu.specs.cooler_name ?? "a cooler"}. Fine for normal use; a bigger cooler runs quieter.`,
        why: "Boxed coolers are basic.", howTo: "Optional: add a tower cooler.", parts: ["cooler"], fix: [],
      });
    } else {
      out.add({
        code: "COOL-STOCK", severity: "warning", title: "Cooler in the box: not stated",
        message: `The maker's page doesn't say whether the ${name(cpu)} comes with a cooler. Most unlocked and high-end CPUs don't.`,
        why: "Without a cooler the CPU can't run.", howTo: "Add a CPU cooler to be safe.",
        parts: ["cpu", "cooler"], fix: ["cooler"], unconfirmed: true,
      });
    }
  }
  if (!cooler) return;
  const k = cooler.specs;
  if (cpu) {
    const sock = cpu.specs.socket;
    if (!k.supported_sockets.includes(sock)) {
      const am = sock === "AM5" && k.supported_sockets.includes("AM4");
      const lga = sock === "LGA1851" && k.supported_sockets.includes("LGA1700");
      if (am || lga) {
        out.add({
          code: "COOL-SOCKET", severity: "warning", title: "Check the cooler supports " + sock,
          message: am ? "AM5 uses AM4 cooler mounting, but this cooler doesn't list AM5. Check the maker confirms AM5." : "LGA1851 uses the same mounting as LGA1700 for most coolers, but this one doesn't list LGA1851. Check the maker's list.",
          why: "The mounting kit must fit the socket.", howTo: `Pick a cooler that lists ${sock}.`,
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
    if (k.tdp_rating_w != null && k.tdp_rating_w < cpuW) {
      out.add({
        code: "COOL-TDP", severity: "info", title: "Cooler may struggle at full boost",
        message: `The cooler is rated ${k.tdp_rating_w} W; the CPU can draw ~${cpuW} W. Cooler ratings aren't standardised, so treat this as a rough guide.`,
        why: "An undersized cooler runs loud and the CPU boosts less.", howTo: "Pick a bigger cooler for sustained heavy work.",
        parts: ["cooler", "cpu"], fix: ["cooler"],
      });
    }
    if (k.low_profile && cpuW > 150) {
      out.add({
        code: "ITX-COOLER-POWER", severity: "warning", title: "Low-profile cooler on a high-power CPU",
        message: `A low-profile cooler on a CPU that can draw ~${cpuW} W will run hot and loud.`,
        why: "Small coolers can't move that much heat.", howTo: "Pick a lower-power CPU or a bigger cooler if the case allows.",
        parts: ["cooler", "cpu"], fix: ["cooler", "cpu"],
      });
    }
  }
  if (k.type === "air") {
    if (pc && k.height_mm != null && pc.specs.max_cooler_height_mm != null) {
      const spare = pc.specs.max_cooler_height_mm - k.height_mm;
      clear.push({ id: "cooler-height", label: "Cooler height", value: k.height_mm, limit: pc.specs.max_cooler_height_mm, unit: "mm", spare });
      const deps: Dep[] = [[cooler, "specs.height_mm"], [pc, "specs.max_cooler_height_mm"]];
      if (spare < 0) {
        out.add({
          code: "COOL-HEIGHT", severity: "error", title: "Cooler is too tall for the case",
          message: `Cooler ${mm(k.height_mm)} / case max ${mm(pc.specs.max_cooler_height_mm)}: too tall by ${mm(-spare)}.`,
          why: "The side panel won't close.", howTo: `Pick a cooler under ${mm(pc.specs.max_cooler_height_mm)}, or a wider case.`,
          parts: ["cooler", "case"], fix: ["cooler", "case"],
        }, deps);
      } else if (spare <= COOLER_TIGHT_MM) {
        out.add({
          code: "COOL-HEIGHT", severity: "warning", title: "Cooler fits, but only just",
          message: `Cooler ${mm(k.height_mm)} / case max ${mm(pc.specs.max_cooler_height_mm)} = ${mm(spare)} spare.`,
          why: "Very tight: the panel may press on the fan.", howTo: "A slightly shorter cooler is safer.",
          parts: ["cooler", "case"], fix: ["cooler"],
        }, deps);
      }
    } else if (pc && k.height_mm == null) {
      out.add({ code: "UNKNOWN", severity: "info", title: "Can't check cooler height", message: "The cooler's height isn't on file, so we can't check it fits the case.", why: "Tall coolers can stop the side panel closing.", howTo: "Check the cooler's height against the case's limit.", parts: ["cooler", "case"], fix: [] });
    }
    const ram = rb.ram?.part;
    if (ram && k.ram_clearance_mm != null && ram.specs.height_mm != null) {
      const spare = k.ram_clearance_mm - ram.specs.height_mm;
      clear.push({ id: "ram-cooler", label: "RAM under the cooler", value: ram.specs.height_mm, limit: k.ram_clearance_mm, unit: "mm", spare });
      if (spare < 0) {
        out.add({
          code: "COOL-RAM", severity: "warning", title: "RAM is taller than the cooler's clearance",
          message: `RAM ${mm(ram.specs.height_mm)} / cooler clearance ${mm(k.ram_clearance_mm)}: ${mm(-spare)} too tall. You may need to raise the front fan, which adds to the cooler's height.`,
          why: "The fan or fins sit over the RAM slots.", howTo: "Pick lower-profile RAM or a cooler with more clearance.",
          parts: ["ram", "cooler"], fix: ["ram", "cooler"],
        }, [[ram, "specs.height_mm"], [cooler, "specs.ram_clearance_mm"]]);
      }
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
    radiator = { mount, options: opts };
    if (!opts.length) {
      out.add({
        code: "AIO-FIT", severity: "error", title: "No room for this radiator",
        message: `The case has no mount for a ${r} mm radiator (it takes ${describeRads(pc) || "none listed"}).`,
        why: "The radiator has to be screwed to a fan mount of its size.", howTo: "Pick an AIO with a smaller radiator, an air cooler, or a case that takes it.",
        parts: ["cooler", "case"], fix: ["cooler", "case"],
      }, [[pc, "specs.radiator_support"], [cooler, "specs.radiator_mm"]]);
    } else {
      out.add({
        code: "AIO-POSITION", severity: "info", title: `Radiator goes at the ${mount}`,
        message: `Fits at: ${opts.join(", ")}.${mount === "top" ? " Top mount is usually best." : ""}`,
        why: "The radiator needs a mount of its size.", howTo: "We placed it in the best spot in 3D.", parts: ["cooler", "case"], fix: [],
      });
      if (mount === "front" || mount === "bottom") {
        out.add({
          code: "AIO-PUMP-HIGH", severity: "info", title: mount === "front" ? "Front radiator: tubes at the bottom" : "Bottom radiator: least recommended",
          message: mount === "front" ? "Mount it with the tubes at the bottom, and don't make the pump the highest point of the loop." : "Keep the radiator's end tank higher than the pump if you can.",
          why: "Air collects at the highest point; if that's the pump, it gets noisy.", howTo: "Follow the orientation above.", parts: ["cooler"], fix: [],
        });
      }
      frontRad = mount === "front";
      const t = pc.specs.radiator_max_thickness_mm?.[mount!];
      const radT = cooler.specs.radiator_thickness_mm;
      if (t != null && radT != null && radT + RAD_FAN_MM > t) {
        out.add({
          code: "AIO-THICKNESS", severity: "warning", title: "Radiator and fans may be too thick",
          message: `Radiator ${mm(radT)} + fans ${RAD_FAN_MM} mm = ${mm(radT + RAD_FAN_MM)}; the case allows ${mm(t)} at the ${mount}.`,
          why: "It can clash with the board's heatsinks or the RAM.", howTo: "Pick a thinner radiator or another position.",
          parts: ["cooler", "case"], fix: ["cooler"],
        });
      }
    }
  }
  if (!pc) return radiator;
  const cs = pc.specs;
  if (mb && !cs.motherboard_support.includes(mb.specs.form_factor)) {
    out.add({
      code: "CASE-MB", severity: "error", title: "Motherboard doesn't fit this case",
      message: `${mb.specs.form_factor} board; the case takes ${cs.motherboard_support.join(", ")}.`,
      why: "The screw holes and the size don't match.", howTo: `Pick a ${cs.motherboard_support.join(" or ")} board, or a bigger case.`,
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
      if (spare < 0 && estimatedFront && len <= (cs.max_gpu_length_mm ?? 0)) {
        out.add({
          code: "AIO-GPU-LENGTH", severity: "warning", title: "Front radiator may hit the graphics card",
          message: `Card ${mm(len)}; case max ${mm(cs.max_gpu_length_mm!)}, about ${mm(limit)} with a front radiator and fans: ${mm(-spare)} short.`,
          why: "A front radiator takes space from the graphics card.", howTo: "Check the case's front-radiator GPU limit, or pick a shorter card.",
          parts: ["gpu", "cooler", "case"], fix: ["gpu", "cooler"],
        });
      } else if (spare < 0) {
        out.add({
          code: frontRad ? "AIO-GPU-LENGTH" : "CASE-GPU-LEN", severity: "error", title: "Graphics card is too long for the case",
          message: `GPU ${mm(len)} / case max ${mm(limit)}${note ? ` (${note})` : ""}: too long by ${mm(-spare)}.`,
          why: "The card won't fit between the slot and the front of the case.", howTo: `Pick a card under ${mm(limit)}, or a bigger case.`,
          parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, deps);
      } else if (spare < GPU_TIGHT_MM) {
        out.add({
          code: "CASE-GPU-LEN", severity: "warning", title: "Graphics card fits, but it's tight",
          message: `GPU ${mm(len)} / case max ${mm(limit)} = ${mm(spare)} spare. The power cable may need room.`,
          why: "Tight fits make cabling and airflow harder.", howTo: "A shorter card or roomier case is easier to build.",
          parts: ["gpu", "case"], fix: ["gpu"],
        }, deps);
      }
    } else if (len == null) {
      out.add({ code: "UNKNOWN", severity: "info", title: "Can't check the graphics card's length", message: "This card's length isn't on file.", why: "Long cards don't fit small cases.", howTo: "Check the card's length against the case's limit.", parts: ["gpu", "case"], fix: [] });
    }
    const slots = gpu.specs.slot_thickness;
    if (slots != null && cs.expansion_slots != null) {
      const need = Math.ceil(slots - 1e-6);
      clear.push({ id: "gpu-slots", label: "Graphics card slots", value: need, limit: cs.expansion_slots, unit: "slots", spare: cs.expansion_slots - need });
      if (need > cs.expansion_slots) {
        out.add({
          code: "CASE-GPU-SLOTS", severity: "error", title: "Graphics card is too thick for the case",
          message: `The card takes ${slots} slots (${need}); the case has ${cs.expansion_slots} expansion slot${cs.expansion_slots === 1 ? "" : "s"}.`,
          why: "The card's cooler won't fit.", howTo: `Pick a card of ${cs.expansion_slots} slots or less.`,
          parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, [[gpu, "specs.slot_thickness"], [pc, "specs.expansion_slots"]]);
      }
    }
    const th = gpu.dimensions.thickness_mm;
    if (th != null && cs.max_gpu_thickness_mm != null) {
      const spare = cs.max_gpu_thickness_mm - th;
      clear.push({ id: "gpu-thickness", label: "Graphics card thickness", value: th, limit: cs.max_gpu_thickness_mm, unit: "mm", spare });
      if (spare < 0) {
        out.add({
          code: "CASE-GPU-SLOTS", severity: "error", title: "Graphics card is too thick for the case",
          message: `Card ${mm(th)} thick / case max ${mm(cs.max_gpu_thickness_mm)}: ${mm(-spare)} too thick.`,
          why: "The card's cooler won't fit.", howTo: "Pick a slimmer card.", parts: ["gpu", "case"], fix: ["gpu", "case"],
        }, [[gpu, "dimensions.thickness_mm"]]);
      }
    }
    const wd = gpu.dimensions.width_mm;
    if (wd != null && cs.max_gpu_width_mm != null) {
      const spare = cs.max_gpu_width_mm - wd;
      clear.push({ id: "gpu-width", label: "Graphics card height", value: wd, limit: cs.max_gpu_width_mm, unit: "mm", spare });
      if (spare < 0) {
        out.add({
          code: "CASE-GPU-WIDTH", severity: "warning", title: "Graphics card is too tall for the case",
          message: `Card ${mm(wd)} off the slot / case max ${mm(cs.max_gpu_width_mm)}: ${mm(-spare)} too tall.`,
          why: "The power plug or side panel will hit it.", howTo: "Pick a lower-profile card.", parts: ["gpu", "case"], fix: ["gpu"],
        }, [[gpu, "dimensions.width_mm"]]);
      }
    }
  }
  if (psu) {
    const ff = psu.specs.form_factor;
    const ok = cs.psu_form_factor ?? [];
    if (ok.length && !ok.includes(ff)) {
      const small = ff === "SFX" || ff === "SFX-L";
      if (small && ok.includes("ATX")) {
        out.add({
          code: "CASE-PSU-FF", severity: "warning", title: "Needs an SFX-to-ATX bracket",
          message: `An ${ff} power supply in a case built for ATX units needs an adapter bracket (often in the PSU's box).`,
          why: "The screw holes are in different places.", howTo: "Check the PSU includes a bracket, or buy one.",
          parts: ["psu", "case"], fix: ["psu"],
        });
      } else {
        out.add({
          code: "CASE-PSU-FF", severity: "error", title: "Power supply doesn't fit this case",
          message: `The case takes ${ok.join(" or ")} power supplies; this one is ${ff}.`,
          why: "It's physically too big for the PSU bay.", howTo: `Pick an ${ok.join(" or ")} power supply.`,
          parts: ["psu", "case"], fix: ["psu", "case"],
        }, [[pc, "specs.psu_form_factor"], [psu, "specs.form_factor"]]);
      }
    }
    const depth = psu.dimensions.depth_mm;
    if (depth != null && cs.max_psu_length_mm != null) {
      const spare = cs.max_psu_length_mm - depth;
      clear.push({ id: "psu-length", label: "Power supply length", value: depth, limit: cs.max_psu_length_mm, unit: "mm", spare });
      const deps: Dep[] = [[psu, "dimensions.depth_mm"], [pc, "specs.max_psu_length_mm"]];
      if (spare < 0) {
        out.add({
          code: "CASE-PSU-LEN", severity: "error", title: "Power supply is too long for the case",
          message: `PSU ${mm(depth)} / case max ${mm(cs.max_psu_length_mm)}: too long by ${mm(-spare)}.`,
          why: "It won't fit in the PSU bay.", howTo: `Pick a PSU under ${mm(cs.max_psu_length_mm)}.`,
          parts: ["psu", "case"], fix: ["psu", "case"],
        }, deps);
      } else if (spare < PSU_TIGHT_MM) {
        out.add({
          code: "CASE-PSU-LEN", severity: "warning", title: "Little room for PSU cables",
          message: `PSU ${mm(depth)} / case max ${mm(cs.max_psu_length_mm)} = ${mm(spare)} spare for cables.`,
          why: "Cables need room to bend out of the PSU.", howTo: "A shorter (or fully modular) PSU is easier.",
          parts: ["psu", "case"], fix: ["psu"],
        }, deps);
      }
    }
    if ((cs.type === "SFF" || cs.type === "Mini-ITX") && psu.specs.modular === "none") {
      out.add({
        code: "ITX-CABLES", severity: "info", title: "Non-modular PSU in a small case",
        message: "Non-modular cables are hard to fit in small cases.", why: "Unused cables have nowhere to go.",
        howTo: "A fully modular PSU is easier.", parts: ["psu", "case"], fix: ["psu"],
      });
    }
  }
  // CASE-FANS: case fans + radiator fans vs fan positions
  if (cs.fan_mounts != null) {
    const caseFans = rb.fan ? rb.fan.part.specs.pack_count * rb.fan.qty : 0;
    const radFans = cooler?.specs.type === "aio" && cooler.specs.radiator_mm ? Math.round(cooler.specs.radiator_mm / (cooler.specs.fan_size_mm ?? 120)) : 0;
    if (caseFans + radFans > cs.fan_mounts) {
      out.add({
        code: "CASE-FANS", severity: "warning", title: "More fans than fan positions",
        message: `${caseFans} case fan${caseFans === 1 ? "" : "s"}${radFans ? ` + ${radFans} on the radiator` : ""}; the case has ${cs.fan_mounts} fan positions.`,
        why: "The extra fans have nowhere to go.", howTo: "Use fewer fans (the case may already include some).",
        parts: ["fan", "case"], fix: ["fan"],
      }, [[pc, "specs.fan_mounts"]]);
    }
  }
  // CASE-DRIVES
  const bays = cs.drive_bays;
  if (bays) {
    for (const size of ["3.5", "2.5"] as const) {
      const n = rb.storage.filter((d) => driveBay(d) === size).length;
      const have = bays[size];
      if (n && have != null && n > have) {
        out.add({
          code: "CASE-DRIVES", severity: "error", title: `Not enough ${size}" drive bays`,
          message: `${n} ${size}" drive${n > 1 ? "s" : ""}; the case has ${have} ${size}" bay${have === 1 ? "" : "s"}.`,
          why: "Each drive needs a bay or mount.", howTo: "Use M.2 drives instead, or a case with more bays.",
          parts: ["storage", "case"], fix: ["storage", "case"],
        }, [[pc, "specs.drive_bays"]]);
      }
    }
  }
  if (mb && cs.front_usb_c === true && mb.specs.usb_c_front_header === false) {
    out.add({
      code: "CASE-USBC", severity: "info", title: "Front USB-C port won't work",
      message: "The case's front USB-C port needs a USB-C front header, and this board has none.",
      why: "The port connects to the board through that header.", howTo: "Fine if you don't need it; otherwise pick a board with a USB-C header.",
      parts: ["case", "motherboard"], fix: ["motherboard"],
    });
  }
  return radiator;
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
        code: "IGPU-NEEDED", severity: "error", title: "No display output",
        message: `The ${name(cpu)} has no built-in graphics, and there's no graphics card.`,
        why: "Without either, the screen stays black.", howTo: "Add a graphics card, or pick a CPU with integrated graphics.",
        parts: ["cpu", "gpu"], fix: ["gpu", "cpu"],
      }, [[cpu, "specs.integrated_graphics"]]);
    } else if (mb && boardOutputs(mb) === "none") {
      out.add({
        code: "IGPU-BOARD-OUTPUT", severity: "warning", title: "Board has no display outputs",
        message: "The CPU has graphics, but this board has no HDMI or DisplayPort on the back.",
        why: "There's nowhere to plug in the monitor.", howTo: "Add a graphics card, or pick a board with video outputs.",
        parts: ["motherboard", "gpu"], fix: ["gpu", "motherboard"],
      });
    } else if (mb && boardOutputs(mb) === "unknown") {
      // most boards with an iGPU-capable socket have HDMI/DP, but the maker's page wasn't read for it yet: a
      // warning, never an error (a missing fact isn't a fault)
      out.add({
        code: "IGPU-BOARD-OUTPUT", severity: "warning", title: "Display outputs unconfirmed",
        message: `The CPU has graphics and there's no graphics card, but we haven't confirmed that the ${name(mb)} has HDMI or DisplayPort on the back.`,
        why: "Without a video output on the board, the CPU's graphics can't reach a monitor.",
        howTo: "Check the board's back panel on the maker's page, or add a graphics card.",
        parts: ["motherboard", "gpu"], fix: ["gpu", "motherboard"], unconfirmed: true,
      });
    }
  }
  if (mb) {
    if (opts.wantWifi && !mb.specs.wifi) {
      out.add({
        code: "WIFI", severity: "info", title: "Board has no Wi-Fi",
        message: "You said you need Wi-Fi, and this board has none built in.", why: "Without it you need a network cable.",
        howTo: "Add a PCIe or USB Wi-Fi adapter, or pick a board with Wi-Fi.", parts: ["motherboard"], fix: ["motherboard"],
      }, [[mb, "specs.wifi"]]);
    }
    out.add({
      code: "OS-TPM", severity: "info", title: "Windows 11: turn on TPM if needed",
      message: "Windows 11 needs TPM 2.0 and Secure Boot. All AM4, AM5, LGA1700 and LGA1851 boards have firmware TPM (AMD fTPM / Intel PTT), which may need turning on in the BIOS.",
      why: "Windows 11 setup checks for it.", howTo: "If setup complains, enable fTPM/PTT in the BIOS.", parts: ["motherboard"], fix: [],
    });
    if (gpu) {
      const gGen = pcieGen(gpu.specs.pcie_interface);
      const sGen = mb.specs.pcie_x16_slots?.[0]?.pcie_gen ?? null;
      if (gGen && sGen && gGen > sGen) {
        out.add({
          code: "GPU-PCIE-GEN", severity: "info", title: `Card runs at PCIe ${sGen}.0`,
          message: `The card is PCIe ${gGen}.0 and the board's graphics slot is PCIe ${sGen}.0. It works, with a small difference at most.`,
          why: "PCIe is backward compatible.", howTo: "Nothing to do.", parts: ["gpu", "motherboard"], fix: [],
        });
      }
    }
    if (mb.specs.form_factor === "Mini-ITX" && cpu && cpuPower(cpu).w >= 200) {
      out.add({
        code: "ITX-THERMALS", severity: "info", title: "Small board, high-power CPU",
        message: "Small boards have smaller VRMs. Expect higher temperatures at full power.", why: "The power circuitry has less cooling.",
        howTo: "Good case airflow helps.", parts: ["motherboard", "cpu"], fix: [],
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
      why: "Balanced parts give the best value.", howTo: "A stronger CPU, or save on the card.", parts: ["cpu", "gpu"], fix: [],
    });
  } else if (c - g >= PAIRING_GAP) {
    out.add({
      code: "PAIRING", severity: "info", title: "Rough guide: the card is the weaker part",
      message: "The CPU is in a much higher class than the graphics card. For gaming, a stronger card usually helps more. A rough guide, not a benchmark.",
      why: "Balanced parts give the best value.", howTo: "Move budget from the CPU to the card.", parts: ["cpu", "gpu"], fix: [],
    });
  }
}

// ---------------------------------------------------------------------------------------------- public
export function checkBuild(rb: ResolvedBuild, opts: EvalOptions = {}): { issues: Issue[]; clearances: Clearance[]; drives: DriveSlot[]; radiator: Evaluation["radiator"]; power: PowerEstimate } {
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
  return { ...r, status, errorCount, warningCount };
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
  /** Errors left after the swap (0 = this swap fixes everything). */
  errorsAfter: number;
  priceUsd: number | null;
}

/**
 * One-click fixes for an issue: parts from the issue's fix categories that make the issue go away
 * without adding new errors. Cheapest first (unpriced last). `avoid` moves a category to the back
 * (e.g. swap the board, not the CPU the user just picked).
 */
/** True when `to` is a hard drive and `from` isn't: a fix must never trade an SSD for something many times slower. */
export function slowerDrive(from: Part | null, to: Part): boolean {
  const hdd = (p: Part) => (p as Part<"storage">).specs.type === "HDD";
  return !!from && from.category === "storage" && to.category === "storage" && hdd(to) && !hdd(from);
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

export function suggestFixes(build: Build, issue: Issue, cat: Catalog, opts: { limit?: number; avoid?: Category | null; pricedOnly?: boolean } = {}): FixSuggestion[] {
  const limit = opts.limit ?? 4;
  const before = evaluate(build, cat);
  const cats = issue.fix.slice().sort((a, b) => (a === opts.avoid ? 1 : 0) - (b === opts.avoid ? 1 : 0));
  const out: FixSuggestion[] = [];
  for (const c of cats) {
    const found: FixSuggestion[] = [];
    for (const p of cat.list(c)) {
      // the builder only suggests parts with a current price unless "Show unpriced parts" is on
      // out-of-stock and discontinued parts are never offered as a fix (DECISIONS 42, 57), whatever the switch says
      if (p.in_stock === false || p.discontinued) continue;
      if (opts.pricedOnly && shownPrice(p) === null) continue;
      const slot = c === "storage" ? Math.max(0, build.storage.length - 1) : 0;
      if (c === "storage" && slowerDrive(cat.get(build.storage[slot]), p)) continue;
      const next = withPart(build, c, p.id, slot);
      const ev = evaluate(next, cat);
      const stillThere = ev.issues.some((i) => i.code === issue.code && i.severity === issue.severity);
      if (stillThere) continue;
      if (ev.errorCount > Math.max(0, before.errorCount - (issue.severity === "error" ? 1 : 0))) continue;
      found.push({ category: c, partId: p.id, errorsAfter: ev.errorCount, priceUsd: shownPrice(p) });
    }
    found.sort((a, b) => a.errorsAfter - b.errorsAfter || (a.priceUsd ?? Infinity) - (b.priceUsd ?? Infinity));
    out.push(...found.slice(0, limit));
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
