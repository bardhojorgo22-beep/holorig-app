/**
 * One plain line per part: what matters when you choose it, given what's already picked ("Pick one that says AM5: ...").
 * Only facts from the parts themselves and the check's own numbers. Pure.
 */
import { resolve, type Catalog } from "./catalog";
import type { Evaluation } from "./compat";
import type { Build, Category } from "./types";

const FITS_IN: Record<string, string> = { "Mini-ITX": "Mini-ITX", "Micro-ATX": "Micro-ATX or Mini-ITX", ATX: "ATX, Micro-ATX or Mini-ITX", "E-ATX": "ATX, Micro-ATX or Mini-ITX" };
const or = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`);

export function hintFor(c: Category, b: Build, cat: Catalog, ev: Evaluation): string {
  const { cpu, motherboard: mb, case: cs, gpu, cooler } = resolve(b, cat);
  switch (c) {
    case "cpu":
      if (mb) return `Pick one that says ${mb.specs.socket}. That's the socket on your motherboard.`;
      return "Start here. 6 to 8 cores are plenty for games; more help with video editing.";
    case "motherboard": {
      const size = cs ? Object.keys(FITS_IN).filter((f) => cs.specs.motherboard_support.includes(f as never)) : [];
      const fits = size.length ? ` ${or(size)} fits your case.` : "";
      return cpu ? `Pick one that says ${cpu.specs.socket}, like your CPU.${fits}` : `Its socket decides which CPUs fit, so pick the CPU first if you can.${fits}`;
    }
    case "ram": {
      const t = mb?.specs.memory_type ?? (cpu?.specs.memory_types.length === 1 ? cpu.specs.memory_types[0] : null);
      return t ? `Pick one that says ${t}: your ${mb ? "motherboard" : "CPU"} takes nothing else. 32 GB is a good size for games.` : "DDR4 or DDR5 depends on the motherboard. 32 GB is a good size for games.";
    }
    case "gpu": {
      const mm = cs?.specs.max_gpu_length_mm;
      return `This matters most for games. ${mm ? `Your case takes cards up to ${mm} mm long.` : "Match it to your screen: 1080p, 1440p or 4K."}`;
    }
    case "cooler":
      if (cpu?.specs.cooler_included) return `You don't need one: the CPU comes with ${cpu.specs.cooler_name ? `the ${cpu.specs.cooler_name}` : "its own"}. A bigger one is quieter.`;
      return `${cpu ? `Pick one that lists ${cpu.specs.socket}.` : "It has to list your CPU's socket."}${cs?.specs.max_cooler_height_mm ? ` Your case takes air coolers up to ${cs.specs.max_cooler_height_mm} mm tall.` : ""}`;
    case "storage":
      return b.storage.length ? "An extra drive for more games and files. M.2 drives need no cables." : "It holds Windows and your games. 1 TB is a good start.";
    case "psu": {
      const form = cs?.specs.psu_form_factor?.length ? ` Your case takes ${or(cs.specs.psu_form_factor)}.` : "";
      return cpu || gpu ? `Pick ${ev.power.recommendedW} W or more for these parts.${form}` : `Pick it last, when we know how much power you need.${form}`;
    }
    case "case": {
      const need = [mb ? `${/^[AE]/.test(mb.specs.form_factor) ? "an" : "a"} ${mb.specs.form_factor} motherboard` : "", gpu?.specs.length_mm ? `a ${gpu.specs.length_mm} mm graphics card` : "", cooler?.specs.type === "aio" && cooler.specs.radiator_mm ? `a ${cooler.specs.radiator_mm} mm radiator` : ""].filter(Boolean);
      return need.length ? `It needs room for ${need.length < 2 ? need[0] : `${need.slice(0, -1).join(", ")} and ${need.at(-1)}`}.` : "Mostly a matter of taste. Bigger ones are easier to build in.";
    }
    case "fan": {
      const has = cs?.specs.included_fans;
      return has && has !== "none" ? "Optional. Your case already comes with fans." : "Optional. Many cases come with one or more.";
    }
  }
}

/** The eight parts a PC is made of, for "6 of 8 picked". Fans are extra. */
export const NEEDED: Category[] = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case"];
