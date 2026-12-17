/**
 * Compatibility engine: pure checks over a resolved build. No DOM, no three.js, no state.
 * Grown from the AR Lens' HoloRigCompatibility (socket / memory / psu / gpuLength + balance note),
 * extended to every rule in PLAN.md. Each issue carries a plain-English sentence, the categories
 * it involves (they glow in 3D) and which categories a "Fix it" may swap.
 *
 * Unknown data never passes or fails silently: it gives an "info" note saying what couldn't be checked.
 */
import type { Catalog, ResolvedBuild } from "./catalog";
import { resolve, partName } from "./catalog";
import type { Build, CaseSpecs, Category } from "./types";
import { copyBuild } from "./types";
import { estimatePower, HARD_MIN_FACTOR, PowerEstimate } from "./power";

export type Severity = "error" | "warning" | "info";

export type IssueCode =
  | "socket"
  | "chipset"
  | "bios"
  | "ram-type"
  | "ram-cpu"
  | "ram-slots"
  | "ram-capacity"
  | "ram-speed"
  | "m2-slots"
  | "sata-ports"
  | "lane-sharing"
  | "gpu-slots"
  | "cooler-tdp"
  | "psu-form"
  | "fan-mounts"
  | "form-factor"
  | "gpu-length"
  | "cooler-height"
  | "cooler-socket"
  | "radiator"
  | "psu-wattage"
  | "psu-headroom"
  | "psu-connector"
  | "no-gpu"
  | "no-cooler"
  | "missing"
  | "unknown"
  | "bottleneck";

export interface Issue {
  code: IssueCode;
  severity: Severity;
  /** Short headline, e.g. "Wrong CPU socket". */
  title: string;
  /** One or two plain sentences a beginner understands. */
  message: string;
  /** Categories involved: these glow in 3D (red for errors, amber for warnings). */
  parts: Category[];
  /** Categories a "Fix it" may swap, most useful first. Empty = no automatic fix. */
  fix: Category[];
}

export type BuildStatus = "ok" | "warning" | "error" | "incomplete";

export interface Evaluation {
  issues: Issue[];
  power: PowerEstimate;
  status: BuildStatus;
  errorCount: number;
  warningCount: number;
}

/** Spare room (mm) below which a fit counts as tight. */
export const GPU_TIGHT_MM = 10;
export const COOLER_TIGHT_MM = 5;
/** One expansion slot is 20.32 mm (0.8 in). */
export const SLOT_MM = 20.32;
/** CPU and GPU tiers this far apart (or more) get the rough bottleneck note (Lens BALANCE_TIER_GAP). */
export const BALANCE_TIER_GAP = 2;

const REQUIRED: { cat: Category; label: string }[] = [
  { cat: "cpu", label: "a CPU" },
  { cat: "motherboard", label: "a motherboard" },
  { cat: "ram", label: "memory (RAM)" },
  { cat: "storage", label: "a storage drive" },
  { cat: "psu", label: "a power supply" },
  { cat: "case", label: "a case" },
];

/**
 * Where a radiator of `r` mm goes in a case: the top if it fits there (best for a tidy build and the 3D view),
 * otherwise the front. Falls back to the single "largest radiator" figure when positions aren't on file.
 */
export type RadiatorMount = "top" | "front" | "side" | "bottom" | "any";

export function radiatorFit(c: CaseSpecs, r: number | null): { max: number | null; mount: RadiatorMount | null } {
  const pos: [Exclude<RadiatorMount, "any">, number | null][] = [
    ["top", c.radiator_top_mm ?? null], ["front", c.radiator_front_mm ?? null],
    ["side", c.radiator_side_mm ?? null], ["bottom", c.radiator_bottom_mm ?? null],
  ];
  const known = pos.filter(([, v]) => v !== null) as [Exclude<RadiatorMount, "any">, number][];
  if (!known.length) {
    const max = c.max_radiator_mm;
    return { max, mount: max !== null && r !== null && r <= max ? "any" : null };
  }
  // positions on file, plus the overall max as a fallback for positions that aren't
  const partial = known.length < pos.length;
  const max = Math.max(...known.map(([, v]) => v), partial ? c.max_radiator_mm ?? 0 : 0);
  if (r === null) return { max, mount: null };
  for (const [name, v] of known) if (r <= v) return { max, mount: name };
  if (partial && c.max_radiator_mm !== null && r <= c.max_radiator_mm) return { max, mount: "any" };
  return { max, mount: null };
}

function has(b: ResolvedBuild, c: Category): boolean {
  if (c === "storage") return b.storage.length > 0;
  return !!(b as unknown as Record<string, unknown>)[c];
}

export function checkBuild(rb: ResolvedBuild): Issue[] {
  const out: Issue[] = [];
  const add = (i: Issue) => out.push(i);
  const { cpu, cooler, motherboard: mb, ram, gpu, psu, case: pc } = rb;

  // 1 socket
  if (cpu && mb && cpu.specs.socket !== mb.specs.socket) {
    add({
      code: "socket", severity: "error", title: "CPU doesn't fit this motherboard",
      message: `The ${partName(cpu)} uses the ${cpu.specs.socket} socket, but this board has ${mb.specs.socket}. A CPU only fits a board with the same socket.`,
      parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
    });
  }
  // 2 chipset / BIOS (same socket only: a socket mismatch already says it all)
  if (cpu && mb && cpu.specs.socket === mb.specs.socket) {
    const chip = mb.specs.chipset;
    if (cpu.specs.supported_chipsets.length && !cpu.specs.supported_chipsets.includes(chip)) {
      add({
        code: "chipset", severity: "error", title: "Board chipset doesn't support this CPU",
        message: `The ${chip} chipset isn't on the ${partName(cpu)}'s supported list (${cpu.specs.supported_chipsets.join(", ")}).`,
        parts: ["cpu", "motherboard"], fix: ["motherboard", "cpu"],
      });
    } else if (cpu.specs.bios_update_chipsets?.includes(chip)) {
      add({
        code: "bios", severity: "warning", title: "May need a BIOS update",
        message: `${chip} boards came out before this CPU. Most ship with a new enough BIOS now, but check the board's CPU support list, or pick one with USB BIOS Flashback so you can update it without a CPU.`,
        parts: ["motherboard"], fix: [],
      });
    }
  }
  // 3/4 memory type
  if (ram && mb && ram.part.specs.memory_type !== mb.specs.memory_type) {
    add({
      code: "ram-type", severity: "error", title: "RAM type doesn't match the board",
      message: `This memory is ${ram.part.specs.memory_type}, but the board takes ${mb.specs.memory_type}. The slots are keyed differently, so it physically won't go in.`,
      parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
    });
  } else if (ram && cpu && !cpu.specs.memory_types.includes(ram.part.specs.memory_type)) {
    add({
      code: "ram-cpu", severity: "error", title: "CPU doesn't support this RAM type",
      message: `The ${partName(cpu)} works with ${cpu.specs.memory_types.join(" or ")} memory, not ${ram.part.specs.memory_type}.`,
      parts: ["ram", "cpu"], fix: ["ram"],
    });
  }
  // 5/6 sticks and capacity
  if (ram && mb) {
    const sticks = ram.part.specs.modules * ram.qty;
    const gb = ram.part.specs.capacity_gb * ram.qty;
    if (sticks > mb.specs.ram_slots) {
      add({
        code: "ram-slots", severity: "error", title: "Too many RAM sticks",
        message: `You picked ${sticks} sticks, but the board only has ${mb.specs.ram_slots} memory slots.`,
        parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
      });
    } else if (mb.specs.ram_max_gb !== null && gb > mb.specs.ram_max_gb) {
      add({
        code: "ram-capacity", severity: "error", title: "More RAM than the board supports",
        message: `That's ${gb} GB in total; this board supports up to ${mb.specs.ram_max_gb} GB.`,
        parts: ["ram", "motherboard"], fix: ["ram", "motherboard"],
      });
    }
  }
  // 6b RAM speed: above the board's listed max = warning; above the CPU's official speed = EXPO/XMP note
  if (ram && ram.part.specs.speed_mts) {
    const speed = ram.part.specs.speed_mts;
    const type = ram.part.specs.memory_type;
    const boardMax = mb && mb.specs.memory_type === type ? mb.specs.ram_max_mts ?? null : null;
    const cpuMax = cpu?.specs.mem_max_mts?.[type] ?? null;
    if (boardMax !== null && speed > boardMax) {
      add({
        code: "ram-speed", severity: "warning", title: "RAM is faster than the board supports",
        message: `This kit is rated ${speed} MT/s, but the board lists up to ${boardMax} MT/s. It still works, just at a lower speed, so you'd pay for speed you can't use.`,
        parts: ["ram", "motherboard"], fix: ["ram"],
      });
    } else if (cpuMax !== null && speed > cpuMax) {
      add({
        code: "ram-speed", severity: "info", title: `Turn on ${ram.part.specs.profile?.includes("EXPO") && !ram.part.specs.profile.includes("XMP") ? "EXPO" : ram.part.specs.profile === "XMP" ? "XMP" : "EXPO/XMP"} for full RAM speed`,
        message: `The CPU's official memory speed is ${cpuMax} MT/s. This ${speed} MT/s kit runs at its rated speed once you enable its profile in the BIOS (a common, supported memory overclock); otherwise it runs at a safe default.`,
        parts: ["ram"], fix: [],
      });
    }
  }
  // 7 M.2 slots
  if (mb) {
    const m2 = rb.storage.filter((s) => s.specs.form_factor === "m2").length;
    if (m2 > mb.specs.m2_slots) {
      add({
        code: "m2-slots", severity: "error", title: "Not enough M.2 slots",
        message: `You have ${m2} M.2 drives, but the board has ${mb.specs.m2_slots} M.2 slot${mb.specs.m2_slots === 1 ? "" : "s"}. Remove a drive, use a 2.5" SATA SSD, or pick a board with more slots.`,
        parts: ["storage", "motherboard"], fix: ["motherboard"],
      });
    }
  }
  // 7b SATA ports and lane sharing
  if (mb) {
    const m2 = rb.storage.filter((d) => d.specs.form_factor === "m2").length;
    const sata = rb.storage.filter((d) => d.specs.interface === "sata").length;
    const ports = mb.specs.sata_ports ?? null;
    if (ports !== null && sata > ports) {
      add({
        code: "sata-ports", severity: "error", title: "Not enough SATA ports",
        message: ports === 0
          ? `This board has no SATA ports, so the ${sata === 1 ? "SATA drive can't" : "SATA drives can't"} connect. Use an M.2 drive instead.`
          : `You have ${sata} SATA drives, but the board has ${ports} SATA port${ports === 1 ? "" : "s"}.`,
        parts: ["storage", "motherboard"], fix: ["motherboard"],
      });
    } else if (mb.specs.lane_sharing && m2 >= 2 && (sata > 0 || m2 >= mb.specs.m2_slots)) {
      add({
        code: "lane-sharing", severity: "warning", title: "Some drive slots share bandwidth",
        message: `With this many drives, check which slots you use. From the board's specs: ${mb.specs.lane_sharing.replace(/\.?$/, ".")}`,
        parts: ["storage", "motherboard"], fix: [],
      });
    }
  }
  // 8 form factor
  if (mb && pc && !pc.specs.supports_form_factors.includes(mb.specs.form_factor)) {
    add({
      code: "form-factor", severity: "error", title: "Motherboard is too big for the case",
      message: `An ${mb.specs.form_factor} board won't fit: this case takes ${pc.specs.supports_form_factors.join(", ")} boards.`,
      parts: ["motherboard", "case"], fix: ["case", "motherboard"],
    });
  }
  // 9 GPU length
  if (gpu && pc) {
    const len = gpu.dimensions.length_mm ?? null;
    const max = pc.specs.max_gpu_length_mm;
    const restricted = pc.specs.gpu_length_restricted_mm ?? null;
    if (len === null) {
      add({
        code: "unknown", severity: "info", title: "Card length not on file",
        message: `"${partName(gpu)}" is a whole GPU family; each brand's card is a different length. Pick an exact card, or check its length against this case's ${max ?? "?"} mm limit.`,
        parts: ["gpu"], fix: [],
      });
    } else if (max === null) {
      add({
        code: "unknown", severity: "info", title: "Couldn't check GPU fit",
        message: "This case's maximum graphics card length isn't on file, so check it on the maker's page.",
        parts: ["gpu", "case"], fix: [],
      });
    } else if (len > max) {
      add({
        code: "gpu-length", severity: "error", title: "Graphics card is too long for the case",
        message: `The card is ${len} mm long; this case fits cards up to ${max} mm. It would hit the front of the case.`,
        parts: ["gpu", "case"], fix: ["gpu", "case"],
      });
    } else if (restricted !== null && len > restricted) {
      add({
        code: "gpu-length", severity: "warning", title: "GPU fits only in some layouts",
        message: `The card is ${len} mm. This case takes ${max} mm at most, but only ${restricted} mm ${pc.specs.gpu_restricted_layout ?? "in its default layout"}.`,
        parts: ["gpu", "case"], fix: ["gpu", "case"],
      });
    } else if (max - len < GPU_TIGHT_MM) {
      add({
        code: "gpu-length", severity: "warning", title: "Tight fit for the graphics card",
        message: `Only ${Math.round(max - len)} mm to spare (${len} mm card, ${max} mm max). It fits, but cables at the front can get in the way.`,
        parts: ["gpu", "case"], fix: [],
      });
    }
  }
  // 9b GPU thickness vs case slots (or a limit in mm, as small cases often state it)
  if (gpu && pc) {
    const w = gpu.specs.slots ?? null;
    const tmm = gpu.dimensions.thickness_mm ?? (w !== null ? Math.round(w * SLOT_MM) : null);
    const maxMm = pc.specs.max_gpu_thickness_mm ?? null;
    const maxSlots = pc.specs.max_gpu_slots ?? null;
    const exp = pc.specs.expansion_slots ?? null;
    const limit = maxSlots ?? exp;
    if (maxMm !== null && tmm !== null && tmm > maxMm) {
      add({
        code: "gpu-slots", severity: "error", title: "Graphics card is too thick for the case",
        message: `This card is about ${tmm} mm thick${w ? ` (${w} slots)` : ""}, but the case fits cards up to ${maxMm} mm thick. The side panel won't close.`,
        parts: ["gpu", "case"], fix: ["gpu", "case"],
      });
    } else if (maxMm === null && w !== null && limit !== null && w > limit + 0.05) {
      add({
        code: "gpu-slots", severity: "error", title: "Graphics card is too thick for the case",
        message: `This card is ${w} slots thick, but the case has room for ${limit}-slot cards${maxSlots === null ? ` (${exp} expansion slots)` : ""}. It would block the side panel or won't seat.`,
        parts: ["gpu", "case"], fix: ["gpu", "case"],
      });
    }
  }
  // 10-12 cooler
  if (cooler) {
    const s = cooler.specs;
    if (cpu) {
      if (s.sockets === null) {
        add({
          code: "unknown", severity: "info", title: "Couldn't check cooler socket",
          message: `The ${partName(cooler)}'s socket list isn't on file. Make sure it supports ${cpu.specs.socket}.`,
          parts: ["cooler"], fix: [],
        });
      } else if (!s.sockets.includes(cpu.specs.socket)) {
        add({
          code: "cooler-socket", severity: "error", title: "Cooler doesn't mount on this CPU",
          message: `This cooler lists ${s.sockets.join(", ")} mounts, not ${cpu.specs.socket}.`,
          parts: ["cooler", "cpu"], fix: ["cooler"],
        });
      }
    }
    if (cpu && s.tdp_rating_w && cpu.specs.tdp_w > s.tdp_rating_w) {
      add({
        code: "cooler-tdp", severity: "warning", title: "Cooler may be too weak for this CPU",
        message: `The cooler is rated for about ${s.tdp_rating_w} W of heat, but the ${partName(cpu)} can put out ${cpu.specs.tdp_w} W. It'll run hot and slow itself down under heavy load.`,
        parts: ["cooler", "cpu"], fix: ["cooler"],
      });
    }
    if (pc && s.type === "air") {
      const h = cooler.dimensions.height_mm ?? null;
      const max = pc.specs.max_cooler_mm;
      if (h === null || max === null) {
        add({
          code: "unknown", severity: "info", title: "Couldn't check cooler height",
          message: h === null ? "This cooler's height isn't on file. Check it against the case's CPU cooler limit." : "This case's CPU cooler height limit isn't on file.",
          parts: ["cooler", "case"], fix: [],
        });
      } else if (h > max) {
        add({
          code: "cooler-height", severity: "error", title: "CPU cooler is too tall for the case",
          message: `The cooler is ${h} mm tall; this case has room for ${max} mm. The side panel won't close.`,
          parts: ["cooler", "case"], fix: ["cooler", "case"],
        });
      } else if (max - h < COOLER_TIGHT_MM) {
        add({
          code: "cooler-height", severity: "warning", title: "Tight fit for the cooler",
          message: `Only ${max - h} mm to spare (${h} mm cooler, ${max} mm limit).`,
          parts: ["cooler", "case"], fix: [],
        });
      }
    }
    if (pc && s.type === "aio") {
      const r = cooler.dimensions.radiator_mm ?? null;
      const fit = radiatorFit(pc.specs, r);
      if (r === null || fit.max === null) {
        add({
          code: "unknown", severity: "info", title: "Couldn't check radiator fit",
          message: "This case's radiator support isn't on file. Check that it has a mount for a " + (r ?? "?") + " mm radiator.",
          parts: ["cooler", "case"], fix: [],
        });
      } else if (!fit.mount) {
        const where = ([["top", pc.specs.radiator_top_mm], ["front", pc.specs.radiator_front_mm], ["side", pc.specs.radiator_side_mm], ["bottom", pc.specs.radiator_bottom_mm]] as const)
          .filter(([, v]) => v).map(([n, v]) => `${v} mm at the ${n}`).join(", ");
        add({
          code: "radiator", severity: "error", title: "Radiator won't fit in the case",
          message: `This is a ${r} mm liquid cooler, but the case's largest radiator mount is ${fit.max} mm${where ? ` (${where})` : pc.specs.radiator_note ? ` (${pc.specs.radiator_note.replace(/\.$/, "")})` : ""}.`,
          parts: ["cooler", "case"], fix: ["cooler", "case"],
        });
      }
    }
  } else if (cpu) {
    if (cpu.specs.box_cooler === true) {
      add({
        code: "no-cooler", severity: "info", title: "Using the box cooler",
        message: `The ${partName(cpu)} comes with a cooler in the box. It's fine to start with; a tower cooler is quieter.`,
        parts: ["cooler"], fix: ["cooler"],
      });
    } else {
      add({
        code: "no-cooler", severity: "warning", title: "No CPU cooler picked",
        message: cpu.specs.box_cooler === false
          ? `The ${partName(cpu)} doesn't come with a cooler. Without one it overheats in seconds.`
          : "Pick a cooler: most CPUs in this list don't come with one, and without one the CPU overheats in seconds.",
        parts: ["cooler"], fix: ["cooler"],
      });
    }
  }
  // 13/14 PSU
  const power = estimatePower(rb);
  if (psu && (cpu || gpu)) {
    const w = psu.specs.wattage_w;
    if (w < power.drawW * HARD_MIN_FACTOR || (power.gpuMinW > 0 && w < power.gpuMinW)) {
      const why = power.gpuMinW > 0 && w < power.gpuMinW
        ? `${power.gpuMinSource ?? "The GPU maker"} asks for at least ${power.gpuMinW} W for this card`
        : `the build can draw about ${power.drawW} W`;
      add({
        code: "psu-wattage", severity: "error", title: "Power supply is too weak",
        message: `This ${w} W unit isn't enough: ${why}. Aim for ${power.recommendedW} W or more, or the PC may shut off under load.`,
        parts: ["psu", "gpu"], fix: ["psu"],
      });
    } else if (w < power.recommendedW) {
      add({
        code: "psu-headroom", severity: "warning", title: "Little power headroom",
        message: `It should run (about ${power.drawW} W draw), but ${power.recommendedW} W gives the usual ~35 % headroom for spikes, upgrades and a quieter fan.`,
        parts: ["psu"], fix: ["psu"],
      });
    }
  }
  if (psu && gpu && gpu.specs.power_connectors && gpu.specs.power_connectors.pin16 > 0 && psu.specs.pcie5_16pin === 0) {
    add({
      code: "psu-connector", severity: "warning", title: "Needs an adapter cable",
      message: "This card uses a 16-pin (12V-2x6) power plug, and this PSU has no native 16-pin cable. An adapter usually comes with the card, but a native cable is tidier and safer.",
      parts: ["psu", "gpu"], fix: ["psu"],
    });
  }
  if (psu && gpu && gpu.specs.power_connectors && gpu.specs.power_connectors.pin8 > 0 && psu.specs.pcie8_count != null && psu.specs.pcie8_count < gpu.specs.power_connectors.pin8) {
    const need = gpu.specs.power_connectors.pin8, have = psu.specs.pcie8_count;
    add({
      code: "psu-connector", severity: "error", title: "Not enough GPU power plugs",
      message: `The card needs ${need} separate 8-pin PCIe power plugs; this PSU has ${have}. Don't use splitters: pick a PSU with at least ${need}.`,
      parts: ["psu", "gpu"], fix: ["psu"],
    });
  }
  if (psu && pc && pc.specs.psu_form_factors?.length) {
    const ok = pc.specs.psu_form_factors;
    const ff = psu.specs.form_factor;
    if (!ok.includes(ff)) {
      if (ff !== "ATX" && ok.includes("ATX")) {
        add({
          code: "psu-form", severity: "info", title: "Small PSU in a big case",
          message: `An ${ff} power supply fits an ATX case with an ${ff}-to-ATX bracket (many ${ff} units include one). Check yours does.`,
          parts: ["psu"], fix: [],
        });
      } else {
        add({
          code: "psu-form", severity: "error", title: "Power supply doesn't fit the case",
          message: `This case takes ${ok.join(" or ")} power supplies; an ${ff} unit is too big for its mount.`,
          parts: ["psu", "case"], fix: ["psu", "case"],
        });
      }
    }
  }
  if (rb.fans && pc && pc.specs.fan_mounts != null) {
    const added = rb.fans.part.specs.pack_count * rb.fans.qty;
    const rad = cooler?.specs.type === "aio" ? Math.round((cooler.dimensions.radiator_mm ?? 0) / 120) : 0;
    const mounts = pc.specs.fan_mounts;
    if (added + rad > mounts) {
      add({
        code: "fan-mounts", severity: "error", title: "More fans than the case has spots for",
        message: `The case has ${mounts} fan positions, and you picked ${added} fans${rad ? ` plus ${rad} on the radiator` : ""}.`,
        parts: ["fans", "case"], fix: ["fans", "case"],
      });
    } else if (pc.specs.fans_included && added + rad + pc.specs.fans_included > mounts) {
      add({
        code: "fan-mounts", severity: "info", title: "Some included fans will come out",
        message: `The case comes with ${pc.specs.fans_included} fans and has ${mounts} positions, so you'll swap out some of the included ones for yours.`,
        parts: ["fans"], fix: [],
      });
    }
  }
  // 16 missing parts
  if (!gpu && cpu) {
    if (!cpu.specs.igpu) {
      add({
        code: "no-gpu", severity: "error", title: "No graphics at all",
        message: `The ${partName(cpu)} has no built-in graphics, so with no graphics card the screen stays black.`,
        parts: ["gpu", "cpu"], fix: ["gpu", "cpu"],
      });
    } else {
      add({
        code: "no-gpu", severity: "info", title: "Using built-in graphics",
        message: "No graphics card: the CPU's built-in graphics handle the desktop and video, but most modern games need a graphics card.",
        parts: ["gpu"], fix: ["gpu"],
      });
    }
  }
  for (const r of REQUIRED) {
    if (!has(rb, r.cat)) {
      add({ code: "missing", severity: "info", title: `Pick ${r.label}`, message: `Every PC needs ${r.label}.`, parts: [r.cat], fix: [r.cat] });
    }
  }
  // 17 bottleneck (rough guide)
  const ct = cpu?.specs.perf_tier ?? null;
  const gt = gpu?.specs.perf_tier ?? null;
  if (ct !== null && gt !== null) {
    if (gt - ct >= BALANCE_TIER_GAP) {
      add({
        code: "bottleneck", severity: "info", title: "Rough guide: CPU may hold back the GPU",
        message: "This graphics card is a few classes above the CPU. In CPU-heavy games you may not get all the frames the card can give. It's a rough guide, not a measurement.",
        parts: ["cpu"], fix: ["cpu"],
      });
    } else if (ct - gt >= BALANCE_TIER_GAP) {
      add({
        code: "bottleneck", severity: "info", title: "Rough guide: GPU is the weak link",
        message: "The CPU is a few classes above the graphics card. For gaming, money usually goes further on the GPU. It's a rough guide, not a measurement.",
        parts: ["gpu"], fix: ["gpu"],
      });
    }
  }
  return out;
}

export function evaluate(build: Build, cat: Catalog): Evaluation {
  const rb = resolve(build, cat);
  const issues = checkBuild(rb);
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const incomplete = issues.some((i) => i.code === "missing");
  const status: BuildStatus = errorCount ? "error" : incomplete ? "incomplete" : warningCount ? "warning" : "ok";
  return { issues, power: estimatePower(rb), status, errorCount, warningCount };
}

/** Put part `id` into `cat` of a copy of `build` (keeps RAM / fan quantities; replaces storage drive `slot`). */
export function withPart(build: Build, cat: Category, id: string, storageSlot = 0): Build {
  const b = copyBuild(build);
  switch (cat) {
    case "ram": b.ram = { id, qty: b.ram?.qty ?? 1 }; break;
    case "fans": b.fans = { id, qty: b.fans?.qty ?? 1 }; break;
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
 * without adding new errors. Cheapest first (unpriced last). `prefer` moves a category to the front
 * (e.g. swap the board, not the CPU the user just picked).
 */
export function suggestFixes(build: Build, issue: Issue, cat: Catalog, opts: { limit?: number; avoid?: Category | null } = {}): FixSuggestion[] {
  const limit = opts.limit ?? 4;
  const before = evaluate(build, cat);
  const cats = issue.fix.slice().sort((a, b) => (a === opts.avoid ? 1 : 0) - (b === opts.avoid ? 1 : 0));
  const out: FixSuggestion[] = [];
  for (const c of cats) {
    const found: FixSuggestion[] = [];
    for (const p of cat.list(c)) {
      const slot = c === "storage" ? Math.max(0, build.storage.length - 1) : 0;
      const next = withPart(build, c, p.id, slot);
      const ev = evaluate(next, cat);
      const stillThere = ev.issues.some((i) => i.code === issue.code && i.severity === issue.severity);
      if (stillThere) continue;
      if (ev.errorCount > Math.max(0, before.errorCount - (issue.severity === "error" ? 1 : 0))) continue;
      found.push({ category: c, partId: p.id, errorsAfter: ev.errorCount, priceUsd: p.price_usd });
    }
    found.sort((a, b) => a.errorsAfter - b.errorsAfter || (a.priceUsd ?? Infinity) - (b.priceUsd ?? Infinity));
    out.push(...found.slice(0, limit));
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
