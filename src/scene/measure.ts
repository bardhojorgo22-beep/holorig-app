/**
 * What the 3D view can show about sizes and air, worked out from the build in plain numbers (cm in the scene, like
 * plan.ts), so it can be tested without a GPU: a drinks can next to the PC, the room left for the graphics card, and
 * which way each fan blows.
 */
import type { ResolvedBuild } from "../logic/catalog";
import type { Clearance } from "../logic/compat";
import { BLOWS, CM, type CaseFan, type Plan, type Spot } from "./plan";
import type { Vec3 } from "./visualSpec";

/** An ordinary 33 cl drinks can: 11.5 cm tall, 6.6 cm across. */
export const CAN_MM = { height: 115, width: 66 };

export interface SizeFacts {
  /** Scene cm per real mm in this drawing. Very small and unmeasured cases are drawn a little larger than they are; the can grows with them. */
  scale: number;
  /** The maker's outside measurements, in mm. */
  height: number; width: number; depth: number;
  /** "46 cm tall, 21 cm wide, 45 cm deep" */
  text: string;
}

const cm = (mm: number): string => String(Math.round(mm / 10));

/** Null when the maker's page doesn't give the case's size: then there is nothing honest to compare. */
export function sizeFacts(rb: ResolvedBuild, box: Vec3): SizeFacts | null {
  const d = rb.case?.dimensions, h = d?.height_mm, w = d?.width_mm, l = d?.length_mm;
  if (!h || !w || !l) return null;
  return { scale: box[1] / h, height: h, width: w, depth: l, text: `${cm(h)} cm tall, ${cm(w)} cm wide, ${cm(l)} cm deep` };
}

/** The room left past the end of the card, as a line to draw. */
export interface Gap { from: Vec3; to: Vec3; text: string; tone: "ok" | "tight" | "over" }

export function gpuGap(plan: Plan, clearances: Clearance[], tight = 10): Gap | null {
  const c = clearances.find((x) => x.id === "gpu-length");
  if (!c) return null;
  const [x, y, z] = plan.seat.GPU, end = x + plan.gpu[0] / 2, at = z + plan.gpu[2] / 2;
  const spare = Math.round(c.spare);
  return {
    from: [end, y, at], to: [end + c.spare * CM, y, at],
    text: spare < 0 ? `${-spare} mm too long` : spare === 0 ? "Fits exactly" : `${spare} mm spare`,
    tone: spare < 0 ? "over" : spare < tight ? "tight" : "ok",
  };
}

/** Said wherever the airflow is shown: it is a rule of thumb, not a measurement. */
export const AIRFLOW_NOTE = "Blue air goes in, orange air comes out. This shows which way fans usually push air in a case; it isn't a simulation.";

/** One streak of moving air: where it starts, how it travels, and whether it's cool air in or warm air out. */
export interface Streak { from: Vec3; dir: Vec3; length: number; out: boolean; phase: number }

const AXIS = { x: 0, y: 1, z: 2 } as const;
/** Which way along its axis a fan in this place moves air. */
export function blowDir(at: Spot): Vec3 {
  const inwards: Record<Spot, Vec3> = { front: [-1, 0, 0], rear: [1, 0, 0], top: [0, -1, 0], floor: [0, 1, 0], side: [0, 0, 1] };
  return inwards[at].map((v) => (BLOWS[at] === "out" ? -v || 0 : v)) as Vec3;
}

const PER_FAN = 9;
/** Streaks through every case fan and radiator, spread evenly over each fan's circle. */
export function streaks(plan: Plan): Streak[] {
  const fans: Pick<CaseFan, "at" | "pos" | "axis" | "size">[] = [...plan.fans];
  const r = plan.radiator;
  if (r) for (let i = 0; i < r.fans; i++) {
    const pos: Vec3 = [...r.centre], along = r.at === "top" || r.at === "floor" ? 0 : 1;
    pos[along] += (i - (r.fans - 1) / 2) * r.fan;
    fans.push({ at: r.at, pos, axis: r.axis, size: r.fan });
  }
  const out: Streak[] = [];
  fans.forEach((f, n) => {
    const dir = blowDir(f.at), k = AXIS[f.axis], [u, v] = [0, 1, 2].filter((i) => i !== k);
    for (let i = 0; i < PER_FAN; i++) {
      // sunflower pattern: even over the circle, never in rows
      const a = i * 2.39996 + n, d = Math.sqrt((i + 0.5) / PER_FAN) * f.size * 0.42, from: Vec3 = [...f.pos];
      from[u] += Math.cos(a) * d;
      from[v] += Math.sin(a) * d;
      // most of the way inside the case, where there's room for it
      const back = BLOWS[f.at] === "in" ? 2.2 : 4.4;
      from[k] -= dir[k] * back;
      out.push({ from, dir, length: 6.6, out: BLOWS[f.at] === "out", phase: (i * 0.618 + n * 0.37) % 1 });
    }
  });
  return out;
}
