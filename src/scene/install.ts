/**
 * How each part goes into the PC. Pure math (cm, relative to the part's seat), so it can be tested without a GPU.
 *
 * A part is carried in from outside the case, lines up in front of its slot, waits a beat, then is pushed home:
 *   - the power supply slides in through the opening at the back;
 *   - the board, CPU, cooler, memory, drives and graphics card come in through the open glass side;
 *   - the case is the exception: its open side slides over the parts from behind.
 * Taking a part out is the same route backwards, only quicker.
 */
import type { PartKind } from "./parts";
import type { Vec3 } from "./visualSpec";

interface Route {
  /** Unit vector pointing out of the slot. */
  dir: Vec3;
  /** Where the part comes from: this far out along `dir`, and this far off to the side. */
  far: number;
  side: Vec3;
  /** Lined up, clear of the slot, this far out. */
  gap: number;
  /** Share of the time spent getting lined up; the rest is the push. */
  lineUp: number;
}

const ROUTE: Record<PartKind, Route> = {
  PCCase: { dir: [0, 0, -1], far: 34, side: [0, 0, 0], gap: 12, lineUp: 0.4 },
  CaseSidePanel: { dir: [0, 0, 1], far: 10, side: [0, 0, 0], gap: 2, lineUp: 0.6 },
  Motherboard: { dir: [0, 0, 1], far: 20, side: [4, 2, 0], gap: 3, lineUp: 0.6 },
  CPU: { dir: [0, 0, 1], far: 17, side: [6, 3, 0], gap: 1.8, lineUp: 0.62 },
  CPUCooler: { dir: [0, 0, 1], far: 18, side: [6, 3, 0], gap: 2.6, lineUp: 0.6 },
  RAM: { dir: [0, 0, 1], far: 17, side: [7, 2, 0], gap: 2.2, lineUp: 0.62 },
  GPU: { dir: [0, 0, 1], far: 19, side: [6, -2, 0], gap: 2.8, lineUp: 0.6 },
  PSU: { dir: [-1, 0, 0], far: 17, side: [0, 2.5, 5], gap: 9, lineUp: 0.42 },
  Storage: { dir: [0, 0, 1], far: 16, side: [6, 0, 0], gap: 2.6, lineUp: 0.6 },
};

/** Order a real build goes together in (an M.2 stick before the cooler, which can cover its slot); several new parts at once follow it, a beat apart. */
export const BUILD_ORDER: PartKind[] = ["PCCase", "PSU", "Motherboard", "CPU", "Storage", "CPUCooler", "RAM", "GPU"];

export const IN_SECONDS = 1.15;
/** An M.2 stick is slid in at an angle and then pressed flat: time to see both. */
export const M2_IN_SECONDS = 2;
export const OUT_SECONDS = 0.6;
/** Highlight after a part is seated. */
export const GLOW_SECONDS = 0.6;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : Number.isFinite(v) ? v : 0);
export const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Offset from the seat at progress `u` (0 = outside, 1 = seated). Never overshoots into the slot. */
export function routeOffset(kind: PartKind, u: number): Vec3 {
  const r = ROUTE[kind];
  const x = clamp01(u);
  const a = smooth(x / r.lineUp);
  // the side step finishes before the part is lined up, so the last stretch is dead straight
  const b = 1 - smooth(x / (r.lineUp * 0.85));
  const push = smooth((x - r.lineUp - 0.06) / (1 - r.lineUp - 0.06));
  const along = x < r.lineUp ? r.far + (r.gap - r.far) * a : r.gap * (1 - push);
  return [0, 1, 2].map((i) => r.dir[i] * along + r.side[i] * b) as Vec3;
}

/** Parts appear at the far end of the route by growing quickly, never by blinking into existence in the slot. */
export function routeScale(u: number): number {
  return 0.001 + 0.999 * smooth(clamp01(u) / 0.16);
}

/** True for parts that go in through the glass side, so the glass has to open first. */
export function throughGlass(kind: PartKind): boolean {
  return kind !== "PSU" && kind !== "PCCase" && kind !== "CaseSidePanel";
}

/** Where the cooler is held while the CPU under it is changed: straight off the CPU first, then aside. */
export function heldAside(a: number): Vec3 {
  const s = smooth((a - 0.3) / 0.7);
  return [9 * s, 4 * s, 9 * smooth(a / 0.55)];
}
