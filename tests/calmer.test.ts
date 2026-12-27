/** Beginner-safety rules added on 2026-12-26: boards, low budgets, fixes, PSU swap, speed words. */
import { describe, expect, it } from "vitest";
import { evaluate, psuSwap, suggestFixes, withPart } from "../src/logic/compat";
import { getPreset } from "../src/logic/presets";
import { repairBuild } from "../src/logic/repair";
import { speedOf } from "../src/logic/speed";
import { copyBuild, emptyBuild, type Part } from "../src/logic/types";
import { buildForMe, USE_CASES } from "../src/logic/wizard";
import { cat } from "./helpers";

const preset = (id: string) => copyBuild(getPreset(id)!.build);

describe("Build for me", () => {
  it("never picks a board that may need a BIOS update without Flashback", () => {
    for (const u of USE_CASES) for (const budget of [900, 1100, 1300, 1600, 2000, 3000]) {
      const r = buildForMe(budget, u.id, cat);
      if (!r) continue;
      const risky = evaluate(r.build, cat).issues.some((i) => i.code === "BIOS-FLASHBACK") && cat.get(r.build.motherboard, "motherboard")!.specs.bios_flashback !== true;
      expect(risky, `${u.id} $${budget}`).toBe(false);
    }
  });
  it("at its lowest 1080p budget uses the boxed cooler and 16 GB, and says so", () => {
    let low = null, at = 0;
    for (at = 700; at <= 1000 && !low; at += 10) low = buildForMe(at, "gaming-1080", cat);
    expect(at - 10, "close to the $834 Budget starter").toBeLessThanOrEqual(850);
    expect(low!.build.cooler).toBeNull();
    expect(cat.get(low!.build.cpu, "cpu")!.specs.cooler_included).toBe(true);
    expect(low!.note).toMatch(/cooler that comes with the CPU/);
  });
});

describe("fixes", () => {
  const hdds = new Set((cat.list("storage") as Part<"storage">[]).filter((p) => p.specs.type === "HDD").map((p) => p.id));
  it("never trade an SSD for a hard drive", () => {
    let tried = 0;
    for (const id of ["budget", "1080p", "1440p", "sff"]) for (const board of cat.list("motherboard")) for (const extra of [0, 3]) {
      let b = withPart(preset(id), "motherboard", board.id);
      b = { ...b, storage: [...b.storage, ...Array(extra).fill("kingston-nv3-1tb")] };
      const ssd = b.storage.map((s) => !hdds.has(s));
      for (const i of evaluate(b, cat).issues.filter((x) => x.fix.includes("storage"))) {
        tried++;
        for (const s of suggestFixes(b, i, cat)) if (s.category === "storage") expect(hdds.has(s.partId), `${board.id} ${i.code}`).toBe(false);
      }
      if (extra && board.specs.m2_slots.length < 4) {
        const r = repairBuild(b, cat, "motherboard");
        r?.build.storage.forEach((s, k) => expect(ssd[k] && hdds.has(s), `${board.id} repair`).toBe(false));
      }
    }
    expect(tried).toBeGreaterThan(0);
  }, 60_000);
  it("the slower-slot note only mentions a cheaper Gen4 drive for a Gen5 drive in a Gen4 slot", () => {
    const seen = new Set<string>();
    for (const board of cat.list("motherboard")) for (const d of cat.list("storage")) {
      const i = evaluate({ ...withPart(preset("1440p"), "motherboard", board.id), storage: [d.id] }, cat).issues.find((x) => x.code === "STO-GEN-DOWN");
      if (!i) continue;
      const slot = Number(/(\d)\.0/.exec(i.title)![1]);
      seen.add(`${d.specs.pcie_gen}in${slot}`);
      expect(/Gen4 drive usually costs less/.test(i.howTo)).toBe(slot === 4);
    }
    expect(seen).toContain("4in3");
  });
  it("offers one power supply that clears every power warning", () => {
    const b = withPart(withPart(preset("1440p"), "gpu", "nvidia-geforce-rtx-5080-founders-edition"), "psu", "asrock-pro-650g");
    const to = psuSwap(b, cat)!;
    expect(to).not.toBeNull();
    expect(evaluate(withPart(b, "psu", to.id), cat).issues.filter((i) => i.severity !== "info" && /^(PSU|PWR)-/.test(i.code))).toEqual([]);
    expect(psuSwap(preset("1440p"), cat)).toBeNull();
  });
});

describe("speed words", () => {
  it("come only from chips the source tested, with a link and a date", () => {
    expect(speedOf(cat.get("nvidia-geforce-rtx-5070-founders-edition")!)!.short).toBe("Smooth at 1440p");
    expect(speedOf(cat.get("intel-core-ultra-5-225f")!)!.long).toMatch(/Tested as the Core Ultra 5 225,/);
    expect(speedOf(cat.get("amd-ryzen-5-5600x")!)).toBeNull();
    const all = cat.all().map(speedOf).filter((s) => !!s);
    expect(all.length).toBeGreaterThan(50);
    for (const s of all) { expect(s.source.url).toMatch(/^https:\/\/www\.tomshardware\.com\//); expect(s.source.updated).toMatch(/^2026-/); }
    // older chips whose results we couldn't read (27 Dec 2026): they show no speed words rather than a guess
    const unread = /^(GeForce RTX (4070|4060 Ti|4060|3060)|Radeon RX (7600|6600))$/;
    for (const g of cat.list("gpu") as Part<"gpu">[]) if (unread.test(g.specs.chip)) expect(speedOf(g)).toBeNull(); else expect(speedOf(g), `${g.id}: tested`).not.toBeNull();
  });
});

describe("a board that supports the CPU from its first BIOS", () => {
  const w = (motherboard: string, cpu: string) => evaluate({ ...emptyBuild(), cpu, motherboard }, cat).issues.map((i) => i.code);
  it("gets no BIOS warning, only for the CPUs on the maker's list", () => {
    expect(w("asus-prime-b550m-k-wifi", "amd-ryzen-5-5600x")).not.toContain("CPU-AM4-5000-BIOS");
    expect(w("asus-prime-b550m-k-wifi", "amd-ryzen-5-5600")).toContain("CPU-AM4-5000-BIOS");
    expect(w("asrock-b550m-hdv", "amd-ryzen-5-5600x")).toContain("CPU-AM4-5000-BIOS");
  });
});
