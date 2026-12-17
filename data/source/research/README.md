# Research files (one per category)

`<category>.json` here is merged into `data/parts/<category>.json` by `npm run import-data`.
Researchers: follow these rules exactly.

## Hard rules
1. **Specs only from the manufacturer's own pages** (product page, tech-spec tab, support page, manual or
   spec-sheet PDF on the maker's domain). Record the exact page in `source_url` (and extra pages in `sources`).
2. **Never invent or estimate a spec.** If you can't read a value on a manufacturer page, use `null`.
   If a whole part can't be confirmed, either leave it out or add `"unverified": true` and list what's
   uncertain in `unverified_fields`.
3. **Never use PCPartPicker** or any dataset scraped from it (e.g. "pc-part-dataset"); never write the word in the file.
4. **Do not get around blocks.** If a site returns 403/429/a bot wall, do not change the User-Agent, use caches,
   archives, mirrors or proxies. Try another page on the maker's own domain (support page, PDF); otherwise skip.
5. **Prices** only from a real retailer listing you actually loaded and could read: the maker's own web store,
   Newegg, B&H, Best Buy, Micro Center, Amazon… Record `price_usd` (the current listed price, not "was"),
   `price_checked: "2026-12-17"`, `price_source` ("<Store> listing") and `price_url`. If you can't see a price,
   `price_usd: null, price_checked: null, price_source: null`. No MSRPs from news articles, no guessing.
6. Current, popular, actually-sold-in-the-US parts (2024–2026). No brand logos or images, text only.
7. ids: lowercase kebab, prefixed by category (`cpu-`, `cooler-`, `mb-`, `ram-`, `gpu-`, `ssd-`, `psu-`, `case-`, `fans-`),
   unique, and not one of the existing ids in `data/parts/<category>.json`.

## File shape
```json
{
  "updates": {
    "<existing id>": { "specs": { "<new field>": 0 }, "dimensions": { }, "sources": ["https://..."] }
  },
  "parts": [ { full part record, see below } ]
}
```
`updates` adds the NEW fields below to parts that already exist (only the fields you verified; don't repeat old ones).

## Part record
```json
{
  "id": "gpu-msi-rtx-5070-ventus-2x-oc",
  "category": "gpu",
  "brand": "MSI",
  "model": "GeForce RTX 5070 12G VENTUS 2X OC",
  "specs": { ... category fields ... },
  "dimensions": { ... mm ... },
  "price_usd": 579.99, "price_checked": "2026-12-17", "price_source": "Newegg listing", "price_url": "https://...",
  "source_url": "https://www.msi.com/Graphics-Card/.../Specification",
  "sources": [],
  "notes": "optional one plain sentence useful to a beginner",
  "unverified": false
}
```

## Fields per category (existing + NEW)
- **cpu**: socket ("AM4"|"AM5"|"LGA1700"|"LGA1851"), cores, threads, boost_ghz, tdp_w (AMD: TDP; Intel: Maximum Turbo Power — the realistic draw used for PSU sizing; put Processor Base Power in base_power_w),
  max_turbo_w (Intel Maximum Turbo Power or null), memory_types (["DDR5"], ["DDR4"], ["DDR4","DDR5"]),
  **mem_max_mts** ({"DDR5": 5600, "DDR4": 3200} official max memory speed from the maker's spec page),
  supported_chipsets (list), bios_update_chipsets (older chipsets that need a BIOS update for this CPU, or []),
  igpu (true/false), box_cooler (true/false/null), perf_tier (1 entry, 2 mid, 3 high, 4 flagship).
- **cooler**: type ("air"|"aio"), style ("tower"|"dual-tower"|"low-profile"|"aio"), sockets (list), fan_size_mm, rgb,
  **tdp_rating_w** (only if the maker publishes a TDP/cooling capacity in W, else null), **fan_count**.
  dimensions: air → height_mm; AIO → radiator_mm (120/240/280/360/420) and radiator_thickness_mm.
- **motherboard**: socket, chipset, form_factor ("ATX"|"mATX"|"ITX"|"E-ATX"), memory_type ("DDR4"|"DDR5"), ram_slots, ram_max_gb,
  m2_slots, pcie_gen, **ram_max_mts** (highest memory speed listed, incl. "(OC)", number), **sata_ports**,
  **lane_sharing** (short plain sentence copied/condensed from the spec page or manual footnote, e.g.
  "M.2_3 shares bandwidth with SATA ports 5-6: using it disables them." or null if none listed), **wifi** (true/false).
- **ram**: memory_type, capacity_gb, modules, module_gb, speed_mts, cas, **rgb** (true/false), **profile** ("XMP"|"EXPO"|"XMP+EXPO"|null).
  dimensions: **height_mm** (module height if published, else null).
- **gpu**: vram_gb, board_power_w (the card's total board power/graphics card power, from the card maker),
  psu_min_w (card maker's recommended PSU), psu_min_vendor (brand), board_psu_w (same as psu_min_w if from the card maker),
  power_connectors ({"pin16": n, "pin8": n} — 16-pin 12V-2x6/12VHPWR and 8-pin PCIe counts on the card),
  pcie ("Gen5 x16"…), perf_tier, **slots** (slot width, e.g. 2, 2.5, 3.15), **fans** (1/2/3).
  dimensions: length_mm, height_mm, thickness_mm.
- **storage**: interface ("nvme"|"sata"), gen (3/4/5 or null for SATA), capacity_gb (1000 = 1 TB), form_factor ("m2"|"2.5"),
  read_mbps, write_mbps.
- **psu**: wattage_w, efficiency ("80+ Gold"…), form_factor ("ATX"|"SFX"|"SFX-L"), atx_version, modular ("Fully modular"|"Semi modular"|"Non modular"),
  pcie5_16pin (count of 12V-2x6/12VHPWR cables), **pcie8_count** (count of 6+2-pin PCIe connectors). dimensions: depth_mm.
- **case**: form_factor ("ATX" mid tower, "mATX", "ITX", or "E-ATX" for full towers), supports_form_factors (list),
  max_gpu_length_mm, gpu_length_restricted_mm (shorter limit in some layout, or null), gpu_restricted_layout (text or null),
  max_cooler_mm, max_radiator_mm (largest anywhere), radiator_note (short text),
  **radiator_top_mm**, **radiator_front_mm** (largest supported at that position; 0 if the position has no radiator support; null if not stated),
  **psu_form_factors** (["ATX"], ["SFX","SFX-L"], ["ATX","SFX"]…), **max_psu_length_mm** (or null),
  **expansion_slots** (rear PCI slots), **max_gpu_slots** (max GPU thickness in slots if stated, else null),
  **fan_mounts** (total number of 120 mm fan positions), **fans_included** (count of fans shipped), **size_class** ("ITX"|"mATX"|"Mid tower"|"Full tower").
- **fans**: size_mm, pack_count, max_rpm, airflow_cfm, noise_dba, static_pressure_mmh2o, rgb, power_w (or null).
