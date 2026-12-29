/**
 * What the builder page's pieces share: the build on screen, its check, and the few things they ask each other to do.
 * src/pages/builder.ts fills it in before anything renders.
 */
import { resolve, partName, type Catalog } from "../logic/catalog";
import { evaluate, type Evaluation, type EvalOptions, type Issue } from "../logic/compat";
import type { Budget } from "../logic/budget";
import type { GuideParams } from "../logic/guide-link";
import type { Filters } from "../logic/filter";
import { CATEGORIES, type Build, type Category, type Part } from "../logic/types";
import type { View3D } from "../scene/view3d";
import { CATEGORY_INFO } from "./describe";

export interface State {
  cat: Catalog;
  build: Build;
  ev: Evaluation;
  opts: EvalOptions;
  /** The part whose panel is open. */
  selected: Category | null;
  view: View3D | null;
  lastChanged: Category | null;
  /** "Show unpriced parts" (picker and fix-it suggestions): off by default, remembered for this visit only. */
  showUnpriced: boolean;
  /** The case picker shows small cases first (by litres). */
  sff: boolean;
  /** Each list's filters: kept while you're on the page, so reopening a list doesn't start over. */
  filters: Map<Category, Filters>;
  /** The name this build carries in its link ("" when it has none). */
  name: string;
  /** Looking at a build from someone's link: nothing here replaces the visitor's own remembered build. */
  guest: boolean;
  /** Parts the visitor already has: left out on purpose, so never called missing. */
  have: Set<Category>;
  budget: Budget | null;
}
export const S = { selected: null, view: null, lastChanged: null, showUnpriced: false, filters: new Map(), name: "", guest: false, have: new Set(), budget: null } as unknown as State;

export interface Acts {
  /** Show another build. `changed` flies those parts in. */
  setBuild(next: Build, changed?: Category[], opts?: { sound?: boolean; history?: boolean }): void;
  /** Replace the whole build: a starter, a saved one, the guide's. It's the visitor's own from then on. */
  load(next: Build, said?: string): void;
  /** Turn the shared build on screen into the visitor's own. */
  keep(): void;
  /** Leave the shared build: back to the visitor's own, or to the start. */
  leave(): void;
  openPicker(c: Category, slot?: number): void;
  showCard(c: Category | null): void;
  closeCard(): void;
  removePart(c: Category, slot?: number): void;
  guide(params?: string | GuideParams): void;
  watch(): void;
  /** Show the PC: up to the 3D view, apart and together again. */
  look(): void;
  compare(): void;
  /** Draw everything again (an option changed). */
  refresh(): void;
}
export const act = {} as Acts;

/** What's in the build for a category: one entry per drive, one for the memory kit or fan pack with its quantity. */
export function partsIn(c: Category): { part: Part; qty?: number; slot?: number }[] {
  const rb = resolve(S.build, S.cat);
  switch (c) {
    case "ram": return rb.ram ? [{ part: rb.ram.part, qty: rb.ram.qty }] : [];
    case "fan": return rb.fan ? [{ part: rb.fan.part, qty: rb.fan.qty }] : [];
    case "storage": return rb.storage.map((part, slot) => ({ part, slot }));
    default: {
      const p = (rb as unknown as Record<string, Part | null>)[c];
      return p ? [{ part: p }] : [];
    }
  }
}
export const isEmpty = (): boolean => !CATEGORIES.some((c) => partsIn(c).length);

/** Left out because the visitor has one already. */
export const owned = (c: Category): boolean => !S.guest && S.have.has(c) && !partsIn(c).length;

/** The check, minus what isn't a fault when you already have the part. */
export function check(b: Build): Evaluation {
  const ev = evaluate(b, S.cat, S.opts), has = (c: Category) => { const v = b[c]; return Array.isArray(v) ? v.length > 0 : !!v; };
  const mine = S.guest ? [] : [...S.have].filter((c) => !has(c));
  if (!mine.length) return ev;
  const issues = ev.issues.flatMap((i) => {
    if (i.code === "IGPU-NEEDED" && mine.includes("gpu")) return [];
    if (i.code !== "MISSING") return [i];
    const parts = i.parts.filter((c) => !mine.includes(c));
    return parts.length ? [{ ...i, parts }] : [];
  });
  const errorCount = issues.filter((i) => i.severity === "error").length;
  return { ...ev, issues, errorCount, status: errorCount ? "error" : issues.some((i) => i.code === "MISSING") ? "incomplete" : ev.warningCount ? "warning" : "ok" };
}

/** The part an issue is about: the one to change, else the first one named. Always a part that's in the build. */
export const ownerOf = (i: Issue): Category => [...i.fix, ...i.parts].find((c) => partsIn(c).length) ?? i.parts[0];

/** The parts a PC can't do without that aren't picked yet, in the order to pick them. */
export function missing(): Category[] {
  const m = S.ev.issues.find((i) => i.code === "MISSING")?.parts ?? [], need = (code: string) => S.ev.issues.some((i) => i.code === code && i.severity === "error");
  return [...m, ...(need("COOL-STOCK") && !S.build.cooler && !m.includes("cooler") ? ["cooler" as const] : []), ...(need("IGPU-NEEDED") && !m.includes("gpu") ? ["gpu" as const] : [])];
}

/** The same words and counts on the 3D view, above the list and on a shared build. "Compatible" only when nothing is wrong. */
export function verdict(): string {
  const many = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`, { errorCount: e, likelyErrorCount: l } = S.ev, w = S.ev.warningCount - l;
  const left = S.ev.issues.find((i) => i.code === "MISSING")?.parts.length ?? 0;
  const bits = [...(e ? [`${many(e, "problem")} to fix`] : left ? [`${many(left, "part")} to go`] : []), ...(l ? [many(l, "likely problem")] : []), ...(w ? [many(w, "heads-up")] : [])];
  return bits.length ? bits.join(" · ") + (bits.length === 1 && !e && !left ? " to check" : "") : "Compatible";
}

export function severityFor(c: Category): "error" | "warning" | null {
  let s: "error" | "warning" | null = null;
  for (const i of S.ev.issues) {
    if (!i.parts.includes(c) || i.severity === "info" || i.code === "MISSING") continue;
    if (i.severity === "error") return "error";
    s = "warning";
  }
  return s;
}

/** "Choose a graphics card", "Compare graphics cards": the names in a sentence. */
export const ONE: Record<Category, string> = { cpu: "a CPU", cooler: "a CPU cooler", motherboard: "a motherboard", ram: "memory", gpu: "a graphics card", storage: "a drive", psu: "a power supply", case: "a case", fan: "case fans" };
export const MANY: Record<Category, string> = { cpu: "CPUs", cooler: "CPU coolers", motherboard: "motherboards", ram: "memory", gpu: "graphics cards", storage: "drives", psu: "power supplies", case: "cases", fan: "case fans" };
/** A label inside a sentence: "memory", but still "CPU". */
export const inText = (label: string): string => (/^[A-Z]{2}/.test(label) ? label : label.toLowerCase());
export const labelOf = (c: Category): string => CATEGORY_INFO[c].label;
export const nameOf = (id: string | null): string => { const p = id ? S.cat.get(id) : undefined; return p ? partName(p) : ""; };

/** Some browsers refuse storage (blocked cookies, some embedded pages): the builder still has to work. */
export const stored = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
export const store = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
