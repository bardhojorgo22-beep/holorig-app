/** The moods: complete, distinct, and an unknown saved name falls back to the default. */
import { describe, expect, it } from "vitest";
import { DEFAULT_MOOD, MOODS, moodOf } from "../src/scene/moods";

describe("moods", () => {
  it("falls back to the default for anything unknown", () => {
    for (const id of [null, undefined, "", "nope"]) expect(moodOf(id).id).toBe(DEFAULT_MOOD);
    for (const m of MOODS) expect(moodOf(m.id)).toBe(m);
  });
  it("has different names, backdrops and valid colours", () => {
    expect(new Set(MOODS.map((m) => m.name)).size).toBe(MOODS.length);
    expect(new Set(MOODS.map((m) => m.wall[0])).size).toBe(MOODS.length);
    for (const m of MOODS) {
      const colours = [...m.wall, ...m.leds, m.floor, ...[m.key, m.fill, m.rim, m.rim2, m.lamp, m.glow].map((l) => l[0])];
      for (const c of colours) expect(c >= 0 && c <= 0xffffff).toBe(true);
      // the corners stay dark, so the labels and buttons on top stay readable
      expect(Math.max(m.wall[3] >> 16, (m.wall[3] >> 8) & 255, m.wall[3] & 255)).toBeLessThan(0x30);
    }
  });
});
