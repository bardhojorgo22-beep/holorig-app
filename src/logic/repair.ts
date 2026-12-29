/**
 * "Fix it for me": the fewest swaps that clear every compatibility problem in a build.
 *
 * suggestFixes() (compat.ts) offers single swaps, and some picks can't be fixed by one: a DDR4-only CPU in a DDR5 build
 * needs a new board and new memory. This searches several swaps deep, never touches the part you just picked, and
 * prefers fewer changes, then parts priced close to the ones they replace.
 */
import type { Build, Category, Part } from "./types";
import type { Catalog } from "./catalog";
import { evaluate, slowerDrive, stepDown, withPart, type EvalOptions, type Issue } from "./compat";
import { buyable, shownPrice } from "./prices";

export interface Swap { category: Category; /** Which drive (storage only). */ slot: number; from: string | null; to: string }
export interface Repair { build: Build; swaps: Swap[]; /** Price change in USD, or null when a part involved has no price. */ delta: number | null }

const MAX_SWAPS = 5;
/** Partial fixes kept after each round, and candidates tried per category. */
const UNPRICED = 10_000; // sorts after every part with a price
const BEAM = 6, PER_CATEGORY = 3;
/** Losing something you had (less memory, a lower class of card, no Wi-Fi) counts as this many dollars of price difference. */
const STEP_DOWN = 60;
/** So does each warning the swap adds. */
const NEW_WARNING = 40;

function idIn(b: Build, c: Category, slot: number): string | null {
  if (c === "ram" || c === "fan") return b[c]?.id ?? null;
  if (c === "storage") return b.storage[slot] ?? null;
  return b[c];
}

const priceOf = (cat: Catalog, id: string | null): number | null => {
  const p = id ? cat.get(id) : undefined;
  return p ? shownPrice(p) : null;
};

/** One rule can fail twice (memory against the board, and against the CPU), so the parts are in the key. */
const keyOf = (i: Issue) => `${i.code}:${i.parts.join()}`;
const involved = (i: Issue): Category[] => [...new Set([...i.fix, ...i.parts])];

/** spent = price differences so far; cost adds what the warnings left are worth. */
interface Node { build: Build; swaps: Swap[]; issues: Issue[]; cost: number; spent: number }

/**
 * Parts with a current price first; when those can't fix it (or prices have run out), any part still sold. A board with
 * Wi-Fi is only replaced by one without it when nothing else works.
 */
export function repairBuild(build: Build, cat: Catalog, keep: Category | null, opts: EvalOptions = {}): Repair | null {
  const wifi = (p: Part) => !!(p as Part<"motherboard">).specs.wifi, mine = build.motherboard ? cat.get(build.motherboard) : null;
  const keepsWifi = (p: Part) => p.category !== "motherboard" || !mine || !wifi(mine) || wifi(p);
  return search(build, cat, keep, opts, (p) => buyable(p) && keepsWifi(p)) ?? search(build, cat, keep, opts, (p) => p.in_stock !== false && keepsWifi(p)) ?? search(build, cat, keep, opts, (p) => p.in_stock !== false);
}

function search(build: Build, cat: Catalog, keep: Category | null, opts: EvalOptions, usable: (p: Part) => boolean): Repair | null {
  // a problem that only turned "unconfirmed" isn't solved, and with "I need Wi-Fi" on, a board without it is no fix
  const alsoBad = (i: Issue) => !!i.likelyError || i.code === "WIFI";
  const first = evaluate(build, cat, opts), had = new Set(first.issues.filter(alsoBad).map(keyOf));
  const look = (b: Build, ev = evaluate(b, cat, opts)) => ({ issues: ev.issues.filter((i) => i.severity === "error" || (alsoBad(i) && !had.has(keyOf(i)))), warnings: ev.warningCount });
  const start: Node = { build, swaps: [], issues: look(build, first).issues, cost: 0, spent: 0 };
  if (!start.issues.length) return null;
  let beam: Node[] = [start];
  for (let depth = 0; depth < MAX_SWAPS; depth++) {
    const next: Node[] = [];
    const seen = new Set<string>();
    for (const n of beam) {
      const done = new Set(n.swaps.map((s) => `${s.category}${s.slot}`));
      // any part in the problem may change: a rule often only names the part you picked, which is the one to keep
      const cats = new Set(n.issues.flatMap(involved).filter((c) => c !== keep));
      // each drive can be swapped on its own
      const spots = [...cats].flatMap((c): [Category, number][] => (c === "storage" ? n.build.storage.map((_, i): [Category, number] => [c, i]) : [[c, 0]])).filter(([c, i]) => !done.has(`${c}${i}`));
      for (const [c, slot] of spots) {
        const from = idIn(n.build, c, slot);
        const old = priceOf(cat, from), fromPart = from ? cat.get(from) : null;
        const mine = n.issues.filter((i) => involved(i).includes(c)).map(keyOf);
        const found: Node[] = [];
        for (const p of cat.list(c) as Part[]) {
          if (p.id === from || p.discontinued || !usable(p) || (c === "storage" && slowerDrive(fromPart, p))) continue;
          const b = withPart(n.build, c, p.id, slot);
          const { issues, warnings } = look(b);
          if (!mine.some((k) => !issues.some((i) => keyOf(i) === k))) continue;
          const price = shownPrice(p) ?? UNPRICED;
          const spent = n.spent + (old === null ? price : Math.abs(price - old)) + (stepDown(fromPart, p) ? STEP_DOWN : 0);
          found.push({ build: b, issues, spent, cost: spent + NEW_WARNING * Math.max(0, warnings - first.warningCount), swaps: [...n.swaps, { category: c, slot, from, to: p.id }] });
        }
        found.sort((a, b) => a.issues.length - b.issues.length || a.cost - b.cost);
        for (const f of found.slice(0, PER_CATEGORY)) {
          const key = f.swaps.map((s) => s.to).sort().join();
          if (!seen.has(key)) { seen.add(key); next.push(f); }
        }
      }
    }
    next.sort((a, b) => a.issues.length - b.issues.length || a.cost - b.cost);
    if (next[0] && !next[0].issues.length) {
      const { build: fixed, swaps } = next[0];
      const pairs = swaps.map((s) => [priceOf(cat, s.from), priceOf(cat, s.to)] as const);
      const known = pairs.every(([a, b]) => a !== null && b !== null);
      return { build: fixed, swaps, delta: known ? pairs.reduce((t, [a, b]) => t + b! - a!, 0) : null };
    }
    beam = next.slice(0, BEAM);
    if (!beam.length) return null;
  }
  return null;
}
