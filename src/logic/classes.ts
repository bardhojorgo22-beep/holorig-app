/**
 * HoloRig's own rough performance classes (data/editorial/classes.json): 1 entry, 2 mid, 3 high, 4 flagship.
 * Editorial, used only for the "rough guide" pairing hint and Build-for-me ranking. Never shown as FPS or %.
 */
import classes from "../../data/editorial/classes.json";
import type { Part } from "./types";

const GPU = classes.gpu_by_chip as Record<string, number>;
const CPU = classes.cpu_by_id as Record<string, number>;
export const CLASS_LABEL = ["", "Entry", "Mid-range", "High-end", "Flagship"];

export function classOf(p: Part): number | null {
  if (p.category === "gpu") return GPU[(p as Part<"gpu">).specs.chip] ?? null;
  if (p.category === "cpu") return CPU[p.id] ?? null;
  return null;
}
