// Validates data/parts/*.json against HoloRig's parts schema (PLAN.md) and flags stale prices.
// Exit code 1 on schema errors. Stale or missing prices are warnings, not failures: the site always
// shows the date a price was checked and never presents a price as live.
// Usage: npm run check-data [-- --today=YYYY-MM-DD] [-- --max-age=30]
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "data/parts");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const today = new Date(arg("today", new Date().toISOString().slice(0, 10)) + "T00:00:00Z");
const MAX_AGE_DAYS = +arg("max-age", 30);

const CATEGORIES = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case", "fans"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FF = ["E-ATX", "ATX", "mATX", "ITX"];

const num = (v) => typeof v === "number" && Number.isFinite(v);
const numOrNull = (v) => v === null || num(v);
const str = (v) => typeof v === "string" && v.length > 0;

/** Per-category spec checks: [field, test, required?] (required = must not be null). */
const SPEC_RULES = {
  cpu: [["socket", str, true], ["tdp_w", num, true], ["memory_types", (v) => Array.isArray(v) && v.length > 0, true],
    ["supported_chipsets", Array.isArray, true], ["perf_tier", numOrNull], ["igpu", (v) => typeof v === "boolean", true]],
  cooler: [["type", (v) => v === "air" || v === "aio", true], ["sockets", (v) => v === null || Array.isArray(v)]],
  motherboard: [["socket", str, true], ["chipset", str, true], ["form_factor", (v) => FF.includes(v), true],
    ["memory_type", (v) => v === "DDR4" || v === "DDR5", true], ["ram_slots", num, true], ["ram_max_gb", numOrNull], ["m2_slots", num, true]],
  ram: [["memory_type", (v) => v === "DDR4" || v === "DDR5", true], ["capacity_gb", num, true], ["modules", num, true], ["module_gb", num, true]],
  gpu: [["vram_gb", num, true], ["board_power_w", num, true], ["psu_min_w", numOrNull], ["perf_tier", numOrNull],
    ["power_connectors", (v) => v === null || (num(v.pin16) && num(v.pin8))]],
  storage: [["interface", (v) => v === "nvme" || v === "sata", true], ["capacity_gb", num, true], ["form_factor", (v) => v === "m2" || v === "2.5", true]],
  psu: [["wattage_w", num, true], ["form_factor", (v) => ["ATX", "SFX", "SFX-L"].includes(v), true], ["pcie5_16pin", numOrNull]],
  case: [["form_factor", (v) => FF.includes(v), true], ["supports_form_factors", (v) => Array.isArray(v) && v.every((f) => FF.includes(f)), true],
    ["max_gpu_length_mm", numOrNull], ["max_cooler_mm", numOrNull], ["max_radiator_mm", numOrNull]],
  fans: [["size_mm", num, true], ["pack_count", num, true], ["rgb", (v) => v === null || typeof v === "boolean"]],
};

// Optional (newer) fields: checked when present.
const OPT = {
  cpu: [["mem_max_mts", (v) => typeof v === "object" && Object.values(v).every(num)], ["max_turbo_w", num]],
  cooler: [["tdp_rating_w", num], ["fan_count", num], ["style", (v) => ["tower", "dual-tower", "low-profile", "aio"].includes(v)]],
  motherboard: [["ram_max_mts", num], ["sata_ports", num], ["lane_sharing", str], ["wifi", (v) => typeof v === "boolean"]],
  ram: [["speed_mts", num], ["cas", num], ["rgb", (v) => typeof v === "boolean"], ["profile", (v) => ["XMP", "EXPO", "XMP+EXPO"].includes(v)]],
  gpu: [["slots", num], ["fans", (v) => [1, 2, 3, 4].includes(v)]],
  storage: [["gen", num], ["read_mbps", num], ["write_mbps", num]],
  psu: [["pcie8_count", num], ["efficiency", str], ["modular", str]],
  case: [["radiator_top_mm", num], ["radiator_front_mm", num], ["psu_form_factors", (v) => Array.isArray(v) && v.every((f) => ["ATX", "SFX", "SFX-L"].includes(f))],
    ["expansion_slots", num], ["max_gpu_slots", num], ["fan_mounts", num], ["fans_included", num], ["max_psu_length_mm", num],
    ["size_class", (v) => ["ITX", "mATX", "Mid tower", "Full tower"].includes(v)], ["radiator_side_mm", num], ["radiator_bottom_mm", num], ["max_gpu_thickness_mm", num]],
  fans: [["max_rpm", num], ["airflow_cfm", num], ["noise_dba", num]],
};

// Sanity ranges: a value outside these is almost certainly a typo or a unit mix-up (cm vs mm, GB vs TB).
const RANGE = {
  cpu: { "specs.tdp_w": [35, 350], "specs.cores": [2, 64], "specs.boost_ghz": [3, 6.5], "specs.max_turbo_w": [35, 350] },
  cooler: { "dimensions.height_mm": [25, 180], "dimensions.radiator_mm": [120, 420], "dimensions.radiator_thickness_mm": [20, 80], "specs.tdp_rating_w": [45, 400], "specs.fan_size_mm": [80, 140] },
  motherboard: { "specs.ram_slots": [2, 8], "specs.m2_slots": [0, 8], "specs.sata_ports": [0, 8], "specs.ram_max_gb": [32, 512], "specs.ram_max_mts": [2133, 10000] },
  ram: { "specs.capacity_gb": [8, 256], "specs.modules": [1, 4], "specs.speed_mts": [2133, 10000], "specs.cas": [10, 60], "dimensions.height_mm": [28, 70] },
  gpu: { "dimensions.length_mm": [140, 380], "dimensions.height_mm": [60, 175], "dimensions.thickness_mm": [18, 95], "specs.vram_gb": [4, 48], "specs.board_power_w": [50, 650], "specs.psu_min_w": [300, 1600], "specs.slots": [1, 4.5] },
  storage: { "specs.capacity_gb": [120, 16000], "specs.read_mbps": [100, 16000], "specs.write_mbps": [100, 16000] },
  psu: { "specs.wattage_w": [300, 2000], "dimensions.depth_mm": [90, 230], "specs.pcie8_count": [0, 12], "specs.pcie5_16pin": [0, 4] },
  case: { "specs.max_gpu_length_mm": [150, 520], "specs.max_cooler_mm": [30, 210], "specs.max_radiator_mm": [0, 480], "specs.radiator_top_mm": [0, 480], "specs.radiator_front_mm": [0, 480], "specs.expansion_slots": [1, 11], "specs.max_gpu_slots": [1, 5], "specs.fan_mounts": [1, 16] },
  fans: { "specs.size_mm": [80, 200], "specs.pack_count": [1, 10], "specs.max_rpm": [400, 4000], "specs.airflow_cfm": [10, 200], "specs.noise_dba": [5, 50] },
};
// Fields we want filled for good checks: reported (not errors) so gaps are visible.
const WANTED = {
  cpu: ["specs.mem_max_mts"], cooler: ["specs.tdp_rating_w"], motherboard: ["specs.sata_ports", "specs.ram_max_mts"],
  ram: ["specs.speed_mts"], gpu: ["dimensions.length_mm", "specs.slots", "specs.power_connectors"], storage: ["specs.read_mbps"],
  psu: ["specs.pcie8_count"], case: ["specs.psu_form_factors", "specs.fan_mounts", "specs.radiator_top_mm"], fans: ["specs.airflow_cfm"],
};
const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
const gaps = {};
const unverified = [];

const errors = [];
const stale = [];
const unpriced = [];
const ids = new Set();
let total = 0;

const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
for (const c of CATEGORIES) if (!files.includes(`${c}.json`)) errors.push(`missing data/parts/${c}.json`);

for (const f of files) {
  const cat = f.replace(/\.json$/, "");
  if (!CATEGORIES.includes(cat)) { errors.push(`${f}: unknown category file`); continue; }
  let rows;
  try { rows = JSON.parse(readFileSync(join(dir, f), "utf8")); } catch (e) { errors.push(`${f}: invalid JSON (${e.message})`); continue; }
  if (!Array.isArray(rows)) { errors.push(`${f}: must be an array`); continue; }
  for (const [i, p] of rows.entries()) {
    total++;
    const at = `${f}[${i}] ${p?.id ?? "?"}`;
    const err = (m) => errors.push(`${at}: ${m}`);
    if (!p || typeof p !== "object") { err("not an object"); continue; }
    if (!str(p.id) || !/^[a-z0-9][a-z0-9-]*$/.test(p.id)) err("id must be lowercase-kebab");
    if (ids.has(p.id)) err("duplicate id"); else ids.add(p.id);
    if (p.category !== cat) err(`category "${p.category}" does not match file`);
    if (!str(p.brand)) err("brand required");
    if (!str(p.model)) err("model required");
    if (!p.specs || typeof p.specs !== "object") err("specs object required");
    if (!p.dimensions || typeof p.dimensions !== "object") err("dimensions object required");
    for (const [k, v] of Object.entries(p.dimensions || {})) if (!numOrNull(v)) err(`dimensions.${k} must be a number or null`);
    if (!numOrNull(p.price_usd) || (num(p.price_usd) && p.price_usd < 0)) err("price_usd must be a positive number or null");
    if (num(p.price_usd)) {
      if (!str(p.price_checked) || !DATE.test(p.price_checked)) err("price_checked (YYYY-MM-DD) required with a price");
      if (!str(p.price_source)) err("price_source required with a price");
    } else {
      if (p.price_checked !== null && p.price_checked !== undefined) err("price_checked must be null without a price");
      unpriced.push(p.id);
    }
    if (!str(p.source_url) || !/^https:\/\//.test(p.source_url)) err("source_url (https) required");
    if (/pcpartpicker/i.test(JSON.stringify(p))) err("must not reference PCPartPicker");
    if (p.data_source !== "techfuelhq" && p.data_source !== "holorig") err("data_source must be techfuelhq or holorig");
    for (const [field, test, required] of SPEC_RULES[cat] || []) {
      const v = p.specs?.[field];
      if (v === undefined || v === null) { if (required) err(`specs.${field} required`); continue; }
      if (!test(v)) err(`specs.${field} has an invalid value: ${JSON.stringify(v)}`);
    }
    if (cat === "gpu" && !numOrNull(p.dimensions?.length_mm)) err("dimensions.length_mm must be a number or null");
    for (const [field, test] of OPT[cat] || []) {
      const v = p.specs?.[field];
      if (v !== undefined && v !== null && !test(v)) err(`specs.${field} has an invalid value: ${JSON.stringify(v)}`);
    }
    for (const [path, [lo, hi]] of Object.entries(RANGE[cat] || {})) {
      const v = get(p, path);
      if (num(v) && (v < lo || v > hi)) err(`${path} = ${v} is outside the sane range ${lo}–${hi} (typo or wrong unit?)`);
    }
    if (cat === "cooler" && p.specs?.type === "aio" && num(p.dimensions?.radiator_mm) && ![120, 140, 240, 280, 360, 420].includes(p.dimensions.radiator_mm)) err(`radiator_mm ${p.dimensions.radiator_mm} isn't a standard size`);
    if (cat === "cooler" && p.specs?.type === "air" && p.dimensions?.height_mm === undefined) err("air cooler needs dimensions.height_mm (null if unknown)");
    if (cat === "ram" && num(p.specs?.modules) && num(p.specs?.module_gb) && num(p.specs?.capacity_gb) && p.specs.modules * p.specs.module_gb !== p.specs.capacity_gb) err("capacity_gb must equal modules x module_gb");
    if (cat === "case" && Array.isArray(p.specs?.supports_form_factors) && !p.specs.supports_form_factors.includes(p.specs.form_factor) && p.specs.form_factor !== "E-ATX") err("supports_form_factors must include the case's own form_factor");
    if (p.unverified !== undefined && typeof p.unverified !== "boolean") err("unverified must be true/false");
    if (p.unverified) unverified.push(`${p.id}${p.unverified_fields?.length ? ` (${p.unverified_fields.join(", ")})` : ""}`);
    if (p.price_url !== undefined && p.price_url !== null && !/^https:\/\//.test(p.price_url)) err("price_url must be https");
    if (p.sources !== undefined && !(Array.isArray(p.sources) && p.sources.every((u) => /^https:\/\//.test(u)))) err("sources must be a list of https URLs");
    for (const w of WANTED[cat] || []) {
      if (cat === "gpu" && p.specs?.family_only) continue;
      const v = get(p, w);
      if (v === null || v === undefined) (gaps[`${cat}.${w}`] ??= []).push(p.id);
    }
    if (num(p.price_usd) && DATE.test(p.price_checked || "")) {
      const age = Math.floor((today - new Date(p.price_checked + "T00:00:00Z")) / 864e5);
      if (age > MAX_AGE_DAYS) stale.push(`${p.id} (${p.price_checked}, ${age} days)`);
      if (age < 0) err(`price_checked ${p.price_checked} is in the future`);
    }
  }
}

console.log(`check-data: ${total} parts in ${files.length} files`);
if (stale.length) {
  console.log(`\n⚠ ${stale.length} price(s) older than ${MAX_AGE_DAYS} days — recheck them:`);
  for (const s of stale) console.log("   " + s);
}
console.log(`\nℹ ${unpriced.length} part(s) have no reference price (shown as "no price on file").`);
if (unverified.length) console.log(`ℹ ${unverified.length} part(s) marked unverified: ${unverified.join("; ")}`);
const gapLines = Object.entries(gaps).map(([k, ids]) => `   ${k}: ${ids.length} missing`);
if (gapLines.length) console.log(`ℹ data gaps (checks that will say "couldn't check"):\n${gapLines.join("\n")}`);
if (process.argv.includes("--gaps")) for (const [k, ids] of Object.entries(gaps)) console.log(`   ${k}: ${ids.join(", ")}`);
if (errors.length) {
  console.error(`\n✖ ${errors.length} schema error(s):`);
  for (const e of errors) console.error("   " + e);
  process.exit(1);
}
console.log("\n✔ schema OK");
