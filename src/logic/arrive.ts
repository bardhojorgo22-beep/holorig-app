/**
 * What the builder opens with, from the address and what this browser remembers. The rule behind it: a link from
 * somebody else never takes the place of your own build, and a link we can't read says so instead of quietly opening
 * something else. Pure.
 */
import { encodeShort, readLink } from "./share";
import type { Catalog } from "./catalog";
import { copyBuild, emptyBuild, MAX_STORAGE, type Build, type Category, type Part } from "./types";
import { withPart } from "./compat";

export type ArrivalKind =
  /** The build you were working on. */ | "own"
  /** A link someone made. Yours stays as it was. */ | "shared"
  /** One of our ready builds, or a link from another page of this site. */ | "starter"
  /** Nothing remembered: the build a first visit starts with. */ | "first"
  | "empty";
export interface Arrival {
  kind: ArrivalKind;
  build: Build;
  /** The name in the link ("" when none). A stranger's text: escape it. */
  name: string;
  /** What went wrong with the link, in plain words. */
  problem: string | null;
  /** The part "#add=" put in. */
  added: Part | null;
}

export interface Known {
  /** The build this browser remembers, or null. */
  last: Build | null;
  /** The code this tab last wrote into the address itself, so a reload isn't taken for somebody's link. */
  mine: string | null;
  /** The visitor came from another page of this site. */
  inside: boolean;
  starter(id: string): Build | null;
  first(): Build;
  label(c: Category): string;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** Put a part in the way the picker would: an extra drive goes next to the ones there are. */
export function addPart(b: Build, p: Part): Build {
  if (p.category !== "storage") return withPart(b, p.category, p.id);
  if (b.storage.includes(p.id)) return copyBuild(b);
  return { ...copyBuild(b), storage: b.storage.length < MAX_STORAGE ? [...b.storage, p.id] : [p.id, ...b.storage.slice(1)] };
}

/** Parts every PC needs are missing: a link cut exactly between two parts looks like an older, shorter one. */
const short = (b: Build): boolean => !b.cpu || !b.motherboard || !b.ram || !b.storage.length || !b.psu || !b.case;

export function arrive(hash: string, cat: Catalog, k: Known): Arrival {
  const home = (problem: string | null = null): Arrival => (k.last ? { kind: "own", build: k.last, name: "", problem, added: null } : { kind: "first", build: k.first(), name: "", problem, added: null });
  const instead = k.last ? "This is your own last build instead." : "This is one of our ready builds instead.";
  const add = /[#&]add=([\w-]+)/.exec(hash);
  if (add) {
    const p = cat.get(add[1].toLowerCase()), base = home();
    return p ? { ...base, kind: "own", build: addPart(base.build, p), added: p } : home(`That part isn't in our list any more. ${instead}`);
  }
  const link = readLink(hash, cat);
  if (link) {
    if (!link.build) return home(`This link is damaged, so we can't open the build in it. Ask for it again, or copy the whole link. ${instead}`);
    const code = encodeShort(link.build), own = code === k.mine || (!!k.last && code === encodeShort(k.last));
    const gone = link.gone.length ? `${link.gone.length === 1 ? "One part" : `${link.gone.length} parts`} in this link ${link.gone.length === 1 ? "isn't" : "aren't"} in our list any more: ${list([...new Set(link.gone)].map(k.label))}.` : null;
    const problem = link.damaged ? "Part of this link got lost on the way, so this may not be the whole build. Ask for the link again." : gone ?? (link.unchecked && !own && short(link.build) ? "This link has only some of the parts of a PC. If you expected more, it was cut short on the way: ask for it again." : null);
    return { kind: own ? "own" : k.inside ? "starter" : "shared", build: link.build, name: link.name, problem, added: null };
  }
  const preset = /[#&]preset=([\w-]+)/.exec(hash);
  if (preset) {
    const b = k.starter(preset[1]);
    return b ? { kind: "starter", build: b, name: "", problem: null, added: null } : home(`We don't have that ready build any more. ${instead}`);
  }
  if (/[#&]empty\b/.test(hash)) return { kind: "empty", build: emptyBuild(), name: "", problem: null, added: null };
  return home();
}
