/**
 * Test helpers: scenarios start from a real, fully compatible build (the 1440p starter) and swap in real
 * catalog parts, optionally with spec overrides, so each rule can be triggered on its own.
 */
import { catalog, resolve, ResolvedBuild } from "../src/logic/catalog";
import { checkBuild, EvalOptions, Issue, RuleId } from "../src/logic/compat";
import { setPriceToday } from "../src/logic/prices";
import type { Build, Category, Part } from "../src/logic/types";

export const TODAY = "2026-12-18";
setPriceToday(TODAY);

export const cat = catalog();

type Patch<C extends Category> = { specs?: Partial<Part<C>["specs"]>; dimensions?: Part["dimensions"]; unverified?: string[]; brand?: string; model?: string };

/** A deep copy of a real part, with optional overrides. Throws on unknown ids so typos fail loudly. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mk<C extends Category = any>(id: string, patch: Patch<C> = {}): Part<C> {
  const p = cat.get(id) as Part<C> | null;
  if (!p) throw new Error(`no part ${id}`);
  const c = structuredClone(p);
  if (patch.specs) Object.assign(c.specs, patch.specs);
  if (patch.dimensions) Object.assign(c.dimensions, patch.dimensions);
  if (patch.unverified) c.unverified = patch.unverified;
  if (patch.brand) c.brand = patch.brand;
  if (patch.model) c.model = patch.model;
  return c;
}

/** The first catalog part matching a predicate (deep-copied). */
export function pick<C extends Category>(c: C, pred: (p: Part<C>) => boolean): Part<C> {
  const p = cat.list(c).find(pred);
  if (!p) throw new Error(`no ${c} matches`);
  return structuredClone(p);
}

/**
 * The rule tests' base build: the 1440p starter as it was when the rule tests were written (a 304 mm, 2.5-slot
 * card), fixed here so changing a preset for prices never changes what a rule test checks. Prices don't matter.
 */
export const RULES_BASE: Build = {
  cpu: "amd-ryzen-7-9800x3d",
  cooler: "thermalright-phantom-spirit-120-se",
  motherboard: "msi-mag-x870e-tomahawk-wifi",
  ram: { id: "kingston-fury-beast-rgb-ddr5-32gb-6000-cl30-kf560c30bbeak2-32", qty: 1 },
  gpu: "asus-prime-geforce-rtx-5070-12gb-oc",
  storage: ["samsung-990-pro-2tb"],
  psu: "corsair-rm850e-2025",
  case: "lian-li-lancool-207",
  fan: null,
};

export function base(): ResolvedBuild {
  return structuredClone(resolve(RULES_BASE, cat));
}

export function run(over: Partial<ResolvedBuild> = {}, opts: EvalOptions = {}) {
  return checkBuild({ ...base(), ...over }, opts);
}

export const codes = (r: { issues: Issue[] }) => r.issues.map((i) => i.code);
export const find = (r: { issues: Issue[] }, code: RuleId) => r.issues.find((i) => i.code === code);
