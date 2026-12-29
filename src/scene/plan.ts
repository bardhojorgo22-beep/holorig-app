/**
 * What goes where inside the case, worked out from the parts' real measurements (millimetres on the makers' pages).
 * Everything is drawn at one scale, so what you see is what you get: a card with 71 mm to spare shows a 71 mm gap, a
 * card that is too long sticks out of the front, a 360 mm radiator is as long as three 120 mm fans.
 * The case is one generic model stretched to the real length, height and width (small sandwich-style cases can't be shown
 * smaller than the parts inside need). Pure: no three.js, so it can be tested without a graphics chip.
 *
 * Axes: x right (the case's front is +x), y up, z toward the glass side; origin = middle of the case. Units: cm.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { RadPosition } from "../logic/types";
import type { PartKind } from "./parts";
import type { Vec3 } from "./visualSpec";

/** Centimetres in the model per real millimetre: a 456 mm long mid tower is 20 cm long. */
export const CM = 0.0438;
const r2 = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export type CaseClass = "Full" | "ATX" | "mATX" | "ITX";
export type BoardClass = "ATX" | "mATX" | "ITX";

/** Used when no case is picked yet, or its maker gives no outer size. */
export const CASE_SIZE: Record<CaseClass, Vec3> = { Full: [22, 23.5, 10.5], ATX: [20, 20, 9.5], mATX: [18.5, 17.5, 9.5], ITX: [16.5, 15, 9] };
/** Smallest height the drawn insides fit in: lid, board and power supply cover on top of each other. */
const MIN_HEIGHT: Record<CaseClass, number> = { Full: 19.2, ATX: 19.2, mATX: 16.9, ITX: 14.9 };
const MIN_LENGTH: Record<CaseClass, number> = { Full: 18, ATX: 18, mATX: 16, ITX: 15 };
export const BOARD_SIZE: Record<BoardClass, Vec3> = { ATX: [11, 13.5, 0.5], mATX: [11, 11.2, 0.5], ITX: [7.6, 7.6, 0.5] };

export function caseClass(rb: ResolvedBuild): CaseClass {
  switch (rb.case?.specs.type) {
    case "Full Tower": return "Full";
    case "Micro-ATX": return "mATX";
    case "Mini-ITX":
    case "SFF": return "ITX";
  }
  return "ATX";
}

/** Board size class (E-ATX boards draw as ATX). */
export function boardClass(rb: ResolvedBuild): BoardClass {
  const f = rb.motherboard?.specs.form_factor ?? (caseClass(rb) === "ITX" ? "Mini-ITX" : caseClass(rb) === "mATX" ? "Micro-ATX" : "ATX");
  return f === "Mini-ITX" ? "ITX" : f === "Micro-ATX" ? "mATX" : "ATX";
}

/** The case as drawn: its real length, height and width, never too small for what's drawn inside. */
export function caseSize(rb: ResolvedBuild): Vec3 {
  const cc = caseClass(rb), d = rb.case?.dimensions, s = CASE_SIZE[cc];
  if (!d?.length_mm || !d.height_mm || !d.width_mm) return s;
  const room = (2 * ((rb.case!.specs.max_gpu_length_mm ?? 0) * CM + SLOT_WALL)) / (1 + FRONT_WALL); // the longest card it takes has to fit in the drawing too
  return [r2(clamp(Math.max(d.length_mm * CM, room), MIN_LENGTH[cc], 26)), r2(clamp(d.height_mm * CM, MIN_HEIGHT[cc], 25)), r2(clamp(d.width_mm * CM, 9, 10.8))];
}

/** Top of the power supply cover (lower in small cases, which take a small power supply). */
export const shroudTop = (caseH: number): number => -caseH / 2 + Math.max(0.235 * caseH, clamp(3.85 + (caseH - 14.9) * 0.45, 3.85, 4.75));
/** Where the case model's front and back walls are on the inside, as a share of half its length. */
export const FRONT_WALL = 0.815, BACK_WALL = 0.918;
/** Inside of the back wall, where a graphics card's bracket is screwed on, from the outside of the case. */
export const SLOT_WALL = 0.62;

/** The board sits against the back of the case, just under the lid, like in a real one. */
export function boardCentre(box: Vec3, board: Vec3): Vec3 {
  return [-box[0] / 2 + 0.8 + board[0] / 2, box[1] / 2 - 0.75 - board[1] / 2, -box[2] / 2 + 0.75];
}

// ------------------------------------------------------------------ sizes of the parts
/** Graphics card: length, height off its slot, thickness. */
export function gpuSize(rb: ResolvedBuild): Vec3 {
  const g = rb.gpu, len = g?.specs.length_mm ?? 290; // typical card when the exact length isn't on file
  const slots = g?.specs.slot_thickness ?? 2.5;
  return [r2(clamp(len * CM, 6, 17)), r2(clamp((g?.dimensions.width_mm ?? 125) * CM, 4.2, 6.8)), r2(clamp(slots * 0.86, 1.5, 3.4))];
}

/** Every card in the catalog up to this long (mm) has two fans when its maker states the number; the longer ones have three. */
const TWO_FANS_UP_TO = 275;
/** Fans on the card's cooler: the maker's number, else what the name says ("2X", "Trio"), else what suits its length. */
export function gpuFanCount(rb: ResolvedBuild): number {
  const g = rb.gpu;
  if (g?.specs.fan_count) return clamp(g.specs.fan_count, 1, 3);
  const name = g?.model ?? "";
  if (/\b2X\b|dual|founders/i.test(name)) return 2; // every Founders Edition of the RTX 40 and 50 series has two
  if (/\b3X\b|trio|triple/i.test(name)) return 3;
  return (g?.specs.length_mm ?? 290) <= TWO_FANS_UP_TO ? 2 : 3;
}

/** Memory: how far a stick stands off the board (34 mm plain, about 46 mm with lights). */
export const ramDepth = (rb: ResolvedBuild): number => r2(clamp((rb.ram?.part.specs.height_mm ?? 34) * 0.042, 1.2, 2.2));

export interface AirCooler { size: Vec3; fans: number; fan: number; low: boolean; /** the plain round one from the CPU's box */ boxed?: true }
/** No cooler picked, but the CPU comes with one: that one is drawn, as a small plain cooler (its size isn't on file). */
export const boxCooler = (rb: ResolvedBuild): boolean => !rb.cooler && rb.cpu?.specs.cooler_included === true;
/** Air cooler as it stands on the board: along the board (depth with its fans, width), and out from it (height). */
export function airCooler(rb: ResolvedBuild): AirCooler {
  if (boxCooler(rb)) return { size: [4.4, 4.4, 2.5], fans: 1, fan: 3.9, low: true, boxed: true };
  const c = rb.cooler, d = c?.dimensions, h = c?.specs.height_mm ?? d?.height_mm ?? (c?.specs.low_profile ? 47 : 155);
  const low = c?.specs.low_profile === true || h < 90;
  const a = d?.width_mm ?? 125, b = d?.depth_mm ?? (low ? 110 : 100);
  const fan = c?.specs.fan_size_mm ?? 120;
  // makers disagree on which side is "width": a tower's long side is the one its fan sits on
  const wide = Math.max(a, b), deep = Math.min(a, b);
  const fans = clamp(c?.specs.fan_count ?? (deep >= 100 ? 2 : 1), 1, 2);
  return { size: [r2(clamp(deep * CM, 2.4, 7)), r2(clamp(wide * CM, 3.6, 6.8)), r2(clamp(h * CM, 1.4, 7.6))], fans, fan: r2(Math.min(fan, wide) * CM), low };
}

// ------------------------------------------------------------------ fans and radiators
export type Spot = "front" | "rear" | "top" | "floor" | "side";
export interface FanGroup { n: number; mm: number; rgb: boolean; at: Spot | null }
/** Fans on the floor are drawn flat, half sunk into the power supply cover. */
export const FLAT = 0.42;
export interface CaseFan { at: Spot; pos: Vec3; axis: "x" | "y" | "z"; /** frame size, cm */ size: number; rgb: boolean }
export interface Radiator { at: Spot; centre: Vec3; axis: "x" | "y" | "z"; length: number; width: number; thick: number; fans: number; /** pitch, cm */ fan: number; /** height at which the hoses are plugged in, when it stands upright */ hoses: number }
/** Which way each place usually moves air: into the case, or out of it. */
export const BLOWS: Record<Spot, "in" | "out"> = { front: "in", side: "in", floor: "in", rear: "out", top: "out" };

const spotOf = (s: string): Spot | null =>
  /rear/i.test(s) ? "rear" : /bottom|shroud/i.test(s) ? "floor" : /\btop\b/i.test(s) ? "top" : /\bside\b/i.test(s) ? "side" : /front/i.test(s) ? "front" : null;

/**
 * The fans that come with a case, read from the maker's wording kept in the data ("2x 140mm ARGB front, 1x 120mm rear",
 * "3x 120mm Aspect 12 (2 front, 1 rear)"). Nothing stated = nothing drawn.
 */
export function includedFans(text: string | null | undefined): FanGroup[] {
  if (!text || /^none/i.test(text)) return [];
  const out: FanGroup[] = [];
  for (const part of text.split(/[,+;](?![^()]*\))/)) {
    const inner = /\(([^)]*)\)/.exec(part)?.[1] ?? "", bare = part.replace(/\([^)]*\)/g, "");
    const count = /(\d+)\s*x\b/i.exec(bare);
    if (!count && !/\bfans?\b/i.test(bare)) continue; // "pre-installed" and the like
    let n = count ? Number(count[1]) : 3, mm = Number(/(\d{3})\s*mm/.exec(bare)?.[1] ?? /-(\d{3})\b/.exec(bare)?.[1] ?? 120);
    if (mm >= 240) { n *= Math.round(mm / 120); mm = 120; } // three fans in one frame
    const rgb = /RGB/i.test(bare);
    const split = [...inner.matchAll(/(\d+)\s+(front|rear|top|bottom|side)/gi)];
    if (split.length) for (const m of split) out.push({ n: Number(m[1]), mm, rgb, at: spotOf(m[2]) });
    else out.push({ n, mm, rgb, at: /not stated/i.test(inner) ? null : spotOf(bare) });
  }
  return out;
}

const RAD_SPOT: Record<RadPosition, Spot> = { front: "front", top: "top", rear: "rear", side: "side", bottom: "floor" };

/** The all-in-one cooler's radiator, at its real length and thickness, where the compatibility check mounted it. */
export function radiatorAt(rb: ResolvedBuild, mount: RadPosition | null, box: Vec3): Radiator | null {
  const c = rb.cooler;
  if (c?.specs.type !== "aio") return null;
  const mm = c.specs.radiator_mm ?? 240, pitch = mm % 140 === 0 ? 140 : 120, n = Math.max(1, Math.round(mm / pitch));
  const length = r2((c.dimensions.radiator_length_mm ?? mm + 38) * CM), width = r2(pitch * CM), thick = r2((c.specs.radiator_thickness_mm ?? 27) * CM);
  const at = RAD_SPOT[mount ?? "top"], [w, h, d] = box.map((x) => x / 2);
  /** At the front the hoses go in at the bottom (so no air gets trapped in the pump), as far as the power supply cover allows. */
  const low = (y: number) => Math.max(y - length / 2 + 0.8, shroudTop(box[1]) + 1.2);
  /** Centred between `lo` and `hi`; when it's tight against `hi`, but never through the end of the case. */
  const along = (lo: number, hi: number, end: number) => (length > hi - lo ? Math.max(hi - length / 2, end + 0.1 + length / 2) : (lo + hi) / 2);
  const base = { at, length, width, thick, fans: n, fan: r2(pitch * CM), hoses: 0 };
  const zMid = d - 0.75 - width / 2; // toward the glass, clear of the board's heatsinks
  switch (at) {
    case "top": return { ...base, axis: "y", centre: [along(-w + 1.45, FRONT_WALL * w + 0.1, -BACK_WALL * w), h - 0.45 - thick / 2, zMid] };
    case "floor": return { ...base, axis: "y", centre: [along(-w + 0.9, w - 2.4, -w), shroudTop(box[1]) + thick / 2, zMid] };
    case "front": { const y = along(-h + 0.5, h - 1.3, -h); return { ...base, axis: "x", centre: [FRONT_WALL * w - 0.02 - thick / 2, y, 0], hoses: low(y) }; }
    case "side": { const y = along(-h + 0.5, h - 1.3, -h); return { ...base, axis: "z", centre: [FRONT_WALL * w - 0.1 - width / 2, y, -d + 0.4 + thick / 2], hoses: y + length / 2 - 1.4 }; }
    case "rear": { const y = h - 1.5 - Math.max(length, width) / 2; return { ...base, axis: "x", centre: [-BACK_WALL * w + 0.02 + thick / 2, y, -0.4], hoses: low(y) }; }
  }
}

/** Every fan in the case (not the cooler's own): the ones that come with it, then the ones you picked in the free places. */
export function caseFans(rb: ResolvedBuild, box: Vec3, rad: Radiator | null): CaseFan[] {
  const [w, h, d] = box.map((x) => x / 2), bay = rb.storage.some((s) => !s.specs.form_factor.startsWith("M.2"));
  const room: Record<Spot, number> = { front: box[1] - 2.1, rear: 5.4, top: box[0] - 2.4, floor: bay ? box[0] - 9.6 : box[0] - 4, side: box[1] - Math.max(0.235 * box[1], 4.75) - 1.6 };
  if (rad) room[rad.at] = 0;
  if (rad?.at === "top") room.front -= 1.6; // the radiator needs the top corner
  const most: Record<Spot, number> = { front: 3, rear: 1, top: 3, floor: 3, side: 3 };
  const got: Record<Spot, { mm: number; rgb: boolean }[]> = { front: [], rear: [], top: [], floor: [], side: [] };
  const used = (s: Spot) => got[s].reduce((a, f) => a + f.mm * CM, 0);
  /** Fans that nearly fit are drawn a little smaller (15 %) rather than left out. */
  const put = (s: Spot, f: { mm: number; rgb: boolean }, squeeze = 1.15) => got[s].length < most[s] && used(s) + f.mm * CM <= room[s] * squeeze && !!got[s].push(f);
  const support = rb.case?.specs.radiator_support;
  // the places the maker lists for radiators take fans too: those first
  const takes: Record<Spot, boolean> = { rear: !!support?.rear?.length, front: !!support?.front?.length, top: !!support?.top?.length, floor: !!support?.bottom?.length, side: !!support?.side?.length };
  const spots = (["rear", "front", "top", "floor", "side"] as Spot[]).sort((a, b) => Number(takes[b]) - Number(takes[a]));
  const anywhere = (f: { mm: number; rgb: boolean }, first: Spot[]) => first.some((s) => put(s, f)) || spots.some((s) => put(s, f, 1)) || spots.some((s) => put(s, f));

  const own: FanGroup[] = rb.case ? includedFans(rb.case.specs.included_fans) : rb.fan ? [] : [{ n: 3, mm: 120, rgb: false, at: "front" }, { n: 1, mm: 120, rgb: false, at: "rear" }];
  for (const g of own) for (let i = 0; i < g.n; i++) {
    const main: Spot = support?.front && !support.front.length && support.side?.length ? "side" : "front";
    // place not stated: one alone goes at the back, a set goes in the front with the fourth at the back
    anywhere(g, g.at ? [g.at] : g.n === 1 || i === 3 ? ["rear"] : [main]);
  }
  if (rb.fan) {
    const f = rb.fan.part.specs;
    for (let i = 0; i < Math.min(10, f.pack_count * rb.fan.qty); i++) anywhere({ mm: f.size_mm, rgb: f.rgb === true }, []);
  }

  // a long radiator under the lid reaches the back: the fan there sits below it
  const underRad = rad?.at === "top" && rad.centre[0] - rad.length / 2 < -BACK_WALL * w + 1.2 ? rad.thick + 25 * CM + 0.5 : 0.9;
  const out: CaseFan[] = [];
  // a case's longest card is measured up to its front fans, so that is where they are
  const limit = rb.case?.specs.max_gpu_length_mm;
  const wall = FRONT_WALL * w - 0.58, frontX = limit ? clamp(-w + SLOT_WALL + limit * CM + 0.6, wall - 1.5, wall) : wall;
  for (const at of ["front", "rear", "top", "floor", "side"] as Spot[]) {
    const k = Math.min(1, room[at] / Math.max(0.01, used(at)));
    let along = 0;
    for (const f of got[at]) {
      const size = r2(f.mm * CM * k), mid = along + size / 2, zMid = d - 0.75 - size / 2;
      along += size;
      const top = h - 1.35 - (at === "front" && rad?.at === "top" ? 1.6 : 0);
      const pos: Vec3 =
        at === "front" ? [frontX, top - mid, 0]
        : at === "rear" ? [-BACK_WALL * w + 0.58, h - underRad - mid, Math.min(-d + 2.75 + size / 2, d - 0.5 - size / 2)] // in front of the board's connectors
        : at === "top" ? [-BACK_WALL * w + 1.2 + mid, h - 0.95, zMid]
        : at === "floor" ? [-w + 1.2 + mid, shroudTop(box[1]) + 0.27, zMid]
        : [FRONT_WALL * w - 0.1 - size / 2, h - 1.35 - mid, -d + 0.95];
      out.push({ at, pos: pos.map(r2) as Vec3, axis: at === "front" || at === "rear" ? "x" : at === "side" ? "z" : "y", size, rgb: f.rgb });
    }
  }
  return out;
}

// ------------------------------------------------------------------ places
export interface Plan {
  box: Vec3;
  board: Vec3;
  gpu: Vec3;
  /** Where the longest card this case takes would end (x), from its maker's limit; null = not stated. */
  gpuLimit: number | null;
  /** Where each part's origin sits when it's installed. */
  seat: Record<PartKind, Vec3>;
  fans: CaseFan[];
  radiator: Radiator | null;
}

/** The maker's limit for the card's length, as a place in the drawing. A front radiator takes its thickness and its fans'. */
function gpuLimit(rb: ResolvedBuild, rad: Radiator | null, box: Vec3): number | null {
  const s = rb.case?.specs;
  if (!s?.max_gpu_length_mm) return null;
  const front = rad?.at === "front", mm = front && s.max_gpu_length_with_front_rad_mm ? s.max_gpu_length_with_front_rad_mm : s.max_gpu_length_mm;
  return -box[0] / 2 + SLOT_WALL + mm * CM;
}

/** Outside size of the power supply as drawn (width of its back is hidden; x is its depth). */
export const psuSize = (rb: ResolvedBuild): Vec3 => (/^SFX/.test(rb.psu?.specs.form_factor ?? "") ? [5.2, 3.2, 5] : [6.6, 3.8, 6.2]);

export function makePlan(rb: ResolvedBuild, mount: RadPosition | null = null): Plan {
  const box = caseSize(rb), board = BOARD_SIZE[boardClass(rb)], [w, h] = [box[0] / 2, box[1] / 2];
  const b = boardCentre(box, board), kx = board[0] / 11, ky = board[1] / 13.5;
  const radiator = radiatorAt(rb, mount, box), fans = caseFans(rb, box, radiator);
  const gpu = gpuSize(rb), psu = psuSize(rb);
  const cpu: Vec3 = [b[0] + 0.5 * kx, b[1] + 3 * ky, b[2] + 0.4];
  // the card: its bracket at the slots in the back wall, at the board's top long slot, below the cooler and above the cover
  const bay = rb.storage.filter((s) => !s.specs.form_factor.startsWith("M.2")).length;
  const inBay = -w + SLOT_WALL + gpu[0] > w * 0.395 - 1.75 ? bay * 0.45 : 0; // drives lying under the end of a long card
  const floor = shroudTop(box[1]) + Math.max(radiator?.at === "floor" ? radiator.thick + 1.3 : fans.some((f) => f.at === "floor") ? 0.58 : 0.1, 0.1 + inBay);
  const air = rb.cooler?.specs.type === "air" || boxCooler(rb) ? airCooler(rb) : null;
  const rear = fans.find((f) => f.at === "rear");
  const under = Math.min(air ? cpu[1] - air.size[1] / 2 - 0.1 : h - 1, rear ? rear.pos[1] - rear.size / 2 - 0.05 : h - 1);
  const gy = Math.max(floor + gpu[1] / 2, Math.min(b[1] - 3.5 * ky, under - gpu[1] / 2));
  if (rear) { // squeezed between a radiator and the card: a little smaller rather than through either
    const top = rear.pos[1] + rear.size / 2, size = Math.min(rear.size, top - gy - gpu[1] / 2 - 0.05);
    rear.pos[1] = top - size / 2;
    rear.size = size;
  }
  // clear of the memory sticks where the two cross
  const ramY = Math.min(b[1] + 3 * ky, b[1] + board[1] / 2 - 3.05), ramX = b[0] + 4.5 * kx, ramTop = 0.3 + ramDepth(rb);
  const over = gy + gpu[1] / 2 > ramY - 3 && -w + SLOT_WALL + gpu[0] > ramX - 1;
  const lift = radiator?.at === "side" ? radiator.thick - 0.3 : 0;
  const p = psu[0] / 6.6;
  return {
    box, board, gpu, fans, radiator,
    gpuLimit: gpuLimit(rb, radiator, box),
    seat: {
      PCCase: [0, 0, 0],
      CaseSidePanel: [0, 0, box[2] / 2],
      Motherboard: b,
      CPU: cpu,
      CPUCooler: [cpu[0], cpu[1], b[2] + 2.3],
      RAM: [ramX, ramY, b[2] + 1],
      GPU: [-w + SLOT_WALL + gpu[0] / 2, gy, b[2] + Math.max(1.25 + lift, over ? ramTop + 0.1 : 0) + gpu[2] / 2],
      PSU: [-BACK_WALL * w + 0.04 + 3.3 * p, -h + 0.35 + 2.05 * p, -0.5],
      Storage: [w * 0.395, shroudTop(box[1]), 0],
    },
  };
}
