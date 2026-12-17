// Converts the TechFuelHQ PC Builder Parts Dataset (CC BY 4.0) plus HoloRig's hand-checked additions
// into data/parts/<category>.json in HoloRig's schema (see PLAN.md). Run: npm run import-data
// Re-running is safe: the output is fully regenerated from data/source/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = JSON.parse(readFileSync(join(root, "data/source/techfuelhq-pc-builder-parts-2.4.0.json"), "utf8"));
const add = JSON.parse(readFileSync(join(root, "data/source/holorig-additions.json"), "utf8"));

const TIER = { entry: 1, mid: 2, high: 3, flagship: 4 };
const FF = (s) => {
  if (!s) return null;
  const t = String(s).toLowerCase();
  if (t.includes("itx")) return "ITX";
  if (t.includes("micro") || t.includes("matx")) return "mATX";
  if (t.includes("atx")) return "ATX";
  return null;
};
const stripVendor = (c) => (c ? String(c).replace(/^(AMD|Intel)\s+/i, "") : null);

/** Ryzen 9000 on a 600-series board needs a BIOS that knows the chip. */
const RYZEN_9000_BIOS_CHIPSETS = ["X670E", "X670", "B650", "A620", "A620A"];

function price(p) {
  const usd = typeof p.ref_price_usd === "number" ? p.ref_price_usd : null;
  const basis = {
    newegg_catalog: "Newegg in-stock listing (dated), via TechFuelHQ",
    launch_msrp: "Manufacturer US launch MSRP, via TechFuelHQ",
  }[p.ref_price_basis] || (p.ref_price_basis ? `${p.ref_price_basis}, via TechFuelHQ` : null);
  return {
    price_usd: usd,
    price_checked: usd !== null ? p.ref_price_date || null : null,
    price_source: usd !== null ? basis : null,
  };
}

function base(p, category, specs, dimensions = {}) {
  const row = {
    id: p.id,
    category,
    brand: p.vendor,
    model: p.model,
    specs,
    dimensions,
    ...price(p),
    source_url: p.source || null,
    data_source: "techfuelhq",
  };
  if (p.notes) row.notes = p.notes;
  return row;
}

/** CPU box cooler, only where the dataset's own notes say so (null = not stated). */
function boxCooler(p) {
  const n = (p.notes || "").toLowerCase();
  if (/ships with a wraith|includes a wraith|with a wraith/.test(n)) return true;
  if (/no cooler (is )?in the box|ships without a cooler|no cooler included/.test(n)) return false;
  return null;
}

const out = { cpu: [], cooler: [], motherboard: [], ram: [], gpu: [], storage: [], psu: [], case: [], fans: [] };

for (const p of src.cpu) {
  const intelNoGfx = p.vendor === "Intel" && /\d+K?F$/.test(p.model.trim());
  const isRyzen9000 = p.vendor === "AMD" && /Ryzen \d+ 9\d{3}/.test(p.model);
  out.cpu.push(
    base(p, "cpu", {
      socket: p.socket,
      cores: p.cores,
      threads: p.threads,
      boost_ghz: p.boost_ghz,
      tdp_w: p.tdp_w,
      // Intel 12th-14th gen (LGA1700) takes DDR4 or DDR5; the dataset notes say so too.
      memory_types: p.socket === "LGA1700" ? ["DDR4", "DDR5"] : [p.ram_type],
      supported_chipsets: p.supported_chipsets.map(stripVendor),
      bios_update_chipsets: isRyzen9000 ? RYZEN_9000_BIOS_CHIPSETS : [],
      perf_tier: TIER[p.performance_tier] ?? null,
      // Intel "F"/"KF" parts have no graphics; every Ryzen 7000/8000G/9000 desktop chip has basic graphics.
      igpu: p.vendor === "Intel" ? !intelNoGfx : true,
      box_cooler: boxCooler(p),
    })
  );
}

for (const p of src.gpu) {
  const o = add.gpu_overrides[p.id] || {};
  const row = base(
    p,
    "gpu",
    {
      vram_gb: p.vram_gb,
      board_power_w: p.tgp_w,
      psu_min_w: p.psu_min_w ?? null,
      psu_min_vendor: p.psu_min_vendor ?? null,
      board_psu_w: o.board_psu_w ?? null,
      power_connectors: o.power_connectors ?? null,
      pcie: p.pcie ?? null,
      perf_tier: TIER[p.performance_tier] ?? null,
      family_only: p.length_identity?.kind === "family-unspecified",
    },
    { length_mm: p.length_mm ?? null }
  );
  if (o.connector_source) row.connector_source = o.connector_source;
  if (o.connector_note) row.notes = [row.notes, o.connector_note].filter(Boolean).join(" ");
  out.gpu.push(row);
}

for (const p of src.motherboard) {
  // The dataset marks this row's exact model as unresolved and gives no source: skip it.
  if (p.model_identity === "needs_exact_model" || !p.source) continue;
  out.motherboard.push(
    base(p, "motherboard", {
      socket: p.socket,
      chipset: stripVendor(p.chipset),
      form_factor: FF(p.form_factor),
      memory_type: p.ram_type,
      ram_slots: p.ram_slots,
      ram_max_gb: p.ram_max_gb,
      m2_slots: p.m2_slots,
      pcie_gen: p.pcie_gen,
    })
  );
}

for (const p of src.ram) {
  const m = /^(\d+)x(\d+)GB$/i.exec(p.kit || "");
  out.ram.push(
    base(p, "ram", {
      memory_type: p.ram_type,
      capacity_gb: p.capacity_gb,
      modules: m ? +m[1] : null,
      module_gb: m ? +m[2] : null,
      speed_mts: p.speed_mtps,
      cas: p.cas_latency,
    })
  );
}

for (const p of src.storage) {
  const nvme = /nvme/i.test(p.interface);
  const gen = /gen\s*(\d)/i.exec(p.interface);
  out.storage.push(
    base(p, "storage", {
      interface: nvme ? "nvme" : "sata",
      gen: gen ? +gen[1] : null,
      capacity_gb: p.capacity_gb,
      form_factor: /m\.2/i.test(p.form_factor) ? "m2" : "2.5",
      read_mbps: p.read_mbps,
      write_mbps: p.write_mbps,
    })
  );
}

for (const p of src.psu) {
  out.psu.push(
    base(p, "psu", {
      wattage_w: p.wattage_w,
      efficiency: p.efficiency,
      form_factor: /sfx/i.test(p.form_factor) ? "SFX" : "ATX",
      atx_version: p.form_factor,
      modular: p.modular,
      pcie5_16pin: p.pcie_5_connectors ?? null,
    })
  );
}

for (const p of src.case) {
  const o = add.case_overrides[p.id] || {};
  const row = base(p, "case", {
    form_factor: FF(p.form_factor),
    supports_form_factors: (p.supports_form_factors || []).map(FF),
    max_gpu_length_mm: p.max_gpu_length_mm ?? null,
    gpu_length_restricted_mm: p.gpu_clearance?.restricted_mm ?? null,
    gpu_restricted_layout: p.gpu_clearance?.restricted_layout ?? null,
    max_cooler_mm: p.max_cpu_cooler_mm ?? null,
    max_radiator_mm: o.max_radiator_mm ?? null,
    radiator_note: o.radiator_note ?? null,
  });
  if (o.radiator_source) row.radiator_source = o.radiator_source;
  out.case.push(row);
}

for (const p of add.parts) {
  out[p.category].push({
    price_usd: null,
    price_checked: null,
    price_source: null,
    ...p,
    data_source: "holorig",
  });
}

// ---- research files (data/source/research/<category>.json): verified new fields + new parts
const conflicts = [];
const resDir = join(root, "data/source/research");
for (const cat of Object.keys(out)) {
  const f = join(resDir, `${cat}.json`);
  if (!existsSync(f)) continue;
  let r;
  try { r = JSON.parse(readFileSync(f, "utf8")); } catch (e) { console.error(`research/${cat}.json: invalid JSON (${e.message}), skipped`); continue; }
  const byId = new Map(out[cat].map((row) => [row.id, row]));
  let upd = 0, added = 0, skipped = 0;
  for (const [id, u] of Object.entries(r.updates || {})) {
    const row = byId.get(id);
    if (!row) { conflicts.push(`${cat}: update for unknown id ${id}`); continue; }
    for (const key of ["specs", "dimensions"]) {
      for (const [k, v] of Object.entries(u[key] || {})) {
        if (v === null || v === undefined) continue;
        const cur = row[key][k];
        if (cur === null || cur === undefined) row[key][k] = v;
        // a list the research shows to be incomplete (e.g. an ATX case that also takes mATX/ITX): take the fuller list
        else if (Array.isArray(cur) && Array.isArray(v) && cur.every((x) => v.includes(x)) && v.length > cur.length) row[key][k] = v;
        else if (JSON.stringify(cur) !== JSON.stringify(v)) {
          // maker-page research beats the secondary dataset; hand-verified HoloRig rows are kept
          if (row.data_source === "techfuelhq" && !(cat === "cpu" && k === "tdp_w")) { conflicts.push(`${id}.${key}.${k}: corrected ${JSON.stringify(cur)} -> ${JSON.stringify(v)} (maker page)`); row[key][k] = v; }
          else conflicts.push(`${id}.${key}.${k}: kept ${JSON.stringify(cur)}, research says ${JSON.stringify(v)}`);
        }
      }
    }
    if (u.sources?.length) row.sources = [...new Set([...(row.sources || []), ...u.sources])];
    if (u.unverified) { row.unverified = true; row.unverified_fields = [...new Set([...(row.unverified_fields || []), ...(u.unverified_fields || [])])]; }
    upd++;
  }
  const REQUIRED = { cpu: ["socket", "tdp_w", "memory_types", "supported_chipsets"], cooler: ["type"], motherboard: ["socket", "chipset", "form_factor", "memory_type", "ram_slots", "m2_slots"],
    ram: ["memory_type", "capacity_gb", "modules", "module_gb"], gpu: ["vram_gb", "board_power_w"], storage: ["interface", "capacity_gb", "form_factor"],
    psu: ["wattage_w", "form_factor"], case: ["form_factor", "supports_form_factors"], fans: ["size_mm", "pack_count"] }[cat];
  for (const p of r.parts || []) {
    const miss = REQUIRED.filter((k) => p.specs?.[k] === null || p.specs?.[k] === undefined);
    if (miss.length) { skipped++; conflicts.push(`${cat}: left out ${p.id}: required spec not verified (${miss.join(", ")})`); continue; }
    if (!p.id || byId.has(p.id) || !p.source_url) { skipped++; conflicts.push(`${cat}: skipped new part ${p.id ?? "?"} (${!p.id ? "no id" : byId.has(p.id) ? "duplicate id" : "no source_url"})`); continue; }
    const row = { price_usd: null, price_checked: null, price_source: null, ...p, category: cat, specs: p.specs || {}, dimensions: p.dimensions || {}, data_source: "holorig" };
    if (row.price_usd === null) { row.price_checked = null; row.price_source = null; }
    if (!row.sources?.length) delete row.sources;
    if (row.unverified === false) delete row.unverified;
    out[cat].push(row);
    byId.set(p.id, row);
    added++;
  }
  console.log(`research/${cat}.json: ${upd} updated, ${added} added${skipped ? `, ${skipped} skipped` : ""}`);
}
// Normalise: tdp_w is the power the CPU can really draw (AMD TDP; Intel Maximum Turbo Power), as the
// TechFuelHQ rows already use. Intel's base power is kept separately as base_power_w.
for (const row of out.cpu) {
  const mt = row.specs.max_turbo_w;
  if (row.brand === "Intel" && typeof mt === "number" && mt > row.specs.tdp_w) { row.specs.base_power_w = row.specs.tdp_w; row.specs.tdp_w = mt; }
}
for (let i = conflicts.length - 1; i >= 0; i--) if (/^cpu-.*\.specs\.tdp_w: /.test(conflicts[i])) conflicts.splice(i, 1);
// A price shown "out of stock" isn't an offer anyone can take: drop it.
for (const rows of Object.values(out)) for (const row of rows) {
  if (row.price_usd !== null && /out of stock/i.test(row.price_source || "")) { row.price_usd = null; row.price_checked = null; row.price_source = null; delete row.price_url; }
}
if (conflicts.length) {
  writeFileSync(join(resDir, "CONFLICTS.txt"), conflicts.join("\n") + "\n");
  console.log(`${conflicts.length} conflict(s)/skip(s) logged to data/source/research/CONFLICTS.txt`);
}

const dir = join(root, "data/parts");
mkdirSync(dir, { recursive: true });
for (const [cat, rows] of Object.entries(out)) {
  writeFileSync(join(dir, `${cat}.json`), JSON.stringify(rows, null, 2) + "\n");
  console.log(`${cat.padEnd(12)} ${rows.length} parts`);
}
