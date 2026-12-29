/**
 * The engine as a whole: exact limits of every size and number rule, properties that must hold for any build, one-click
 * fixes followed to the end, and real PCs whose verdict is known from the makers' own compatibility lists.
 */
import { specChips } from "../src/ui/describe";
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { evaluate, firstCodes, KNOWN } from "./engine-builds";
import { checkBuild, farOver, radiatorOptions, suggestFixes, withPart, type EvalOptions, type Issue, type RuleId } from "../src/logic/compat";
import { estimatePower } from "../src/logic/power";
import { repairBuild } from "../src/logic/repair";
import { PRESETS } from "../src/logic/presets";
import { buyable } from "../src/logic/prices";
import { emptyBuild, type Build, type Category, type M2Slot, type Part } from "../src/logic/types";
import { sq } from "../src/ui/sq";
import { base, cat, find, mk, run } from "./helpers";

const sev = (r: { issues: Issue[] }, c: RuleId) => find(r, c)?.severity ?? null;
const errors = (b: Build, o?: EvalOptions) => evaluate(b, o).issues.filter((i) => i.severity === "error");

// ------------------------------------------------------------------------------------------------ exact limits
describe("limits: exactly at the limit fits, one more doesn't", () => {
  const pc = (specs: Partial<Part<"case">["specs"]>) => mk<"case">("lian-li-lancool-207", { specs });
  const card = (specs: Partial<Part<"gpu">["specs"]>, dimensions: Part["dimensions"] = {}) => mk<"gpu">("asus-prime-geforce-rtx-5070-12gb-oc", { specs, dimensions });

  it("CASE-GPU-LEN: error over the limit, warning under 10 mm spare, quiet from 10 mm", () => {
    const at = (max: number) => sev(run({ gpu: card({ length_mm: 300 }), case: pc({ max_gpu_length_mm: max }) }), "CASE-GPU-LEN");
    expect([at(299), at(299.9), at(300), at(309.9), at(310)]).toEqual(["error", "error", "warning", "warning", null]);
  });
  it("COOL-HEIGHT: error over the limit, warning up to 3 mm spare", () => {
    const at = (max: number) => sev(run({ cooler: mk("noctua-nh-u12a", { specs: { height_mm: 158 } }), case: pc({ max_cooler_height_mm: max }) }), "COOL-HEIGHT");
    expect([at(157), at(158), at(161), at(161.5)]).toEqual(["error", "warning", "warning", null]);
  });
  it("COOL-HEIGHT with a side fan bracket: fits to the lower limit, only without the bracket up to the higher one, never above that", () => {
    const at = (h: number, over = {}) => run({ cooler: mk("noctua-nh-u12a", { specs: { height_mm: h } }), case: mk("fractal-design-north", { specs: over }) });
    const verdict = (h: number, over = {}) => sev(at(h, over), "COOL-HEIGHT");
    expect([verdict(141), verdict(145), verdict(145.5), verdict(170), verdict(170.5), verdict(171)]).toEqual([null, "warning", "warning", "warning", "error", "error"]);
    expect(find(at(145), "COOL-HEIGHT")!.title).toBe("Cooler fits, but only just");
    const i = find(at(170), "COOL-HEIGHT")!;
    expect(i.title).toBe("Cooler fits only without the side fan bracket");
    expect(i.message).toBe("Cooler 170 mm / case max 145 mm with its side fan bracket, 170 mm without it.");
    expect(i.howTo).toBe("Leave the bracket out, so no fans or radiator go there. Or pick a cooler of 145 mm or less.");
    for (const t of [i.title, i.message, i.why, i.howTo]) expect(sq(t), t).not.toBe(t);
    // the bar shows the limit that applies; the way out never names a cooler that needs the bracket out
    expect(at(170).clearances.find((c) => c.id === "cooler-height")).toMatchObject({ value: 170, limit: 170, spare: 0 });
    expect(find(at(171), "COOL-HEIGHT")!.howTo).toContain("Pick a cooler of 145 mm or less");
    // the same case without a second number: one limit
    expect(verdict(146, { max_cooler_height_no_bracket_mm: null })).toBe("error");
  });
  it("both Fractal North cases carry the maker's two cooler limits", () => {
    const l = (id: string) => { const s = mk<"case">(id).specs; return [s.max_cooler_height_mm, s.max_cooler_height_no_bracket_mm]; };
    expect([l("fractal-design-north"), l("fractal-design-north-xl")]).toEqual([[145, 170], [155, 185]]);
    for (const c of cat.list("cooler")) if (c.specs.type === "air" && (c.specs.height_mm ?? 0) > 145) expect(sev(run({ cooler: c, case: mk("fractal-design-north") }), "COOL-HEIGHT"), c.id).toBe("warning");
  });
  it("COOL-RAM: only when the memory is taller than the room under the cooler", () => {
    const at = (h: number) => sev(run({ cooler: mk("deepcool-ak620", { specs: { ram_clearance_mm: 43 } }), ram: { part: mk("kingston-fury-beast-ddr5-32gb-6000-cl30-kf560c30bbek2-32", { specs: { height_mm: h } }), qty: 1 } }), "COOL-RAM");
    expect([at(43), at(43.5)]).toEqual([null, "warning"]);
  });
  it("CASE-PSU-LEN: error over the limit, warning under 20 mm for the cables", () => {
    const at = (d: number) => sev(run({ psu: mk("corsair-rm850e-2025", { dimensions: { depth_mm: d } }), case: pc({ max_psu_length_mm: 160 }) }), "CASE-PSU-LEN");
    expect([at(161), at(160), at(141), at(140)]).toEqual(["error", "warning", "warning", null]);
  });
  it("CASE-GPU-SLOTS: a 2.5-slot card needs 3 slots; the case's mm limit wins when both are known", () => {
    const slots = (s: number, room: number) => sev(run({ gpu: card({ slot_thickness: s }, { thickness_mm: null as never }), case: pc({ expansion_slots: room }) }), "CASE-GPU-SLOTS");
    expect([slots(2.5, 3), slots(2.5, 2), slots(3, 3), slots(3.1, 3)]).toEqual([null, "error", null, "error"]);
    const mms = (th: number) => sev(run({ gpu: card({ slot_thickness: 3 }, { thickness_mm: th }), case: pc({ expansion_slots: 2, max_gpu_thickness_mm: 57 }) }), "CASE-GPU-SLOTS");
    expect([mms(57), mms(57.5)]).toEqual([null, "error"]);
  });
  it("CASE-GPU-SLOTS: a card without a listed slot count is measured in mm (41 mm is a 2-slot card, 50 mm is not)", () => {
    const at = (th: number) => sev(run({ gpu: card({ slot_thickness: null }, { thickness_mm: th }), case: pc({ expansion_slots: 2 }) }), "CASE-GPU-SLOTS");
    expect([at(40), at(41), at(50)]).toEqual([null, null, "error"]);
  });
  it("CASE-GPU-WIDTH", () => {
    const at = (w: number) => sev(run({ gpu: card({}, { width_mm: w }), case: pc({ max_gpu_width_mm: 131 }) }), "CASE-GPU-WIDTH");
    expect([at(131), at(132)]).toEqual([null, "error"]);
  });
  it("AIO-THICKNESS counts 25 mm fans", () => {
    const at = (t: number) => sev(run({ cooler: mk("arctic-liquid-freezer-iii-360"), case: pc({ radiator_support: { top: [360] }, radiator_max_thickness_mm: { top: t } }) }), "AIO-THICKNESS");
    expect([at(63), at(62)]).toEqual([null, "warning"]);
  });
  it("AIO-GPU-LENGTH: the front radiator is to blame only when the card fits without it", () => {
    const at = (max: number, front: number | null) => run({ cooler: mk("deepcool-ls720-se"), gpu: card({ length_mm: 304 }), case: pc({ radiator_support: { front: [360] }, max_gpu_length_mm: max, max_gpu_length_with_front_rad_mm: front }) });
    expect(sev(at(355, 300), "AIO-GPU-LENGTH")).toBe("error"); // the maker's own figure
    expect(sev(at(355, null), "AIO-GPU-LENGTH")).toBe("warning"); // our estimate: 355 - 27 - 25 = 303
    expect(sev(at(356, null), "AIO-GPU-LENGTH")).toBeNull();
    expect(sev(at(303, 260), "CASE-GPU-LEN")).toBe("error"); // too long either way
  });
  it("AIO-FIT: a longer mount takes a shorter radiator with the same fans, never the other way round", () => {
    const on = (...mounts: number[]) => (r: number) => radiatorOptions(pc({ radiator_support: { top: mounts } }), r).length > 0;
    expect([120, 240, 360].map(on(360))).toEqual([true, true, true]);
    expect([280, 420, 480].map(on(360))).toEqual([false, false, false]);
    expect([140, 280].map(on(420))).toEqual([true, true]);
    expect(on(240)(360)).toBe(false);
    expect(on(240)(280)).toBe(false); // 140 mm fans don't fit a 120 mm mount
  });
  it("RAM-CAPACITY and RAM-STICKS", () => {
    const kit = { part: mk("teamgroup-t-force-delta-rgb-ddr5-96gb-6000-cl30-ff3d596g6000hc30ddc01"), qty: 2 };
    const at = (gb: number, slots: number) => { const r = run({ ram: kit, motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { max_memory_gb: gb, dimm_slots: slots } }) }); return [sev(r, "RAM-CAPACITY"), sev(r, "RAM-STICKS")]; };
    expect(at(192, 4)).toEqual([null, null]);
    expect(at(128, 4)).toEqual(["error", null]);
    expect(at(192, 2)).toEqual([null, "error"]);
  });
  it("RAM-SPEED-OVER-SPEC: a note above the CPU's speed, a warning above what the board can run", () => {
    const at = (max: number | null) => find(run({ motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { max_memory_speed_mts: max } }) }), "RAM-SPEED-OVER-SPEC")!;
    expect(at(6000).severity).toBe("info");
    expect(at(null).severity).toBe("info");
    expect(at(5600)).toMatchObject({ severity: "warning", fix: ["ram", "motherboard"] });
  });
  it("RAM-PROFILE-MISMATCH: never for DDR4, which has no EXPO", () => {
    const r = checkBuild({ ...base(), cpu: mk("amd-ryzen-5-5600x"), motherboard: mk("msi-b550-a-pro"), ram: { part: mk("corsair-vengeance-lpx-ddr4-32gb-3200-cl16-cmk32gx4m2e3200c16"), qty: 1 } });
    expect(find(r, "RAM-PROFILE-MISMATCH")).toBeUndefined();
  });
  it("PWR-GPU-8PIN: too few plugs is an error, two plugs on one cable only a warning, and only for hungry cards", () => {
    const at = (plugs: number, cables: number, w: number) => sev(run({ gpu: card({ connector_16pin_needed: 0, connector_16pin_watts: null, pcie_8pin_needed: 2, power_connectors: ["2x 8-pin"], board_power_w: w }), psu: mk("corsair-rm1000e-2025", { specs: { pcie_8pin_count: plugs, pcie_8pin_cables: cables } }) }), "PWR-GPU-8PIN");
    expect([at(1, 1, 300), at(2, 1, 300), at(2, 1, 220), at(2, 2, 300)]).toEqual(["error", "warning", null, null]);
  });
  it("PSU-WATT-*: too weak, below the card maker's size, no room to spare, fine, far too big", () => {
    const load = estimatePower(base()).loadW; // 9800X3D + RTX 5070
    const at = (w: number, rec = 500) => { const r = run({ gpu: card({ recommended_psu_w: rec }), psu: mk("corsair-rm850e-2025", { specs: { wattage_w: w } }) }); return r.issues.filter((i) => i.code.startsWith("PSU-WATT")).map((i) => `${i.code} ${i.severity}`); };
    expect(at(300)).toEqual(["PSU-WATT-ERROR error"]);
    expect(at(load)).toEqual(["PSU-WATT-GPU-REC warning"]);
    expect(at(550)).toEqual(["PSU-WATT-LOW warning"]);
    expect(at(600)).toEqual([]);
    expect(at(Math.floor(load * 2.5))).toEqual([]);
    expect(at(Math.floor(load * 2.5) + 10)).toEqual(["PSU-WATT-HIGH info"]);
  });
  it("COOL-TDP: one small tower on a 230 W+ CPU gets a rule-of-thumb warning; two towers, 280 mm+ or a 181 W CPU don't", () => {
    const at = (cooler: string, cpu: string) => sev(checkBuild({ ...base(), cooler: mk(cooler), cpu: mk(cpu), motherboard: null, ram: null }), "COOL-TDP");
    for (const cpu of ["intel-core-i9-14900k", "intel-core-ultra-9-285k", "amd-ryzen-9-9950x"]) {
      expect(at("cooler-master-hyper-212-black", cpu), cpu).toBe("warning");
      expect(at("thermalright-peerless-assassin-120-se", cpu), cpu).toBeNull();
      expect(at("arctic-liquid-freezer-iii-360", cpu), cpu).toBeNull();
    }
    expect(at("cooler-master-hyper-212-black", "intel-core-i5-14600k")).toBeNull();
    expect(at("cooler-master-hyper-212-black", "amd-ryzen-7-9800x3d")).toBeNull();
  });
  it("CASE-FANS counts the radiator's fans", () => {
    const at = (mounts: number) => sev(run({ cooler: mk("deepcool-ls720-se"), fan: { part: mk("arctic-p12-pro", { specs: { pack_count: 1 } }), qty: 2 }, case: pc({ fan_mounts: mounts, radiator_support: { top: [360] } }) }), "CASE-FANS");
    expect([at(5), at(4)]).toEqual([null, "warning"]);
  });
  it("CASE-DRIVES: bays that take either size are counted once", () => {
    const hdd = mk("seagate-barracuda-2tb"), ssd = mk("samsung-870-evo-1tb");
    const at = (h: number, s: number) => sev(run({ storage: [...Array(h).fill(hdd), ...Array(s).fill(ssd)], case: pc({ drive_bays: { "3.5": 2, "2.5": 4, mixes: [[2, 2], [1, 3], [0, 4]] } }) }), "CASE-DRIVES");
    expect([at(2, 2), at(1, 3), at(0, 4), at(2, 0)]).toEqual([null, null, null, null]);
    expect([at(2, 3), at(1, 4), at(3, 0), at(0, 5)]).toEqual(["error", "error", "error", "error"]);
  });
  it("AIO-FIT and CASE-DRIVES: a full-size ATX power supply takes the radiator and drive room in the Lian Li Q58", () => {
    const at = (psu: string, drives: string[] = []) => checkBuild({ ...base(), motherboard: null, cooler: mk("deepcool-lt520"), case: mk("lian-li-q58"), psu: mk(psu), storage: drives.map((d) => mk<"storage">(d)) });
    const ssds = ["samsung-870-evo-1tb", "samsung-870-evo-2tb", "samsung-870-evo-500gb"];
    expect(sev(at("corsair-sf750-2024", ssds), "AIO-FIT")).toBeNull();
    expect(sev(at("corsair-sf750-2024", ssds), "CASE-DRIVES")).toBeNull();
    const r = at("corsair-rm750e-2025", ssds);
    expect(find(r, "AIO-FIT")).toMatchObject({ severity: "error", fix: ["cooler", "psu", "case"] });
    expect(find(r, "AIO-FIT")!.message).toMatch(/^With a full-size ATX power supply, the case has no mount for a 240 mm radiator \(it takes top 120 mm, bottom 120 mm\)\.$/);
    expect(sev(r, "CASE-DRIVES")).toBe("error");
    for (const c of ["AIO-FIT", "CASE-DRIVES"] as const) for (const t of [find(r, c)!.message, find(r, c)!.howTo]) expect(sq(t), t).not.toBe(t);
  });
  it("a low-profile cooler that needs 70 mm fits a case with exactly 70 mm (Noctua NH-L12S, Fractal Ridge)", () => {
    const at = (h?: number) => checkBuild({ ...base(), motherboard: null, gpu: null, case: mk("fractal-design-ridge"), cooler: mk("noctua-nh-l12s", h ? { specs: { height_mm: h } } : {}) });
    expect(find(at(), "COOL-HEIGHT")).toMatchObject({ severity: "warning", title: "Cooler fits, but only just" });
    expect(sev(at(71), "COOL-HEIGHT")).toBe("error");
    // its fan sits under the fins: tall memory gets a heads-up, normal memory doesn't
    const ram = (id: string) => sev(run({ cooler: mk("noctua-nh-l12s"), ram: { part: mk<"ram">(id), qty: 1 } }), "COOL-RAM");
    expect(ram("teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-ff3d532g6000hc30dc01")).toBe("warning");
    expect(ram("corsair-vengeance-ddr5-32gb-6000-cl30-cmk32gx5m2b6000c30")).toBeNull();
  });
  it('says "an 850 W" and "a 750 W"', () => {
    const msg = (gpu: string) => find(checkBuild({ ...base(), motherboard: null, gpu: mk(gpu), psu: mk("corsair-cx650m-2025") }), "PSU-WATT-GPU-REC")?.message;
    expect(msg("sapphire-nitro-plus-radeon-rx-9070-xt-16gb")).toBe("The card's maker recommends an 850 W power supply; this one is 650 W.");
    expect(msg("sapphire-pulse-radeon-rx-9070-xt-16gb")).toBe("The card's maker recommends a 750 W power supply; this one is 650 W.");
  });
  it("the CPU's power chip means the same for both brands: the most it draws at full load", () => {
    const chip = (id: string) => specChips(mk(id)).find((c) => c.term === "max_power")?.text;
    expect(chip("intel-core-i5-14600k")).toBe("up to 181 W");
    expect(chip("amd-ryzen-7-7800x3d")).toBe("up to about 162 W");
    for (const t of ["up to 181 W", "up to about 162 W"]) expect(sq(t)).not.toBe(t);
  });
  it("a small case without a listed power supply length only asks to check when the power supply is longer than standard", () => {
    const at = (psu: string, depth?: number) => checkBuild({ ...base(), motherboard: null, cooler: null, gpu: null, case: mk("lian-li-a4-h2o"), psu: mk(psu, depth ? { dimensions: { depth_mm: depth } } : {}) }).issues.map((i) => i.title);
    const ask = "Can't check the power supply's length";
    expect(at("corsair-sf750-2024")).not.toContain(ask);
    expect(at("asus-rog-loki-sfx-l-850w-platinum", 130)).not.toContain(ask);
    expect(at("asus-rog-loki-sfx-l-850w-platinum", 131)).toContain(ask);
    // an ATX unit doesn't go in at all: saying so once is enough
    expect(at("corsair-rm750e-2025")).toContain("Power supply doesn't fit this case");
    expect(at("corsair-rm750e-2025")).not.toContain(ask);
  });
  it("COOL-HEIGHT in a case with a movable wall: each fits alone, but not both", () => {
    const terra = pc({ max_cooler_height_mm: 77, max_gpu_thickness_mm: 72, expansion_slots: 3, layouts: [{ cooler: 77, gpu: 43, gpu_tall: 131 }, { cooler: 48, gpu: 72, gpu_tall: 131 }] });
    const at = (h: number, th: number) => find(run({ case: terra, cooler: mk("noctua-nh-l12s", { specs: { height_mm: h } }), gpu: card({ length_mm: 200 }, { thickness_mm: th, width_mm: 120 }) }), "COOL-HEIGHT");
    expect(at(70, 40)).toBeUndefined();
    expect(at(37, 70)).toBeUndefined();
    expect(at(70, 60)).toMatchObject({ severity: "error", parts: ["cooler", "gpu", "case"] });
    expect(at(70, 60)!.message).toMatch(/48 mm left/);
  });
  it("GPU-PCIE-GEN: the CPU limits the slot too, and says so", () => {
    const i = find(run({ cpu: mk("amd-ryzen-5-8600g") }), "GPU-PCIE-GEN")!;
    expect(i.message).toMatch(/this CPU is PCIe 4\.0/);
    expect(find(run(), "GPU-PCIE-GEN")).toBeUndefined();
  });
});

describe("boxed coolers are measured too", () => {
  it("a Wraith Prism (93 mm) doesn't fit a slim case; an Intel boxed cooler (47 mm) does", () => {
    const r = (cpu: string, max: number) => checkBuild({ ...base(), cpu: mk(cpu), motherboard: null, cooler: null, case: mk("fractal-design-terra", { specs: { max_cooler_height_mm: max, layouts: null } }) });
    expect(sev(r("amd-ryzen-7-7700", 77), "COOL-HEIGHT")).toBe("error");
    expect(sev(r("amd-ryzen-7-7700", 100), "COOL-HEIGHT")).toBeNull();
    expect(sev(r("intel-core-ultra-5-225f", 47), "COOL-HEIGHT")).toBeNull();
    expect(sev(r("intel-core-ultra-5-225f", 46), "COOL-HEIGHT")).toBe("error");
  });
  it("AMD publishes no height for the Wraith Stealth, so that one only warns", () => {
    const i = find(checkBuild({ ...base(), cpu: mk("amd-ryzen-5-7600"), motherboard: null, cooler: null, case: mk("fractal-design-terra", { specs: { max_cooler_height_mm: 48, layouts: null } }) }), "COOL-HEIGHT")!;
    expect(i).toMatchObject({ severity: "warning", unconfirmed: true, likelyError: true });
  });
});

describe("an unconfirmed spec", () => {
  it("only softens a verdict it could change: far over the limit stays an error", () => {
    const pc = (max: number) => mk<"case">("lian-li-lancool-207", { specs: { max_gpu_length_mm: max }, unverified: ["specs.max_gpu_length_mm"] });
    const at = (max: number) => find(run({ case: pc(max) }), "CASE-GPU-LEN")!; // a 304 mm card
    expect(at(290)).toMatchObject({ severity: "warning", likelyError: true });
    expect(at(200)).toMatchObject({ severity: "error" });
    expect([farOver(110, 100), farOver(110.1, 100)]).toEqual([false, true]);
  });
  it("is counted on the evaluation, so the verdict never has to say plain \"Compatible\"", () => {
    const b: Build = { ...KNOWN[0].build, cpu: "amd-ryzen-9-9950x", gpu: "nvidia-geforce-rtx-5090-founders-edition", psu: "corsair-rm850e-2025" };
    const ev = evaluate(b);
    expect(ev.errorCount).toBe(0);
    expect(ev.likelyErrorCount).toBe(1);
    expect(ev.issues.find((i) => i.likelyError)!.code).toBe("PSU-WATT-ERROR");
  });
});

describe("what a visitor reads about the BIOS", () => {
  it("names the exact version for this CPU and keeps the maker's list out of the sentence", () => {
    const i = evaluate({ ...emptyBuild(), cpu: "amd-ryzen-5-5600x", motherboard: "msi-b550m-pro-vdh" }).issues.find((x) => x.code === "CPU-AM4-5000-BIOS")!;
    expect(i.message).toMatch(/This CPU needs BIOS 7C95v28 or newer on this board\.$/);
    expect(i.details).toMatch(/^Per MSI's CPU support list/);
    for (const t of [i.title, i.message, i.why, i.howTo]) expect(t.length, t).toBeLessThan(260);
  });
  it("no warning when the maker's list has the CPU from the board's first BIOS", () => {
    for (const cpu of ["intel-core-ultra-7-270k-plus", "intel-core-ultra-5-250k-plus", "intel-core-ultra-5-225f"]) {
      const r = evaluate({ ...emptyBuild(), cpu, motherboard: "asrock-b860-challenger-wifi" });
      expect(r.issues.filter((i) => /BIOS|PLUS/.test(i.code)), cpu).toEqual([]);
    }
  });
  it("no board's note says \"no update is needed\" while the check warns", () => {
    for (const mb of cat.list("motherboard")) if (/no update is needed/.test(mb.specs.bios_update_notes ?? "")) expect(mb.specs.first_bios_cpus?.length, mb.id).toBeGreaterThan(0);
  });
  it("0x12B: only the chips on Intel's list", () => {
    const warned = cat.list("cpu").filter((c) => evaluate({ ...emptyBuild(), cpu: c.id }).issues.some((i) => i.code === "CPU-LGA1700-0X12B")).map((c) => c.model).sort();
    expect(warned).toEqual(["Core i5-14600K", "Core i5-14600KF", "Core i7-14700F", "Core i7-14700K", "Core i9-14900K"]);
  });
});

// ------------------------------------------------------------------------------------------------ M.2 slots
describe("M.2 slots", () => {
  const drive = (gen: number, len: string, sata = false) => mk<"storage">("samsung-990-pro-2tb", { model: `${gen}-${len}-${sata}`, specs: { pcie_gen: sata ? null : gen, form_factor: `M.2 ${len}`, type: sata ? "SATA SSD" : "NVMe SSD" } as never });
  const slotArb = fc.record({ pcie_gen: fc.constantFrom(3, 4, 5), lanes: fc.constantFrom(2, 4), source: fc.constantFrom("CPU", "chipset"), sizes: fc.constantFrom("2280", "2280/22110", "2230/2242"), sata: fc.boolean() });
  const driveArb = fc.record({ gen: fc.constantFrom(3, 4, 5), len: fc.constantFrom("2280", "2280", "22110", "2230"), sata: fc.boolean() });
  const place = (slots: Omit<M2Slot, "name" | "unavailable_with" | "location">[], ds: { gen: number; len: string; sata: boolean }[], order?: number[]) => {
    const list = ds.map((d, i) => ({ ...drive(d.gen, d.len, d.sata), id: `d${i}` }));
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: slots.map((s, i) => ({ ...s, name: `M${i + 1}`, unavailable_with: null, location: null })), lane_sharing_rules: [] } });
    return run({ motherboard: mb, storage: (order ?? list.map((_, i) => i)).map((i) => list[i]) });
  };
  /** Independent of the engine: the most drives that can have a slot at all (screw point and SATA support). */
  const most = (slots: { sizes: string; sata: boolean }[], ds: { len: string; sata: boolean }[]): number => {
    if (!ds.length) return 0;
    const [d, ...rest] = ds;
    let best = most(slots, rest);
    slots.forEach((s, i) => { if (s.sizes.split("/").some((x) => +x.slice(2) >= +d.len.slice(2)) && (!d.sata || s.sata)) best = Math.max(best, 1 + most(slots.filter((_, k) => k !== i), rest)); });
    return best;
  };
  it("no drive is left out when another arrangement has room for it", () => {
    fc.assert(fc.property(fc.array(slotArb, { minLength: 1, maxLength: 4 }), fc.array(driveArb, { minLength: 1, maxLength: 4 }), (slots, ds) => {
      const r = place(slots as never, ds);
      expect(r.drives.filter((d) => d.slot).length).toBe(most(slots, ds));
      expect(r.issues.some((i) => i.severity === "error" && i.code.startsWith("STO-M2"))).toBe(r.drives.some((d) => !d.slot));
    }), { numRuns: 300, seed: 7 });
  }, 60_000);
  it("the order you add drives in doesn't matter", () => {
    fc.assert(fc.property(fc.array(slotArb, { minLength: 1, maxLength: 4 }), fc.array(driveArb, { minLength: 2, maxLength: 4 }), fc.integer(), (slots, ds, k) => {
      const order = ds.map((_, i) => i).sort((a, b) => ((a * 7 + k) % 5) - ((b * 7 + k) % 5));
      const where = (r: ReturnType<typeof run>) => Object.fromEntries(r.drives.map((d) => [d.driveId, d.slot]));
      const a = place(slots as never, ds), b = place(slots as never, ds, order);
      expect(where(b)).toEqual(where(a));
      expect(b.issues.map((i) => i.message).sort()).toEqual(a.issues.map((i) => i.message).sort());
    }), { numRuns: 200, seed: 7 });
  }, 60_000);
  it("a Gen5 drive gets the Gen5 slot whichever drive was added first", () => {
    const slots = [{ pcie_gen: 4, lanes: 4, source: "CPU", sizes: "2280", sata: false }, { pcie_gen: 5, lanes: 4, source: "CPU", sizes: "2280", sata: false }];
    for (const ds of [[{ gen: 5, len: "2280", sata: false }, { gen: 4, len: "2280", sata: false }], [{ gen: 4, len: "2280", sata: false }, { gen: 5, len: "2280", sata: false }]]) {
      expect(find(place(slots as never, ds), "STO-GEN-DOWN")).toBeUndefined();
    }
  });
  it("one entry per drive, in the build's order, also for two of the same", () => {
    const r = evaluate({ ...KNOWN[0].build, motherboard: "gigabyte-a620m-s2h", storage: ["samsung-990-pro-2tb", "samsung-870-evo-1tb", "samsung-990-pro-2tb"] });
    expect(r.drives.map((d) => d.driveId)).toEqual(["samsung-990-pro-2tb", "samsung-870-evo-1tb", "samsung-990-pro-2tb"]);
    expect(r.drives[1].slot).toBe("SATA");
    expect(r.drives.filter((d) => d.slot === null)).toHaveLength(1);
  });
});

// ------------------------------------------------------------------------------------------------ properties
const ids = (c: Category) => cat.list(c).map((p) => p.id);
const one = (c: Category) => fc.constantFrom(...ids(c));
const maybe = (c: Category) => fc.option(one(c), { freq: 6 });
/** Any build the site can hold. Boards that match the CPU's socket half the time, or almost nothing would ever fit. */
const anyBuild: fc.Arbitrary<Build> = fc.record({
  cpu: maybe("cpu"), cooler: maybe("cooler"), motherboard: maybe("motherboard"), gpu: maybe("gpu"), psu: maybe("psu"), case: maybe("case"),
  ram: fc.option(fc.record({ id: one("ram"), qty: fc.constantFrom(1, 1, 2) })), fan: fc.option(fc.record({ id: one("fan"), qty: fc.integer({ min: 1, max: 4 }) })),
  storage: fc.array(one("storage"), { maxLength: 4 }), match: fc.boolean(), k: fc.nat(50),
}).map(({ match, k, ...b }) => {
  if (!match || !b.cpu) return b;
  const s = cat.get(b.cpu, "cpu")!.specs.socket, boards = cat.list("motherboard").filter((m) => m.specs.socket === s), mb = boards[k % boards.length];
  const kits = cat.list("ram").filter((r) => r.specs.type === mb.specs.memory_type);
  return { ...b, motherboard: mb.id, ram: b.ram && { ...b.ram, id: kits[k % kits.length].id } };
});

describe("any build", () => {
  it("never shows undefined, null or NaN, never repeats an issue, and every text has its Albanian", () => {
    fc.assert(fc.property(anyBuild, fc.boolean(), (b, wantWifi) => {
      const { issues } = evaluate(b, { wantWifi });
      expect(new Set(issues.map((i) => `${i.code}|${i.message}`)).size).toBe(issues.length);
      for (const i of issues) for (const t of [i.title, i.message, i.why, i.howTo]) {
        expect(t).not.toMatch(/\b(undefined|null|NaN|Infinity)\b|\[object/);
        expect(t.length).toBeGreaterThan(8);
        expect(sq(t), t).not.toBe(t);
      }
    }), { numRuns: 1000, seed: 11 });
  }, 60_000);
  it("gives the same answer every time, whatever order the drives are in", () => {
    fc.assert(fc.property(anyBuild, (b) => {
      const key = (x: Build) => evaluate(x).issues.map((i) => `${i.code}|${i.severity}|${i.message}`).sort();
      expect(key({ ...b, storage: b.storage.slice().reverse() })).toEqual(key(b));
      expect(key(b)).toEqual(key(b));
    }), { numRuns: 300, seed: 11 });
  }, 60_000);
  it("an error always names a part you can swap, and the counts add up", () => {
    fc.assert(fc.property(anyBuild, (b) => {
      const ev = evaluate(b);
      for (const i of ev.issues.filter((x) => x.severity === "error")) expect(i.fix.length, i.code).toBeGreaterThan(0);
      expect(ev.errorCount).toBe(ev.issues.filter((i) => i.severity === "error").length);
      expect(ev.warningCount).toBe(ev.issues.filter((i) => i.severity === "warning").length);
      expect(ev.likelyErrorCount).toBeLessThanOrEqual(ev.warningCount);
      if (ev.status === "ok") expect(ev.errorCount + ev.warningCount).toBe(0);
    }), { numRuns: 300, seed: 11 });
  }, 60_000);
  it("taking parts out never causes a new size or socket error", () => {
    fc.assert(fc.property(anyBuild, fc.constantFrom<Category>("gpu", "cooler", "fan", "psu", "case"), (b, c) => {
      const had = new Set(errors(b).map((i) => i.code));
      // without a card or a cooler of your own, needing one is a new and true error; a boxed cooler has its own height
      const own = new Set<string>(["IGPU-NEEDED", "COOL-STOCK", "COOL-HEIGHT"]);
      for (const i of errors({ ...b, [c]: null })) if (!own.has(i.code)) expect(had.has(i.code), `${i.code} without ${c}`).toBe(true);
    }), { numRuns: 300, seed: 11 });
  }, 60_000);
});

// ------------------------------------------------------------------------------------------------ fixes
describe("one-click fixes", () => {
  const wifi = (b: Build) => !!cat.get(b.motherboard ?? "", "motherboard")?.specs.wifi;
  /** Follows every suggested fix `steps` deep and checks each one really is one. */
  function follow(b: Build, opts: EvalOptions & { pricedOnly?: boolean }, steps: number, where: string): number {
    const ev = evaluate(b, opts);
    let n = 0;
    for (const i of ev.issues) {
      const fixes = suggestFixes(b, i, cat, { ...opts, limit: 2 });
      if (i.severity === "info") { expect(fixes, `${where}: a note has nothing to fix`).toEqual([]); continue; }
      for (const f of fixes) {
        n++;
        const next = withPart(b, f.category, f.partId, f.slot), after = evaluate(next, opts), at = `${where} > ${i.code}: ${f.partId}`;
        expect(next, `${at}: the part already in the build`).not.toEqual(b);
        expect(i.fix, at).toContain(f.category);
        expect(after.issues.some((x) => x.code === i.code && x.severity === i.severity && x.message === i.message), `${at}: still there`).toBe(false);
        // errors and warnings only go down, so no chain of fixes can come back to where it started
        expect(after.errorCount * 100 + after.warningCount, `${at}: not better`).toBeLessThan(ev.errorCount * 100 + ev.warningCount);
        const had = new Set(ev.issues.filter((x) => x.severity === "warning").map((x) => x.code));
        expect(after.issues.filter((x) => x.severity === "warning" && !had.has(x.code)).map((x) => x.code), `${at}: new warning`).toEqual([]);
        if (wifi(b)) expect(wifi(next), `${at}: Wi-Fi gone`).toBe(true);
        const p = cat.get(f.partId)!;
        expect(p.in_stock === false || p.discontinued === true, `${at}: not for sale`).toBe(false);
        if (opts.pricedOnly) expect(buyable(p), `${at}: no price`).toBe(true);
        if (steps > 1) n += follow(next, opts, steps - 1, at);
      }
    }
    return n;
  }
  it("from every starter build with one part swapped, two steps deep", () => {
    let n = 0;
    for (const [k, pr] of PRESETS.entries()) for (const c of ["cpu", "motherboard", "gpu", "case", "psu", "cooler"] as const) {
      cat.list(c).forEach((p, j) => { if (j % 5 === k % 5) n += follow(withPart(pr.build, c, p.id), { wantWifi: j % 2 === 0, pricedOnly: true }, 2, `${pr.id} + ${p.id}`); });
    }
    expect(n).toBeGreaterThan(200);
  }, 120_000);
  it("from random builds, two steps deep", () => {
    let n = 0;
    fc.assert(fc.property(anyBuild, fc.boolean(), fc.boolean(), (b, wantWifi, pricedOnly) => { n += follow(b, { wantWifi, pricedOnly }, 2, JSON.stringify(b)); }), { numRuns: 60, seed: 5 });
    expect(n).toBeGreaterThan(50);
  }, 120_000);
  it("\"I need Wi-Fi\": offers boards that have it, never the one you own", () => {
    const b = { ...PRESETS.find((p) => p.id === "sff-value")!.build, cpu: "intel-core-ultra-5-225f", motherboard: "gigabyte-b860m-d3hp", ram: { id: "corsair-vengeance-ddr5-16gb-6000-cl36-cmk16gx5m2e6000z36", qty: 1 } }, i = evaluate(b, { wantWifi: true }).issues.find((x) => x.code === "WIFI")!;
    expect(i.severity).toBe("warning");
    const fixes = suggestFixes(b, i, cat, { wantWifi: true });
    expect(fixes.length).toBeGreaterThan(0);
    for (const f of fixes) { expect(f.partId).not.toBe(b.motherboard); expect(cat.get(f.partId, "motherboard")!.specs.wifi, f.partId).toBeTruthy(); }
    expect(evaluate(b).issues.some((x) => x.code === "WIFI")).toBe(false);
  });
  it("swaps the drive that's the problem, not just the last one", () => {
    const sata = mk<"storage">("samsung-870-evo-1tb");
    expect(sata.specs.form_factor).toBe('2.5"');
    // a hard drive in a case without 3.5" bays, with a good SSD added after it
    const b: Build = { ...KNOWN[0].build, case: "lian-li-a4-h2o", storage: ["seagate-barracuda-2tb", "samsung-990-pro-2tb"] };
    const i = evaluate(b).issues.find((x) => x.code === "CASE-DRIVES")!;
    const f = suggestFixes(b, { ...i, fix: ["storage"] }, cat)[0];
    expect(f).toMatchObject({ category: "storage", slot: 0 });
  });
  it("\"Fix it for me\" keeps your Wi-Fi", () => {
    let tried = 0;
    for (const pr of PRESETS) for (const c of cat.list("cpu")) {
      const b = withPart(pr.build, "cpu", c.id);
      if (!wifi(b) || !evaluate(b).errorCount) continue;
      const r = repairBuild(b, cat, "cpu");
      if (!r) continue;
      tried++;
      expect(wifi(r.build), `${pr.id} + ${c.id}`).toBe(true);
      expect(evaluate(r.build).errorCount).toBe(0);
    }
    expect(tried).toBeGreaterThan(50);
  }, 120_000);
});

// ------------------------------------------------------------------------------------------------ real PCs
describe("real PCs with a known answer", () => {
  for (const k of KNOWN) it(`${k.name}: ${k.errors.length ? k.errors.join(", ") : "fits"}${k.warnings?.length ? ` (warns: ${k.warnings.join(", ")})` : ""}`, () => {
    const ev = evaluate(k.build);
    expect(firstCodes(ev, "error")).toEqual(k.errors.slice().sort());
    if (k.warnings) expect(firstCodes(ev, "warning")).toEqual(k.warnings.slice().sort());
  });
});
