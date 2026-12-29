/**
 * A short answer to "which one should I take?": the lowest price for a few things people actually choose between
 * (smooth at 1440p, 32 GB, enough power). Only parts that fit without a heads-up and that a shop can sell now, and each
 * says exactly why it's there. Never a score of our own. Pure.
 */
import { resolve, type Catalog } from "./catalog";
import type { Evaluation } from "./compat";
import { inStock, shownPrice } from "./prices";
import { speedOf } from "./speed";
import type { Build, Category, Part } from "./types";

/** `fits` = parts that fit this build with nothing to say about them. Returns part id → reason, best first. */
export function goodPicks(c: Category, fits: Part[], b: Build, cat: Catalog, ev: Evaluation, wantWifi = false): Map<string, string> {
  const sell = fits.filter((p) => shownPrice(p) !== null && inStock(p) && !p.discontinued).sort((x, y) => shownPrice(x)! - shownPrice(y)!);
  const out = new Map<string, string>(), s = (p: Part) => p.specs as unknown as Record<string, any>;
  const take = (why: string, ok: (p: Part) => boolean) => { const p = sell.find(ok); if (p && !out.has(p.id)) out.set(p.id, why); };
  const { cpu } = resolve(b, cat);
  switch (c) {
    case "gpu":
      for (const res of ["1080p", "1440p", "4K"]) take(`Lowest price that's smooth at ${res}`, (p) => speedOf(p)?.short === `Smooth at ${res}`);
      break;
    case "cpu":
      for (const [short, why] of [["Good for everyday gaming", "good for everyday gaming"], ["Fast in games", "fast in games"], ["Among the fastest for games", "among the fastest for games"]]) take(`Lowest price that's ${why}`, (p) => speedOf(p)?.short === short);
      break;
    case "motherboard":
      take("Lowest price with Wi-Fi", (p) => !!s(p).wifi);
      if (!wantWifi) take("Lowest price that fits", () => true);
      break;
    case "ram":
      for (const gb of [16, 32]) take(`Lowest price for ${gb} GB`, (p) => s(p).capacity_gb === gb && s(p).sticks === 2);
      break;
    case "storage":
      for (const [gb, name] of [[1000, "1 TB"], [2000, "2 TB"]] as const) take(`Lowest price for ${name}`, (p) => s(p).type !== "HDD" && s(p).capacity_gb >= gb && s(p).capacity_gb < gb * 1.1);
      break;
    case "psu":
      take("Lowest price with enough power", (p) => s(p).wattage_w >= ev.power.recommendedW);
      take("Lowest price, enough power, fully modular", (p) => s(p).wattage_w >= ev.power.recommendedW && s(p).modular === "full");
      break;
    case "cooler": {
      const w = cpu ? cpu.specs.max_power_w ?? cpu.specs.tdp_w : 0;
      if (w) take(`Lowest price rated for your CPU's ${w} W`, (p) => (s(p).tdp_rating_w ?? 0) >= w);
      take("Lowest price that fits", () => true);
      break;
    }
    case "case":
      take("Lowest price that fits", () => true);
      take("Lowest price with fans included", (p) => /\dx \d/.test(s(p).included_fans ?? ""));
      break;
    case "fan": break;
  }
  return out;
}
