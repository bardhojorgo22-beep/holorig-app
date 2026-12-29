/** The picker's search, as people type it (a PCPartPicker regular's list of searches that failed, 29 Dec 2026). */
import { describe, expect, it } from "vitest";
import { partName } from "../src/logic/catalog";
import { applyFilters, defaultFilters, facets, type Filters } from "../src/logic/filter";
import { colors, search } from "../src/logic/search";
import type { Category, Part } from "../src/logic/types";
import { cat } from "./helpers";

const all = (c: Category) => cat.list(c) as Part[];
const find = (c: Category, q: string) => all(c).filter((p) => search(all(c), q).keep!.has(p));
const spec = (p: Part) => p.specs as unknown as Record<string, any>;
const same = (c: Category, q: string, want: (p: Part) => boolean) => {
  const got = find(c, q).map((p) => p.id).sort();
  expect(got, `${c}: ${q}`).toEqual(all(c).filter(want).map((p) => p.id).sort());
  expect(got.length, `${c}: ${q}`).toBeGreaterThan(0);
};

describe("picker search", () => {
  it("finds a graphics chip however it's typed, and only that chip", () => {
    for (const q of ["5070 ti", "5070ti", "RTX 5070 Ti", "rtx5070ti", "geforce rtx 5070ti", "ti 5070"]) same("gpu", q, (p) => spec(p).chip === "GeForce RTX 5070 Ti");
    for (const q of ["9070xt", "9070 xt", "rx 9070 XT", "radeon 9070xt"]) same("gpu", q, (p) => spec(p).chip === "Radeon RX 9070 XT");
    same("gpu", "5070", (p) => /5070/.test(spec(p).chip));
  });
  it("finds every card with that much memory", () => {
    for (const q of ["16gb", "16 gb", "16G", "16 GB vram"]) same("gpu", q, (p) => spec(p).vram_gb === 16);
  });
  it("finds power supplies by watts, rating and cables", () => {
    for (const q of ["850w", "850 w", "850 watt", "850W psu"]) same("psu", q, (p) => spec(p).wattage_w === 850);
    for (const q of ["850w gold", "gold 850 w"]) same("psu", q, (p) => spec(p).wattage_w === 850 && /gold/i.test(`${spec(p).efficiency} ${p.model}`));
    for (const q of ["fully modular", "full modular"]) same("psu", q, (p) => spec(p).modular === "full");
    same("psu", "non modular", (p) => spec(p).modular === "none");
    same("psu", "semi-modular", (p) => spec(p).modular === "semi");
  });
  it("knows the short names of board sizes, and Wi-Fi", () => {
    for (const q of ["matx", "m-atx", "micro atx", "Micro-ATX"]) same("motherboard", q, (p) => spec(p).form_factor === "Micro-ATX");
    for (const q of ["mini itx", "mitx", "mini-itx"]) same("motherboard", q, (p) => spec(p).form_factor === "Mini-ITX");
    for (const p of find("motherboard", "b650 wifi")) { expect(spec(p).wifi, p.id).toBeTruthy(); expect(spec(p).chipset).toMatch(/^B650/); }
    expect(find("motherboard", "b650 wi-fi").length).toBe(find("motherboard", "b650 wifi").length);
  });
  it("finds memory and drives by size, speed and type", () => {
    for (const q of ["ddr5 6000", "DDR5-6000", "ddr5 6000mhz", "6000 MT/s ddr5"]) same("ram", q, (p) => spec(p).type === "DDR5" && spec(p).speed_mts === 6000);
    same("ram", "2x16gb", (p) => spec(p).sticks === 2 && spec(p).capacity_per_stick_gb === 16);
    for (const q of ["2tb", "2 tb"]) same("storage", q, (p) => spec(p).capacity_gb >= 2000 && spec(p).capacity_gb < 2100);
    // the 990 EVO Plus is sold as "Gen 4 x4 / Gen 5 x2", so it's a fair answer too
    for (const p of find("storage", "gen 5")) expect(`${spec(p).pcie_gen} ${spec(p).interface}`, p.id).toMatch(/5/);
    for (const p of all("storage").filter((x) => spec(x).pcie_gen === 5)) expect(find("storage", "gen5")).toContain(p);
  });
  it("finds CPUs by number, half a number and family", () => {
    for (const q of ["9800x3d", "9800 x3d", "ryzen 9800X3D"]) expect(find("cpu", q).map(partName), q).toEqual(["AMD Ryzen 7 9800X3D"]);
    for (const p of find("cpu", "5600")) expect(p.model).toMatch(/5600/);
    expect(find("cpu", "5600").length).toBeGreaterThan(1); // the 5600 and the 5600X
    for (const p of find("cpu", "x3d")) expect(p.model).toMatch(/X3D/);
    expect(find("cpu", "14400f").length).toBe(1);
  });
  it("a word no part here says is set aside and reported, and the rest still works", () => {
    const r = search(all("case"), "quiet white case"); // we have no noise figures for cases, and don't pretend to
    expect(r.unknown).toEqual(["quiet"]);
    for (const p of r.keep!) expect(colors(p)).toContain("White");
    const s = search(all("storage"), "samsung purple 2tb");
    expect(s.unknown).toEqual(["purple"]);
    expect(s.keep!.size).toBeGreaterThan(0);
    for (const p of s.keep!) expect(p.brand).toBe("Samsung");
    expect(search(all("gpu"), "zzzz").keep!.size).toBe(0);
  });
  it("reads a price limit, but not a size or a name", () => {
    expect(search(all("case"), "white under $100")).toMatchObject({ maxPrice: 100 });
    expect(search(all("case"), "below 1,200").maxPrice).toBe(1200);
    expect(search(all("gpu"), "under 330mm").maxPrice).toBeNull();
    expect(search(all("motherboard"), "tomahawk max 2").maxPrice).toBeNull();
    const f = { ...defaultFilters(), q: "white under $100" };
    const got = applyFilters(all("case"), f);
    expect(got.length).toBeGreaterThan(0);
    for (const p of got) { expect(p.price_usd).toBeLessThanOrEqual(100); expect(colors(p)).toContain("White"); }
  });
  it("what's being typed already matches (507, noct, tomah)", () => {
    expect(find("gpu", "507").length).toBe(find("gpu", "5070").length);
    expect(find("cooler", "noct").every((p) => p.brand === "Noctua")).toBe(true);
    expect(find("motherboard", "tomah").length).toBeGreaterThan(0);
  });
});

describe("picker filters", () => {
  const f = (x: Partial<Filters>): Filters => ({ ...defaultFilters(), hideUnpriced: false, ...x });
  it("a white case with room for a 330 mm card", () => {
    const got = applyFilters(all("case"), f({ colors: ["White"], cardMm: 330 }));
    expect(got.length).toBeGreaterThan(0);
    for (const p of got) expect(spec(p).max_gpu_length_mm).toBeGreaterThanOrEqual(330);
  });
  it("cards up to a length, boards with Wi-Fi, in stock, cables, RGB", () => {
    for (const p of applyFilters(all("gpu"), f({ cardMm: 280 }))) expect(spec(p).length_mm).toBeLessThanOrEqual(280);
    for (const p of applyFilters(all("motherboard"), f({ wifi: true }))) expect(spec(p).wifi).toBeTruthy();
    for (const p of applyFilters(all("case"), f({ stock: true }))) expect(p.in_stock).not.toBe(false);
    for (const p of applyFilters(all("psu"), f({ cables: ["Fully modular"] }))) expect(spec(p).modular).toBe("full");
    for (const p of applyFilters(all("ram"), f({ rgb: ["No RGB"] }))) expect(spec(p).rgb).toBe(false);
  });
  it("only offers filters the data can answer", () => {
    expect(facets(all("case"), "case").colors).toEqual(expect.arrayContaining(["Black", "White"]));
    expect(facets(all("cpu"), "cpu").colors).toEqual([]);
    expect(facets(all("gpu"), "gpu").cardMm.length).toBeGreaterThan(1);
    expect(facets(all("psu"), "psu").cables).toEqual(["Fixed", "Fully modular", "Semi-modular"]);
  });
});
