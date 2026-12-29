/**
 * Small moments in the 3D view, as plain functions of time so they can be tested without a GPU:
 *   - the PC switching on, once, when the last part completes a build that fits together;
 *   - the tiny nudge of the camera when a part clicks home.
 * People who asked for less motion, and computers without a graphics chip, get neither.
 */
import type { PartKind } from "./parts";
import { smooth } from "./install";

export const POWER_SECONDS = 2.2;
/** The strips are dark up to here, then the light climbs from the floor to the lid. */
const DARK = 0.3, CLIMB = 1.1;

export interface Power {
  /** How far up the case the lights are on: 0 = none, 1 = all. */
  lit: number;
  /** Strength of the two lamps in the case; 1 = normal. */
  lamp: number;
  /** Speed of the fans; 1 = normal. */
  fans: number;
}

/** Everything as usual: what the PC looks like before and after. */
export const POWERED: Power = { lit: 1, lamp: 1, fans: 1 };

export function powerAt(t: number): Power {
  if (!(t < POWER_SECONDS)) return POWERED;
  const lit = smooth((t - DARK) / CLIMB);
  // the lamps dip with the strips and come back with them, a touch too bright at first
  const lamp = t < DARK ? 1 - 0.65 * smooth(t / 0.18) : 0.35 + 0.65 * lit + 0.25 * bump((t - DARK) / (POWER_SECONDS - DARK));
  // fans take longer than light: nearly still, then faster than they need to, then calm
  const run = (t - DARK) / (POWER_SECONDS - DARK);
  const fans = t < DARK ? 1 - 0.9 * smooth(t / DARK) : 0.1 + 0.9 * smooth(run * 1.6) + 0.7 * bump(run);
  return { lit, lamp, fans };
}

/** 0 at both ends, 1 a little past the middle. */
function bump(x: number): number {
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x * x) ** 2;
}

/** How hard a part lands: a graphics card more than a memory stick. */
const WEIGHT: Record<PartKind, number> = { PCCase: 1.4, GPU: 1.3, PSU: 1.2, Motherboard: 1, CPUCooler: 1, RAM: 0.6, Storage: 0.5, CPU: 0.5, CaseSidePanel: 0.5 };
export const NUDGE_SECONDS = 0.45;

/** How far the camera is from where it should be, `t` seconds after a part landed: [down, toward the PC], in cm. A few pixels at most. */
export function nudgeAt(t: number, kind: PartKind): [number, number] {
  if (!(t >= 0 && t < NUDGE_SECONDS)) return [0, 0];
  const fade = Math.exp(-9 * t) * (1 - smooth(t / NUDGE_SECONDS)) * WEIGHT[kind];
  return [0.2 * fade * Math.sin(24 * t), 0.5 * fade * Math.sin(Math.PI * Math.min(1, t / 0.16))];
}
