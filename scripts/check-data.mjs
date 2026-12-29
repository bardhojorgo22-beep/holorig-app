// Validates data/parts/*.json against research/holorig/data/SCHEMA.md (Vision's schema) plus HoloRig's NEW FIELDS.
// Errors (exit 1): broken shape, wrong enum values, duplicate ids, insane dimensions, PCPartPicker sources.
// Warnings (exit 0): prices older than --max-age days (30), null fields missing from "unverified", API-only stores.
// The site never shows a price older than 14 days anyway (src/logic/prices.ts).
// Usage: npm run check-data [-- --today=YYYY-MM-DD] [-- --max-age=30] [-- --verbose]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "data/parts");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const VERBOSE = process.argv.includes("--verbose");
// --json: print { errors: [{ id, category, message }] } only (scripts/merge-vision.mjs uses it to drop new parts that fail)
const JSON_OUT = process.argv.includes("--json");
const today = Date.parse(arg("today", new Date().toISOString().slice(0, 10)) + "T00:00:00Z");
const MAX_AGE_DAYS = +arg("max-age", 30);

const CATEGORIES = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fan"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PRICE_SOURCES = ["Amazon", "Newegg", "Best Buy", "B&H", "Micro Center", "Central Computers", "Adorama", "Walmart", "Corsair", "HYTE", "NZXT", "SabrePC"]; // Corsair, HYTE, NZXT = their own US stores
// keep in step with NOT_A_LISTING in src/logic/prices.ts
const NOT_A_LISTING = /\/c\/(buy|search|accessories)\/|\/p\/pl\?|\/s\?|\/search\/|\/sch\/|[?&](q|k|d|N|_nkw|query|keyword)=/i;
const API_ONLY = ["Amazon", "Walmart"];
const TRACKING = /[?&](tag|affid|aff_id|affiliate|ref|ascsubtag|campid|mkcid|mkevt|utm_[a-z]+|cjevent|irclickid|clickid)=/i;

const num = (v) => typeof v === "number" && Number.isFinite(v);
const numOrNull = (v) => v === null || num(v);
const str = (v) => typeof v === "string" && v.length > 0;
const strOrNull = (v) => v === null || typeof v === "string";
const bool = (v) => typeof v === "boolean";
const boolOrNull = (v) => v === null || bool(v);
const arr = (v) => Array.isArray(v);
const oneOf = (...xs) => (v) => xs.includes(v);
const orNull = (f) => (v) => v === null || f(v);
const inRange = (lo, hi) => (v) => v === null || (num(v) && v >= lo && v <= hi);

const SOCKETS = ["AM5", "AM4", "LGA1700", "LGA1851"];
const BOARD_FF = ["ATX", "Micro-ATX", "Mini-ITX", "E-ATX"];
const m2Slot = (s) => s && str(s.name) && num(s.pcie_gen) && num(s.lanes) && strOrNull(s.sizes) && boolOrNull(s.sata ?? null) && (s.unavailable_with == null || arr(s.unavailable_with));
const laneRule = (r) => r && str(r.when_used) && str(r.affects) && ["x8", "x4", "x2", "half_bandwidth", "disabled"].includes(r.effect);
/** Counts per size; `mixes` lists what fits together when some bays take either size. */
const driveBays = (v) => v === null || (typeof v === "object" && [v["3.5"], v["2.5"]].every((n) => n == null || (num(n) && n >= 0 && n <= 20)) && (v.mixes === undefined || (arr(v.mixes)
      && v.mixes.every((m) => arr(m) && m.length === 2 && m[0] <= v["3.5"] && m[1] <= v["2.5"]) && Math.max(...v.mixes.map((m) => m[0])) === v["3.5"] && Math.max(...v.mixes.map((m) => m[1])) === v["2.5"])));
const radSupport = (v) => v && typeof v === "object" && Object.entries(v).every(([k, x]) => ["front", "top", "rear", "side", "bottom"].includes(k) && (x === null || (arr(x) && x.every(num))));

/** Per category: [field, test, required]. Required = must be present and pass; optional = may be missing or null. */
const SPEC_RULES = {
  cpu: [["socket", oneOf(...SOCKETS), true], ["series", str, true], ["cores", num, true], ["threads", num, true], ["tdp_w", num, true],
    ["max_power_w", numOrNull], ["integrated_graphics", bool, true], ["memory_types", (v) => arr(v) && v.length > 0, true],
    ["max_memory_speed_ddr5", numOrNull], ["max_memory_speed_ddr4", numOrNull], ["cooler_included", boolOrNull],
    // NEW FIELDS (compatibility-rules.md)
    ["family", strOrNull, true], ["max_memory_gb", numOrNull], ["max_memory_speed_2dpc", numOrNull]],
  cooler: [["type", oneOf("air", "aio"), true], ["low_profile", bool, true], ["supported_sockets", (v) => arr(v) && v.length > 0, true],
    ["height_mm", inRange(20, 200)], ["radiator_mm", orNull(oneOf(120, 140, 240, 280, 360, 420))], ["radiator_thickness_mm", inRange(15, 80)],
    ["tdp_rating_w", numOrNull], ["rgb", boolOrNull], ["ram_clearance_mm", inRange(0, 80)]],
  motherboard: [["socket", oneOf(...SOCKETS), true], ["chipset", str, true], ["form_factor", oneOf(...BOARD_FF), true],
    ["memory_type", oneOf("DDR4", "DDR5"), true], ["dimm_slots", num, true], ["max_memory_gb", numOrNull],
    ["m2_slots", (v) => arr(v) && v.every(m2Slot), true], ["pcie_x16_slots", arr, true], ["sata_ports", numOrNull],
    ["bios_flashback", boolOrNull], ["lane_sharing_notes", arr, true], ["usb_c_front_header", boolOrNull],
    // NEW FIELDS
    ["lane_sharing_rules", (v) => v === null || (arr(v) && v.every(laneRule)), true], ["cudimm_support", boolOrNull], ["video_outputs", strOrNull],
    ["first_bios_cpus", (v) => v === null || (arr(v) && v.length > 0 && v.every((x) => typeof x === "string")), true],
    ["min_bios", (v) => v === null || (typeof v === "object" && Object.entries(v).every(([k, x]) => /^(Ryzen|Core) /.test(k) && /^(beta|7[0-9A-F]{3}v[0-9A-Z]{2,4}|P?\d\.\d{2})$/.test(x))), true]],
  ram: [["type", oneOf("DDR4", "DDR5"), true], ["capacity_gb", num, true], ["sticks", num, true], ["capacity_per_stick_gb", num, true],
    ["speed_mts", num, true], ["cas_latency", numOrNull], ["height_mm", inRange(25, 70)], ["rgb", boolOrNull], ["profiles", arr, true],
    ["cudimm", boolOrNull]],
  gpu: [["chip_maker", oneOf("NVIDIA", "AMD", "Intel"), true], ["chip", str, true], ["vram_gb", num, true], ["length_mm", inRange(120, 400)],
    ["slot_thickness", inRange(1, 5)], ["board_power_w", num, true], ["recommended_psu_w", numOrNull], ["power_connectors", arr, true],
    // NEW FIELDS
    ["pcie_8pin_needed", num, true], ["pcie_6pin_needed", num, true], ["connector_16pin_needed", (v) => num(v) && v >= 0 && v <= 2, true], ["connector_16pin_watts", numOrNull]],
  storage: [["type", oneOf("NVMe SSD", "SATA SSD", "HDD"), true], ["capacity_gb", num, true], ["form_factor", oneOf("M.2 2280", "M.2 2230", "M.2 2242", "M.2 22110", '2.5"', '3.5"'), true],
    ["pcie_gen", orNull(oneOf(3, 4, 5))], ["heatsink", boolOrNull]],
  psu: [["wattage_w", inRange(200, 2000), true], ["form_factor", oneOf("ATX", "SFX", "SFX-L"), true], ["modular", orNull(oneOf("full", "semi", "none"))],
    ["pcie_8pin_count", numOrNull], ["connector_12v2x6_count", numOrNull], ["atx_version", strOrNull],
    // NEW FIELDS
    ["connector_16pin_watts", numOrNull], ["pcie_8pin_cables", numOrNull]],
  case: [["type", oneOf("Mini-ITX", "Micro-ATX", "Mid Tower", "Full Tower", "SFF"), true], ["motherboard_support", (v) => arr(v) && v.length > 0, true],
    ["max_gpu_length_mm", inRange(150, 600)], ["max_cooler_height_mm", inRange(20, 220)], ["radiator_support", radSupport, true],
    ["psu_form_factor", (v) => v === null || arr(v)], ["max_psu_length_mm", inRange(80, 400)], ["expansion_slots", inRange(1, 12)], ["fan_mounts", numOrNull],
    // NEW FIELDS
    ["volume_l", inRange(3, 150)], ["max_gpu_thickness_mm", inRange(20, 120)], ["max_gpu_width_mm", inRange(80, 220)],
    ["max_gpu_length_with_front_rad_mm", inRange(100, 600)],
    ["drive_bays", driveBays],
    ["with_atx_psu", (v) => v == null || (radSupport(v.radiator_support) && driveBays(v.drive_bays))],
    ["max_cooler_height_no_bracket_mm", (v) => v == null || inRange(20, 220)(v)],
    ["layouts", (v) => v == null || (arr(v) && v.length > 1 && v.every((l) => num(l.cooler) && num(l.gpu) && num(l.gpu_tall)))]],
  fan: [["size_mm", oneOf(120, 140, 92, 80, 200), true], ["pack_count", num, true], ["rgb", boolOrNull], ["airflow_cfm", numOrNull], ["noise_dba", numOrNull]],
};

/** NEW FIELDS from compatibility-rules.md: null = not researched yet (the engine then says "couldn't check"), not "unverified". */
const NEW_FIELDS = new Set(["family", "max_memory_gb", "max_memory_speed_2dpc", "lane_sharing_rules", "cudimm_support", "cudimm",
  "pcie_8pin_needed", "pcie_6pin_needed", "connector_16pin_needed", "connector_16pin_watts", "pcie_8pin_cables",
  "volume_l", "max_gpu_thickness_mm", "max_gpu_width_mm", "max_gpu_length_with_front_rad_mm"]);

const DIM_RANGE = { length_mm: [10, 700], width_mm: [10, 400], height_mm: [5, 700], depth_mm: [10, 700], thickness_mm: [10, 120] };

const errors = [];
const errorRows = [];
const warnings = { stale: [], unlisted: [], apiOnly: [], notListing: [], noPrice: 0 };
const ids = new Map();
let total = 0;
const isNullAt = (p, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), p) === null;

const SHOP_ONLY = JSON.parse(readFileSync(join(root, "data/shop-parts.json"), "utf8"));
for (const c of CATEGORIES) {
  let rows;
  try {
    rows = JSON.parse(readFileSync(join(dir, `${c}.json`), "utf8"));
  } catch (e) {
    errors.push(`${c}.json: can't read (${e.message})`);
    continue;
  }
  if (!Array.isArray(rows)) { errors.push(`${c}.json: not an array`); continue; }
  rows = [...rows, ...SHOP_ONLY.filter((p) => p.category === c)]; // same rules for the parts only shops get
  for (const p of rows) {
    total++;
    const at = `${c}/${p.id ?? "?"}`;
    const before = errors.length;
    if (!str(p.id) || !ID.test(p.id)) errors.push(`${at}: id must be kebab-case`);
    if (ids.has(p.id)) errors.push(`${at}: duplicate id (also in ${ids.get(p.id)})`);
    ids.set(p.id, c);
    if (p.category !== c) errors.push(`${at}: category "${p.category}" in ${c}.json`);
    if (!str(p.brand) || !str(p.model)) errors.push(`${at}: brand and model are required`);
    if (!str(p.source_url) || !/^https:\/\//.test(p.source_url)) errors.push(`${at}: source_url must be an https link to the maker's page`);
    if (!arr(p.extra_sources)) errors.push(`${at}: extra_sources must be an array`);
    if (!arr(p.unverified) || !p.unverified.every(str)) errors.push(`${at}: unverified must be an array of dotted paths`);
    for (const u of [p.source_url, p.price_url, ...(p.extra_sources ?? [])]) if (typeof u === "string" && /pcpartpicker/i.test(u)) errors.push(`${at}: PCPartPicker link (not allowed): ${u}`);
    if (typeof p.specs !== "object" || !p.specs) {
      errors.push(`${at}: specs missing`);
      for (const e of errors.slice(before)) errorRows.push({ id: p.id ?? null, category: c, message: e });
      continue;
    }
    if (typeof p.dimensions !== "object" || !p.dimensions) errors.push(`${at}: dimensions must be an object`);

    // prices
    if (p.price_usd !== null && !(num(p.price_usd) && p.price_usd > 0)) errors.push(`${at}: price_usd must be a positive number or null`);
    if (p.price_usd !== null) {
      if (!DATE.test(p.price_checked ?? "")) errors.push(`${at}: a price needs price_checked (YYYY-MM-DD)`);
      else {
        const age = Math.floor((today - Date.parse(p.price_checked + "T00:00:00Z")) / 86_400_000);
        if (age < -1) errors.push(`${at}: price_checked ${p.price_checked} is in the future`);
        if (age > MAX_AGE_DAYS) warnings.stale.push(`${at} (${p.price_checked}, ${age} days)`);
      }
      if (p.price_source && !PRICE_SOURCES.includes(p.price_source)) errors.push(`${at}: unknown price_source "${p.price_source}"`);
      if (API_ONLY.includes(p.price_source)) warnings.apiOnly.push(at);
    } else warnings.noPrice++;
    // exact listing + stock (nullable): the listing is linked as "View at <store>", so no tracking or affiliate tags
    if (p.price_url !== undefined && p.price_url !== null) {
      if (!/^https:\/\//.test(p.price_url)) errors.push(`${at}: price_url must be an https link or null`);
      else if (TRACKING.test(p.price_url)) errors.push(`${at}: price_url has a tracking/affiliate parameter: ${p.price_url}`);
      else if (NOT_A_LISTING.test(p.price_url)) warnings.notListing.push(`${at}: ${p.price_url}`);
    }
    if (p.in_stock !== undefined && p.in_stock !== null && typeof p.in_stock !== "boolean") errors.push(`${at}: in_stock must be true, false or null`);
    // optional price extras (SCHEMA.md, 2026-12-18): where the price was read, and a caveat / why there's no price
    if (p.price_read_on !== undefined && p.price_read_on !== null) {
      if (!/^https:\/\//.test(p.price_read_on)) errors.push(`${at}: price_read_on must be an https link or null`);
      else if (TRACKING.test(p.price_read_on)) errors.push(`${at}: price_read_on has a tracking/affiliate parameter`);
    }
    if (p.price_note !== undefined && !strOrNull(p.price_note)) errors.push(`${at}: price_note must be text or null`);
    // HoloRig field: discontinued / marketplace-only (data/overlays/availability.json). Such a part has no price.
    if (p.discontinued !== undefined && !bool(p.discontinued)) errors.push(`${at}: discontinued must be true or false`);
    if (p.discontinued_reason !== undefined && ![null, "discontinued", "marketplace-only"].includes(p.discontinued_reason)) errors.push(`${at}: discontinued_reason must be "discontinued", "marketplace-only" or null`);
    if (p.discontinued === true && p.price_usd !== null) errors.push(`${at}: marked discontinued but has a price`);

    // specs
    for (const [field, test, required] of SPEC_RULES[c]) {
      const v = p.specs[field];
      if (v === undefined) { if (required) errors.push(`${at}: specs.${field} is missing`); continue; }
      if (!test(v)) errors.push(`${at}: specs.${field} has a bad value: ${JSON.stringify(v)}`);
    }
    for (const [k, [lo, hi]] of Object.entries(DIM_RANGE)) {
      const v = p.dimensions?.[k];
      if (v != null && !(num(v) && v >= lo && v <= hi)) errors.push(`${at}: dimensions.${k} = ${v} is outside ${lo}-${hi} mm`);
    }
    // category sanity
    if (c === "ram" && p.specs.sticks * p.specs.capacity_per_stick_gb !== p.specs.capacity_gb) errors.push(`${at}: sticks x per-stick != capacity`);
    if (c === "cooler" && p.specs.type === "aio" && p.specs.radiator_mm == null) errors.push(`${at}: an AIO needs radiator_mm`);
    if (c === "cpu" && p.specs.threads < p.specs.cores) errors.push(`${at}: fewer threads than cores`);

    // null fields should be listed as unverified (SCHEMA: "Unknown = null and the field name goes in unverified")
    for (const e of errors.slice(before)) errorRows.push({ id: p.id ?? null, category: c, message: e });
    for (const [field] of SPEC_RULES[c]) if (!NEW_FIELDS.has(field) && isNullAt(p, `specs.${field}`) && !p.unverified?.includes(`specs.${field}`)) warnings.unlisted.push(`${at}: specs.${field}`);
  }
}

if (JSON_OUT) {
  // file-level errors have no part id
  const known = new Set(errorRows.map((r) => r.message));
  for (const e of errors) if (!known.has(e)) errorRows.push({ id: null, category: null, message: e });
  console.log(JSON.stringify({ total, errors: errorRows }));
  process.exit(errors.length ? 1 : 0);
}
const head = `check-data: ${total} parts in ${CATEGORIES.length} categories`;
if (errors.length) {
  console.error(`${head}: ${errors.length} error(s)`);
  for (const e of errors) console.error("  ✗ " + e);
}
const w = (label, list) => list.length && console.log(`  ! ${list.length} ${label}${VERBOSE ? ":\n      " + list.join("\n      ") : ""}`);
if (!errors.length) console.log(`${head}: OK`);
w(`price(s) older than ${MAX_AGE_DAYS} days (hidden on the site after 14)`, warnings.stale);
w("Amazon/Walmart price(s) (never shown without their official APIs)", warnings.apiOnly);
w("null spec(s) not listed in \"unverified\" (run with --verbose)", warnings.unlisted);
w("price_url(s) that are search or category pages, not a product listing (price kept, no \"View at\" button)", warnings.notListing);
console.log(`  · ${warnings.noPrice} part(s) without a price (hidden by default on the site; see npm run price-report)`);
process.exit(errors.length ? 1 : 0);
