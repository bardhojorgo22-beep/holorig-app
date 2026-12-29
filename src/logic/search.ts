/**
 * Searching a parts list the way people type: "5070 ti", "5070ti", "850w gold", "matx wifi", "fully modular",
 * "white case under 100". Whole words, not pieces of words ("ti" isn't in "Edition"), with the spellings people use for
 * the same thing. A word nothing in the list says ("quiet", for cases) is set aside and reported, never silently ignored.
 * Pure.
 */
import type { Part } from "./types";
import { partName } from "./catalog";

/** One spelling per thing, for the parts and for what's typed. */
const SAME: [RegExp, string][] = [
  [/[™®]/g, ""],
  [/wi[- ]?fi/g, "wifi"], [/\bwireless\b/g, "wifi"],
  [/\bm\.2/g, "m2"],
  [/\b(?:micro[- ]?atx|m[- ]?atx|uatx)\b/g, "microatx"], [/\b(?:mini[- ]?itx|m[- ]?itx)\b/g, "miniitx"], [/\be-atx\b/g, "eatx"],
  [/80[- ]?(?:\+|plus\b)/g, "80plus "],
  [/\bcolou?r\b/g, " "], [/\bgrey\b/g, "gray"],
  [/\b(ddr|gen|gddr) (\d)/g, "$1$2"], [/\bpcie ?(\d)(?:\.0)?\b/g, "pcie$1 gen$1"],
  [/\b(?:water|liquid)[- ]?cool(?:er|ing|ed)?\b/g, "liquid cooler"],
  [/\bhard (?:drive|disk)\b/g, "hdd"], [/\b(?:un|non)[- ]modular\b/g, "nonmodular"],
  // numbers and their units: "16 GB", "16gb" and "16G" are the same; so are 6000 MHz and 6000 MT/s
  [/(\d)\s*(?:watts?|w)\b/g, "$1w"], [/(\d)\s*(?:mhz|mt\/?s)\b/g, "$1mts"], [/(\d)\s*(?:lit(?:re|er)s?|l)\b/g, "$1l"],
  [/(\d)[\s-]*(gb|tb|mm|cfm|dba)\b/g, "$1$2"], [/\b(\d{1,3})g\b/g, "$1gb"], [/(\d)[\s-]*cores?\b/g, "$1core"], [/(\d)[\s-]*(?:pack|pk)\b/g, "$1pack"],
  [/\b(\d)000gb\b/g, "$1tb"],
];
const clean = (s: string): string => SAME.reduce((t, [re, to]) => t.replace(re, to), s.toLowerCase());
const words = (s: string): string[] => clean(s).split(/[^a-z0-9.]+/).map((w) => w.replace(/^\.+|\.+$/g, "")).filter(Boolean);

/** Words that say nothing about a part. */
const SKIP = new Set(["a", "an", "the", "with", "and", "for", "of", "in", "that", "fits", "my", "pc"]);

/** What else people call it. Only from facts in the data. */
function also(p: Part): string[] {
  const s = p.specs as unknown as Record<string, any>, out: string[] = [];
  const say = (yes: unknown, ...w: string[]) => { if (yes) out.push(...w); };
  switch (p.category) {
    case "cpu":
      out.push("processor", s.socket, s.family ?? "", `${s.cores} cores`, ...s.memory_types);
      say(s.integrated_graphics, "igpu integrated graphics built in graphics"); say(s.cooler_included, "boxed cooler");
      break;
    case "cooler":
      out.push(...s.supported_sockets, s.type === "aio" ? `aio liquid cooler water ${s.radiator_mm ?? ""} mm radiator` : "air cooler tower");
      say(s.low_profile, "low profile", "slim"); say(s.fan_size_mm, `${s.fan_size_mm} mm`);
      break;
    case "motherboard":
      out.push("mobo board mainboard", s.socket, s.chipset, s.form_factor, s.memory_type, s.form_factor === "Mini-ITX" ? "itx sff" : "");
      say(s.wifi, "wifi", s.wifi ?? ""); say(s.bios_flashback, "flashback");
      break;
    case "ram":
      out.push("memory ram", s.type, `${s.type} ${s.speed_mts}`, `${s.speed_mts} mhz`, `${s.capacity_gb} gb`, `${s.sticks}x${s.capacity_per_stick_gb}gb`, `cl${s.cas_latency}`, ...(s.profiles ?? []));
      break;
    case "gpu":
      out.push("graphics card video card gpu", s.chip_maker, s.chip, `${s.vram_gb} gb vram`, s.vram_type ?? "", s.chip_maker === "AMD" ? "radeon" : s.chip_maker === "NVIDIA" ? "geforce" : "arc");
      say(s.factory_oc, "oc"); say(s.length_mm, `${s.length_mm} mm`);
      break;
    case "storage":
      out.push("storage", s.type === "HDD" ? "hdd" : `ssd ${s.type}`, `${s.capacity_gb} gb`, s.form_factor, s.interface);
      say(s.capacity_gb >= 1000, `${Math.floor(s.capacity_gb / 1000)} tb`); say(s.capacity_gb === 960, "1 tb"); say(s.pcie_gen, `gen${s.pcie_gen}`); say(s.heatsink, "heatsink");
      break;
    case "psu":
      out.push("power supply psu", `${s.wattage_w} w`, s.form_factor, s.efficiency ?? "", s.atx_version ?? "", s.modular === "full" ? "fully modular full modular" : s.modular === "semi" ? "semi modular semimodular" : s.modular === "none" ? "nonmodular" : "");
      say(s.connector_12v2x6_count, "12v2x6 12vhpwr 16pin");
      break;
    case "case":
      out.push("case chassis tower", s.type, s.side_panel ?? "", ...s.motherboard_support, s.volume_l ? `${s.volume_l} l` : "");
      say(s.type === "SFF" || s.type === "Mini-ITX", "small itx sff"); say(s.front_usb_c, "usb-c usbc"); say(/argb|rgb/i.test(s.included_fans ?? ""), "rgb argb");
      break;
    case "fan":
      out.push("fans", `${s.size_mm} mm`, `${s.pack_count} pack`, s.connector ?? "");
      say(s.pack_count === 3, "triple"); say(s.pwm, "pwm");
      break;
  }
  say(s.rgb, "rgb argb");
  say(typeof s.noise_dba === "number" && s.noise_dba <= QUIET_DBA, "quiet", "silent");
  return [...out, ...colors(p)];
}
/** Fans at or under this many dBA (the maker's own figure) count as quiet. */
export const QUIET_DBA = 25;

const COLOR: [string, RegExp][] = [["Black", /\b(black|graphite|charcoal|obsidian)\b/i], ["White", /\b(white|snow|arctic white)\b/i], ["Silver", /\b(silver|aluminium|aluminum)\b/i], ["Gray", /\b(gr[ae]y|gunmetal)\b/i], ["Pink", /\bpink\b/i], ["Blue", /\bblue\b/i], ["Wood", /\b(wood|walnut|oak)\b/i]];
/** The colours a maker names in the product's own name or its part numbers. Empty when it doesn't say. */
export function colors(p: Part): string[] {
  const text = `${p.model} ${(p.specs as unknown as { part_number?: string | null }).part_number ?? ""}`;
  return COLOR.filter(([, re]) => re.test(text)).map(([c]) => c);
}

const cache = new WeakMap<Part, Set<string>>();
/** Every word a part answers to: single words, neighbours run together ("5070ti"), and the halves of "9800X3D". */
function index(p: Part): Set<string> {
  let set = cache.get(p);
  if (set) return set;
  set = new Set();
  const mpn = (p.specs as unknown as { part_number?: string | null }).part_number ?? "";
  for (const phrase of [partName(p), mpn, ...also(p)]) {
    const w = words(phrase);
    w.forEach((t, i) => {
      for (let n = 1; n <= 4 && i + n <= w.length; n++) set!.add(w.slice(i, i + n).join(""));
      const half = /^(\d{3,})([a-z]\w+)$/.exec(t);
      if (half) { set!.add(half[1]); set!.add(half[2]); }
    });
  }
  cache.set(p, set);
  return set;
}

export interface Search { /** Null = nothing typed. */ keep: Set<Part> | null; /** Words nothing in this list says. */ unknown: string[]; /** From "under 100". */ maxPrice: number | null }

const PRICE = /(?:\b(?:under|below|max|up to|less than|cheaper than)\s*|<\s*)[$€£]?\s*(\d[\d,]*)(?![\d.]*\s*(?:gb|tb|w|watts?|mm|l|lit\w+|mhz|mt\/?s)\b)|[$€£](\d[\d,]*)/i;

export function search(parts: Part[], q: string): Search {
  const price = PRICE.exec(q);
  const asked = price ? Number((price[1] ?? price[2]).replace(/,/g, "")) : null;
  const maxPrice = asked !== null && asked >= 15 ? asked : null; // "Max 2" is part of a name
  const typed = words(price && maxPrice !== null ? q.replace(price[0], " ") : q).filter((w) => !SKIP.has(w));
  if (!typed.length) return { keep: null, unknown: [], maxPrice };
  const sets = parts.map(index);
  // "ti", "xt", "pro": a short word some part has as a word of its own means exactly that word, not "titanium"
  const exact = new Map<string, boolean>();
  const isExact = (t: string) => { let v = exact.get(t); if (v === undefined) { v = /^[a-z]{1,3}$/.test(t) && sets.some((s) => s.has(t)); exact.set(t, v); } return v; };
  const says = (s: Set<string>, t: string): boolean => {
    if (s.has(t)) return true;
    if (isExact(t)) return false;
    for (const w of s) if (w.startsWith(t)) return true;
    return false;
  };
  /** Can the words be covered from i on, taking up to three neighbours as one ("9800 x3d", "rtx 5070 ti")? */
  const covers = (s: Set<string>, w: string[], i = 0): boolean => {
    if (i >= w.length) return true;
    for (let n = 1; n <= 3 && i + n <= w.length; n++) if (says(s, w.slice(i, i + n).join("")) && covers(s, w, i + n)) return true;
    return false;
  };
  const hits = (w: string[]) => parts.filter((_, i) => covers(sets[i], w));
  let keep = hits(typed), unknown: string[] = [];
  if (!keep.length) {
    // set aside the words no part here says, and search with the rest
    unknown = typed.filter((t) => !sets.some((s) => says(s, t)));
    const rest = typed.filter((t) => !unknown.includes(t));
    if (rest.length && unknown.length) keep = hits(rest);
  }
  return { keep: new Set(keep), unknown, maxPrice };
}
