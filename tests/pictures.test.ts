/**
 * Pictures are kept by browsers for a year (public/_headers), so a changed picture needs a new address. The ones in
 * parts-img and guide-img get theirs from the file (scripts/content/pictures.ts); the starter builds' version is typed.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPicture } from "../src/logic/pictures";

describe("pictures that browsers keep", () => {
  it("retaken build pictures come with a new version in src/logic/pictures.ts (then put both new values here)", () => {
    const h = createHash("sha1");
    for (const f of readdirSync("public/builds-img").sort()) h.update(f).update(readFileSync(`public/builds-img/${f}`));
    expect([buildPicture("x").split("?v=")[1], h.digest("hex").slice(0, 12)]).toEqual(["p5", "e6426b2e85b5"]);
  });
  it("every page that shows one uses the current version", () => {
    const v = buildPicture("1440p");
    for (const f of ["for-shops/index.html", "for-shops/sq/index.html"]) expect(readFileSync(f, "utf8"), f).toContain(v);
  });
});
