/**
 * The parts catalog: all of data/parts/*.json, indexed by id and category.
 * A Catalog is a plain object so tests can build small fake catalogs.
 */
import type { Build, Category, Part, SpecsByCategory } from "./types";
import { CATEGORIES } from "./types";

import { currentShop, shopParts } from "./shop";

import cpu from "../../data/parts/cpu.json";
import cooler from "../../data/parts/cooler.json";
import motherboard from "../../data/parts/motherboard.json";
import ram from "../../data/parts/ram.json";
import gpu from "../../data/parts/gpu.json";
import storage from "../../data/parts/storage.json";
import psu from "../../data/parts/psu.json";
import pcCase from "../../data/parts/case.json";
import fan from "../../data/parts/fan.json";

export class Catalog {
  private byId = new Map<string, Part>();
  private byCat = new Map<Category, Part[]>();

  constructor(parts: Part[]) {
    for (const c of CATEGORIES) this.byCat.set(c, []);
    for (const p of parts) {
      this.byId.set(p.id, p);
      this.byCat.get(p.category)?.push(p);
    }
  }

  get<C extends Category>(id: string | null | undefined, category?: C): Part<C> | null {
    if (!id) return null;
    const p = this.byId.get(id);
    if (!p || (category && p.category !== category)) return null;
    return p as Part<C>;
  }

  list<C extends Category>(category: C): Part<C>[] {
    return (this.byCat.get(category) ?? []) as Part<C>[];
  }

  all(): Part[] {
    return [...this.byId.values()];
  }
}

const ROWS = [cpu, cooler, motherboard, ram, gpu, storage, psu, pcCase, fan].flat() as unknown as Part[];
let shared: Catalog | null = null;

/** Parts only shops get (data/shop-parts.json): the shop pages carry them, so the free site neither shows nor loads them. */
const pageParts = (): Part[] => { const e = typeof document !== "undefined" && document.getElementById?.("shop-parts"); return e ? JSON.parse(e.textContent || "[]") : []; };

/** Every part a shop can sell: the site's parts and the shop-only ones (Node passes those in). */
export const fullCatalog = (extra: Part[] = pageParts()): Catalog => new Catalog([...ROWS, ...extra]);

/** The site catalog (lazy singleton); on a shop's page, that shop's parts and prices. */
export function catalog(): Catalog {
  if (!shared) {
    const shop = currentShop();
    shared = new Catalog(shop ? shopParts([...ROWS, ...pageParts()], shop) : ROWS);
  }
  return shared;
}

/** Resolved parts of a build (null where not picked or unknown id). */
export interface ResolvedBuild {
  cpu: Part<"cpu"> | null;
  cooler: Part<"cooler"> | null;
  motherboard: Part<"motherboard"> | null;
  ram: { part: Part<"ram">; qty: number } | null;
  gpu: Part<"gpu"> | null;
  storage: Part<"storage">[];
  psu: Part<"psu"> | null;
  case: Part<"case"> | null;
  fan: { part: Part<"fan">; qty: number } | null;
}

export function resolve(b: Build, cat: Catalog): ResolvedBuild {
  const ramPart = b.ram ? cat.get(b.ram.id, "ram") : null;
  const fanPart = b.fan ? cat.get(b.fan.id, "fan") : null;
  return {
    cpu: cat.get(b.cpu, "cpu"),
    cooler: cat.get(b.cooler, "cooler"),
    motherboard: cat.get(b.motherboard, "motherboard"),
    ram: ramPart && b.ram ? { part: ramPart, qty: Math.max(1, b.ram.qty | 0) } : null,
    gpu: cat.get(b.gpu, "gpu"),
    storage: b.storage.map((id) => cat.get(id, "storage")).filter((p): p is Part<"storage"> => !!p),
    psu: cat.get(b.psu, "psu"),
    case: cat.get(b.case, "case"),
    fan: fanPart && b.fan ? { part: fanPart, qty: Math.max(1, b.fan.qty | 0) } : null,
  };
}

/** Short display name: "AMD Ryzen 5 9600X". */
export function partName(p: Part): string {
  return p.model.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.model : `${p.brand} ${p.model}`;
}

export type { SpecsByCategory };
