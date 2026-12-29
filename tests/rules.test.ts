/**
 * One or more tests per rule id in research/holorig/docs/compatibility-rules.md.
 * Scenarios start from the real 1440p starter build (fully compatible) and change one thing.
 */
import { afterAll, describe, expect, it } from "vitest";
import { RULE_IDS, RuleId, am4Col, evaluate } from "../src/logic/compat";
import { base, cat, codes, find, mk, pick, run, RULES_BASE } from "./helpers";
import type { M2Slot, Part } from "../src/logic/types";
import { chipsetSocket, unconfirmedCompatFields } from "../src/logic/types";

const covered = new Set<RuleId>();
/** Run a scenario and assert the rule fires with the given severity. */
function fires(code: RuleId, sev: "error" | "warning" | "info", r: ReturnType<typeof run>) {
  covered.add(code);
  const i = find(r, code);
  expect(i, `${code} should fire; got ${codes(r).join(", ")}`).toBeDefined();
  expect(i!.severity).toBe(sev);
  expect(i!.why.length).toBeGreaterThan(5);
  expect(i!.howTo.length).toBeGreaterThan(5);
  return i!;
}

const DDR4_RAM = { part: mk("kingston-fury-beast-ddr4-32gb-3200-cl16-kf432c16bbk2-32"), qty: 1 };
const slot = (name: string, extra: Partial<M2Slot> = {}): M2Slot => ({ name, pcie_gen: 4, lanes: 4, source: "CPU", sizes: "2280", sata: false, unavailable_with: null, location: null, ...extra });

describe("the starter build", () => {
  it("has no errors or warnings, only notes", () => {
    const r = run();
    expect(r.issues.filter((i) => i.severity !== "info")).toEqual([]);
  });
  it("shows clearance margins in mm", () => {
    const g = run().clearances.find((c) => c.id === "gpu-length")!;
    expect(g).toMatchObject({ value: 304, limit: 375, spare: 71, unit: "mm" });
  });
  it("says which M.2 slot the drive goes in", () => {
    expect(run().drives).toEqual([{ driveId: "samsung-990-pro-2tb", slot: "M.2_1", slotGen: 5 }]);
  });
});

// ----------------------------------------------------------------------------------------------- CPU + BIOS
describe("CPU-SOCKET", () => {
  it("errors when the CPU socket differs from the board's", () => {
    const i = fires("CPU-SOCKET", "error", run({ cpu: mk("intel-core-ultra-9-285k") }));
    expect(i.parts).toEqual(["cpu", "motherboard"]);
  });
});
describe("CPU-AM5-BIOS", () => {
  it("warns that an early B650E board may need a BIOS for Ryzen 9000", () => {
    fires("CPU-AM5-BIOS", "warning", run({ motherboard: mk("asus-rog-strix-b650e-f-gaming-wifi") }));
  });
  it("is only a note on an 800-series board, even when the maker's CPU list names a BIOS", () => {
    const r = run();
    const i = find(r, "CPU-AM5-BIOS");
    if (i) expect(i.severity).toBe("info");
    expect(find(r, "BIOS-FLASHBACK")).toBeUndefined();
  });
});
describe("CPU-AM5-RYZEN8000-LANES", () => {
  it("notes fewer lanes with a Ryzen 8000 APU", () => {
    fires("CPU-AM5-RYZEN8000-LANES", "info", run({ cpu: mk("amd-ryzen-7-8700g") }));
  });
});
describe("CPU-AM4-MATRIX", () => {
  it("reads the AM4 column from the family or the model number", () => {
    expect(am4Col(mk("amd-ryzen-5-5600x"))).toBe("5000");
    expect(am4Col(mk("amd-ryzen-5-5600x", { model: "Ryzen 5 3600", specs: { family: null as never } }))).toBe("3000");
    expect(am4Col(mk("amd-ryzen-5-5600x", { model: "Ryzen 5 3400G", specs: { family: null as never } }))).toBe("3000G");
  });
  it("errors for a Ryzen 3000 on A320 (AMD: not supported)", () => {
    const cpu = mk<"cpu">("amd-ryzen-5-5600x", { model: "Ryzen 5 3600", specs: { family: null as never } });
    const mb = mk<"motherboard">("msi-a520m-a-pro", { specs: { chipset: "A320" } });
    fires("CPU-AM4-MATRIX", "error", run({ cpu, motherboard: mb, ram: DDR4_RAM }));
  });
});
describe("CPU-AM4-300-BETA", () => {
  it("warns that a B350 board needs a special BIOS for Ryzen 5000", () => {
    const mb = mk<"motherboard">("msi-a520m-a-pro", { specs: { chipset: "B350" } });
    fires("CPU-AM4-300-BETA", "warning", run({ cpu: mk("amd-ryzen-5-5600x"), motherboard: mb, ram: DDR4_RAM }));
  });
});
describe("CPU-AM4-5000-BIOS", () => {
  it("warns that a B550 board may need a BIOS for Ryzen 5000", () => {
    fires("CPU-AM4-5000-BIOS", "warning", run({ cpu: mk("amd-ryzen-5-5600x"), motherboard: mk("msi-mag-b550-tomahawk-wifi"), ram: DDR4_RAM }));
  });
});
describe("CPU-LGA1700-BIOS", () => {
  it("warns that a 600-series board needs a BIOS for 13th/14th gen", () => {
    const mb = mk<"motherboard">("msi-pro-b760m-a-ddr4-ii", { specs: { chipset: "B660" } });
    const i = fires("CPU-LGA1700-BIOS", "warning", run({ cpu: mk("intel-core-i5-14600k"), motherboard: mb, ram: DDR4_RAM }));
    expect(i.title).toMatch(/before this CPU will start/);
  });
  it("is a softer warning for 14th gen on a 700-series board", () => {
    const i = fires("CPU-LGA1700-BIOS", "warning", run({ cpu: mk("intel-core-i5-14600k"), motherboard: mk("msi-pro-b760m-a-ddr4-ii"), ram: DDR4_RAM }));
    expect(i.title).toMatch(/May need/);
  });
});
describe("CPU-LGA1700-0X12B", () => {
  it("warns that the affected 13th/14th gen chips need the 0x12B microcode", () => {
    fires("CPU-LGA1700-0X12B", "warning", run({ cpu: mk("intel-core-i5-14600k"), motherboard: mk("msi-pro-b760m-a-ddr4-ii"), ram: DDR4_RAM }));
  });
  it("not for 12th gen", () => {
    expect(find(run({ cpu: mk("intel-core-i5-12400f"), motherboard: mk("msi-pro-b760m-a-ddr4-ii"), ram: DDR4_RAM }), "CPU-LGA1700-0X12B")).toBeUndefined();
  });
});
describe("CPU-LGA1851-PLUS-BIOS", () => {
  it("warns Core Ultra 200S Plus needs a BIOS update", () => {
    fires("CPU-LGA1851-PLUS-BIOS", "warning", run({ cpu: mk("intel-core-ultra-7-270k-plus"), motherboard: mk("msi-mag-z890-tomahawk-wifi") }));
  });
});
describe("BIOS-FLASHBACK", () => {
  it("adds Flashback advice to BIOS warnings when the board has it", () => {
    const r = run({ motherboard: mk("asus-rog-strix-b650e-f-gaming-wifi") });
    fires("BIOS-FLASHBACK", "info", r);
    expect(find(r, "CPU-AM5-BIOS")!.howTo).toMatch(/Flashback/);
  });
  it("says so when the board has no Flashback", () => {
    const mb = mk<"motherboard">("asus-rog-strix-b650e-f-gaming-wifi", { specs: { bios_flashback: false } });
    expect(find(run({ motherboard: mb }), "BIOS-FLASHBACK")!.title).toMatch(/No BIOS Flashback/);
  });
});

// ---------------------------------------------------------------------------------------------------- RAM
describe("RAM-TYPE", () => {
  it("errors for DDR4 RAM on a DDR5 board", () => {
    fires("RAM-TYPE", "error", run({ ram: DDR4_RAM }));
  });
});
describe("RAM-STICKS", () => {
  it("errors for four sticks in a two-slot ITX board", () => {
    const r = run({ motherboard: mk("asus-rog-strix-b850-i-gaming-wifi"), ram: { part: base().ram!.part, qty: 2 } });
    fires("RAM-STICKS", "error", r);
  });
});
describe("RAM-CAPACITY", () => {
  it("errors when the kit is bigger than the board's maximum", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { max_memory_gb: 16 } });
    fires("RAM-CAPACITY", "error", run({ motherboard: mb }));
  });
});
describe("RAM-MIXED-KITS", () => {
  it("warns about two kits instead of one", () => {
    fires("RAM-MIXED-KITS", "warning", run({ ram: { part: base().ram!.part, qty: 2 } }));
  });
});
describe("RAM-SPEED-OVER-SPEC", () => {
  it("notes DDR5-6000 is above the CPU's official 5600 (needs EXPO/XMP)", () => {
    fires("RAM-SPEED-OVER-SPEC", "info", run());
  });
});
describe("RAM-PROFILE-MISMATCH", () => {
  it("notes an XMP-only kit on AMD", () => {
    fires("RAM-PROFILE-MISMATCH", "info", run({ ram: { part: mk("corsair-vengeance-ddr5-32gb-6000-cl30-cmk32gx5m2b6000c30"), qty: 1 } }));
  });
  it("quiet for an EXPO kit on AMD", () => {
    expect(find(run(), "RAM-PROFILE-MISMATCH")).toBeUndefined();
  });
});
describe("RAM-A620-OC", () => {
  it("notes A620 boards only allow EXPO on some models", () => {
    fires("RAM-A620-OC", "info", run({ motherboard: mk("gigabyte-a620m-gaming-x-ax") }));
  });
});
describe("RAM-4DIMM", () => {
  it("warns that four DDR5 sticks run slower on Ryzen 9000", () => {
    fires("RAM-4DIMM", "warning", run({ ram: { part: base().ram!.part, qty: 2 } }));
  });
});
describe("RAM-CUDIMM", () => {
  it("notes CUDIMM memory on a non-Core-Ultra platform", () => {
    fires("RAM-CUDIMM", "info", run({ ram: { part: mk("kingston-fury-beast-ddr5-32gb-6000-cl30-kf560c30bbek2-32", { specs: { cudimm: true } }), qty: 1 } }));
  });
});

// ------------------------------------------------------------------------------------------ storage + lanes
describe("STO-M2-COUNT", () => {
  it("errors for more M.2 drives than slots", () => {
    const r = run({ motherboard: mk("gigabyte-a620m-gaming-x-ax"), storage: [mk("samsung-990-pro-2tb"), mk("kingston-nv3-1tb")] });
    fires("STO-M2-COUNT", "error", r);
    expect(r.drives.filter((d) => d.slot === null)).toHaveLength(1);
  });
});
describe("STO-M2-SIZE", () => {
  it("errors when a 22110 drive meets 2280-only slots", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1", { sizes: "2242/2260/2280" })] } });
    fires("STO-M2-SIZE", "error", run({ motherboard: mb, storage: [mk("samsung-990-pro-2tb", { specs: { form_factor: "M.2 22110" } })] }));
  });
});
describe("STO-M2-SATA", () => {
  it("errors when no slot takes an M.2 SATA drive", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1", { sata: false })] } });
    const drive = mk<"storage">("samsung-990-pro-2tb", { specs: { type: "SATA SSD" as never } });
    fires("STO-M2-SATA", "error", run({ motherboard: mb, storage: [drive] }));
  });
  it("only warns when the slot's SATA support isn't stated", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1", { sata: null })] } });
    const drive = mk<"storage">("samsung-990-pro-2tb", { specs: { type: "SATA SSD" as never } });
    expect(find(run({ motherboard: mb, storage: [drive] }), "STO-M2-SATA")!.severity).toBe("warning");
  });
});
describe("STO-SATA-PORTS", () => {
  it("errors when there are more SATA drives than ports", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { sata_ports: 1 } });
    fires("STO-SATA-PORTS", "error", run({ motherboard: mb, storage: [mk("samsung-870-evo-1tb"), mk("samsung-870-evo-2tb")] }));
  });
  it("counts SATA ports a lane rule switches off", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", {
      specs: { sata_ports: 2, m2_slots: [slot("M.2_1")], lane_sharing_rules: [{ when_used: "M.2_1", affects: "SATA_1,SATA_2", effect: "disabled" }] },
    });
    fires("STO-SATA-PORTS", "error", run({ motherboard: mb, storage: [mk("samsung-990-pro-2tb"), mk("samsung-870-evo-1tb")] }));
  });
});
describe("STO-GEN5-HEATSINK", () => {
  it("warns to check room for a Gen5 drive's heatsink", () => {
    fires("STO-GEN5-HEATSINK", "warning", run({ storage: [mk("samsung-9100-pro-2tb", { specs: { heatsink: true } })] }));
  });
});
describe("STO-GEN-DOWN", () => {
  it("notes a Gen5 drive runs at Gen4 speed in a Gen4 slot", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1", { pcie_gen: 4 })] } });
    fires("STO-GEN-DOWN", "info", run({ motherboard: mb, storage: [mk("samsung-9100-pro-2tb")] }));
  });
});
describe("LANE-GPU-X8", () => {
  it("notes the graphics slot drops to x8 when a shared M.2 slot is used", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_2")], lane_sharing_rules: [{ when_used: "M.2_2", affects: "PCI_E1", effect: "x8" }] } });
    fires("LANE-GPU-X8", "info", run({ motherboard: mb }));
  });
  it("prefers a slot that doesn't share lanes with the GPU", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", {
      specs: { m2_slots: [slot("M.2_2"), slot("M.2_3")], lane_sharing_rules: [{ when_used: "M.2_2", affects: "PCI_E1", effect: "x8" }] },
    });
    const r = run({ motherboard: mb });
    expect(r.drives[0].slot).toBe("M.2_3");
    expect(find(r, "LANE-GPU-X8")).toBeUndefined();
  });
});
describe("LANE-USB4", () => {
  it("notes the rear USB4 ports share bandwidth with an M.2 slot (MSI X870E Tomahawk M.2_2)", () => {
    const r = run({ storage: [mk("samsung-990-pro-2tb"), mk("samsung-9100-pro-2tb"), mk("kingston-nv3-1tb"), mk("samsung-990-pro-1tb")] });
    fires("LANE-USB4", "info", r);
    expect(r.drives.map((d) => d.slot).sort()).toEqual(["M.2_1", "M.2_2", "M.2_3", "M.2_4"]);
  });
});
describe("LANE-OTHER", () => {
  it("notes when an M.2 slot switches off SATA ports", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1")], lane_sharing_rules: [{ when_used: "M.2_1", affects: "SATA_5,SATA_6", effect: "disabled" }] } });
    fires("LANE-OTHER", "info", run({ motherboard: mb }));
  });
});

// -------------------------------------------------------------------------------------------- power plugs
describe("PWR-GPU-8PIN", () => {
  it("errors when the PSU has fewer 8-pin cables than the card needs", () => {
    fires("PWR-GPU-8PIN", "error", run({ gpu: mk("powercolor-red-devil-radeon-rx-9070-xt-16gb"), psu: mk("corsair-cx650", { specs: { wattage_w: 1000 } }) }));
  });
});
describe("PWR-GPU-16PIN", () => {
  it("warns to use the box adapter when the PSU has no 16-pin cable but enough 8-pins", () => {
    fires("PWR-GPU-16PIN", "warning", run({ psu: mk("corsair-cx650", { specs: { wattage_w: 850 } }) }));
  });
  it("errors when the PSU can't feed the adapter either", () => {
    fires("PWR-GPU-16PIN", "error", run({ gpu: mk("asus-prime-geforce-rtx-5080-16gb-oc"), psu: mk("corsair-cx650", { specs: { wattage_w: 1000 } }) }));
  });
  it("errors when the PSU's 16-pin cable is rated below the card's need", () => {
    const psu = mk<"psu">("corsair-rm1000e-2025", { specs: { connector_16pin_watts: 300 } });
    fires("PWR-GPU-16PIN", "error", run({ gpu: mk("asus-prime-geforce-rtx-5080-16gb-oc"), psu }));
  });
});
describe("PWR-GPU-PIGTAIL", () => {
  it("advises separate cables for a 3 x 8-pin card", () => {
    fires("PWR-GPU-PIGTAIL", "info", run({ gpu: mk("powercolor-red-devil-radeon-rx-9070-xt-16gb"), psu: mk("msi-mpg-a1000g-pcie5") }));
  });
  it("doesn't ask for separate cables the power supply doesn't have", () => {
    const at = (psu: string) => run({ gpu: mk("sapphire-pulse-radeon-rx-9070-xt-16gb"), psu: mk(psu) });
    const one = at("thermaltake-smart-bx3-pro-750w"); // two plugs on one cable
    expect(find(one, "PWR-GPU-8PIN")).toMatchObject({ severity: "warning", title: "Two plugs would share one cable" });
    expect(find(one, "PWR-GPU-PIGTAIL")).toBeUndefined();
    expect(find(at("corsair-sf850-2024"), "PWR-GPU-8PIN")).toBeUndefined(); // three cables, one plug each
    expect(find(at("corsair-sf850-2024"), "PWR-GPU-PIGTAIL")?.severity).toBe("info");
  });
});
describe("PWR-GPU-16PIN-SEAT", () => {
  it("reminds to seat the 16-pin plug fully", () => {
    fires("PWR-GPU-16PIN-SEAT", "info", run());
  });
});
describe("PSU-ATX3-RECOMMEND", () => {
  it("recommends ATX 3.x for a 300 W card", () => {
    fires("PSU-ATX3-RECOMMEND", "info", run({ gpu: mk("asus-tuf-gaming-geforce-rtx-5070-ti-16gb-oc"), psu: mk("corsair-cx650", { specs: { wattage_w: 1000, pcie_8pin_count: 4 } }) }));
  });
});

// ------------------------------------------------------------------------------------------ PSU wattage
describe("PSU-WATT-ERROR", () => {
  it("errors when the PSU is below the estimated load", () => {
    const i = fires("PSU-WATT-ERROR", "error", run({ psu: mk("corsair-rm750e-2025", { specs: { wattage_w: 280 } }) }));
    expect(i.message).toMatch(/\d+ W/);
  });
  it("is unconfirmed when only the estimated AMD CPU figure tips it over", () => {
    // 9800X3D 120 W TDP (about 162 W at full boost) + 250 W card + 65 W: 435 W is certain, 477 W is estimated
    const gpu = mk("asus-prime-geforce-rtx-5070-12gb-oc", { specs: { recommended_psu_w: 500 } });
    const psu = (w: number) => find(run({ gpu, psu: mk("corsair-rm750e-2025", { specs: { wattage_w: w } }) }), "PSU-WATT-ERROR");
    expect(psu(435)).toMatchObject({ severity: "warning", unconfirmed: true, likelyError: true });
    expect(psu(434)).toMatchObject({ severity: "error" });
    expect(psu(477)).toBeUndefined();
  });
  it("stays an error far below the card maker's figure, whatever the CPU really draws", () => {
    for (const w of [650, 750]) {
      const r = run({ gpu: mk("nvidia-geforce-rtx-5090-founders-edition"), psu: mk("corsair-rm750e-2025", { specs: { wattage_w: w } }) });
      expect(find(r, "PSU-WATT-ERROR"), `RTX 5090 on ${w} W`).toMatchObject({ severity: "error" });
    }
  });
});
describe("PSU-WATT-GPU-REC", () => {
  it("warns when the PSU is below the card maker's recommendation", () => {
    const i = fires("PSU-WATT-GPU-REC", "warning", run({ psu: mk("corsair-rm750e-2025", { specs: { wattage_w: 700 } }) }));
    expect(i.message).toMatch(/750 W/);
  });
});
describe("PSU-WATT-LOW", () => {
  it("warns when the PSU meets the card maker's figure but not our headroom", () => {
    const r = run({ cpu: mk("amd-ryzen-9-9950x"), gpu: mk("nvidia-geforce-rtx-5070-founders-edition"), psu: mk("be-quiet-pure-power-12-650w") });
    fires("PSU-WATT-LOW", "warning", r);
    expect(find(r, "PSU-WATT-GPU-REC")).toBeUndefined();
  });
});
describe("PSU-WATT-HIGH", () => {
  it("notes a much bigger PSU than needed", () => {
    fires("PSU-WATT-HIGH", "info", run({ psu: mk("nzxt-c1200-gold-atx-3-1", { specs: { wattage_w: 1600 } }) }));
  });
});

// ---------------------------------------------------------------------------------------------- coolers
describe("COOL-SOCKET", () => {
  it("errors when the cooler doesn't list the CPU socket", () => {
    fires("COOL-SOCKET", "error", run({ cooler: mk("thermalright-phantom-spirit-120-se", { specs: { supported_sockets: ["LGA1700"] as never } }) }));
  });
  it("only warns for an AM4-only cooler on AM5 (often the same mount)", () => {
    fires("COOL-SOCKET", "warning", run({ cooler: mk("thermalright-phantom-spirit-120-se", { specs: { supported_sockets: ["AM4"] as never } }) }));
  });
});
describe("COOL-HEIGHT", () => {
  it("errors when the cooler is taller than the case allows, with the overshoot in mm", () => {
    const r = run({ case: mk("lian-li-lancool-207", { specs: { max_cooler_height_mm: 150 } }) });
    fires("COOL-HEIGHT", "error", r);
    expect(r.clearances.find((c) => c.id === "cooler-height")!.spare).toBe(-4);
  });
  it("warns when it fits with 3 mm or less to spare", () => {
    fires("COOL-HEIGHT", "warning", run({ case: mk("lian-li-lancool-207", { specs: { max_cooler_height_mm: 156 } }) }));
  });
});
describe("COOL-RAM", () => {
  it("warns when the RAM is taller than the cooler's RAM clearance", () => {
    fires("COOL-RAM", "warning", run({ cooler: mk("deepcool-ak620"), ram: { part: mk("teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-ff3d532g6000hc30dc01"), qty: 1 } }));
  });
});
describe("COOL-STOCK", () => {
  it("errors when no cooler is picked and none comes in the box", () => {
    fires("COOL-STOCK", "error", run({ cooler: null }));
  });
  it("is a note when the CPU has a boxed cooler", () => {
    fires("COOL-STOCK", "info", run({ cooler: null, cpu: mk("amd-ryzen-5-9600") }));
  });
});
describe("COOL-TDP", () => {
  it("notes when the cooler's rating is below the CPU's max power", () => {
    fires("COOL-TDP", "info", run({ cpu: mk("amd-ryzen-9-9950x"), cooler: mk("deepcool-ak400") }));
  });
});

// ------------------------------------------------------------------------------------------------- AIOs
describe("AIO-FIT", () => {
  it("errors when the case has no mount for a 360 mm radiator", () => {
    fires("AIO-FIT", "error", run({ cooler: mk("arctic-liquid-freezer-iii-360"), case: mk("fractal-design-pop-air") }));
  });
});
describe("AIO-POSITION", () => {
  it("says where the radiator goes (top first)", () => {
    const r = run({ cooler: mk("arctic-liquid-freezer-iii-360") });
    fires("AIO-POSITION", "info", r);
    expect(r.radiator).toEqual({ mount: "top", options: ["top"] });
  });
});
describe("AIO-THICKNESS", () => {
  it("warns when radiator + fans are thicker than the mount allows", () => {
    const pc = mk<"case">("lian-li-lancool-207", { specs: { radiator_max_thickness_mm: { top: 40 } } });
    fires("AIO-THICKNESS", "warning", run({ cooler: mk("arctic-liquid-freezer-iii-360", { specs: { radiator_thickness_mm: 38 } }), case: pc }));
  });
});
describe("AIO-GPU-LENGTH + AIO-PUMP-HIGH", () => {
  const r = () => run({ cooler: mk("arctic-liquid-freezer-iii-360", { specs: { radiator_thickness_mm: 38 } }), case: mk("fractal-design-north"), gpu: mk("msi-geforce-rtx-5070-ti-16g-gaming-trio-oc") });
  it("is an error when the case maker gives the room left behind a front radiator (300 mm in the North)", () => {
    fires("AIO-GPU-LENGTH", "error", r());
  });
  it("only warns when we estimate that room ourselves", () => {
    fires("AIO-GPU-LENGTH", "warning", run({ cooler: mk("arctic-liquid-freezer-iii-360", { specs: { radiator_thickness_mm: 38 } }), case: mk("fractal-design-north", { specs: { max_gpu_length_with_front_rad_mm: null } }), gpu: mk("msi-geforce-rtx-5070-ti-16g-gaming-trio-oc") }));
  });
  it("notes tubes-down placement for a front radiator", () => {
    fires("AIO-PUMP-HIGH", "info", r());
  });
});

// ------------------------------------------------------------------------------------------------- case
describe("CASE-MB", () => {
  it("errors for an ATX board in a Micro-ATX case", () => {
    fires("CASE-MB", "error", run({ case: mk("asus-prime-ap201") }));
  });
});
describe("CASE-GPU-LEN", () => {
  it("errors when the card is too long, and says by how much", () => {
    const r = run({ case: mk("lian-li-lancool-207", { specs: { max_gpu_length_mm: 292 } }) });
    const i = fires("CASE-GPU-LEN", "error", r);
    expect(i.message).toMatch(/12 mm/);
  });
  it("warns under 10 mm spare", () => {
    fires("CASE-GPU-LEN", "warning", run({ case: mk("lian-li-lancool-207", { specs: { max_gpu_length_mm: 310 } }) }));
  });
});
describe("CASE-GPU-SLOTS", () => {
  it("errors when the card is thicker than the case's slots", () => {
    fires("CASE-GPU-SLOTS", "error", run({ case: mk("lian-li-lancool-207", { specs: { expansion_slots: 2 } }) }));
  });
});
describe("CASE-GPU-WIDTH", () => {
  it("errors when the card is taller than the case allows: the panel can't close", () => {
    fires("CASE-GPU-WIDTH", "error", run({ case: mk("lian-li-lancool-207", { specs: { max_gpu_width_mm: 100 } }), gpu: mk("asus-prime-geforce-rtx-5070-12gb-oc", { dimensions: { width_mm: 126 } }) }));
  });
});
describe("CASE-PSU-FF", () => {
  it("errors for an ATX PSU in an SFX-only case", () => {
    fires("CASE-PSU-FF", "error", run({ case: mk("fractal-design-terra") }));
  });
  it("warns that an SFX PSU in an ATX case needs a bracket", () => {
    fires("CASE-PSU-FF", "warning", run({ psu: mk("corsair-sf750-2024") }));
  });
});
describe("CASE-PSU-LEN", () => {
  it("errors when the PSU is longer than the case allows", () => {
    fires("CASE-PSU-LEN", "error", run({ case: mk("lian-li-lancool-207", { specs: { max_psu_length_mm: 130 } }) }));
  });
  it("warns with under 20 mm for cables", () => {
    fires("CASE-PSU-LEN", "warning", run({ case: mk("lian-li-lancool-207", { specs: { max_psu_length_mm: 150 } }) }));
  });
});
describe("CASE-FANS", () => {
  it("warns when there are more fans than fan positions", () => {
    const fan = pick("fan", (f) => f.specs.pack_count === 3);
    fires("CASE-FANS", "warning", run({ case: mk("lian-li-lancool-207", { specs: { fan_mounts: 2 } }), fan: { part: fan, qty: 1 } }));
  });
});
describe("CASE-DRIVES", () => {
  it("errors when there are more 3.5-inch drives than bays", () => {
    const pc = mk<"case">("lian-li-lancool-207", { specs: { drive_bays: { "3.5": 0, "2.5": 2 } } });
    fires("CASE-DRIVES", "error", run({ case: pc, storage: [mk("samsung-990-pro-2tb"), mk("seagate-barracuda-2tb")] }));
  });
});
describe("CASE-USBC", () => {
  it("notes the case's front USB-C won't work without a board header", () => {
    fires("CASE-USBC", "info", run({ motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { usb_c_front_header: false } }) }));
  });
});

// ------------------------------------------------------------------------------------------- small builds
describe("ITX-M2-BACK", () => {
  it("notes an M.2 slot on the back of the board", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { m2_slots: [slot("M.2_1", { location: "back" })] } });
    fires("ITX-M2-BACK", "info", run({ motherboard: mb }));
  });
});
describe("ITX-COOLER-POWER", () => {
  it("warns about a low-profile cooler on a high-power CPU", () => {
    fires("ITX-COOLER-POWER", "warning", run({ cpu: mk("amd-ryzen-9-9950x"), cooler: mk("id-cooling-is-55-argb") }));
  });
});
describe("ITX-THERMALS", () => {
  it("notes a 200 W+ CPU on a Mini-ITX board", () => {
    fires("ITX-THERMALS", "info", run({ cpu: mk("amd-ryzen-9-9950x"), motherboard: mk("asus-rog-strix-b850-i-gaming-wifi") }));
  });
});
describe("ITX-CABLES", () => {
  it("notes a non-modular PSU in a small case", () => {
    fires("ITX-CABLES", "info", run({ case: mk("fractal-design-ridge"), psu: mk("corsair-sf750-2024", { specs: { modular: "none" } }) }));
  });
});

// ------------------------------------------------------------------------------------------------- misc
describe("IGPU-NEEDED", () => {
  it("errors with no graphics card and no graphics in the CPU", () => {
    fires("IGPU-NEEDED", "error", run({ gpu: null, cpu: mk("amd-ryzen-7-9800x3d", { specs: { integrated_graphics: false } }) }));
  });
  it("is only one more part to add while others are missing, and so is the cooler", () => {
    const ev = run({ gpu: null, cooler: null, motherboard: null, cpu: mk("amd-ryzen-7-9800x3d", { specs: { integrated_graphics: false, cooler_included: false } }) });
    expect(ev.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(find(ev, "MISSING")?.parts).toEqual(["cooler", "motherboard", "gpu"]);
  });
});
describe("IGPU-BOARD-OUTPUT", () => {
  it("warns when the board has no display outputs for the CPU's graphics", () => {
    const i = fires("IGPU-BOARD-OUTPUT", "warning", run({ gpu: null, motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { video_outputs: "none" }, unverified: [] }) }));
    expect(i?.unconfirmed).toBeFalsy();
  });
  it("only warns (\"unconfirmed\"), never errors, when the board's outputs aren't on file", () => {
    const r = run({ gpu: null, motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { video_outputs: null }, unverified: ["specs.video_outputs"] }) });
    const i = fires("IGPU-BOARD-OUTPUT", "warning", r);
    expect(i?.unconfirmed).toBe(true);
    expect(i?.title).toMatch(/unconfirmed/i);
    expect(r.issues.filter((x) => x.severity === "error")).toEqual([]);
  });
  it("is quiet when the board lists HDMI or DisplayPort, or when there's a graphics card", () => {
    const listed = mk("msi-mag-x870e-tomahawk-wifi", { specs: { video_outputs: "1x HDMI 2.1, 1x DisplayPort 1.4" }, unverified: [] });
    expect(find(run({ gpu: null, motherboard: listed }), "IGPU-BOARD-OUTPUT")).toBeUndefined();
    expect(find(run({ motherboard: mk("msi-mag-x870e-tomahawk-wifi", { specs: { video_outputs: null } }) }), "IGPU-BOARD-OUTPUT")).toBeUndefined();
  });
});
describe("WIFI", () => {
  it("warns about a board without Wi-Fi, only when you asked for it", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi", { specs: { wifi: null } });
    fires("WIFI", "warning", run({ motherboard: mb }, { wantWifi: true }));
    expect(find(run({ motherboard: mb }), "WIFI")).toBeUndefined();
  });
});
describe("OS-TPM", () => {
  it("adds the Windows 11 TPM note", () => {
    fires("OS-TPM", "info", run());
  });
});
describe("GPU-PCIE-GEN", () => {
  it("notes a PCIe 5.0 card in a 4.0 slot", () => {
    const mb = mk<"motherboard">("msi-mag-x870e-tomahawk-wifi");
    mb.specs.pcie_x16_slots[0].pcie_gen = 4;
    fires("GPU-PCIE-GEN", "info", run({ motherboard: mb }));
  });
});

describe("GPU-REBAR", () => {
  it("tells Intel Arc owners to turn on Resizable BAR, and nobody else", () => {
    fires("GPU-REBAR", "info", run({ gpu: mk("asrock-intel-arc-b580-challenger-12gb-oc") }));
    expect(find(run(), "GPU-REBAR")).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------------------- unverified rule
describe("unverified rule", () => {
  it("downgrades an error to a warning marked unconfirmed when it depends on an unverified field", () => {
    const pc = mk<"case">("lian-li-lancool-207", { specs: { max_gpu_length_mm: 292 }, unverified: ["specs.max_gpu_length_mm"] });
    const i = find(run({ case: pc }), "CASE-GPU-LEN")!;
    expect(i.severity).toBe("warning");
    expect(i.unconfirmed).toBe(true);
    expect(i.title).toMatch(/unconfirmed spec/);
  });
  it("leaves confirmed errors as errors", () => {
    expect(find(run({ case: mk("lian-li-lancool-207", { specs: { max_gpu_length_mm: 292 } }) }), "CASE-GPU-LEN")!.unconfirmed).toBeFalsy();
  });
});

describe("pairing hint", () => {
  it("is labelled a rough guide and never mentions FPS or percentages", () => {
    const r = run({ cpu: mk("amd-ryzen-5-7600"), gpu: mk("asus-rog-astral-geforce-rtx-5090-32gb-oc"), psu: mk("corsair-rm1000e-2025"), case: mk("fractal-design-north-xl") });
    const i = find(r, "PAIRING");
    expect(i?.title).toMatch(/Rough guide/);
    for (const x of r.issues) expect(`${x.title} ${x.message} ${x.why} ${x.howTo}`).not.toMatch(/\bfps\b|bottleneck\s*%|\d+\s*%\s*bottleneck/i);
  });
});

afterAll(() => {
  // Every rule in the doc has at least one test above. (PSU-12VHPWR-OK is "no error", so it has no id here.)
  const missing = RULE_IDS.filter((id) => !covered.has(id));
  expect(missing, `rules without a test: ${missing.join(", ")}`).toEqual([]);
});

describe("socket settled by chipset", () => {
  it("every board's chipset implies the socket it lists", () => {
    for (const b of cat.list("motherboard")) {
      const implied = chipsetSocket(b.specs.chipset);
      expect(implied, `${b.id} chipset ${b.specs.chipset}`).not.toBeNull();
      expect(implied, b.id).toBe(b.specs.socket);
    }
  });
  it("a socket mismatch stays an error when the board's socket is only implied by its chipset", () => {
    // the ASUS TUF B550-PLUS WIFI II page doesn't state the socket in words, but B550 is AM4-only
    const board = mk("asus-tuf-gaming-b550-plus-wifi-ii");
    expect(board.unverified).toContain("specs.socket");
    const r = run({ cpu: mk("intel-core-ultra-5-250k-plus"), motherboard: board });
    const i = find(r, "CPU-SOCKET")!;
    expect(i.severity).toBe("error");
    expect(i.unconfirmed).toBeFalsy();
    expect(unconfirmedCompatFields(board)).not.toContain("specs.socket");
  });
  it("an unverified socket on a board with an unknown chipset still downgrades", () => {
    const board = mk("asus-tuf-gaming-b550-plus-wifi-ii", { specs: { chipset: "X999" } as never });
    const i = find(run({ cpu: mk("intel-core-ultra-5-250k-plus"), motherboard: board }), "CPU-SOCKET")!;
    expect(i.severity).toBe("warning");
    expect(i.unconfirmed).toBe(true);
  });
});

describe("one-click fixes", () => {
  it("never suggest an out-of-stock or discontinued part, even with \"Show unpriced parts\" on", async () => {
    const { suggestFixes } = await import("../src/logic/compat");
    const { Catalog } = await import("../src/logic/catalog");
    // a socket mismatch: an Intel board under an AMD CPU; the fixes are AM5 boards
    const base = { ...RULES_BASE, motherboard: "asus-tuf-gaming-z790-plus-wifi" };
    const issue = evaluate(base, cat).issues.find((i) => i.code === "CPU-SOCKET")!;
    const first = suggestFixes(base, issue, cat, { limit: 3, pricedOnly: true });
    expect(first.length).toBeGreaterThan(0);
    // mark every suggested board out of stock: none of them may come back, priced-only or not
    const oos = new Set(first.map((f) => f.partId));
    const c2 = new Catalog(cat.all().map((p) => (oos.has(p.id) ? ({ ...p, in_stock: false } as Part) : p)));
    for (const pricedOnly of [true, false]) for (const f of suggestFixes(base, issue, c2, { limit: 10, pricedOnly })) expect(oos.has(f.partId), f.partId).toBe(false);
    for (const pricedOnly of [true, false]) for (const f of suggestFixes(base, issue, cat, { limit: 50, pricedOnly })) expect(cat.get(f.partId)!.discontinued ?? false, f.partId).toBe(false);
  });
});
