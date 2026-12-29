/** Share links: old ones open for ever, broken ones say so, names from strangers are harmless. */
import { describe, expect, it } from "vitest";
import { evaluate } from "../src/logic/compat";
import { defaultPriceProvider } from "../src/logic/prices";
import { PRESETS } from "../src/logic/presets";
import { resolve, partName } from "../src/logic/catalog";
import { buildFromHash, buildHash, cleanName, encodeBuild, exportMarkdown, NAME_MAX, readLink, shareUrl, shortCode } from "../src/logic/share";
import { copyBuild, emptyBuild, type Build } from "../src/logic/types";
import frozen from "./fixtures/links-v2.json";
import v1 from "../e2e/share-v1.json";
import { cat } from "./helpers";

const b = PRESETS[0].build;
const names = (x: Build) => { const r = resolve(x, cat); return [r.cpu, r.cooler, r.motherboard, r.ram?.part, r.gpu, ...r.storage, r.psu, r.case, r.fan?.part].filter((p) => !!p).map((p) => partName(p!)); };

describe("links keep working", () => {
  it("opens the short links people sent before 29 Dec 2026 (frozen: never edit the file)", () => {
    for (const l of frozen.links) {
      const r = readLink(l.hash, cat)!;
      expect(names(r.build!), l.hash).toEqual(l.names);
      expect(r).toMatchObject({ gone: [], damaged: false, unchecked: true, name: "" });
    }
  });
  it("opens the long links from before those", () => {
    const r = readLink(`#b=${v1.code}`, cat)!;
    expect(r).toMatchObject({ gone: [], damaged: false });
    expect(names(r.build!)).toEqual(v1.names);
  });
  it("opens every starter from its own link, with and without a name", () => {
    for (const p of PRESETS) for (const n of ["", "Leo's first PC"]) expect(readLink(buildHash(p.build, n), cat)).toEqual({ build: copyBuild(p.build), name: n, gone: [], damaged: false, unchecked: false });
  });
  it("opens a link that was upper-cased, wrapped in brackets or percent-encoded on the way", () => {
    const h = buildHash(b);
    for (const x of [h.toUpperCase(), `${h})`, `${h}.`, h.replace("=", "%3D")]) expect(buildFromHash(x, cat), x).toEqual(copyBuild(b));
  });
});

describe("links that don't work say so", () => {
  it("cut off anywhere in the parts: damaged, never a different PC presented as the real one", () => {
    const h = buildHash(b), code = h.slice(0, h.indexOf("&k="));
    for (let n = "#s=2.".length + 1; n < code.length; n++) {
      const r = readLink(code.slice(0, n), cat)!;
      // cut exactly between two parts it can't be told from an older link: then the page says parts are missing
      if (!r.damaged) expect(r.unchecked && /[.-]$/.test(code.slice(0, n)) || r.unchecked && /[.-]/.test(code[n]), code.slice(0, n)).toBe(true);
    }
  });
  it("one changed character is noticed", () => {
    const h = buildHash(b);
    for (let i = "#s=2.".length; i < h.indexOf("&k="); i++) {
      if (!/[0-9a-z]/.test(h[i])) continue;
      expect(readLink(h.slice(0, i) + (h[i] === "a" ? "b" : "a") + h.slice(i + 1), cat)!.damaged, `at ${i}`).toBe(true);
    }
  });
  it("nonsense gives no build at all", () => {
    for (const x of ["#s=hello", "#s=9.abcde", "#s=", "#b=%%%", "#b=abc", "#b=", "#s=2.!!!!"]) { const r = readLink(x, cat)!; expect(r.damaged, x).toBe(true); expect(r.build, x).toBeNull(); }
    for (const x of ["", "#", "#guide", "#preset=budget", "#add=x"]) expect(readLink(x, cat), x).toBeNull();
  });
  it("names the kind of part that isn't in our list any more, and opens the rest", () => {
    const code = `2.${shortCode("a-cpu-we-dropped")}..${shortCode(b.motherboard!)}`;
    const r = readLink(`#s=${code}`, cat)!;
    expect(r).toMatchObject({ gone: ["cpu"], damaged: false });
    expect(r.build!.motherboard).toBe(b.motherboard);
    const old = copyBuild(b); old.gpu = "a-card-we-dropped"; old.storage = [...old.storage, "a-drive-we-dropped"];
    expect(readLink(`#b=${encodeBuild(old)}`, cat)!.gone).toEqual(["gpu", "storage"]);
  });
});

describe("the name in a link", () => {
  it("is one short line of plain text", () => {
    expect(cleanName("  My\n\tPC  ")).toBe("My PC");
    expect(cleanName("a\u202Eb\u200Bc\u0000d")).toBe("a b c d");
    expect([...cleanName("😀".repeat(80))].length).toBe(NAME_MAX);
    expect(cleanName("\u200B \u202E")).toBe("");
  });
  it("survives the trip, whatever is in it", () => {
    for (const n of [`<img src=x onerror="alert(1)">`, "50% off & more #1 = me", "Leo's PC (v2)!", "PC për Artën", "ゲーミングPC", "a+b"]) {
      const h = buildHash(b, n);
      expect(h).toMatch(/^#s=[0-9a-z._-]+&k=[0-9a-z]{3}&n=[A-Za-z0-9%+_.-]+$/);
      expect(readLink(h, cat)).toMatchObject({ name: cleanName(n), damaged: false, build: copyBuild(b) });
    }
  });
  it("a cut-off name doesn't spoil the build", () => {
    const h = buildHash(b, "PC për Artën");
    for (let n = h.indexOf("&n="); n < h.length; n++) expect(readLink(h.slice(0, n), cat)!.build, h.slice(0, n)).toEqual(copyBuild(b));
    expect(readLink(h.slice(0, h.indexOf("&k=") + 4), cat)).toMatchObject({ damaged: false, unchecked: true });
  });
});

describe("the table for Reddit", () => {
  it("links every part to its page and its shop, with the date", () => {
    const md = exportMarkdown(b, cat, evaluate(b, cat), defaultPriceProvider, shareUrl(b, "https://x.test"));
    for (const l of md.split("\n").filter((x) => /^\| (?!Type|\|)/.test(x) && !/Total/.test(x))) {
      expect(l).toMatch(/\]\(https:\/\/x\.test\/parts\/[a-z0-9-]+\/\)/);
      expect(l).toMatch(/\| (\$[\d,.]+ at (\[[^\]]+\]\(https:\/\/[^)\s]+\)|[^|]+) \(checked \w{3} \d+, \d{4}\)|no current price) \|$/);
    }
    expect(md).toContain("](https://x.test/builder/#s=2.");
  });
  it("an empty build is an empty table, not a crash", () => {
    expect(exportMarkdown(emptyBuild(), cat, evaluate(emptyBuild(), cat), defaultPriceProvider, "https://x.test/builder/")).toContain("| Type | Item | Price |");
  });
});
