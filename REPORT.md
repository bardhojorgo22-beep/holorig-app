# HoloRig: master plan report (2026-12-17, updated 2026-12-18)

Also see **Next Vision pass** (open data issues) and **Dependencies (npm audit)** below.

Everything in Jarvis's master plan is built, tested and pushed to `main` on
github.com/bardhojorgo22-beep/holorig-app. **Pushing to `main` now deploys the live site** (Joani set up the
Cloudflare Git integration), so every push must pass `npm test`, `npm run e2e` and `npm run screenshots` first.

## upgrade-v2 (2026-12-26, on a branch, not merged)

- **Installing:** every part now travels in on its own route (power supply through the side, board onto its standoffs,
  cooler down onto the CPU). Power cables are drawn. A case swap puts the loose parts back in.
- **Misfits never block:** one bar explains the problem, fixes it in one tap keeping the part you picked, with undo.
- **Watch it get built:** nine steps with advice for the real build. This is the added feature.
- **First visit:** a short introduction you can skip and bring back.
- **Phone:** all pages fit 390 px with no sideways scroll; picker filters behind one button; the phone's own share sheet.
- **Parts:** 7 added (358 → 365), mostly for small builds. Five have a price from Corsair's own store, read on
  26 Dec (now an allowed source); one of the five was out of stock.

| Part | Price | Why it's here |
|---|---|---|
| Corsair SF850 (2024) | $199.99 | small power supply between 750 and 1000 W |
| Corsair RS140 | $19.99 | plain 140 mm fan |
| Corsair Vengeance 64 GB CL40 / CL30 | $999.99 / $1,274.99 | 64 GB for two-slot boards |
| Corsair iCUE LINK TITAN 280 RX RGB | $179.99, out of stock | first priced 280 mm liquid cooler |
| Corsair NAUTILUS II 240 RS | none readable | 240 mm liquid cooler |
| ASUS TUF GAMING B850I WIFI NEO | none readable | Mini-ITX AM5 board |

Still thin: Mini-ITX cases and boards with a price. Newegg, B&H, Micro Center, Adorama and Central Computers refused our
page reader, so nothing was priced from search snippets. Corsair's 2000D was tried and dropped: its page doesn't say
where each radiator size fits.

**Speed**, production build, same laptop (Iris Xe), before (`main`) → now:

| | Before | Now |
|---|---|---|
| Slow 4G + 4x slower CPU, home: page visible / 3D live | 0.8 s / 14.4 s | 0.8 s / 13.4 s |
| Same, builder: page visible / 3D live | 0.7 s / 14.2 s | 0.7 s / 13.1 s |
| Downloaded on a phone (home / builder) | 2,396 / 2,419 kB | 2,206 / 2,204 kB |
| Desktop builder, 1440 x 900, high quality | 105 fps | 61 fps |

The frame rate fell because edges are drawn at 1.25x for smoother lines. Below 55 fps the site lowers quality by itself.
One phone run per page, three on desktop; no real phone was used.

### Price recheck (2026-12-26)

Read again today on the maker's own US store: 18 Corsair parts and the HYTE Y70. All other prices keep their old date and
hide after 14 days. Not verified, and left alone:

- AMD, NVIDIA Marketplace, ASUS, MSI, Kingston, Lian Li, Thermaltake: refused or timed out.
- Fractal Design, Phanteks, Cooler Master, Montech, Thermalright, ARCTIC, NZXT: no US price on the pages read.
- SanDisk, WD, Seagate: no price in the readable page. Samsung's store showed prices but no delivery, so not used.
- Six Corsair parts are out of stock at Corsair; their older shop price stays until it expires.
- eBay's API answers for 204 of 257 parts. Its data may only be shown for 6 hours, so it is never saved as our price,
  but it now also shows when our own price has expired.

## UX fixes (2026-12-19)

- **Small & affordable** rebuilt as a cheap compact Micro-ATX PC: **$1,067.77** (was $1,851.96 on Mini-ITX). The old
  build was dropped; Small form factor still covers Mini-ITX (DECISIONS 69). Every preset name now matches its
  price (tested).
- **Part panel** redesigned as a sidebar drawer / phone bottom sheet with a clear order (header → price → one eBay
  line → other stores → "In this build" fit bars → specs collapsed). Checked at 1920×1080, 1366×768 and Pixel 7;
  e2e tests cover placement, structure, Esc/Back/✕, the bottom sheet and the single eBay link (DECISIONS 70).
- Wording: "Some specs unverified" (with tooltip) instead of "Unconfirmed"; the total says "Prices from retailers,
  checked Dec 17+. eBay shown separately."

## Next Vision pass (open data issues, 2026-12-18)

Nothing here was guessed or filled in by us; each item needs a source from the maker or an allowed store.

1. **Failed check-data (not merged):** `asus-dual-geforce-rtx-3050-oc-6gb` (board_power_w null),
   `thermaltake-toughpower-gt-snow-750w` (form_factor null), `montech-tg3` (case type null). Fill the spec from the
   maker's page and they merge on the next run.
2. **Suspicious retailer prices** (eBay listing far away; ours may be wrong): `asus-prime-geforce-rtx-5070-12gb-oc`
   $949.00 (other RTX 5070s ≈ $550; eBay $1,869.99 is no help either), `samsung-870-evo-1tb` $340.24 (eBay $185).
   Also the gigabyte `a620m-s2h` M.2 size: Vision recorded only "2580", which Build for me now avoids (DECISIONS 59).
3. **Stale prices (older than 14 days, hidden on the site):** `be-quiet-dark-rock-pro-5` ($84.99, Newegg, 2026-10-20),
   `corsair-icue-link-titan-360-rx-rgb` ($199.99, Micro Center, 2026-10-07), `be-quiet-pure-power-12-650w`
   ($79.90, Newegg, 2026-10-06). Re-check them.
4. **No confident eBay match (40).** Not data errors; often only open-box/new-seller/unknown-shipping listings, or none.
   Helpful if Vision confirms the exact MPN for each (we search by it first):
  - cooler (4): `corsair-nautilus-240-rs-argb`, `arctic-liquid-freezer-iii-360`, `be-quiet-light-loop-360`, `corsair-icue-link-titan-360-rx-rgb`
  - motherboard (2): `asrock-z890-pro-rs-wifi`, `asus-rog-strix-b860-i-gaming-wifi`
  - ram (2): `corsair-vengeance-rgb-pro-ddr4-32gb-3200-cl16-cmw32gx4m2e3200c16`, `pny-performance-ddr4-16gb-3200-cl22-md16gk2d43200-tb`
  - gpu (14): `msi-geforce-rtx-5080-16g-gaming-trio-oc`, `msi-geforce-rtx-5050-8g-ventus-2x-oc`, `asus-tuf-gaming-geforce-rtx-5070-ti-16gb-oc`, `gigabyte-geforce-rtx-5070-ti-windforce-oc-sff-16g`, `gigabyte-geforce-rtx-5060-ti-gaming-oc-16g`, `pny-geforce-rtx-5070-ti-argb-epic-x-rgb-oc-triple-fan`, `pny-geforce-rtx-5080-argb-epic-x-oc-triple-fan`, `powercolor-red-devil-radeon-rx-9070-xt-16gb`, `asus-tuf-gaming-radeon-rx-9070-xt-oc-edition`, `asrock-intel-arc-b570-challenger-10gb-oc`, `asus-dual-radeon-rx-9060-xt-16gb`, `asus-prime-radeon-rx-9060-xt-oc-16gb`, `msi-geforce-rtx-5060-ti-16g-ventus-3x-oc`, `pny-geforce-rtx-5060-ti-16gb-oc-dual-fan`
  - storage (4): `seagate-barracuda-2tb`, `seagate-barracuda-4tb`, `seagate-ironwolf-4tb`, `wd-red-plus-4tb`
  - psu (8): `corsair-rm850x-shift-2025`, `be-quiet-pure-power-13-m-850w`, `be-quiet-pure-power-12-650w`, `be-quiet-dark-power-14-1000w`, `asrock-challenger-cl-750g`, `montech-century-ii-650w`, `montech-century-ii-750w`, `be-quiet-power-zone-2-750w`
  - case (6): `cooler-master-masterbox-nr200p-v2`, `fractal-design-pop-mini-air`, `cooler-master-q300l-v2`, `fractal-design-pop-xl-air`, `montech-air-903-base`, `phanteks-xt-v5-black`
5. **Unpriced parts (106).**
   - Still sold, need a dated price from an allowed store (63):
     - cpu (8): `amd-ryzen-7-7700`, `amd-ryzen-5-7600`, `amd-ryzen-7-8700g`, `amd-ryzen-7-5700x3d`, `amd-ryzen-7-5700g`, `amd-ryzen-5-5600`, `amd-ryzen-5-5600g`, `intel-core-i5-12400f`
     - cooler (9): `thermalright-phantom-spirit-120-se`, `thermalright-assassin-x-120-refined-se`, `id-cooling-se-224-xts`, `thermalright-axp90-x47`, `id-cooling-is-55-argb`, `cooler-master-masterliquid-240l-core-argb`, `be-quiet-silent-loop-3-240`, `arctic-liquid-freezer-iii-280`, `nzxt-kraken-elite-280-rgb-2024`
     - motherboard (14): `msi-pro-b650m-a-wifi`, `msi-mag-z890-tomahawk-wifi`, `gigabyte-z890-aorus-elite-wifi7`, `msi-pro-b860m-a-wifi`, `gigabyte-b860m-ds3h-wifi6e`, `asrock-b860m-pro-rs-wifi`, `msi-pro-h810m-b`, `msi-pro-b760m-a-ddr4-ii`, `msi-pro-z790-p-wifi-ddr4`, `asus-prime-b760m-a-d4`, `msi-mag-b760-tomahawk-wifi`, `gigabyte-z790-aorus-elite-ax`, `gigabyte-b760m-ds3h-ddr4`, `msi-pro-h610m-b-ddr4`
     - ram (9): `corsair-vengeance-rgb-ddr5-32gb-6400-cl32-cmh32gx5m2b6400c32`, `kingston-fury-beast-ddr5-16gb-5600-cl40-kf556c40bbk2-16`, `kingston-fury-renegade-ddr5-32gb-6400-cl32-kf564c32rsk2-32`, `teamgroup-t-force-delta-rgb-ddr5-32gb-5600-cl36-ff3d532g5600hc36bdc01`, `teamgroup-t-force-delta-rgb-ddr5-64gb-6000-cl30-ff3d564g6000hc30cdc01`, `teamgroup-t-force-delta-rgb-ddr5-96gb-6000-cl30-ff3d596g6000hc30ddc01`, `teamgroup-t-force-delta-rgb-ddr5-96gb-6400-cl32-ff3d596g6400hc32adc01`, `kingston-fury-beast-ddr4-32gb-3600-cl18-kf436c18bbk2-32`, `teamgroup-t-force-delta-rgb-ddr4-32gb-3600-cl18-tf3d432g3600hc18jdc01`
     - gpu (3): `xfx-swift-radeon-rx-9060-xt-oc-gaming-edition-8gb`, `intel-arc-b580-limited-edition`, `sparkle-intel-arc-b580-titan-oc`
     - storage (6): `kingston-fury-renegade-g5-2tb`, `kingston-nv2-1tb`, `sandisk-wd-blue-sn5000-1tb`, `corsair-mp700-elite-2tb`, `sandisk-wd-blue-sa510-1tb`, `sk-hynix-platinum-p41-2tb`
     - psu (4): `asus-rog-loki-sfx-l-850w-platinum`, `seasonic-focus-sgx-750-2021`, `seasonic-vertex-gx-1200-atx-3-1`, `nzxt-c750-bronze-atx-3-1`
     - case (5): `lian-li-q58`, `jonsbo-d31-mesh`, `asus-prime-ap201`, `fractal-design-define-7-xl`, `nzxt-h7`
     - fan (5): `arctic-p12-pwm-pst`, `arctic-p14-pwm-pst`, `lian-li-uni-fan-tl-120-3-pack`, `thermalright-tl-c12c`, `phanteks-t30-120`
   - Flagged discontinued / marketplace-only, hidden on purpose; only re-price if a store sells them new again (43):
     - cpu (1): `intel-core-ultra-7-265k`
     - cooler (7): `deepcool-ak400`, `deepcool-ak620`, `arctic-liquid-freezer-iii-240`, `deepcool-lt520`, `deepcool-ls720-se`, `lian-li-galahad-ii-trinity-360`, `nzxt-kraken-elite-360-rgb-2024`
     - motherboard (6): `asus-tuf-gaming-x870-plus-wifi`, `msi-mag-b850-tomahawk-max-wifi`, `asrock-b850m-pro-rs-wifi`, `asus-rog-strix-b650e-f-gaming-wifi`, `msi-b550-a-pro`, `gigabyte-x570s-aorus-elite-ax`
     - ram (5): `kingston-fury-beast-ddr5-32gb-6000-cl30-kf560c30bbek2-32`, `kingston-fury-beast-ddr5-64gb-6000-cl30-kf560c30bbek2-64`, `kingston-fury-beast-ddr4-32gb-3200-cl16-kf432c16bbk2-32`, `kingston-fury-renegade-ddr4-32gb-3600-cl16-kf436c16rb12k2-32`, `kingston-fury-beast-rgb-ddr4-32gb-3600-cl18-kf436c18bb2ak2-32`
     - gpu (3): `sapphire-pure-radeon-rx-9070-16gb`, `powercolor-hellhound-radeon-rx-9070-16gb`, `asrock-intel-arc-b580-steel-legend-12gb-oc`
     - storage (4): `samsung-970-evo-plus-1tb`, `corsair-mp700-pro-2tb`, `kingston-kc3000-2tb`, `teamgroup-mp44-2tb`
     - psu (8): `corsair-cx650`, `be-quiet-system-power-11-450w`, `msi-mpg-a1000g-pcie5`, `asus-tuf-gaming-1000w-gold`, `asus-tuf-gaming-750w-gold`, `lian-li-sp850`, `lian-li-sp750`, `seasonic-vertex-gx-1000-atx-3-1`
     - case (7): `hyte-revolt-3`, `corsair-2500x`, `lian-li-o11-dynamic-evo`, `fractal-design-meshify-3`, `hyte-y60`, `montech-xr`, `montech-hs02-pro`
     - fan (2): `corsair-icue-link-rx120`, `corsair-af120-elite`

## Dependencies (npm audit, 2026-12-18)

`npm audit`: 7 (5 moderate, 2 critical), **all in dev tools; nothing ships to users** (`npm audit --omit=dev`: 0;
the only runtime dependency is three.js). Not fixed: every fix npm offers is a breaking change.
- **tinypool ≤ 2.1.1 (critical ×2, prototype pollution → RCE)** and **@vitest/mocker (moderate ×2)**, via vitest
  3.2.7 (already the newest 3.x). Fix = vitest 5 (major upgrade; also vite-node 6). Exposure: only while running
  unit tests locally/CI with untrusted input, which we don't.
- **glob ≤ 14.0.5, minimatch 7–11.0.7 (moderate)** via `@gltf-transform/cli` 4.5.1 → `@donmccurdy/caporal`; npm's
  "fix" is a *downgrade* to cli 3.5.1. Used only by `scripts/optimize-models.mjs` on our own model files.
- Worth doing later as its own change: vitest 5 + vite-node 6 upgrade, with the full suite.

## eBay prices (2026-12-18)

**Status: live in production** since deployment `ecdd3523` (Joani added the two Production secrets on Cloudflare
Pages). Checked on the live site the same night:
- `/api/prices`: `"source":"ebay-browse"`, real listings; asking again for the same parts returns `calls: 0,
  cached: 2` with the same "as of" time (the 6-hour cache works).
- Part pages (CPU 7800X3D $305.99, RAM Vengeance 32GB CL38 $595.49, SSD NV3 1TB $150, PSU RM750e $137.67) and the
  builder part card (RM750e, 1440p starter build) show "eBay: $X · as of HH:MM" in its own box, linking a plain
  `https://www.ebay.com/itm/<id>`. No box where there's no confident match: Arc B570 (only listing from a seller
  with too little feedback), RTX 5070 / 5090 Founders Edition (scalped at 2–3.7× retail, outside the price band).
  Build total unchanged ($2,261.93), no console errors. `/api/prices` (Cloudflare Pages Function) looks parts up server-side; the builder's part card and every
part page show "eBay: $X · as of HH:MM" in a separate "Marketplace listing" box under our dated retailer price, linking
the plain eBay item page. Totals and builds use retailer prices only. No affiliate links (Partner Network declined).

How it decides (DECISIONS 65–67):
- MPN search first; if nothing valid, brand + model words + key spec ("ASRock b570 challenger 10GB"), always in the
  part's eBay category, `conditionIds:{1000}` (new), Buy It Now, located in the US, cheapest first.
- Strict title matcher (`functions/_lib/ebay-match.js`, 70 test titles incl. B570/B580, 8/16 GB, 7800X/7800X3D,
  14600K/KF, B860/B860M, 240/360 mm, Pop Air/Pop 2 Vision). Lowest valid **total** (item + shipping) wins; unknown
  shipping, new sellers (< 20 feedback or < 97 %) and totals outside 50–200 % of our retailer price are dropped.
- No confident match → the box doesn't appear. Errors → the box doesn't appear.

**Match report** (`npm run ebay-match-report`, all priced parts, 2026-12-18 22:xx):

Parts checked: 252 (every part with a retailer price), 312 Browse calls.

- **Confident match, shown: 207** (82%), of them 141 by MPN and 66 by keywords
- Matched but hidden (eBay total under 50% or over 200% of the retailer price): 5
- No confident match: 40
- Listings rejected by the matcher along the way: 1902

| Category | Parts | Shown | Hidden (price band) | No match |
|---|---|---|---|---|
| cpu | 36 | 36 | 0 | 0 |
| cooler | 14 | 9 | 1 | 4 |
| motherboard | 34 | 32 | 0 | 2 |
| ram | 25 | 23 | 0 | 2 |
| gpu | 44 | 27 | 3 | 14 |
| storage | 27 | 23 | 0 | 4 |
| psu | 29 | 20 | 1 | 8 |
| case | 35 | 29 | 0 | 6 |
| fan | 8 | 8 | 0 | 0 |

The 20 most suspicious matches (furthest from our retailer price; ratio = eBay ÷ retailer):

| # | Part | Retailer | eBay | Ratio | Shown? | eBay title |
|---|---|---|---|---|---|---|
| 1 | `nvidia-geforce-rtx-5080-founders-edition` | $999.99 | [$3993.81](https://www.ebay.com/itm/800853171137) | 3.99 | no | NVIDIA GeForce RTX 5080 Founders Edition |
| 2 | `nvidia-geforce-rtx-5090-founders-edition` | $1999.99 | [$7299.99](https://www.ebay.com/itm/960281491425) | 3.65 | no | NVIDIA GeForce RTX 5090 Founders Edition 32GB GDDR7 Graphics Card FE GPU New |
| 3 | `cooler-master-hyper-212-black` | $19.99 | [$47.94](https://www.ebay.com/itm/177288363853) | 2.40 | no | Cooler Master Hyper 212 Black CPU Air Cooler, SickleFlow 120 Edge PWM Fan, Al... |
| 4 | `nvidia-geforce-rtx-5070-founders-edition` | $549.99 | [$1138.90](https://www.ebay.com/itm/940174030543) | 2.07 | no | NVIDIA GeForce RTX 5070 Founders Edition 12GB GDDR7 GPU Video Card New Sealed |
| 5 | `thermaltake-smart-bx3-pro-750w` | $59.99 | [$121.99](https://www.ebay.com/itm/128090332676) | 2.03 | no | Thermaltake Smart BX3 Pro SPD-0750AH2NLB-3 750W Power Supply |
| 6 | `asus-prime-geforce-rtx-5070-12gb-oc` | $949.00 | [$1869.99](https://www.ebay.com/itm/307177423537) | 1.97 | yes | ASUS Prime NVIDIA GeForce RTX 5070 OC 12GB Graphics Card |
| 7 | `asrock-b760m-pro-a-d4` | $89.99 | [$169.99](https://www.ebay.com/itm/920197364179) | 1.89 | yes | ASRock B760M Pro-A D4 Micro ATX Motherboard Intel 14th/13th/12th Gen PCIe 4.0 |
| 8 | `pny-performance-ddr4-32gb-3200-cl22-md32gk2d43200-tb` | $199.99 | [$375.95](https://www.ebay.com/itm/318806215375) | 1.88 | yes | PNY 32GB (2x16GB) DDR4 3200MHz CL22 Performance Desktop Memory RAM Kit |
| 9 | `asrock-intel-arc-b580-challenger-12gb-oc` | $379.99 | [$704.94](https://www.ebay.com/itm/287772675375) | 1.86 | yes | 🔥 ASRock Intel Arc B580 Challenger OC Dual Fan 12GB GDDR6 PCIe Graphics Card |
| 10 | `samsung-870-evo-1tb` | $340.24 | [$185.00](https://www.ebay.com/itm/138013017604) | 0.54 | yes | Brand New in sealed box Samsung 870 EVO 1TB, 2.5 inch Internal SSD, MZ-77E1T0 |
| 11 | `msi-b550m-pro-vdh` | $89.99 | [$161.05](https://www.ebay.com/itm/126998738071) | 1.79 | yes | NEW! NIB MSI B550M PRO-VDH AMD B550 Socket AM4 Micro ATX DDR4-SDRAM Motherboard |
| 12 | `sandisk-wd-black-sn8100-2tb` | $459.99 | [$798.77](https://www.ebay.com/itm/168877567348) | 1.74 | yes | WD_BLACK 2TB SN8100 NVMe Internal SSD - PCIe 5.0 x4, M.2 2280, Seq. Read Speeds |
| 13 | `sandisk-wd-black-sn7100-500gb` | $119.99 | [$206.42](https://www.ebay.com/itm/236570375120) | 1.72 | yes | WD_BLACK 500GB SN7100 Nvme SSD, Internal Solid State Drive - WDS500G4X0E-00CJA0 |
| 14 | `seasonic-focus-gx-750-atx-3` | $136.99 | [$232.16](https://www.ebay.com/itm/206769609045) | 1.69 | yes | Seasonic Focus GX-750 750W Power Supply ATX 3.1 & PCIe 5.1 Ready |
| 15 | `corsair-rm1000e-2025` | $151.99 | [$252.99](https://www.ebay.com/itm/407435959584) | 1.66 | yes | CORSAIR RM1000e (2025) ATX 3.1 PCIe 5.1 Ready 1000W Power Supply – Black |
| 16 | `msi-b760-gaming-plus-wifi` | $179.99 | [$109.00](https://www.ebay.com/itm/327505194775) | 0.61 | yes | MSI B760 Gaming Plus WiFi Intel Motherboard LGA 1700 DDR5 ATX WiFi 6E NIB |
| 17 | `gigabyte-a620m-s2h` | $90.99 | [$149.50](https://www.ebay.com/itm/397958055554) | 1.64 | yes | GIGABYTE MicroATX Motherboard AMD Socket AM5 DDR5 NVMe PCIe 4.0 HDMI A620M S2H |
| 18 | `msi-geforce-rtx-5060-ti-8g-ventus-2x-oc-plus` | $489.99 | [$799.99](https://www.ebay.com/itm/128255115729) | 1.63 | yes | NEW MSI Gaming RTX 5060 Ti 8GB Ventus 2X OC Plus Graphics Card |
| 19 | `asus-tuf-gaming-z790-plus-wifi` | $242.99 | [$148.98](https://www.ebay.com/itm/278445552804) | 0.61 | yes | NEW ASUS Z790-Plus TUF Gaming WiFi D5 Intel LGA 1700 ATX Motherboard NEW &SEALED |
| 20 | `powercolor-reaper-radeon-rx-9070-xt-16gb` | $1249.99 | [$1975.99](https://www.ebay.com/itm/307177431247) | 1.58 | yes | PowerColor Reaper AMD Radeon RX 9070 XT 16GB GDDR6 |

Rows 1–5 are hidden on the site (outside the 50–200 % band): Founders Editions are scalped on eBay, the Hyper 212
and BX3 Pro have no cheap new listings. Worth a look by Vision: the retailer prices of `asus-prime-geforce-rtx-5070-12gb-oc`
($949, the other 5070s are ~$550) and `samsung-870-evo-1tb` ($340, eBay $185) look off on our side.

**Calls per day:** a lookup costs 1.24 Browse calls on average (312 calls for 252 parts) and is cached 6 h (eBay's
limit), so each part costs at most ~5 calls/day **per cache**. Only parts someone opens are looked up (one id per
card or part page; at most 12 ids and 10 fresh lookups per request; a 1,500-calls/day guard per isolate). Even if
every priced part were viewed in every 6-hour window, that's ~1,250 calls/day per Cloudflare cache location; real
traffic today is far below that. eBay allows 5,000/day. If traffic grows across many regions, bind a KV namespace
(BLOCKED.md 4) to share one cache worldwide. The match reports today used ~1,000 calls.

Tests: 70 matcher cases, 8 provider tests with mocked eBay (token reuse, MPN→keyword fallback, price band, 6 h cache,
KV, per-request cap, no key leaks), 3 e2e (box with time and plain link; no box without a match; part page).

## Vision pass 3 (2026-12-18)

Merged `~/Documents/holorig-vision-final.zip` with `scripts/merge-vision.mjs`, which now adds new ids only if they
pass check-data and writes a before/after table to DEVLOG.md.

| Category | Parts | Priced (on file) | Priced but out of stock | New | Rejected |
|---|---|---|---|---|---|
| cpu | 35 → 45 | 19 → 36 | 1 → 1 | 10 | 0 |
| cooler | 30 → 30 | 13 → 14 | 0 → 0 | 0 | 0 |
| motherboard | 40 → 54 | 15 → 34 | 0 → 1 | 14 | 0 |
| ram | 30 → 39 | 15 → 25 | 1 → 4 | 9 | 0 |
| gpu | 40 → 50 | 22 → 44 | 9 → 12 | 10 | 1 |
| storage | 30 → 37 | 8 → 27 | 0 → 3 | 7 | 0 |
| psu | 30 → 41 | 17 → 29 | 0 → 1 | 11 | 1 |
| case | 35 → 47 | 8 → 35 | 0 → 10 | 12 | 1 |
| fan | 15 → 15 | 8 → 8 | 1 → 1 | 0 | 0 |
| **total** | **285 → 358** | **125 → 252** | **12 → 33** | **73** | **3** |

- **Shown on the site today: 249 priced** (3 stale prices are hidden). 43 unpriced parts are flagged discontinued /
  marketplace-only: hidden, `noindex`, not in `sitemap.xml` (328 URLs). The other 63 unpriced parts are still sold,
  just not priced yet.
- **Rejected (failed check-data, a required spec is null):** `asus-dual-geforce-rtx-3050-oc-6gb` (board_power_w),
  `thermaltake-toughpower-gt-snow-750w` (form_factor), `montech-tg3` (case type). For Vision's next pass.
- **New fields:** `price_note`, `price_read_on` (all parts) and `specs.video_outputs` (boards, text) are in SCHEMA.md,
  the types and check-data. Adorama is an allowed store. With no graphics card, an unconfirmed `video_outputs` (53 of
  54 boards) is a warning, "Display outputs unconfirmed", never an error.

**Starter builds** (all error-free, all parts priced and in stock on 2026-12-18):

| Preset | Total | Key parts | On first open |
|---|---|---|---|
| Budget | **$817.94** | Ryzen 5 5600X (boxed cooler), B550M, 16 GB DDR4, Arc B570, 500 GB | 1 warning: Ryzen 5000 on B550 may need a BIOS; "DDR4 saves ~$150 right now" |
| 1080p gaming | **$1,194.77** | Core Ultra 5 225F, B860M, 16 GB DDR5, Arc B580 12 GB, 1 TB | only the Windows TPM note |
| 1440p gaming | **$2,261.93** | Ryzen 7 7800X3D, X870, 32 GB DDR5, RTX 5070 FE, 2 TB | notes only (EXPO, 16-pin) |
| 4K gaming | **$3,846.93** | Ryzen 7 9800X3D, X870, 32 GB, RTX 5090 FE, 1200 W | notes only |
| Creator | **$3,944.67** | Ryzen 9 9950X, 360 mm AIO, 64 GB, RTX 5080 FE, 2 × 2 TB | notes only |
| Small form factor | **$2,931.93** | Ryzen 7 9700X, NH-L9a, B850-I, 32 GB, RX 9070 XT, Ridge | notes only |
| Small & affordable (redone 2026-12-19) | **$1,067.77** | Core Ultra 5 225F, Hyper 212, B860M, 16 GB DDR5, Arc B570, 1 TB, Q300L V3 (Micro-ATX, 34.5 L) | only the Windows TPM note |

Budget is $18 over the $800 target on purpose: the $90 Ryzen 5 5500F would make it $730, but MSI's own CPU lists say
it needs the newest *beta* BIOS on B550 boards, and the cheap boards have no Flashback (DECISIONS 60). The 1440p build
dropped to $2,262 (RTX 5070 instead of a $1,050 RX 9070 XT); the RTX 5080 FE ($1,000) is now cheaper than any RX
9070 XT, so Creator uses it.

**Build for me, first working budget** (every $100 from $600 to $6,000, pinned exactly in `tests/wizard.test.ts`):

| Use | Before | Now |
|---|---|---|
| Gaming 1080p | $1,200 | **$900** |
| Gaming 1440p | $1,300 | **$1,100** |
| Gaming 4K | $1,300 | **$1,100** |
| Streaming | $1,300 | **$1,100** |
| Editing | $1,400 | **$1,200** |
| Office | $1,100 | **$600** |

Wizard fixes the sweep found: it rejected every unlocked CPU once Vision filled in `cooler_included: false` (gaming
found nothing from $2,700 up); it could pick a board whose only M.2 slot takes 2580 drives; it paired a Ryzen 5 5600X
with an RTX 5080. Now: the CPU is at most one class below the card in games, big budgets get X3D + DDR5, and CPUs
needing a beta BIOS are skipped (DECISIONS 59).

Also: performance classes for the new CPUs and cards, the 800-series BIOS mention is a note (DECISIONS 58), one-click
fixes skip out-of-stock and discontinued parts, the about/credits part counts say 358.

Tests: 228 unit, 44 e2e (1 skipped, as before), check-data OK, price-report clean, 44 screenshots regenerated with no
console errors.

## Prices update (2026-12-17, late)

Vision's price pass is merged by part id (prices only, in 48 parts; no spec changes, no new parts; our own fields
kept). **120 of 285 parts now have a current price (was 90)**, 5 stale, 160 unpriced, 12 out of stock. By category
(priced before → after): CPUs 14 → 19, coolers 7 → 10, RAM 10 → 15, graphics cards 13 → 22, fans 0 → 8; boards
(14), storage (8), power supplies (16) and cases (8) unchanged. 26 of Vision's links are search or category pages
rather than product listings; those keep their price but get no "View at" button, and check-data lists them.

- **All six starter builds are offered again**, Small form factor included (Ryzen 7 9700X under a 37 mm Noctua in
  the 16-litre Fractal Ridge, $2,890). Budget is now AM5 with DDR5 ($1,403); Creator is back to 64 GB.
- **"Build for me" works from lower budgets:** gaming at 1080p from $1,120 (was $1,280); 1440p, 4K and streaming
  from $1,240 (was $1,400); editing from $1,360 (was $1,400); office from $1,060 (was $1,480). Two wizard bugs
  that the new prices showed are fixed (editing found nothing at $1,800).
- Tests: 214 unit, 39 end-to-end pass; 44 screenshots, no console errors.

## Polish pass before deploy (2026-12-17, evening)

- **3D errors:** only the problem part glows (an edge glow, red or amber); the case and everything else stay solid.
  No wash over the build and nothing see-through.
- **Explode labels never overlap**, at any camera angle or window size, with leader lines to their parts. Tested on
  desktop (9 angles, 5 window sizes) and a phone.
- **No "missing price" look:** parts without a current price are hidden behind "Show unpriced parts" (picker, fix
  suggestions, parts list). If one is in a build anyway (old link, switch on), the total reads "$X + N unpriced" and
  the row says "Price coming soon"; unpriced part pages stay up with "Price coming soon".
- **Starter builds and "Build for me" use priced, in-stock parts only.** Five starter builds are offered today;
  Small form factor is hidden until a low-profile cooler that fits the Fractal Ridge (or its other parts) is priced.
  As prices age, starter builds swap in the closest priced part by themselves. Lowest budgets the wizard can fill
  today: about $1,400 for gaming and editing, $1,500 for office (DDR5 kits start at $570).
- **Ready for Vision's prices:** `price_url` (shown as "View at <store>") and `in_stock` ("Out of stock") are in
  SCHEMA.md and the code. `npm run price-report` tracks coverage: **90 of 285 parts priced today**, 7 stale, 188
  unpriced, fans 0 of 15. It also lists the parts each starter build needs priced.
- **The picker shows every part.** Parts that don't fit stay in the list with a red "Won't fit" badge and the reason
  ("AM4 board, your CPU is AM5"); they come after the ones that fit. Picking one is allowed: the 3D shows the
  problem and the panel explains it with one-click fixes. "Show compatible only" is there, off by default.
- Details in DECISIONS 37–45 and DEVLOG.

## What's there

| Phase | Result |
|---|---|
| 0 Start | STATUS / DECISIONS / BLOCKED / DEVLOG kept up to date; Cloudflare Pages config (`wrangler.toml`, `public/_headers`); DEPLOY.md |
| 1 Research | Vision's research imported to `research/` |
| 2 Data | **285 parts** in 9 categories from Vision's data, with the official maker page as `source_url` on every part. Fields the maker didn't confirm are listed in `unverified` and shown with an "Unconfirmed" badge. `npm run check-data` validates SCHEMA.md and bans PCPartPicker sources. |
| 3 Engine | **65 rule ids** with plain-English "why it matters" and "how to fix". Unconfirmed data softens an error to a strong warning. Clearances in mm, the documented PSU formula with a breakdown, M.2 slot assignment with lane sharing, and one-click fixes that never add errors. No FPS or bottleneck numbers anywhere. |
| 4 Prices | "$X checked on <date> at <store>. Not a live price". Prices older than 14 days turn into **Check price**, including on the static part pages. Amazon/Walmart prices are never shown (API-only). Store links are plain searches with no affiliate tags. `functions/api/prices.js` is a mock, with an eBay stub that switches on with keys. |
| 5 Trust + features | Build-for-me wizard, compare, saved builds, share links (`#s=2.…`, old `#b=` still open), Reddit export, SFF mode (≤ 20 L), Wi-Fi need, "Report wrong spec" (pre-filled GitHub issue), beginner glossary, a power breakdown and clearance bars. |
| 6 3D | GPU length, thickness and 1–3 fans. Air tower vs AIO, with the radiator drawn where the engine mounted it. RAM height and RGB, case size classes, PSU shroud, cables. Swaps lift the old part out and drop the new one in with a snap and glow; the camera eases to the picked part; explode with labels; problem parts glow red or amber. Bloom from emitted light only (nothing glows or looks see-through), SMAA, subtle GTAO, soft contact shadow, CC0 HDRI. |
| 7 Pages | Home, Builder, About, Credits, Privacy, unlinked Affiliate draft, 6 guides, 285 static part pages, sitemap (298 URLs), robots, Open Graph image. **Light theme** that follows the system, with a header toggle. |
| 8 Quality | 211 unit + 39 end-to-end tests, Lighthouse 100s (builder mobile 99), 44 screenshots, zero console errors |

## Tests

- **Unit (Vitest): 211 passed.** Includes every starter build (today, a week and three weeks on, and with a part
  out of stock) and a $600–$6,000 sweep of "Build for me" for each use case: always complete, compatible, fully
  priced and on budget. At least one test per rule id, plus a guard that fails if any rule has none.
  Also fast-check wattage properties, prices, share links, wizard, data integrity, and page claims ("65 checks",
  "285 parts") kept in sync with the engine.
- **End-to-end (Playwright): 39 passed** (1 skipped by design), on desktop Chromium and a Pixel 7 profile. Every test fails on any
  console error.
  - Build from scratch through the pickers.
  - Picking a part that won't fit: its badge and reason show, it goes into the build, and the fix clears it.
  - Unpriced parts hidden by default; starter builds fully priced; an old link shows "+ 2 unpriced".
  - Explode labels never overlap (desktop angles and sizes, and a phone).
  - Each error type the real catalog can produce with one part swap (15 types; `npm run e2e-scenarios`): it
    appears, explains itself, and its one-click fix clears it.
  - Share-link round-trip, plus an old `#b=` link.
  - Wizard, compare, SFF mode, and mobile pages without sideways scrolling.
  - Full-quality 3D with non-overlapping explode labels.
  - **All pages under the production security headers.**
- Run them with `npm test` and `npm run e2e`.

## Lighthouse 12

Scores are performance / accessibility / best practices / SEO.

| Page | Default Lighthouse run | With a real GPU (3D running) |
|---|---|---|
| Home, mobile | **100 / 100 / 100 / 100** | 71 / 100 / 100 / 100 |
| Home, desktop | **100 / 100 / 100 / 100** | 72 / 100 / 100 / 100 |
| Builder, mobile | **99 / 100 / 100 / 100** (was 100; LCP 1.6 s) | 70 / 100 / 100 / 100 |
| Builder, desktop | **100 / 100 / 100 / 100** | 72 / 100 / 100 / 100 |

The default run is what Lighthouse and PageSpeed measure; headless Chrome has no WebGL there, so the 3D shows
its fallback. With WebGL on, the 3D startup work is counted as blocking time under Lighthouse's 4× slower CPU.
LCP stays 1.5 s (mobile) and 0.4 s (desktop), CLS is 0, and the other three categories stay at 100. Startup was
cut a lot along the way (first frame 1.45 s → 0.08–0.12 s on the Iris Xe); details are in DEVLOG.

**3D frame rate**, Intel Iris Xe laptop GPU, full quality: **186 fps** at 1× pixel ratio and **96 fps** on a 2×
(retina-class) screen. Models plus HDRI total 2.2 MB (budget: 3 MB). A watchdog steps quality down below 55 fps,
and `?low=1` forces the light renderer.

## Bugs found and fixed during the quality phase

- **The 3D would not have started on Cloudflare.** The CSP in `_headers` blocked WebAssembly, which the model
  decoder needs. Fixed, and now tested with the real headers.
- Clicks in the part picker could miss: rows collapsed on press.
- An AM4 board was offered as "fits" for an Intel LGA1851 CPU, because the board's socket was marked unconfirmed
  even though its chipset settles it.
- Dialogs and toasts animated in off-centre.
- The wizard could show a raw price instead of the dated or "check price" value.
- The home page said "17 checks" (it's 65).
- Small-form-factor builds poked through the case lid in 3D.

## Visual refinement (designer feedback)

Less neon, more product shot: selective bloom only on real LEDs, an RGB toggle (Off / Subtle / Full; Subtle by
default), and a thin steady red line around a part with an error instead of a glow. AgX tone mapping and studio
lights with soft shadows. Powder-coat, brushed-metal, glass and matte finishes, plus a procedural HQ texture set for
desktops with good GPUs. Animations are short ease-outs: swaps slide out and settle in, explode follows each part's
install direction, and reduced motion is respected. On a phone, the one-click fix buttons now show specs and what
sets look-alikes apart ("· Black" / "· White"). Iris Xe: 82–85 fps assembled (was 57–67), about 62 with errors
(same as before), 55–57 exploded (was 52–54). Before/after shots are in `docs/screenshots/refine/`; details and the
critique are in DEVLOG.

## Screenshots

`docs/screenshots/` has 44 shots (the builder now also exploded on a phone, and the motherboard picker showing parts that won't fit):
- Every page on desktop, in dark and light.
- Home, part page, guide and builder on mobile, in dark and light.
- The builder with a valid build, with errors, exploded, the picker, the wizard and compare.

`npm run screenshots` regenerates them.

## Blocked: needs Joani (BLOCKED.md)

1. Cloudflare sign-in and the first deploy (steps below).
2. Turn on Cloudflare Web Analytics in the dashboard. The Privacy page already describes it; until then there are
   no analytics at all.
3. Optional: a public (not personal) e-mail for "Report wrong spec". It uses GitHub issues until then.
4. eBay developer keys + eBay Partner Network + W-8BEN, for real live prices.
5. Affiliate links: on hold (eBay Partner Network declined; `/affiliate/` retired, DECISIONS 68).

## Decisions for Joani to confirm (all in DECISIONS.md)

- **Theme:** follows the phone/computer setting; the 3D stays a dark studio in both themes. Say if you'd rather
  have dark always.
- **Prices:** 90 of 285 parts have a current price, so the rest are hidden by default until Vision's price pass.
  The Budget starter is now a Ryzen 5 5600X / DDR4 / Arc B580 build, because DDR5 kits cost $570+; the Creator
  build has 32 GB (64 GB kits aren't priced). Small form factor comes back once its cooler is priced.
- **Unconfirmed data:** 98 parts have a compatibility value the maker page didn't state. Those checks show as
  strong warnings, not errors. Filling them in makes the checks stricter.
- **Mobile 3D:** it loads on every visit (after the list). Loading it only on tap would lift the GPU-run
  Lighthouse score, but phones would no longer show the build in 3D by default.
- Source maps are public (the repo is public anyway), and "Report wrong spec" needs a GitHub account.

## Deploy (when Joani says so)

From DEPLOY.md, Git integration:

1. dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick
   `bardhojorgo22-beep/holorig-app`.
2. Build command `npm run build`, output directory `dist`. Environment variables: `NODE_VERSION=20`,
   `SITE_URL=https://holorig.pages.dev` (or the real address).
3. Save and Deploy.
4. Check the live site:
   - `/` and `/builder/` show the 3D, with no "couldn't start" message.
   - A share link opens the same build.
   - `/sitemap.xml` loads.
5. Optional: turn on Web Analytics (Blocked item 2) and add a custom domain, then set `SITE_URL` to it and
   redeploy.

## seo-v1 (2026-12-26, branch, not merged)

**3D loading.** Phones and slow connections download one compressed 508 kB pack of lighter models (`npm run lite-models`,
`src/scene/lite.ts`) instead of ten files of about 1.8 MB, and it starts together with the 3D code. Lighting file for them:
105 → 27 kB. If the pack can't be read, the full models load. `?q=high` always uses the full set.
Desktop: corner shading (GTAO) is computed at half size.

| Local test, Iris Xe laptop | upgrade-v2 | seo-v1 |
|---|---|---|
| Phone, slow 4G, 4x slower CPU: 3D live, home | 13.4 s | 6.4-6.7 s |
| Same, builder | 13.1 s | 6.2-6.4 s |
| Downloaded, phone | about 2,200 kB | about 908 kB |
| Desktop builder, frames per second | 61 | 82-83 (105 before upgrade-v2) |

**Search.** Canonical links, robots.txt and the sitemap named `holorig.pages.dev`, which isn't this site; now
`holorig-app.pages.dev`. Missing pages answered 200 with the home page; there is a `404.html` now. New titles and
descriptions, share picture (`og.jpg`, 55 kB, was 390 kB), WebSite / Article / ItemList data, sitemap dates only where known.

**Pages.** Ten new guides (16 in all) and seven build pages with a picture each. Sources are listed on each new guide. Noctua, Dell,
Kingston and AMD pages refused or timed out for the page reader: Noctua, Dell and Kingston facts were checked through search results quoting
them, and nothing is claimed about AMD's warranty.

**When prices run out (about 1-2 January).** Starter builds stay on offer with "+ N unpriced", the picker shows unpriced parts when fewer
than five have a price, "Fix it for me" falls back to unpriced parts, and "Build for me" says why it can't total a build. Prices
still hide after 14 days. Fixed too: the Core Ultra 5 225F was called a 6-core (it has 10), "Choose cpu".

Checks: 325 unit tests, 61 browser tests (1 skipped), check-data and build pass. Not tested: a real phone, Safari, Firefox.
