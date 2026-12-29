/** Opening the builder: whose build it is, what happens to your own, and what we say when a link isn't whole. */
import { describe, expect, it } from "vitest";
import { arrive, type Known } from "../src/logic/arrive";
import { buildHash, encodeShort } from "../src/logic/share";
import { getPreset } from "../src/logic/presets";
import { emptyBuild, type Build } from "../src/logic/types";
import { cat } from "./helpers";

const preset = (id: string): Build => structuredClone(getPreset(id)!.build);
const mine = preset("budget"), friend = preset("4k");
const know = (k: Partial<Known> = {}): Known => ({ last: mine, mine: null, inside: false, starter: (id) => (getPreset(id) ? preset(id) : null), first: () => preset("1080p"), label: (c) => c, ...k });
const go = (hash: string, k: Partial<Known> = {}) => arrive(hash, cat, know(k));

describe("arriving at the builder", () => {
  it("nothing in the address: your last build, or a ready one the first time", () => {
    expect(go("")).toMatchObject({ kind: "own", build: mine, problem: null });
    expect(go("", { last: null })).toMatchObject({ kind: "first", build: preset("1080p") });
  });
  it("somebody's link is a shared build, with its name", () => {
    expect(go(buildHash(friend, "For Ana"))).toMatchObject({ kind: "shared", build: friend, name: "For Ana", problem: null });
  });
  it("your own link isn't: a reload, or the build you had last", () => {
    expect(go(buildHash(friend), { mine: encodeShort(friend) }).kind).toBe("own");
    expect(go(buildHash(mine)).kind).toBe("own");
  });
  it("a ready build opened from one of our own pages is a start, not a friend's", () => {
    expect(go(buildHash(friend), { inside: true }).kind).toBe("starter");
    expect(go("#preset=4k")).toMatchObject({ kind: "starter", build: friend });
  });
  it("damaged, cut and unknown links always say so, and never open something else in silence", () => {
    const h = buildHash(friend), parts = h.slice(0, h.indexOf("&k=")).split(".");
    expect(go("#s=2.garbage!").problem).toMatch(/damaged|lost/);
    expect(go("#s=2.garbage!").problem).toMatch(/your own last build|may not be the whole/);
    expect(go(h.slice(0, 14)).problem).toMatch(/lost on the way/);
    expect(go(parts.slice(0, 4).join(".")).problem).toMatch(/only some of the parts/);
    expect(go(h.replace(/&k=.*/, "")).problem).toBeNull(); // an older link with every part in it is fine
    expect(go("#preset=no-such")).toMatchObject({ kind: "own", build: mine });
    expect(go("#preset=no-such").problem).toMatch(/ready build/);
    expect(go("#add=no-such").problem).toMatch(/isn't in our list/);
  });
  it("a part from its own page goes into your build; empty is empty", () => {
    expect(go(`#add=${friend.gpu}`)).toMatchObject({ kind: "own", build: { ...mine, gpu: friend.gpu }, added: { id: friend.gpu } });
    expect(go("#empty")).toMatchObject({ kind: "empty", build: emptyBuild() });
  });
});
