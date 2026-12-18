/** The eBay title matcher: real-looking tricky titles must be accepted or rejected exactly as listed. */
import { describe, expect, it } from "vitest";
import { cat } from "./helpers";
// @ts-expect-error plain JS shared with the Pages Function
import { keywordQuery, mainMpn, pickBest, plainItemUrl, plausible, rejectReason, totalPrice } from "../functions/_lib/ebay-match.js";

const P = (id: string) => {
  const p = cat.get(id);
  if (!p) throw new Error(`no part ${id}`);
  return p;
};

/** [part id, title, should match] */
const FIXTURE: [string, string, boolean][] = [
  // GPUs: chip, line, VRAM, variants
  ["asrock-intel-arc-b570-challenger-10gb-oc", "ASRock Intel Arc B570 Challenger OC 10GB GDDR6 Dual Fan Graphics Card GPU New", true],
  ["asrock-intel-arc-b570-challenger-10gb-oc", "ASRock Intel Arc B580 Challenger OC 12GB GDDR6 Graphics Card", false],
  ["asrock-intel-arc-b570-challenger-10gb-oc", "ASRock Intel Arc B570 Steel Legend 10GB OC", false],
  ["asrock-intel-arc-b570-challenger-10gb-oc", "ASRock Arc B570 Challenger 10GB - FOR PARTS, no display", false],
  ["asrock-intel-arc-b570-challenger-10gb-oc", "Lot of 4 ASRock Arc B570 Challenger 10GB OC", false],
  ["asrock-intel-arc-b570-challenger-10gb-oc", "Gaming PC Ryzen 5 5600 ASRock Arc B570 Challenger 10GB 16GB RAM", false],
  ["msi-geforce-rtx-5060-ti-16g-ventus-2x-oc-plus", "MSI GeForce RTX 5060 Ti 16G VENTUS 2X OC PLUS Graphics Card", true],
  ["msi-geforce-rtx-5060-ti-16g-ventus-2x-oc-plus", "MSI GeForce RTX 5060 Ti 8G VENTUS 2X OC PLUS Graphics Card", false],
  ["msi-geforce-rtx-5060-ti-16g-ventus-2x-oc-plus", "MSI GeForce RTX 5060 16G VENTUS 2X OC PLUS", false],
  ["msi-geforce-rtx-5060-ti-8g-ventus-2x-oc-plus", "MSI GeForce RTX 5060 Ti 16GB VENTUS 2X OC PLUS GDDR7", false],
  ["sapphire-pulse-radeon-rx-9060-xt-16gb", "Sapphire PULSE AMD Radeon RX 9060 XT 16GB GDDR6", true],
  ["sapphire-pulse-radeon-rx-9060-xt-16gb", "Sapphire PULSE AMD Radeon RX 9070 XT 16GB GDDR6", false],
  ["sapphire-pulse-radeon-rx-9060-xt-16gb", "Sapphire PULSE Radeon RX 9060 XT 8GB", false],
  ["sapphire-pulse-radeon-rx-9060-xt-16gb", "Sapphire PULSE RX 9060 XT 16GB Mining Rig Pull", false],
  // CPUs: X vs X3D, K vs KF, tray, bundles
  ["amd-ryzen-7-7800x3d", "AMD Ryzen 7 7800X3D 8-Core, 16-Thread Desktop Processor", true],
  ["amd-ryzen-7-7800x3d", "NEW SEALED AMD Ryzen 7 7800X3D 7000 Series 8-Core Socket AM5 120W CPU Processor", true],
  ["amd-ryzen-7-7800x3d", "AMD Ryzen 7 7800 X3D AM5 Processor", true],
  ["amd-ryzen-7-7800x3d", "AMD Ryzen 7 7700X 8-Core AM5 Processor", false],
  ["amd-ryzen-7-7800x3d", "AMD Ryzen 7 7800X3D Processor OEM/Tray 96MB L3", false],
  ["amd-ryzen-7-7800x3d", "AMD Ryzen 7 7800X3D + MSI B650 Tomahawk motherboard combo", false],
  ["amd-ryzen-7-7700x", "AMD Ryzen 7 7800X3D 8-Core Processor", false],
  ["amd-ryzen-7-7700x", "AMD Ryzen 7 7700X 8-Core 16-Thread AM5 Desktop Processor", true],
  ["intel-core-i5-14600kf", "Intel Core i5-14600KF Desktop Processor 14 Cores LGA 1700", true],
  ["intel-core-i5-14600kf", "Intel Core i5-14600K Desktop Processor 14 Cores LGA 1700", false],
  ["intel-core-i5-14600kf", "Intel Core i5 14600KF Laptop CPU", false],
  // Memory: kit layout, capacity, CL, generation
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "CORSAIR Vengeance 32GB (2 x 16GB) DDR5 6000 (PC5 48000) CL38 288-Pin Desktop Mem", true],
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000MHz CL38", false],
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "CORSAIR Vengeance 64GB (2 x 32GB) DDR5 6000 CL38", false],
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "CORSAIR Vengeance 32GB (2 x 16GB) DDR5 6000 CL30", false],
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "CORSAIR Vengeance 32GB (1 x 32GB) DDR5 6000 CL38", false],
  ["corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38", "Corsair Vengeance RS DDR5 RAM 32GB 2x16GB 6000MHz CL38", false],
  // Storage: capacity
  ["kingston-nv3-1tb", "Kingston NV3 1TB PCIe 4.0 NVMe M.2 Internal SSD 6000MB/s SNV3S/1000G - New", true],
  ["kingston-nv3-1tb", "Kingston NV3 500GB M.2 2280 NVMe SSD PCIe 4.0 Gen 4x4 Up to 5000 MB/s", false],
  ["kingston-nv3-1tb", "Kingston NV3 M.2 2280 500GB 1TB 2TB 4TB NVMe PCIe 4.0 x4 Internal SSD LOT", false],
  ["kingston-nv3-1tb", "Kingston NV3 2TB NVMe SSD", false],
  // PSU: watts and accessories
  ["corsair-rm750e-2025", "Corsair RM750e 750W 80+ Gold Fully Modular ATX Power Supply", true],
  ["corsair-rm750e-2025", "Corsair RM850e 850W 80+ Gold Fully Modular ATX Power Supply", false],
  ["corsair-rm750e-2025", "CORSAIR RM750E 8 PIN TO DUAL 8 PIN PCIE VGA POWER CABLE", false],
  // Coolers and boards: SE vs ARGB, AM4 vs AM5, WiFi
  ["thermalright-peerless-assassin-120-se", "Thermalright Peerless Assassin 120 SE CPU Air Cooler 6 Heat Pipes", true],
  ["thermalright-peerless-assassin-120-se", "Thermalright Peerless Assassin 120 SE ARGB White V2 CPU Cooler", false],
  ["thermalright-peerless-assassin-120-se", "Thermalright Peerless Assassin 120 SE Heatsink Cooler only", false],
  ["noctua-nh-l9a-am5", "Noctua NH-L9a-AM5 L-Type Low-Profile CPU Cooler - Quiet, High-Performance - NEW", true],
  ["noctua-nh-l9a-am5", "Noctua NH-L9a-AM4, Premium Low-Profile CPU Cooler for AMD AM4 + NA-FD1 Fan Duct", false],
  ["noctua-nh-l9a-am5", "26mm Long Cooling Fan Screws for Noctua NH-L9a-AM5 Low Profile CPU Cooler", false],
  ["asus-rog-strix-b850-i-gaming-wifi", "ASUS ROG STRIX B850-I GAMING WIFI AM5 Mini-ITX Motherboard", true],
  ["asus-rog-strix-b850-i-gaming-wifi", "ASUS ROG STRIX B650E-I GAMING WIFI AM5 Mini-ITX Motherboard", false],
  ["asus-rog-strix-b850-i-gaming-wifi", "ASUS ROG STRIX B850-I GAMING WIFI + Ryzen 7 9800X3D CPU combo", false],
  // seen in the first full run (2026-12-18): accessories, sizes, generations, sibling SKUs
  ["noctua-nh-u12a", "Noctua NH U12A Chromax Black Heat Sink Cover with Swappable Inlays", false],
  ["be-quiet-light-loop-360", "be quiet! Light Loop IO LCD 240mm Black CPU Liquid Cooler", false],
  ["asus-tuf-gaming-b860-plus-wifi", "ASUS TUF Gaming B860M-PLUS WIFI LGA1851 Micro ATX", false],
  ["asus-tuf-gaming-b860-plus-wifi", "ASUS TUF Gaming B860-PLUS WIFI LGA1851 ATX Motherboard", true],
  ["gigabyte-b860m-d3hp", "Gigabyte Technology B860MD3HP Mb intel B860m D3hp", true],
  ["fractal-design-pop-mini-air", "Fractal Design Pop 2 Vision Black PC Gaming Case, Dual-Chamber Layout, Panoramic", false],
  ["fractal-design-torrent", "Fractal Design Torrent 2 Black Solid High Airflow PC Gaming Case FD-C-TOR2A-01", false],
  ["montech-air-903-max", "Montech AIR 903 BASE, E-ATX Mid Tower Case, High Airflow with Max Capacity", false],
  ["msi-geforce-rtx-5080-16g-gaming-trio-oc", "** MSI GeForce RTX 5080 Gaming X Trio 16GB GDDR7 OC Graphics Card **", false],
  ["noctua-nf-a14-pwm", "Noctua NF-A14 IPPC-2000 PWM 140mm 4Pin SSO2 Fan", false],
  ["asus-dual-radeon-rx-9060-xt-16gb", "Asus Radeon RX 9060 XT 16GB GDDR6 Graphics Card", false],
  ["asus-tuf-gaming-b860-plus-wifi", "TUF GAMING B860M-PLUS WIFI Gaming Desktop Motherboard - Intel B860 Chipset - Socket LGA1851", false],
  ["lian-li-lancool-217", "Lian Li LANCOOL 217 INF Black Infinity Mirror Computer Case Mid-Tower ATX Black", false],
  ["msi-geforce-rtx-5060-8g-ventus-2x-oc", "MSI GeForce RTX 5060Ti 8G VENTUS 2X OC", false],
  ["msi-geforce-rtx-5060-ti-16g-ventus-2x-oc-plus", "MSI RTX 5060Ti 16GB VENTUS 2X OC PLUS", true],
  ["nzxt-h5", "NZXT H5 (2026) Compact Mid-Tower ATX PC Case", false],
];

describe("eBay title matcher", () => {
  for (const [id, title, ok] of FIXTURE) {
    it(`${ok ? "accepts" : "rejects"}: ${title}`, () => {
      const why = rejectReason(P(id), title);
      if (ok) expect(why, `rejected because ${why}`).toBeNull();
      else expect(why, "should have been rejected").not.toBeNull();
    });
  }
  it("an MPN search result may skip the model-word check, but nothing else", () => {
    const p = P("corsair-vengeance-ddr5-32gb-6000-cl38-cmk32gx5m2d6000z38");
    expect(rejectReason(p, "Corsair CMK32GX5M2D6000Z38 32GB 2x16GB DDR5 Desktop RAM", { byMpn: true })).toBeNull();
    expect(rejectReason(p, "Corsair CMK32GX5M2D6000Z38 32GB 2x16GB DDR5 Desktop RAM")).not.toBeNull();
    expect(rejectReason(p, "Corsair CMK32GX5M2D6000Z38 32GB DDR5 Used - pulled from working PC", { byMpn: true })).not.toBeNull();
    // an MPN hit on a PSU still needs the wattage in the title
    const psu = cat.list("psu").find((x) => x.model === "Power Zone 2 750W")!;
    expect(rejectReason(psu, `Be Quiet ${psu.specs.part_number} Power bp008us R`, { byMpn: true })).not.toBeNull();
  });
  it("keyword fallback query is brand + model words + key spec", () => {
    expect(keywordQuery(P("asrock-intel-arc-b570-challenger-10gb-oc"))).toBe("ASRock b570 challenger 10GB");
    expect(keywordQuery(P("kingston-nv3-1tb"))).toBe("Kingston nv3 1TB");
    expect(mainMpn(P("asrock-intel-arc-b570-challenger-10gb-oc"))).toBe("B570 CL 10GO");
  });
});

const item = (o: Record<string, any> = {}) => ({
  title: "AMD Ryzen 7 7800X3D 8-Core, 16-Thread Desktop Processor",
  price: { value: "300.00", currency: "USD" },
  conditionId: "1000",
  buyingOptions: ["FIXED_PRICE"],
  itemLocation: { country: "US" },
  seller: { feedbackScore: 500, feedbackPercentage: "99.5" },
  shippingOptions: [{ shippingCostType: "FIXED", shippingCost: { value: "10.00", currency: "USD" } }],
  itemWebUrl: "https://www.ebay.com/itm/267870846746?_skw=Ryzen&hash=item3e5&amdata=enc%3AAQ",
  ...o,
});

describe("eBay listing choice", () => {
  const p = P("amd-ryzen-7-7800x3d");
  it("takes the lowest total (price + shipping), not the lowest price", () => {
    const { best } = pickBest(p, [
      item({ price: { value: "295.00", currency: "USD" }, shippingOptions: [{ shippingCostType: "FIXED", shippingCost: { value: "25.00" } }], itemWebUrl: "https://www.ebay.com/itm/111111111111" }),
      item({ price: { value: "305.00", currency: "USD" }, shippingOptions: [{ shippingCostType: "FIXED", shippingCost: { value: "0.00" } }], itemWebUrl: "https://www.ebay.com/itm/222222222222" }),
    ]);
    expect(best).toMatchObject({ total: 305, price: 305, shipping: 0, url: "https://www.ebay.com/itm/222222222222" });
  });
  it("skips open-box condition, unknown shipping, new sellers and non-US items", () => {
    const { best, rejected } = pickBest(p, [
      item({ conditionId: "1500", condition: "Open box" }),
      item({ shippingOptions: [{ shippingCostType: "CALCULATED" }] }),
      item({ seller: { feedbackScore: 2, feedbackPercentage: "100.0" } }),
      item({ itemLocation: { country: "CN" } }),
    ]);
    expect(best).toBeNull();
    expect(rejected.map((r: string[]) => r[1])).toEqual(["condition Open box", "shipping cost unknown", "seller has little feedback", "not in the US"]);
  });
  it("links the plain item page with no tracking parameters", () => {
    expect(plainItemUrl(item())).toBe("https://www.ebay.com/itm/267870846746");
    expect(plainItemUrl({ itemId: "v1|397732854872|0" })).toBe("https://www.ebay.com/itm/397732854872");
  });
  it("total needs a known USD price and shipping", () => {
    expect(totalPrice(item())).toBe(310);
    expect(totalPrice(item({ price: { value: "300", currency: "EUR" } }))).toBeNull();
  });
  it("hides totals far from the retailer price", () => {
    expect(plausible(310, 330)).toBe(true);
    expect(plausible(120, 330)).toBe(false);
    expect(plausible(800, 330)).toBe(false);
    expect(plausible(310, 0)).toBe(false);
  });
});
