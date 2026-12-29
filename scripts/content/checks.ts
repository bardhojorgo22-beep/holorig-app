/**
 * What the checker checks, in plain words, for the About page (%CHECKS% and %LIMITS%, see facts.ts). Every rule of the
 * engine has to be under one of these headings (tests/facts.test.ts), and every number comes from the engine or the
 * data. So a new rule can't be left out of the page, and the page can't promise what the checker doesn't do.
 */
import type { Catalog } from "../../src/logic/catalog";
import { GPU_TIGHT_MM, HOT_CPU_W, RAD_FAN_MM, type RuleId } from "../../src/logic/compat";
import type { Category, Part } from "../../src/logic/types";

export interface Topic { title: string; text: string; rules: RuleId[] }

const sold = <C extends Category>(cat: Catalog, c: C) => (cat.list(c) as Part<C>[]).filter((p) => !p.discontinued);
const n = <T>(l: T[], ok: (x: T) => boolean) => l.filter(ok).length;

export function topics(cat: Catalog): Topic[] {
  const boards = sold(cat, "motherboard"), exact = n(boards, (b) => !!b.specs.min_bios);
  return [
    {
      title: "Processor and motherboard",
      text: `the same socket, and AMD's own table of which AM4 chipset runs which processor. Then the BIOS, the board's built-in software: whether the board may need an update before this processor starts, and whether you can do that from a USB stick. For ${exact} of our ${boards.length} boards we have the exact BIOS version for each processor, from the maker's list.`,
      rules: ["CPU-SOCKET", "CPU-AM5-BIOS", "CPU-AM5-RYZEN8000-LANES", "CPU-AM4-MATRIX", "CPU-AM4-300-BETA", "CPU-AM4-5000-BIOS", "CPU-LGA1700-BIOS", "CPU-LGA1700-0X12B", "CPU-LGA1851-PLUS-BIOS", "BIOS-FLASHBACK", "OS-TPM"],
    },
    {
      title: "Memory",
      text: "DDR4 or DDR5, how many sticks and how much in total, four sticks running slower, and whether the kit's speed profile (EXPO or XMP) suits the processor and the board.",
      rules: ["RAM-TYPE", "RAM-STICKS", "RAM-CAPACITY", "RAM-MIXED-KITS", "RAM-SPEED-OVER-SPEC", "RAM-PROFILE-MISMATCH", "RAM-A620-OC", "RAM-4DIMM", "RAM-CUDIMM"],
    },
    {
      title: "Drives",
      text: "which M.2 slot each drive goes into, by the slot's length, type and speed. Some slots switch off SATA ports or take speed from the graphics card, and we say which.",
      rules: ["STO-M2-COUNT", "STO-M2-SIZE", "STO-M2-SATA", "STO-SATA-PORTS", "STO-GEN5-HEATSINK", "STO-GEN-DOWN", "LANE-GPU-X8", "LANE-USB4", "LANE-OTHER", "ITX-M2-BACK"],
    },
    {
      title: "Cooling",
      text: `the cooler's socket and height, tall memory under a big cooler, and a small cooler on a processor that can draw more than ${HOT_CPU_W} W. For liquid coolers: where the radiator goes, how thick it is with its fans, and how much room a radiator at the front leaves for the graphics card.`,
      rules: ["COOL-SOCKET", "COOL-HEIGHT", "COOL-RAM", "COOL-STOCK", "COOL-TDP", "AIO-FIT", "AIO-POSITION", "AIO-THICKNESS", "AIO-GPU-LENGTH", "AIO-PUMP-HIGH", "ITX-COOLER-POWER", "ITX-THERMALS"],
    },
    {
      title: "Case",
      text: `the size of the board, the graphics card's length, thickness and height, the power supply's size and length, fans, and bays for 3.5 and 2.5 inch drives together. You see the spare room in mm, and a warning when a card has less than ${GPU_TIGHT_MM} mm left.`,
      rules: ["CASE-MB", "CASE-GPU-LEN", "CASE-GPU-SLOTS", "CASE-GPU-WIDTH", "CASE-PSU-FF", "CASE-PSU-LEN", "CASE-FANS", "CASE-DRIVES", "CASE-USBC", "ITX-CABLES"],
    },
    {
      title: "Power",
      text: "whether the power supply is strong enough and has the right plugs for the graphics card, 8-pin and 16-pin. You can open the sum and check it (see below).",
      rules: ["PWR-GPU-8PIN", "PWR-GPU-16PIN", "PWR-GPU-PIGTAIL", "PWR-GPU-16PIN-SEAT", "PSU-ATX3-RECOMMEND", "PSU-WATT-ERROR", "PSU-WATT-LOW", "PSU-WATT-GPU-REC", "PSU-WATT-HIGH"],
    },
    {
      title: "Screen and network",
      text: "whether there's a graphics card or built-in graphics to plug the monitor into, settings the card needs, and Wi-Fi if you said you need it.",
      rules: ["IGPU-NEEDED", "IGPU-BOARD-OUTPUT", "GPU-PCIE-GEN", "GPU-REBAR", "WIFI"],
    },
    {
      title: "Balance",
      text: "a <em>rough guide</em> when the processor and the graphics card are far apart in class. It's a hint, not a benchmark. HoloRig never shows made-up frame rates or \"bottleneck %\" numbers.",
      rules: ["PAIRING"],
    },
  ];
}

/**
 * "Before you order", for the checklist guide: each line with the rule that checks it, because the guide says that the
 * builder does. (MISSING is "you haven't picked one yet".)
 */
export const CHECKLIST: [string, RuleId][] = [
  ['The CPU and the motherboard have the <a href="/guides/what-is-a-cpu-socket/">same socket</a>.', "CPU-SOCKET"],
  ['The board <a href="/guides/do-i-need-a-bios-update/">knows the CPU</a>, or can be updated from a USB stick.', "BIOS-FLASHBACK"],
  ['The memory is <a href="/guides/ddr4-vs-ddr5/">the type the board takes</a>, and there are enough slots for it.', "RAM-TYPE"],
  ['The <a href="/guides/will-my-graphics-card-fit/">graphics card fits the case</a>: length, thickness and height.', "CASE-GPU-LEN"],
  ['The <a href="/guides/will-my-cpu-cooler-fit/">cooler fits the case</a> and the socket, and is big enough for the CPU.', "COOL-HEIGHT"],
  ['The <a href="/guides/how-much-psu-do-i-need/">power supply</a> is strong enough and has the right plugs.', "PSU-WATT-ERROR"],
  ["There's a drive to install Windows on.", "MISSING"],
  ["The CPU has built-in graphics, or there's a graphics card. Without either the screen stays black.", "IGPU-NEEDED"],
  ["The board has Wi-Fi, if you tell the builder that you need it.", "WIFI"],
];

/** Where the makers' pages leave us without a number, counted, and what the checker does instead. */
export function limits(cat: Catalog): string[] {
  const cases = sold(cat, "case"), boards = sold(cat, "motherboard"), air = sold(cat, "cooler").filter((c) => c.specs.type === "air");
  const thick = n(cases, (c) => c.specs.max_gpu_thickness_mm != null), tall = n(cases, (c) => c.specs.max_gpu_width_mm != null), under = n(air, (c) => c.specs.ram_clearance_mm != null);
  const front = cases.filter((c) => c.specs.radiator_support?.front?.length), known = n(front, (c) => c.specs.max_gpu_length_with_front_rad_mm != null), rad = n(cases, (c) => c.specs.radiator_max_thickness_mm != null);
  const exact = n(boards, (b) => !!b.specs.min_bios);
  // "for 1 of our 15", "for none of our 15": reads right whatever the data says
  const of = (k: number, l: unknown[], what: string) => `${k || "none"} of our ${l.length} ${what}`;
  return [
    `<strong>How thick a graphics card can be.</strong> We have the maker's limit in mm for ${of(thick, cases, "cases")}. For the others we count the slots the card covers, which is less exact. For a very small case, look at the case maker's page too.`,
    `<strong>How tall a graphics card can be</strong>, measured up from the motherboard. We have the limit for ${of(tall, cases, "cases")}.`,
    `<strong>A long card with a radiator at the front.</strong> We know how long the card can still be for ${known || "none"} of the ${front.length} cases that take a radiator there. For the others we subtract the radiator and ${RAD_FAN_MM} mm for its fans, and give a warning instead of a no.`,
    `<strong>How thick a radiator can be.</strong> We have the limit for ${of(rad, cases, "cases")}.`,
    `<strong>Tall memory under an air cooler.</strong> We know the room below the cooler for ${of(under, air, "air coolers")}. If yours is a big one, check its page before you buy tall sticks.`,
    `<strong>Which BIOS is on the board in the shop.</strong> Nobody can see that from outside. We know from which version each processor works for ${of(exact, boards, "boards")}. For the others we warn when the processor is newer than the board's chipset.`,
    "<strong>Noise, temperatures and frame rates.</strong> We haven't measured any, so we don't give numbers.",
  ];
}

export const checksHtml = (cat: Catalog): string => topics(cat).map((t) => `<li><strong>${t.title}:</strong> ${t.text}</li>`).join("\n      ");
export const limitsHtml = (cat: Catalog): string => limits(cat).map((l) => `<li>${l}</li>`).join("\n      ");
