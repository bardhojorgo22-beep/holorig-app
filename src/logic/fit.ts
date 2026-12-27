/** "Does this graphics card / cooler fit that case?", answered by the same rules the builder uses (compat.ts). */
import { checkBuild } from "./compat";
import { resolve, type Catalog } from "./catalog";
import { emptyBuild, type Part } from "./types";

export type FitState = "yes" | "tight" | "no" | "unknown";
export interface Fit {
  state: FitState;
  /** Room left (negative: too big) on the length of a card or the height of a cooler, in mm. */
  spare: number | null;
  size: number | null;
  limit: number | null;
  /** The checker's own sentences for anything that isn't a clean yes. */
  notes: string[];
}

export function fitInCase(part: Part<"gpu"> | Part<"cooler">, pc: Part<"case">, cat: Catalog): Fit {
  const b = { ...emptyBuild(), case: pc.id, [part.category]: part.id };
  const r = checkBuild(resolve(b, cat));
  const both = r.issues.filter((i) => i.code !== "MISSING" && i.parts.includes("case") && i.parts.includes(part.category));
  const main = r.clearances.find((c) => c.id === (part.category === "gpu" ? "gpu-length" : "cooler-height"));
  // a liquid cooler has no height limit: what counts is whether the case takes its radiator
  const known = main || (part.category === "cooler" && (part as Part<"cooler">).specs.type === "aio");
  const state: FitState = both.some((i) => i.severity === "error") ? "no" : !known ? "unknown" : both.some((i) => i.severity === "warning") ? "tight" : "yes";
  return { state, spare: main?.spare ?? null, size: main?.value ?? null, limit: main?.limit ?? null, notes: both.filter((i) => i.severity !== "info").map((i) => i.message) };
}
