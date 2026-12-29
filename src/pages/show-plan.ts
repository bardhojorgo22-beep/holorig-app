/** The timetable of a change of PC on /builds/ (assemble.ts). Only numbers, so it can be tested without a graphics chip. */
import type { PartKind } from "../scene/parts";

type V3 = readonly [number, number, number];
type Inside = Exclude<PartKind, "PCCase" | "CaseSidePanel">;

/** The whole show, in seconds. The fans spin up after it. */
export const SHOW_S = 1.2;
/**
 * How far the show moves on for a picture that took `real` seconds. Up to 0.1 s a slow picture slows it down instead of
 * skipping parts of it; on a computer slower than that it takes bigger steps, so it never runs at less than half speed
 * (2.4 s, plus the last picture). Someone who taps a PC must not wait 20 seconds for it because their laptop draws slowly.
 */
export const stepOf = (real: number): number => Math.max(Math.min(real, 0.05), real / 2);
/** Taking apart: last in, first out. */
export const LEAVE_S = 0.32;
/** Putting together, in the order of a real build. */
export const ARRIVE_S = 0.42;
export const ORDER: readonly Inside[] = ["Motherboard", "CPU", "CPUCooler", "RAM", "Storage", "GPU", "PSU"];
const table = (f: (i: number) => number) => Object.fromEntries(ORDER.map((k, i) => [k, f(i)])) as Record<PartKind, number>;
export const LEAVE = table((i) => (ORDER.length - 1 - i) * 0.03);
export const ARRIVE = table((i) => 0.3 + i * 0.08);
/** The case changes size and colour between these two moments. */
export const MORPH: readonly [number, number] = [0.08, 0.6];
/** The sweep of light. */
export const SWEEP: readonly [number, number] = [0.5, 1.2];
/** Glass door: opens at, takes, closes at, takes. */
export const DOOR: readonly [number, number, number, number] = [0, 0.18, 1, 0.2];
export const CABLES_AT = 0.96;

/** Where a part flies off to, and where the new one comes from (cm from its seat; +z is the open side). */
export const TO = { Motherboard: [-20, 5, 14], CPU: [-9, 15, 13], CPUCooler: [-8, 17, 10], RAM: [15, 13, 9], Storage: [19, 4, 11], GPU: [19, -5, 14], PSU: [-23, 1, 3] } as unknown as Record<PartKind, V3>;
export const FROM = { Motherboard: [19, 6, 13], CPU: [9, 16, 12], CPUCooler: [-9, 18, 10], RAM: [12, 16, 9], Storage: [20, 5, 10], GPU: [21, -3, 13], PSU: [-23, 2, 3] } as unknown as Record<PartKind, V3>;

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x: number): number => { const c = clamp01(x); return c * c * (3 - 2 * c); };
export const easeIn = (x: number): number => clamp01(x) ** 1.7;
export const easeOut = (x: number): number => 1 - (1 - clamp01(x)) ** 3;
/** How far along something is that starts at `at` and takes `s` seconds: 0..1. */
export const part = (t: number, at: number, s: number): number => clamp01((t - at) / s);
