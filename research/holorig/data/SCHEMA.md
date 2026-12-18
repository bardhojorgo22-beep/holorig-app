# HoloRig parts data — schema

One JSON file per category: `cpu.json`, `cooler.json`, `motherboard.json`, `ram.json`, `gpu.json`, `storage.json`, `psu.json`, `case.json`, `fan.json`.
Each file is a JSON **array** of items. Units: lengths in mm, power in W, clocks in GHz, memory speed in MT/s, capacity in GB, money in USD.
Unknown / not stated by the manufacturer = `null` (and the field name goes in `unverified`). Never guess.

## Common item shape

```json
{
  "id": "kebab-case-unique",            // brand-model, e.g. "amd-ryzen-7-9700x"
  "category": "cpu",                    // cpu|cooler|motherboard|ram|gpu|storage|psu|case|fan
  "brand": "AMD",
  "model": "Ryzen 7 9700X",             // marketing name; include SKU/part no. in specs.part_number if known
  "specs": { },                         // category fields below
  "dimensions": { },                    // mm, only where relevant
  "price_usd": 299.0,                   // number or null
  "price_checked": "2026-12-17",        // date the retailer page was read, or null
  "price_source": "Newegg",             // Newegg | B&H | Micro Center | Best Buy | Adorama | Central Computers | null (write "B&H", not "B&H Photo")
  "price_url": "https://...",           // the exact retailer listing actually read (no affiliate/tracking tags), or null
  "in_stock": true,                     // stock at price_source on price_checked: true | false (out of stock / backorder; price is still the listed one) | null (not recorded)
  "price_read_on": "https://...",       // OPTIONAL: listing page where the price was read, when it differs from price_url
  "price_note": "...",                  // OPTIONAL: caveat (sale, old stored copy) or why price is null
  "source_url": "https://...",          // manufacturer spec page (or official manual PDF)
  "extra_sources": ["https://..."],     // other official pages used (manual PDF, support/CPU list), may be []
  "unverified": ["specs.height_mm"],    // dotted paths of fields not confirmed on an official source
  "notes": "..."                        // OPTIONAL free text (only some gpu items have it, e.g. "board_power_w is AMD reference")
}
```

Price rules (since Dec 18 2026): allowed shops only — Newegg (sold by Newegg), B&H, Micro Center, Best Buy, Adorama, Central Computers; never Amazon, Walmart, marketplace sellers or PCPartPicker. Only a listing actually opened, sold by the retailer itself (not a marketplace/third-party seller) where possible, new condition. If only a marketplace price exists, `price_usd` = null. `price_checked` = the date the page copy was retrieved (if the fetch tool reports an older stored copy, use that date).

`price_url` and `in_stock` (added 2026-12-17, both nullable): HoloRig shows `price_url` as the "View at <store>" button, so it must be the exact product listing, not a search or category page (those keep their price but get no button; check-data lists them), with no affiliate or tracking parameters (`tag=`, `affid=`, `utm_*`, …; `npm run check-data` rejects them). `in_stock: false` shows "Out of stock" next to the price, and the part is skipped by starter builds and "Build for me". A part counts as priced only when `price_usd` is set and `price_checked` is at most 14 days old; track progress with `npm run price-report`.

`price_read_on` and `price_note` (added 2026-12-18, optional, null when absent): `price_read_on` must be an https link with no tracking parameters (check-data); it is kept for the record and never shown as a button. `price_note` is free text.

HoloRig-only fields (written by `scripts/build-data.mjs`, not by research): `discontinued` (bool) and `discontinued_reason` ("discontinued" | "marketplace-only" | null), from the hand-reviewed list in `data/overlays/availability.json`. A discontinued part has no price; it stays hidden like other unpriced parts, its part page gets `noindex` and it is left out of `sitemap.xml`.

## Category `specs` fields

### cpu
`socket` ("AM5"|"AM4"|"LGA1700"|"LGA1851"), `series`, `cores`, `threads`, `base_clock_ghz` (P-core base for Intel), `boost_clock_ghz` (max turbo), `tdp_w` (AMD default TDP / Intel Processor Base Power), `max_power_w` (AMD PPT if listed / Intel Maximum Turbo Power, else null), `integrated_graphics` (bool), `igpu_name` (string|null), `memory_types` (["DDR5"] / ["DDR4","DDR5"]), `max_memory_speed_ddr4` (MT/s|null), `max_memory_speed_ddr5` (MT/s|null), `cooler_included` (bool), `cooler_name` (string|null), `pcie_version` (e.g. "PCIe 5.0"), `part_number`.

### cooler
`type` ("air"|"aio"), `low_profile` (bool), `supported_sockets` (array, e.g. ["AM5","AM4","LGA1700","LGA1851"]), `height_mm` (air, incl. fan; null for aio), `radiator_mm` (120|240|280|360|420; null for air), `radiator_thickness_mm` (aio), `tdp_rating_w` (only if the maker states one), `fan_count`, `fan_size_mm`, `rgb` (bool — true for ARGB/RGB lighting), `ram_clearance_mm` (air, if stated).

### motherboard
`socket`, `chipset`, `form_factor` ("ATX"|"Micro-ATX"|"Mini-ITX"|"E-ATX"), `memory_type` ("DDR4"|"DDR5"), `dimm_slots`, `max_memory_gb`, `max_memory_speed_mts` (highest speed listed, usually OC), `m2_slots` (array of `{ "name": "M.2_1", "pcie_gen": 5, "lanes": 4, "source": "CPU"|"Chipset", "sizes": "2242/2260/2280" }`), `sata_ports`, `pcie_x16_slots` (array of `{ "name": "PCIEX16_1", "pcie_gen": 5, "electrical_lanes": 16, "source": "CPU"|"Chipset" }`), `lane_sharing_notes` (array of plain strings copied in meaning from the manual/spec page, e.g. "M.2_3 shares bandwidth with SATA6G_5-6; SATA 5-6 disabled when M.2_3 is populated"), `wifi` (e.g. "Wi-Fi 7"|"Wi-Fi 6E"|null), `bluetooth` (string|null), `lan` (e.g. "2.5GbE"), `bios_flashback` (bool), `cpu_support` (array of generation names, e.g. ["Ryzen 9000","Ryzen 8000","Ryzen 7000"]), `bios_update_notes` (string|null — e.g. "Boards made before X need BIOS Y for Ryzen 9000"), `usb_c_front_header` (bool|null), `video_outputs` (string|null, rear I/O display outputs, e.g. "1x HDMI 2.1, 1x DisplayPort 1.4" or "none"; added Dec 18 2026; null = not confirmed, and the iGPU check then warns "unconfirmed"), `part_number`.
`dimensions`: `width_mm`, `depth_mm` (board size).

### ram
`type` ("DDR4"|"DDR5"), `capacity_gb` (kit total), `sticks`, `capacity_per_stick_gb`, `speed_mts`, `cas_latency`, `timings` (e.g. "30-36-36-76"), `voltage_v`, `height_mm`, `rgb` (bool), `profiles` (e.g. ["XMP 3.0"], ["EXPO"], ["XMP 3.0","EXPO"]), `part_number`.

### gpu
`chip_maker` ("NVIDIA"|"AMD"|"Intel"), `chip` (e.g. "GeForce RTX 5070"), `board_partner` (e.g. "ASUS"; "NVIDIA" for Founders Edition), `vram_gb`, `vram_type`, `length_mm`, `slot_thickness` (number, e.g. 2.5), `fan_count`, `board_power_w` (card TBP/TGP as listed by the partner, else the chip maker's reference), `recommended_psu_w`, `power_connectors` (array, e.g. ["1x 16-pin 12V-2x6"] or ["2x 8-pin PCIe"]), `pcie_interface` (e.g. "PCIe 5.0 x16"), `factory_oc` (bool), `outputs` (string), `part_number`.
`dimensions`: `length_mm`, `width_mm` (height of the card off the slot), `thickness_mm`.

### storage
`type` ("NVMe SSD"|"SATA SSD"|"HDD"), `interface` (e.g. "PCIe 4.0 x4, NVMe 2.0" / "SATA III 6Gb/s"), `pcie_gen` (3|4|5|null), `capacity_gb`, `form_factor` ("M.2 2280"|"M.2 2230"|"2.5\""|"3.5\""), `read_mbps`, `write_mbps`, `rpm` (HDD only), `cache` (e.g. "DRAM"|"HMB"|"256MB"), `tbw` (SSDs, terabytes written|null), `heatsink` (bool), `part_number`.

### psu
`wattage_w`, `form_factor` ("ATX"|"SFX"|"SFX-L"), `efficiency` (e.g. "80 PLUS Gold"), `cybenetics` (string|null), `modular` ("full"|"semi"|"none"), `pcie_8pin_count` (6+2 pin PCIe connectors), `connector_12v2x6_count` (count 12V-2x6 or 12VHPWR native cables; note which in `connector_16pin_type`), `connector_16pin_type` ("12V-2x6"|"12VHPWR"|null), `atx_version` ("ATX 3.1"|"ATX 3.0"|"ATX 2.x"|null), `pcie_version` ("PCIe 5.1"|"PCIe 5.0"|null), `fan_mm`, `warranty_years`, `part_number`.
`dimensions`: `depth_mm` (length), `width_mm`, `height_mm`.

### case
`type` ("Mini-ITX"|"Micro-ATX"|"Mid Tower"|"Full Tower"|"SFF"), `motherboard_support` (array), `max_gpu_length_mm`, `max_cooler_height_mm`, `radiator_support` ({ "front": [240,280,360], "top": [...], "rear": [120], "side": [...], "bottom": [...] } — sizes in mm, [] if none), `psu_form_factor` (array, e.g. ["ATX"]), `max_psu_length_mm` (null if not stated), `expansion_slots`, `included_fans` (string, e.g. "3x 120mm ARGB front, 1x 120mm rear"), `fan_mounts` (total count of fan positions), `drive_bays` ({ "3.5": n, "2.5": n } — combo bays counted in both and noted), `front_usb_c` (bool), `side_panel` ("tempered glass"|"mesh"|"steel"|...), `part_number`.
`dimensions`: `length_mm`, `width_mm`, `height_mm`.

### fan
`size_mm`, `rpm_max`, `rpm_min` (null if not stated), `airflow_cfm`, `static_pressure_mmh2o`, `noise_dba`, `rgb` (bool), `pwm` (bool), `pack_count` (1 for singles, 3 for 3-packs), `connector` (e.g. "4-pin PWM", "proprietary hub"), `part_number`.
