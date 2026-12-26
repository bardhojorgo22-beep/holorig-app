/**
 * How fast a CPU or graphics card is, in plain words, from published tests (data/editorial/speed.json, with source and
 * date). A chip the source didn't test gets nothing: never a guess, and never a number.
 */
import data from "../../data/editorial/speed.json";
import type { Part } from "./types";

export interface Speed { /** A few words for lists. */ short: string; /** One sentence for the part's own page. */ long: string; source: { name: string; url: string; updated: string } }

const CPU: Record<string, [string, string]> = {
  top: ["Among the fastest for games", "One of the fastest CPUs for games"],
  "very-fast": ["Very fast in games", "Very fast in games, a step behind the best gaming CPUs"],
  fast: ["Fast in games", "Fast in games. The best gaming CPUs are clearly quicker, mostly with a top graphics card"],
  good: ["Good for everyday gaming", "Good for everyday gaming, but well behind the best gaming CPUs"],
};

export function speedOf(p: Part): Speed | null {
  if (p.category === "gpu") {
    const s = (p as Part<"gpu">).specs;
    const key = `${s.chip.replace(/^(GeForce|Radeon|Intel) /, "").replace(/ \d+ ?GB$/, "")}|${s.vram_gb}`;
    const res = (data.gpu as Record<string, string | null>)[key];
    if (!res) return null;
    return { short: `Smooth at ${res}`, long: `Smooth at ${res}: this chip averaged over 60 frames a second there at the highest settings, without ray tracing.`, source: data.gpu_source };
  }
  if (p.category === "cpu") {
    const e = (data.cpu as Record<string, { band: string; as?: string }>)[p.id];
    if (!e) return null;
    const [short, long] = CPU[e.band];
    return { short, long: `${long}.${e.as ? ` Tested as the ${e.as}, the same chip with built-in graphics.` : ""}`, source: data.cpu_source };
  }
  return null;
}
