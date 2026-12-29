/**
 * Does part A work with part B? The builder's own checker decides (evaluate), so a part's page can never say something the
 * builder contradicts. Two parts alone also raise general advice (Windows settings, "8 parts to go"), so only the rules
 * about this pair count.
 */
import { evaluate, withPart, type Issue } from "../../src/logic/compat";
import { emptyBuild, type Part } from "../../src/logic/types";
import { cat } from "./kit";

export type Verdict = "yes" | "check" | "no" | "unknown";
export interface Pair { verdict: Verdict; issues: Issue[]; }

/** Rules that are about one part or the whole PC, not about these two together. */
const NOT_THIS_PAIR = new Set(["MISSING", "OS-TPM", "IGPU-BOARD-OUTPUT", "COOL-STOCK", "CPU-LGA1700-0X12B", "PSU-WATT-HIGH", "PWR-GPU-16PIN-SEAT", "PWR-GPU-PIGTAIL", "CASE-FANS", "PAIRING"]);
const cache = new Map<string, Pair>();

export function pair(a: Part, b: Part): Pair {
  const key = `${a.id}|${b.id}`;
  let r = cache.get(key);
  if (!r) {
    const ev = evaluate(withPart(withPart(emptyBuild(), a.category, a.id), b.category, b.id), cat);
    const issues = ev.issues.filter((i) => !NOT_THIS_PAIR.has(i.code));
    r = { issues, verdict: issues.some((i) => i.severity === "error") ? "no" : issues.some((i) => i.severity === "warning") ? "check" : issues.some((i) => i.code === "UNKNOWN") ? "unknown" : "yes" };
    cache.set(key, r);
  }
  return r;
}
/** The first issue that decided the verdict. */
export const reason = (p: Pair): Issue | null => p.issues.find((i) => i.severity === "error") ?? p.issues.find((i) => i.severity === "warning") ?? null;
/** The parts of a list, grouped by how they get on with `a`. */
export function sortOut<P extends Part>(a: Part, list: P[]): Record<Verdict, P[]> {
  const out: Record<Verdict, P[]> = { yes: [], check: [], no: [], unknown: [] };
  for (const b of list) out[pair(a, b).verdict].push(b);
  return out;
}
