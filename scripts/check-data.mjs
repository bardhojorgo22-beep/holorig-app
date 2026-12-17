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
const FF = ["ATX", "mATX", "ITX"];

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
  psu: [["wattage_w", num, true], ["form_factor", (v) => v === "ATX" || v === "SFX", true], ["pcie5_16pin", numOrNull]],
  case: [["form_factor", (v) => FF.includes(v), true], ["supports_form_factors", (v) => Array.isArray(v) && v.every((f) => FF.includes(f)), true],
    ["max_gpu_length_mm", numOrNull], ["max_cooler_mm", numOrNull], ["max_radiator_mm", numOrNull]],
  fans: [["size_mm", num, true], ["pack_count", num, true], ["rgb", (v) => v === null || typeof v === "boolean"]],
};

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
if (errors.length) {
  console.error(`\n✖ ${errors.length} schema error(s):`);
  for (const e of errors) console.error("   " + e);
  process.exit(1);
}
console.log("\n✔ schema OK");
