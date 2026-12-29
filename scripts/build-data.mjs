#!/usr/bin/env node
/**
 * Builds data/parts/<category>.json from Vision's research (research/holorig/data/*.json, SCHEMA.md) plus:
 *  - data/overlays/<category>.json: fields transcribed from the research's own notes (lane sharing, M.2 SATA mode)
 *  - the NEW FIELDS docs/compatibility-rules.md asks for, null unless they can be read off existing data:
 *      gpu: pcie_8pin_needed, pcie_6pin_needed, connector_16pin_needed, connector_16pin_watts, adapter_8pin_count
 *      cpu: family, max_memory_gb, max_memory_speed_2dpc
 *      motherboard: lane_sharing_rules, cudimm_support, video_outputs, m2_slots[].sata/.unavailable_with/.location
 *      ram: cudimm   storage: dimensions.height_mm   psu: connector_16pin_watts, pcie_8pin_cables
 *      all: discontinued + discontinued_reason (data/overlays/availability.json), price_note, price_read_on (null when absent)
 *      case: volume_l, max_gpu_thickness_mm, max_gpu_width_mm, max_gpu_length_with_front_rad_mm, radiator_max_thickness_mm
 * A derived field inherits "unverified" from the field it's read from. Nothing is invented.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const SRC = join(ROOT, "research/holorig/data");
const OUT = join(ROOT, "data/parts");
const CATS = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fan"];
mkdirSync(OUT, { recursive: true });

const load = (f) => JSON.parse(readFileSync(f, "utf8"));
const overlay = (c) => (existsSync(join(ROOT, `data/overlays/${c}.json`)) ? load(join(ROOT, `data/overlays/${c}.json`)) : {});
const unv = (p, path) => p.unverified.includes(path);
const inherit = (p, from, to) => { if (unv(p, from) && !p.unverified.includes(to)) p.unverified.push(to); };

// NVIDIA's own cable ratings per card (compatibility-rules.md section 4, [S24]-[S26])
const NVIDIA_16PIN_W = { "GeForce RTX 5090": 600, "GeForce RTX 5080": 450, "GeForce RTX 5070 Ti": 300, "GeForce RTX 5070": 300 };

function cpuFamily(m) {
  let x;
  if ((x = /Ryzen \d (\d)\d{3}(X3D|X|G|F)?/.exec(m))) {
    const gen = x[1];
    if (gen === "9") return "Ryzen 9000";
    if (gen === "7") return "Ryzen 7000";
    if (gen === "8") return "Ryzen 8000";
    if (gen === "5") return x[2] === "G" ? "Ryzen 5000G" : "Ryzen 5000";
  }
  if (/Core Ultra .* Plus/.test(m)) return "Core Ultra 200S Plus";
  if (/Core Ultra/.test(m)) return "Core Ultra 200S";
  if ((x = /Core i\d-(1[234])\d{3}/.exec(m))) return `Core ${x[1]}th Gen`;
  return null;
}

// discontinued / marketplace-only parts (hand-reviewed from Vision's PRICES.md reasons): hidden, noindex, no sitemap
const AVAILABILITY = overlay("availability");
const report = {};
for (const c of CATS) {
  const items = load(join(SRC, `${c}.json`));
  const ov = overlay(c);
  for (const p of items) {
    p.unverified ??= [];
    p.extra_sources ??= [];
    p.dimensions ??= {};
    // price listing + stock (SCHEMA.md, 2026-12-17): nullable until Vision's price pass fills them
    p.price_url ??= null;
    p.in_stock ??= null;
    // optional price extras (SCHEMA.md, 2026-12-18)
    p.price_note ??= null;
    p.price_read_on ??= null;
    const av = AVAILABILITY[p.id];
    p.discontinued = !!av && p.price_usd === null;
    p.discontinued_reason = p.discontinued ? av.reason : null;
    const s = p.specs;
    const o = ov[p.id] ?? {};
    if (c === "cpu") {
      s.family = cpuFamily(p.model);
      s.max_memory_gb ??= null;
      s.max_memory_speed_2dpc ??= null;
    }
    if (c === "gpu") {
      const conns = (s.power_connectors ?? []).join(" ; ");
      const n8 = /(\d)x 8-pin PCIe/.exec(conns);
      const n6 = /(\d)x 6-pin/.exec(conns);
      const has16 = /16-pin/.test(conns);
      const ad = /(\d)x 8-pin adapter/.exec(conns);
      s.pcie_8pin_needed = n8 ? +n8[1] : 0;
      s.pcie_6pin_needed = n6 ? +n6[1] : 0;
      s.connector_16pin_needed = has16 ? 1 : 0;
      s.adapter_8pin_count = ad ? +ad[1] : null;
      s.connector_16pin_watts = has16 ? (NVIDIA_16PIN_W[s.chip] ?? (ad ? +ad[1] * 150 : null)) : null;
      for (const f of ["pcie_8pin_needed", "pcie_6pin_needed", "connector_16pin_needed", "adapter_8pin_count", "connector_16pin_watts"]) inherit(p, "specs.power_connectors", `specs.${f}`);
      if (has16 && s.connector_16pin_watts == null && !p.unverified.includes("specs.connector_16pin_watts")) p.unverified.push("specs.connector_16pin_watts");
    }
    if (c === "motherboard") {
      s.lane_sharing_rules = o.lane_sharing_rules ?? (s.lane_sharing_rules ?? null);
      s.cudimm_support = o.cudimm_support ?? null;
      s.first_bios_cpus ??= null;
      s.min_bios ??= null;
      s.video_outputs ??= null;
      for (const slot of s.m2_slots ?? []) {
        const so = o.m2?.[slot.name] ?? {};
        slot.sata = so.sata ?? slot.sata ?? null;
        slot.unavailable_with = so.unavailable_with ?? slot.unavailable_with ?? null;
        slot.location = so.location ?? slot.location ?? null;
      }
      if (s.lane_sharing_rules) inherit(p, "specs.lane_sharing_notes", "specs.lane_sharing_rules");
    }
    if (c === "ram") s.cudimm ??= /CUDIMM/i.test(`${p.model} ${s.part_number ?? ""}`) ? true : null;
    if (c === "storage") p.dimensions.height_mm ??= null;
    if (c === "psu") {
      s.connector_16pin_watts ??= null;
      s.pcie_8pin_cables ??= null;
    }
    if (c === "case") {
      const d = p.dimensions;
      s.volume_l = d.length_mm && d.width_mm && d.height_mm ? Math.round((d.length_mm * d.width_mm * d.height_mm) / 1e5) / 10 : null;
      for (const f of ["max_gpu_thickness_mm", "max_gpu_width_mm", "max_gpu_length_with_front_rad_mm", "radiator_max_thickness_mm", "layouts"]) s[f] ??= null;
    }
  }
  writeFileSync(join(OUT, `${c}.json`), JSON.stringify(items, null, 2) + "\n");
  report[c] = items.length;
}
const unknown = Object.keys(AVAILABILITY).filter((id) => !id.startsWith("_") && !CATS.some((c) => load(join(OUT, `${c}.json`)).some((p) => p.id === id)));
if (unknown.length) console.warn(`! data/overlays/availability.json names parts that don't exist: ${unknown.join(", ")}`);
const total = Object.values(report).reduce((a, b) => a + b, 0);
console.log(`✔ data/parts written: ${Object.entries(report).map(([k, v]) => `${k} ${v}`).join(", ")} (total ${total})`);

// The eBay price function's part index: just what the matcher needs, for parts with a retailer price (eBay is shown
// only next to one). Kept small so the Pages Function bundle stays light.
const EBAY_SPECS = ["vram_gb", "type", "capacity_gb", "sticks", "capacity_per_stick_gb", "cas_latency", "wattage_w", "part_number"];
const ebayIndex = {};
for (const c of CATS) {
  for (const p of load(join(OUT, `${c}.json`))) {
    if (p.price_usd === null || p.discontinued) continue;
    ebayIndex[p.id] = { id: p.id, category: c, brand: p.brand, model: p.model, price_usd: p.price_usd, specs: Object.fromEntries(EBAY_SPECS.filter((k) => p.specs[k] != null).map((k) => [k, p.specs[k]])) };
  }
}
writeFileSync(join(ROOT, "functions/_lib/parts-index.json"), JSON.stringify(ebayIndex) + "\n");
console.log(`✔ functions/_lib/parts-index.json: ${Object.keys(ebayIndex).length} priced parts for the eBay lookup`);
