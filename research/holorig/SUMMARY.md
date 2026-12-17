# HoloRig data + research — summary (2026-12-17, after the second pass)

**Short version:** all 285 target parts are done (every category count from the brief is met), every one with specs from the manufacturer's own site and the source URL recorded. Nothing was guessed: anything not confirmed is `null` and listed in that item's `unverified` array. 97 parts have a real US retailer price (sold by the retailer itself). The rest are `null`, mostly because only marketplace sellers listed them or the shared web limit (about 200 searches per turn and 400 page reads per hour) ran out. All 4 research docs are written, with some claims marked "(unverified)".

## What's in the zip

```
holorig/
  SUMMARY.md                      ← this file
  data/
    SCHEMA.md                     ← field names, units, rules (give this to Ultron)
    cpu.json cooler.json motherboard.json ram.json gpu.json storage.json psu.json case.json fan.json
    WORKER-RULES.md               ← the sourcing rules every item was built under (reuse for the follow-up pass)
    parts/                        ← raw per-worker files + notes (swaps, failed sites, judgment calls)
  docs/
    compatibility-rules.md        ← Deliverable 2 (64 rules + rule table for the build checker)
    live-prices-options.md        ← Deliverable 3 (ranked affiliate/API options, Albania payout)
    competitors.md                ← Deliverable 4 (teardown + 15 ranked ideas)
    launch-plan.md                ← Deliverable 5 (subreddit rules, Show HN, PH, SEO, 4-week checklist)
    compat-research-notes.md      ← raw notes behind the compatibility doc
```

## Counts per category

| Category | Target | Done | Priced | Items with any unverified field | Most common unverified fields |
|---|---|---|---|---|---|
| CPU | 35 | **35** | 15 | 35 | max_power_w (AMD doesn't list PPT), cooler_included/cooler_name (Intel ARK doesn't say), part_number |
| Cooler | 30 | **30** | 9 | 6 | fan_count (Thermalright/ID-COOLING don't state it) |
| Motherboard | 40 | **40** | 15 | 40 | part_number, bios_update_notes (CPU support lists mostly unread), lane_sharing_notes (29: manuals not opened) |
| RAM | 30 | **30** | 12 | 16 | rgb (pages never say "no RGB"), timings + height (Corsair) |
| GPU | 40 | **40** | 13 | 19 | fan_count, slot_thickness (MSI/Gigabyte don't list them; thickness_mm is filled) |
| Storage | 30 | **30** | 8 | 17 | cache (DRAM vs HMB not stated), write_mbps (HDDs give one rate) |
| PSU | 30 | **30** | 17 | 23 | part_number, connector_16pin_type (MSI/ASUS just say "16-pin") |
| Case | 35 | **35** | 8 | 20 | included_fans, side_panel |
| Fan | 15 | **15** | 0 | 12 | part_number, rpm_min, noise_dba (Arctic uses sone) |
| **Total** | **285** | **285** | **97** | 188 | |

All files are valid JSON with unique ids, and none uses PCPartPicker as a source. Prices: Newegg 70, B&H 15, Micro Center 11, Best Buy 1. Most were read Dec 10-17; a few come from stored page copies dated Sep-Oct (the `price_checked` field shows this). Some listings were out of stock or backordered when read; the retailer's listed price was still recorded (see `parts/price-a-notes.md`, `price-b-notes.md`).

**Heads-up on prices:** they're high because the market is. Newegg showed 32 GB DDR5-6000 kits at $570-710, RTX 5070 around $900, RX 9070 XT from about $1,050, and the RTX 5090 Founders Edition at $1,999.99 at Best Buy. One price (MSI RTX 5070 Ti Gaming Trio, $1,499.99) was read off a Newegg search page, so it's marked unverified. Prices like these go stale within days.

## Findings that changed the plan
- **Crucial is gone.** Micron said on Dec 3, 2025 that it's leaving the Crucial consumer business, and crucial.com refused every request. So there are no Crucial SSDs or RAM.
- **WD_BLACK/WD Blue SSDs are now SanDisk "Optimus"** (renamed Jan 2026); the new pages load specs with JavaScript and can't be read.
- **New CPUs included:** Ryzen 7 9850X3D (launched Jan 29, 2026) and Intel's Arrow Lake refresh (Core Ultra 7 270K Plus, Core Ultra 5 250K Plus). ASUS says the refresh needs a newer BIOS on 800-series boards.
- **Sites that block reading:** G.Skill (whole site), Crucial, Zotac, coolermaster.com (partly), pcisig.com, Amazon. So the RAM list has only TeamGroup, Kingston and Corsair.
- **Lane-sharing data is the rare part.** No competitor shows it. 11 boards have it from manuals or spec footnotes (e.g. ROG Strix X870E-E / Z890-E: certain M.2 slots drop the GPU slot to x8).
- **NVIDIA:** no RTX 50 Super cards are listed as launched; RTX 4060 skipped as replaced by the 5060.

## Still open
1. Prices for 188 parts (marketplace-only listings, pages that kept failing, or not reached). Fans have no prices yet.
2. CPU support lists / BIOS notes for most boards; manuals for ASUS and Gigabyte lane sharing.
3. Brands missing because their sites block reading: G.Skill, Crucial (also leaving the market), Zotac, Solidigm, and some Corsair/Phanteks cases and Thermaltake/EVGA PSUs.
4. Missing sources in compatibility-rules.md: AIO placement, an M.2-disables-SATA example, cooler mounting carry-over (the doc lists them).
5. Search volumes for SEO keywords (none found), and rules for r/sffpc, r/buildapcforme, r/PcBuild.

Tip for any later price run: a B&H brand category page lists a whole brand with prices in one page read, which beats one read per product.

## Top 5 decisions for Joani

1. **What prices to show on day one.** Options: (a) the 29 snapshot prices with a "checked on" date, (b) maker MSRP only, (c) no prices until an API is live. The prices doc warns that Amazon and Walmart only allow prices from their own feeds once you join, so never hand-type theirs. Newegg/B&H snapshots aren't covered by those rules, but they go stale within days.
2. **Which affiliate program to apply for first.** The doc ranks eBay Partner Network + Browse API first (free, 5,000 calls/day, no sales minimum), then Impact (pays by wire to Albania) for Walmart/B&H, then Amazon once the site has traffic (3 sales in 180 days, Creators API replaced PA-API, 2.5% on components). It depends on getting a USD/EUR receiving account (Wise or Payoneer); whether those work for each program from Albania is unverified.
3. **How the site treats unverified fields.** Show the part with an "unconfirmed" tag, or hide it from the build checker? A few workers made inferences you may or may not accept: RAM `rgb` left null even where the name says non-RGB, Sapphire fan counts taken from "Tri-X"/"Dual-X" names, Thermalright heatsink height used as cooler height, AIO fan counts from radiator size. All are in the notes files.
4. **How to keep prices fresh.** Hand-checked snapshots don't scale past ~100 parts; the realistic path is the eBay Browse API first, then affiliate feeds as they approve (see live-prices-options.md). Until then, decide whether the site shows "checked on" dates or hides prices older than N days.
5. **How to fill brand gaps** (G.Skill, Patriot, Zotac, Corsair/Phanteks cases, Thermaltake/EVGA PSUs). Options: try again later, enter them by hand from their PDFs, or look at BuildCores' open "OpenDB" on GitHub. Check its license, and where its data comes from, before using any of it (no PCPartPicker-derived data).
