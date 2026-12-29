/** Albanian shop pages: what a customer meets first is translated, and names and numbers survive. */
import { describe, expect, it } from "vitest";
import { sq } from "../src/ui/sq";
import { CATEGORY_INFO } from "../src/ui/describe";
import { buildForMe, USE_CASES } from "../src/logic/wizard";
import { PRESETS } from "../src/logic/presets";
import { readFileSync } from "node:fs";
import { evaluate } from "../src/logic/compat";
import { orderText, parseShop, shopParts } from "../src/logic/shop";
import { cat } from "./helpers";
import { hintFor } from "../src/logic/hints";
import { goodPicks } from "../src/logic/goodpicks";
import { buildSteps } from "../src/logic/steps";
import { GLOSSARY } from "../src/logic/glossary";
import { arrive } from "../src/logic/arrive";
import { buildHash } from "../src/logic/share";
import { resolve } from "../src/logic/catalog";
import { CATEGORIES, copyBuild, emptyBuild, type Build, type Category } from "../src/logic/types";

describe("Albanian", () => {
  it("covers the part names, starter builds and uses", () => {
    const same = new Set(["CPU", "Motherboard"]); // the same word in Albanian
    const texts = [...Object.values(CATEGORY_INFO).flatMap((c) => [c.label, c.title, c.whatItDoes]), ...PRESETS.map((p) => p.label), ...USE_CASES.flatMap((u) => [u.label, u.blurb])];
    expect(texts.filter((t) => !same.has(t) && sq(t) === t)).toEqual([]);
  });
  it("covers every reason Build for me gives", () => {
    const missing = new Set<string>();
    for (const u of USE_CASES) for (const b of [900, 1300, 2000, 3500, 6000]) {
      const r = buildForMe(b, u.id, cat);
      for (const p of r?.picks ?? []) if (sq(p.why) === p.why) missing.add(p.why);
    }
    expect([...missing]).toEqual([]);
  });
  it("keeps names and numbers, and leaves what it doesn't know alone", () => {
    expect(sq("Step 3 of 9.")).toBe("Hapi 3 nga 9.");
    expect(sq("Send to PC & Co")).toBe("Dërgo te PC & Co");
    expect(sq("AMD Ryzen 7 9800X3D")).toBe("AMD Ryzen 7 9800X3D");
    expect(sq("constructor")).toBe("constructor");
  });
  it("writes the order in Albanian", () => {
    const s = parseShop({ id: "x", name: "X", currency: "ALL", lang: "sq", updated: "2026-01-02", parts: { a: { price: 1 } } })!;
    expect(orderText(s, [], "45,000 L", "https://x.test/")).toContain("Totali: 45,000 L");
  });
  it("covers every warning a single swap can cause in the demo shop", () => {
    const shop = parseShop(JSON.parse(readFileSync("data/shops/demo-sq.json", "utf8")))!, missing = new Set<string>();
    for (const p of PRESETS) for (const q of shopParts(cat.all(), shop)) {
      if (q.category === "fan") continue;
      const b = { ...p.build, ...(q.category === "ram" ? { ram: { ...p.build.ram!, id: q.id } } : q.category === "storage" ? { storage: [q.id] } : { [q.category]: q.id }) };
      for (const i of evaluate(b, cat).issues) for (const s of [i.title, i.message, i.why, i.howTo]) if (sq(s) === s) missing.add(s);
    }
    expect([...missing]).toEqual([]);
  });
  it("covers the fix bar and the picker", () => {
    expect(sq("Changing the motherboard and case fixes all of it")).toBe("Rregullohet duke ndryshuar: motherboard dhe kasa");
    expect(sq("Adds 4,500 L. Keeps your CPU.")).toBe("Shton 4,500 L. Nuk preket: CPU.");
    expect(sq("Your case: up to 360 mm long · 3 slots thick at most")).toBe("Kasa jote: deri 360 mm e gjatë · deri 3 slote e trashë");
    expect(sq("AM4 board, your CPU is AM5")).toBe("Pllakë AM4, CPU-ja jote është AM5");
  });
  it("covers what to look for in every empty row, and why a part is a good pick", () => {
    const missing = new Set<string>(), say = (t: string) => { if (t && sq(t) === t) missing.add(t); };
    for (const p of PRESETS) for (const c of CATEGORIES) {
      const without = copyBuild(p.build);
      if (c === "storage") without.storage = []; else without[c] = null as never;
      for (const b of [p.build, without, emptyBuild()]) say(hintFor(c, b, cat, evaluate(b, cat)));
      for (const why of goodPicks(c, cat.all().filter((x) => x.category === c), without, cat, evaluate(without, cat)).values()) say(why);
    }
    expect([...missing]).toEqual([]);
  });
  it("covers every word beginner mode explains", () => {
    expect(Object.values(GLOSSARY).filter((t) => sq(t) === t)).toEqual([]);
  });
  it("covers a warning's title and its text said together, as a tooltip does", () => {
    const t = sq("CPU doesn't fit this motherboard. The AMD Ryzen 5 5600X uses the AM4 socket, but the Gigabyte X870E AORUS ELITE WIFI7 (rev. 1.3) has AM5. A CPU only goes into its own socket.");
    expect(t).not.toMatch(/\b(fit|socket|but|only)\b/);
    expect(t).toContain("(rev. 1.3)");
  });
  it("covers every step of building it", () => {
    const missing = new Set<string>();
    for (const p of [...PRESETS.map((x) => x.build), emptyBuild()]) for (const s of buildSteps(resolve(p, cat))) for (const t of [s.title, s.text, s.watch]) if (t && sq(t) === t) missing.add(t);
    expect([...missing]).toEqual([]);
  });
  it("covers what's said about a link that isn't whole", () => {
    const b = PRESETS[0].build, h = buildHash(b), k = { last: null, mine: null, inside: false, starter: () => null, first: () => copyBuild(b), label: (c: Category) => c };
    const codes = h.slice(0, h.indexOf("&k=")).split(".");
    const said = ["#s=2.garbage!", "#preset=none", "#add=none", h.slice(0, 14), codes.slice(0, 4).join("."), h.replace(/2\.\w{5}/, "2.zzzzz").replace(/&k=.*/, "")].flatMap((x) => [arrive(x, cat, k).problem, arrive(x, cat, { ...k, last: b as Build }).problem]);
    expect(said.every(Boolean)).toBe(true);
    expect(said.filter((t) => sq(t!) === t)).toEqual([]);
  });
  it("covers every count in the verdict, in any combination", () => {
    for (const t of ["1 problem to fix", "3 problems to fix · 1 likely problem · 2 heads-ups", "1 likely problem to check", "2 heads-ups to check", "6 parts to go · 1 heads-up"]) expect(sq(t), t).not.toMatch(/problems|likely|heads|parts|check/);
    expect(sq("2 problems to fix · 1 heads-up")).toBe("2 probleme për të rregulluar · 1 vërejtje");
    expect(sq("Use memory that fits")).toBe("Zgjidh RAM që përputhet");
    expect(sq("Choose a graphics card")).toBe("Zgjidh një kartë grafike");
  });
});
