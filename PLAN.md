# HoloRig — plan

A free, public PC-build planner. You pick real parts, see the build change in 3D, and get
compatibility checks in plain English, each with a one-click fix. It is a static site
(Vite + TypeScript + three.js) on Cloudflare Pages. v1 has no backend, no tracking and no accounts.

## Pages

| Path | What | Notes |
|---|---|---|
| `/` | Home: the PC on a turntable under studio lights, "Build your PC" button, 3 feature blurbs, preset cards | 3D loads after first paint (skeleton first) |
| `/builder/` | Builder: 3D on the left, part list on the right | the app |
| `/credits/` | Every 3D model (title, author, link, license, changes), TechFuelHQ data, Poly Haven HDRI | static HTML |
| `/about/` | What HoloRig is, how prices and checks work, limits | static HTML |
| `/privacy/` | No tracking, no cookies; localStorage only for your saved builds | static HTML |

Every page gets its own `<title>`, meta description, canonical link, Open Graph and Twitter tags
(`/og.png`, a 1200×630 render of the 3D build), plus a favicon, `sitemap.xml` and `robots.txt`.

## Data

`data/parts/<category>.json`, one file per category: `cpu`, `cooler`, `motherboard`, `ram`, `gpu`,
`storage`, `psu`, `case`, `fans`.

```jsonc
{
  "id": "cpu-r5-9600x",              // stable, used in share URLs
  "category": "cpu",
  "brand": "AMD",
  "model": "Ryzen 5 9600X",
  "specs": { "socket": "AM5", "cores": 6, "tdp_w": 65, ... },   // per-category, below
  "dimensions": { },                  // mm, e.g. gpu length_mm, cooler height_mm
  "price_usd": 175.0,                 // null = no reference price on file
  "price_checked": "2026-12-10",      // date the price was observed (null with a null price)
  "price_source": "Newegg affiliate catalog via TechFuelHQ ref_price",
  "source_url": "https://www.amd.com/...",  // manufacturer spec page the specs came from
  "data_source": "techfuelhq" | "holorig",  // seed row or hand-added row
  "notes": "optional plain-English caveat"
}
```

* Prices are reference prices with a date, never presented as live. A future `prices` map
  (`{ "EUR": { amount, checked, source } }`) can sit beside `price_usd` for EUR; the app reads prices only
  through a `PriceProvider` interface (`src/logic/prices.ts`), so live providers (eBay Browse,
  Amazon PA-API, affiliate feeds) can plug in later.
* An unknown spec is `null`. The engine never guesses: an unknown value gives an "info: couldn't
  check" note instead of a pass or a fail.
* Seed: TechFuelHQ PC Builder Parts Dataset v2.4.0 (CC BY 4.0), converted by
  `npm run import-data` from `data/source/`. Hand-added rows (coolers, fans, DDR4 board + kits,
  GPU power connectors) live in `data/source/holorig-additions.json` with a manufacturer `source_url` each.
* `npm run check-data` validates every row against the schema, checks ids are unique and flags prices older than 30 days.
* Not used: PCPartPicker or any dataset scraped from it. No brand logos or product photos.

Per-category `specs` (all optional except where the engine needs them):

| Category | specs | dimensions |
|---|---|---|
| cpu | socket, cores, threads, boost_ghz, tdp_w, memory_types[], supported_chipsets[], perf_tier | — |
| cooler | type (air/aio), sockets[], fans, rgb, tdp_rating_w | height_mm (air), radiator_mm (aio) |
| motherboard | socket, chipset, form_factor (ATX/mATX/ITX), memory_type, ram_slots, ram_max_gb, m2_slots, pcie_gen | — |
| ram | memory_type, capacity_gb, modules, module_gb, speed_mts, cas | — |
| gpu | vram_gb, board_power_w, psu_min_w, board_psu_w, power_connectors {pin16, pin8}, pcie, perf_tier | length_mm |
| storage | interface (nvme/sata), gen, capacity_gb, form_factor (m2/2.5), read_mbps, write_mbps | — |
| psu | wattage_w, efficiency, form_factor (ATX/SFX), modular, pcie5_16pin | — |
| case | form_factor, supports_form_factors[], max_gpu_length_mm, gpu_length_restricted_mm, max_cooler_mm, max_radiator_mm, includes_fans | — |
| fans | size_mm, pack_count, max_rpm, airflow_cfm, noise_dba, rgb | — |

## Build model

```ts
{ cpu, cooler, motherboard, gpu, psu, case: id | null,
  ram: { id, qty } | null,          // qty = number of kits
  storage: id[],                     // up to 4 drives
  fans: { id, qty } | null }         // qty = number of packs
```

## Compatibility rules (`src/logic/compat.ts`, each unit-tested)

Severity: **error** (it won't work: red glow), **warning** (works with a caveat: amber), **info** (note or couldn't check).
Every issue has a plain-English sentence, the parts it involves (they glow in 3D), and where possible a
"Fix it" that lists compatible swaps from the catalog, cheapest first.

1. `socket`: CPU socket ≠ motherboard socket → error.
2. `chipset`: board chipset not in the CPU's supported list → error; older chipset that needs a BIOS update → warning.
3. `ram-type`: RAM type (DDR4/DDR5) ≠ board memory type → error.
4. `ram-cpu`: RAM type not supported by the CPU → error.
5. `ram-slots`: total sticks > board slots → error.
6. `ram-capacity`: total GB > board maximum → error.
7. `m2-slots`: number of M.2 drives > board M.2 slots → error.
8. `form-factor`: board form factor not supported by the case → error.
9. `gpu-length`: GPU length > case max → error; within the restricted figure (e.g. with front fans) → warning; < 10 mm spare → warning; unknown length → info.
10. `cooler-height`: air cooler taller than case clearance → error; < 5 mm spare → warning; unknown → info.
11. `cooler-socket`: cooler doesn't list the CPU socket → error; unknown → info.
12. `radiator`: AIO radiator bigger than the case's largest radiator mount → error; unknown → info.
13. `psu-wattage`: estimated draw = CPU power + GPU board power + 100 W (+ fans). Recommended = draw × 1.35, rounded up to 50 W,
    and never below the GPU maker's minimum. PSU < draw × 1.1 or < GPU minimum → error; PSU < recommended → warning.
14. `psu-connector`: GPU needs a 16-pin (12V-2x6/12VHPWR) and the PSU has none → warning (adapter); unknown → silent.
15. `psu-form`: SFX PSU in a case needing ATX is fine; ATX PSU in an SFX-only case → warning.
16. `missing`: required part not picked (CPU, board, RAM, storage, PSU, case, cooler) → info; no GPU and the CPU has no graphics → error.
17. `bottleneck`: CPU vs GPU performance tier gap ≥ 2 → info, labelled "Rough guide".

## 3D part-swap approach

Reuse the HoloRig AR Lens models (`public/models/*.glb`, CC-BY, modified) and the Lens' scene code
(`HoloRigLayout` positions, `PartTheme` palette, `CaseExtras` shroud / ARGB strips / lid, the RAM/PSU overlays),
via the three.js port in the Lens repo's `web/` folder. One model per category, adapted from the part's data:

* GPU: uniform scale from `length_mm`; unknown length uses the median.
* RAM: one stick per module (kit modules × qty), side by side.
* Cooler: air tower scaled by `height_mm`; low-profile (< 70 mm) squashed; AIO = a pump block on the CPU plus a code-built
  radiator with 2–3 fan models under the top panel.
* Case: three size classes (ATX / mATX / ITX); inner layout positions scale with the case.
* PSU: ATX vs SFX size. Storage: M.2 stick(s) on the board or a 2.5" drive box.
* Fans: visible fan count follows the fan packs; RGB fans glow, non-RGB fans are dark.
* A swap plays a short shrink → pop "snap" with a cyan pulse and a click sound.
* Explode: the Lens stagger + overshoot animation; DOM labels follow each part. Click a part → its spec card.
* Issues: red (error) / amber (warning) pulsing glow on the parts involved.
* Look: dark grid floor, glowing stand, PBR materials (always opaque), Poly Haven CC0 studio HDRI,
  bloom only above a high threshold so only RGB and glow bloom. `?low=1` turns off bloom, shadows and HiDPI.

## Performance

Models are loaded after first paint, in parallel, with a skeleton. Three.js is split into its own chunk. Shaders compile
before the first 3D frame. Target: 60 fps on a mid laptop; `?low=1` for weak machines.

## Deploy

Plain static build in `dist/` on Cloudflare Pages (no Vercel or other host config). Build command `npm run build`, output `dist`.

## Later (hooks only)

Live prices (`PriceProvider`), price history, EUR / Albania, user accounts.
