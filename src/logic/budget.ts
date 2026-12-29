/**
 * What you told us about your PC: the budget and the use ("Build for me" writes them, one tab long), and the parts you
 * already have, which this browser remembers. Nothing here is ever sent anywhere.
 */
import { HAVE_PARTS, type Wishes } from "./guide-link";
import type { Category } from "./types";

export interface Budget { usd: number | null; use?: string; wishes?: Wishes }
const KEY = "holorig.budget", HAVE_KEY = "holorig.have";
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const session = (): KV | null => { try { return typeof sessionStorage !== "undefined" ? sessionStorage : null; } catch { return null; } };
const local = (): KV | null => { try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; } };
const json = (kv: KV | null, k: string): unknown => { try { return JSON.parse(kv?.getItem(k) || "null"); } catch { return null; } };

export function readBudget(kv: KV | null = session()): Budget | null {
  const v = json(kv, KEY) as Partial<Budget> | null;
  if (!v || typeof v !== "object") return null;
  const usd = typeof v.usd === "number" && Number.isFinite(v.usd) && v.usd > 0 ? Math.round(v.usd) : null;
  const wishes = v.wishes && typeof v.wishes === "object" ? { ...v.wishes, have: Array.isArray(v.wishes.have) ? v.wishes.have : [] } : undefined;
  return usd || wishes ? { usd, use: typeof v.use === "string" ? v.use : undefined, wishes } : null;
}
export function writeBudget(b: Budget | null, kv: KV | null = session()): void {
  try { if (b && (b.usd || b.wishes)) kv?.setItem(KEY, JSON.stringify(b)); else kv?.removeItem(KEY); } catch { /* not kept */ }
}

/** Parts you already have, so the build leaves them out on purpose. */
export function readHave(kv: KV | null = local()): Set<Category> {
  const v = json(kv, HAVE_KEY);
  return new Set((Array.isArray(v) ? v : []).filter((c): c is Category => (HAVE_PARTS as readonly string[]).includes(c)));
}
export function writeHave(have: Set<Category>, kv: KV | null = local()): void {
  try { if (have.size) kv?.setItem(HAVE_KEY, JSON.stringify([...have])); else kv?.removeItem(HAVE_KEY); } catch { /* not kept */ }
}
/** The parts in the guide's answers. */
export const haveOf = (w: Wishes | undefined): Set<Category> => new Set((w?.have ?? []).filter((c) => (HAVE_PARTS as readonly string[]).includes(c)) as Category[]);
