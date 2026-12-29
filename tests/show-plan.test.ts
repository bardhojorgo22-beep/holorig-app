import { describe, expect, it } from "vitest";
import { ARRIVE, ARRIVE_S, CABLES_AT, FROM, LEAVE, LEAVE_S, MORPH, ORDER, SHOW_S, SWEEP, TO, easeIn, easeOut, part, smooth, stepOf } from "../src/pages/show-plan";

describe("the change of PC on /builds/", () => {
  it("lands the parts in the order of a real build, one after another", () => {
    expect(ORDER).toEqual(["Motherboard", "CPU", "CPUCooler", "RAM", "Storage", "GPU", "PSU"]);
    for (let i = 1; i < ORDER.length; i++) expect(ARRIVE[ORDER[i]]).toBeGreaterThan(ARRIVE[ORDER[i - 1]] + 0.05);
  });
  it("takes them out the other way round", () => {
    for (let i = 1; i < ORDER.length; i++) expect(LEAVE[ORDER[i]]).toBeLessThan(LEAVE[ORDER[i - 1]]);
  });
  it("fits in 1.2 seconds", () => {
    expect(SHOW_S).toBe(1.2);
    for (const k of ORDER) expect(ARRIVE[k] + ARRIVE_S).toBeLessThanOrEqual(SHOW_S + 1e-9);
    for (const end of [MORPH[1], SWEEP[1], CABLES_AT]) expect(end).toBeLessThanOrEqual(SHOW_S);
  });
  it("takes at most twice as long on a slow computer, and doesn't skip on one that is only a little slow", () => {
    const takes = (picture: number) => { let t = 0, real = 0; while (t < SHOW_S - 1e-9) { t += stepOf(picture); real += picture; } return real; };
    expect(takes(1 / 60)).toBeLessThan(1.22);
    expect(stepOf(0.09)).toBe(0.05);
    for (const picture of [0.1, 0.25, 0.6, 1, 2]) expect(takes(picture)).toBeLessThanOrEqual(2 * SHOW_S + picture + 1e-6);
  });
  it("never leaves the stage empty: the new board comes in before the old one is gone", () => {
    expect(ARRIVE.Motherboard).toBeLessThan(LEAVE.Motherboard + LEAVE_S);
    // and no part arrives while the old one of its kind is still in its seat
    for (const k of ORDER) expect(ARRIVE[k]).toBeGreaterThan(LEAVE[k] + 0.05);
  });
  it("the case has its final size before most parts have landed", () => {
    expect(MORPH[1]).toBeLessThan(ARRIVE.Motherboard + ARRIVE_S);
  });
  it("starts and ends every movement exactly in place", () => {
    for (const f of [easeIn, easeOut, smooth]) { expect(f(0)).toBe(0); expect(f(1)).toBe(1); expect(f(2)).toBe(1); expect(f(-1)).toBe(0); }
    expect(part(0.5, 0.25, 0.5)).toBe(0.5);
    for (const k of ORDER) expect(Math.hypot(...FROM[k])).toBeGreaterThan(15), expect(Math.hypot(...TO[k])).toBeGreaterThan(15);
  });
});
