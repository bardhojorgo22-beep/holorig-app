# DEVLOG

## 2026-12-17

- Read the AR Lens repo (`~/Projects/holorig`, read-only): catalog, compatibility, build state, presets, layout, PartTheme /
  CaseExtras, and its untracked three.js port in `web/`. The port already renders the GLB models with the Lens look, so the
  3D code is ported from there instead of rewritten.
- Visual reference: `~/Downloads/holorig-viewer.html` (dark #06080d, teal/violet accents, glass panels, Build total sidebar).
- Data: downloaded TechFuelHQ `pc-builder-parts.json` v2.4.0 (sha256 42a1dccd…85ed1, matches the published checksum). 126 rows,
  CC BY 4.0, manufacturer source URLs, dated reference prices. It has no coolers or fans, is DDR5-only, and has no GPU power
  connectors, so those are hand-added.
- Spec verification for hand-added parts ran through manufacturer pages. Noctua (HTTP 429), MSI (403), amd.com (timeouts),
  ASRock (empty, JS-rendered) and PowerColor (TLS error) could not be read, so those parts are either left out or carry
  `null` specs that the engine reports as "couldn't check". Nothing was guessed.
- Hosting changed from Vercel to Cloudflare Pages (commercial use allowed). Added SEO to the scope.

## 2026-12-17 (phase 6: render quality and performance)

Measured with `scripts/probe3d.mjs` (`npm run probe3d`): headless Chromium, ANGLE on the real GPU, vsync off,
1440 x 900 viewport, the 1440p starter build, the camera orbiting for 6 s.

| GPU | device pixel ratio | render pixel ratio | quality | fps |
|---|---|---|---|---|
| Intel Iris Xe (RPL-P, Mesa) | 1 | 1 | high (GTAO + selective bloom + SMAA) | **186** |
| Intel Iris Xe | 2 | 2 (old cap) | high | 54 |
| Intel Iris Xe | 2 | 1.5 (new cap) | high | **96** |
| Intel Iris Xe | 1 | 1 | `?low=1` | 920 |

- Scene: 81,420 triangles in 72 visible meshes. Models 1.79 MB (10 GLBs) + HDRI 0.41 MB = 2.2 MB, under the 3 MB budget.
- Fill-bound, not geometry-bound (fps roughly halves when the pixel count doubles), so no mesh LOD; see DECISIONS 28.
- The frame-rate watchdog (below 55 fps over 2 s: AO off, then pixel ratio 1) never triggered on the Iris Xe.
- Fix: the white case no longer glows. Bloom now only comes from emitted light.
- Fix: small-form-factor builds put the board, CPU and AIO radiator through the lid (fixed ITX offset). The board offset
  now follows the case height.

## 2026-12-17 (phase 8: tests, Lighthouse, production headers)

**Lighthouse 12** (`vite preview` of the production build, Playwright's Chromium, headless). Scores are
performance / accessibility / best practices / SEO.

| Page | Default run (no WebGL in headless) | With the real GPU (Iris Xe, 3D running) |
|---|---|---|
| Home, mobile | 100 / 100 / 100 / 100 (LCP 1.5 s, TBT 0, CLS 0) | 71 / 100 / 100 / 100 (LCP 1.5 s, TBT 2.5 s) |
| Home, desktop | 100 / 100 / 100 / 100 (LCP 0.4 s) | 72 / 100 / 100 / 100 (LCP 0.4 s, TBT 0.8 s) |
| Builder, mobile | 100 / 100 / 100 / 100 (LCP 1.5 s, CLS 0) | 70 / 100 / 100 / 100 (LCP 1.5 s, TBT 2.6 s) |
| Builder, desktop | 100 / 100 / 100 / 100 (LCP 0.4 s) | 72 / 100 / 100 / 100 (LCP 0.4 s, TBT 0.8 s) |

The default run is what Lighthouse and PageSpeed normally measure. With WebGL on, the 3D startup work (three.js
evaluation, model parsing, the first frames) counts as blocking time under Lighthouse's 4x CPU slowdown. What
was done about it, measured on the Iris Xe:
- Shaders are compiled with `compileAsync` for the exact variants used: half-float targets, with and without fog,
  and the post-processing materials. First composed frame: 1,454 ms → 116 ms (home), 458 ms → 80 ms (builder).
- Textures are uploaded one per task. Models are decoded in two Web Workers. The HDRI is awaited instead of
  building and discarding a placeholder environment.
- The 3D starts when the browser is idle after `load`, with yields between startup steps.
- Issue cards no longer fade in on first render, so the largest text isn't held back. With the GPU, builder
  mobile LCP went from 15.6 s to 1.5 s.

Before → after for the default run: the builder went 78 → 100 (mobile performance) and 94 → 100 (desktop), with
CLS 0.23 → 0. The home page's 94–96 a11y/BP scores went to 100: contrast of `--faint` raised, source maps on,
no console errors without WebGL, and part rows named by their visible text.

**Found by the new checks and fixed:**
- The production CSP blocked WebAssembly, so the meshopt model decoder failed and the 3D would not have started on
  Cloudflare at all. `'wasm-unsafe-eval'` was added. `e2e/headers.spec.ts` now runs pages with `public/_headers`
  applied.
- Picker rows collapsed on pointerdown (the ripple's `overflow: hidden`), so a pick could miss.
- An AM4 board was offered as "fits" for an LGA1851 CPU because of an unverified socket field (DECISIONS 31).

**Tests:** 188 unit (Vitest) + 32 end-to-end (Playwright, desktop + Pixel 7), zero console errors.

## 2026-12-17 (polish pass before deploy, Jarvis's list + the picker change)

- **3D error state.** The issue tint washed whole parts in pastel red and a big case glowed. Now it's an edge glow
  that follows each part's outline, plus a slight darkening toward red/amber; only a third blooms. The case and the
  board only get the thin edge, and a shared issue lights the small part (DDR4 kit, long card), not the board or
  case behind it. Checked on the errors screenshot (desktop + mobile): case solid white, card and PSU red.
- **Explode labels**: real layout with leader lines and dots, kept clear of the stage controls, short labels under
  640 px, hidden rather than overlapped. New `e2e/labels.spec.ts`: 9 camera angles + an error build on desktop and
  the Pixel 7, and 4 more window sizes on desktop. The label code does no layout reads while the PC is assembled
  (it was costing a style recalc per frame).
- **Prices.** Unpriced parts hidden by default behind "Show unpriced parts" (picker, fixes, /parts/). "$X + N
  unpriced" by the total. "Price coming soon" replaces "Check price" everywhere, including static part pages and the
  14-day stale script. `price_url` → "View at <store>", `in_stock: false` → "Out of stock" (SCHEMA.md, types,
  build-data defaults, check-data rejects tracking parameters).
- **Presets** rewritten with priced parts; `presetBuild()` re-prices them as prices age; Small form factor hidden
  (no priced cooler fits the Ridge). Wizard: priced, in-stock parts only in every slot. Lowest budgets that give a
  build today (priced parts only): gaming and editing $1,400, office $1,500 (cheapest priced CPU with graphics is AM5,
  and DDR5 kits start at $570).
- **`npm run price-report`**: priced / stale / unpriced / listing URL / out of stock per category, and which parts
  each starter build needs priced. Today: 90 of 285 priced (32 %), 7 stale, 188 unpriced; fans 0 of 15.
- **Picker (Joani's change of approach):** nothing hidden for not fitting. All parts listed, compatible first, with
  Fits / Fits, with a heads-up / Won't fit badges and a one-line reason ("AM4 board, your CPU is AM5"). Picking a
  misfit works; the 3D glows and the panel explains it with one-click fixes. "Show compatible only" is off by default.
- Tests: new `tests/presets.test.ts` (each preset today, a week and three weeks on, a part going out of stock, an
  unpriced fan pack), a $600–$6,000 wizard sweep per use case, `tests/prices.test.ts`. Rule tests start from a fixed
  build so preset changes can't move them. e2e: misfit pick + fix, unpriced switch, parts list, starter builds fully
  priced, old share link showing "+ 2 unpriced", label layout. Scenario generator now covers 15 error types.
- Fixed on the way: the mobile total bar squeezed its buttons once "+ N unpriced" appeared (now under the number);
  light-theme contrast of accent text (DECISIONS 45); the share round-trip e2e now closes the first 3D page before
  opening the second (it timed out under 4 parallel workers on software GL).

**Results:** 211 unit tests pass; 39 e2e pass (1 skipped by design: the window-size label test is desktop-only);
check-data OK; 44 screenshots, no console errors. Lighthouse (default run, scores perf / a11y / BP / SEO): home
100/100/100/100 mobile and desktop; builder 99/100/100/100 mobile (LCP 1.6 s), 100/100/100/100 desktop; /parts/,
a part page, /guides/, /about/ 100/100/100/100 desktop.

## 2026-12-17 (late): Vision's price pass merged

**Merge.** New `scripts/merge-vision.mjs <folder>` merges Vision's `data/*.json` into `research/holorig/data` by part
id: Vision's price fields (`price_usd`, `price_checked`, `price_source`, `price_url`, `in_stock`) and any spec Vision
changed win; fields only we have stay; new ids are added (none this time). Source: `~/Documents/holorig-data-2026-12-17/`
(identical to the zip). Vision changed **price fields only, in 48 parts** (cpu, cooler, ram, gpu, fan); case,
motherboard, psu and storage files are byte-identical to ours. No spec changes, no new parts.

Two fixes on the way in, so check-data passes without changing what Vision found:
- `price_source` "B&H Photo" is written as "B&H" (SCHEMA name); "Central Computers" added to the allowed stores.
- 26 `price_url`s are search or category pages, not a product listing (B&H `/c/buy/…` category pages, Newegg
  `/p/pl?d=…` searches, one B&H "fans for the HYTE Y60" list for a Lian Li fan). The price stays; the site doesn't
  show them as "View at <store>" (`listingUrl()` in prices.ts), and check-data lists them as a warning for the next
  pass. No `price_url` has a tracking or affiliate parameter (check-data rejects those).

Changed parts (price before → after; store and date; in_stock):
- cpu/amd-ryzen-5-9600x: in_stock true
- cpu/amd-ryzen-5-7600x: price null → 169; Newegg 2026-12-17; listing url; in_stock true
- cpu/amd-ryzen-5-8600g: price null → 229.99; Central Computers 2026-12-17; listing url; in_stock true
- cpu/amd-ryzen-5-5600x: in_stock true
- cpu/amd-ryzen-5-5500: price null → 99.99; Central Computers 2026-12-17; listing url; in_stock false
- cpu/intel-core-i5-14400f: price null → 159.99; Central Computers 2026-12-17; listing url; in_stock true
- cpu/intel-core-i3-14100f: price 104.97 → 99.99; Central Computers 2026-12-17; listing url; in_stock true
- cooler/noctua-nh-u12a: price null → 129.99; Central Computers 2026-12-17; listing url; in_stock true
- cooler/noctua-nh-u12s-redux: price null → 59.99; Central Computers 2026-10-12; listing url; in_stock true
- cooler/noctua-nh-l9a-am5: price null → 49.99; Central Computers 2026-12-17; listing url; in_stock true
- cooler/noctua-nh-l12s: price null → 74.99; Central Computers 2026-12-17; listing url; in_stock true
- ram/corsair-vengeance-rgb-ddr5-32gb-6000-cl30-cmh32gx5m2b6000c30: price 639.99 → 657.99; Newegg 2026-12-17; listing url; in_stock true
- ram/corsair-vengeance-rgb-ddr5-32gb-6000-cl30-expo-cmh32gx5m2b6000z30k: price 569.99 → 657.99; Best Buy 2026-12-14; listing url; in_stock null
- ram/corsair-vengeance-ddr5-32gb-6000-cl30-cmk32gx5m2b6000c30: in_stock true
- ram/corsair-vengeance-rgb-ddr5-64gb-6000-cl40-cmh64gx5m2d6000z40: price null → 1079.99; Newegg 2026-12-17; listing url; in_stock true
- ram/kingston-fury-beast-rgb-ddr5-32gb-6000-cl30-kf560c30bbeak2-32: Newegg 2026-12-15; in_stock true
- ram/teamgroup-t-force-delta-rgb-ddr5-16gb-6000-cl38-ff3d516g6000hc38adc01: price null → 279.99; Newegg 2026-12-17; listing url; in_stock true
- ram/teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-ff3d532g6000hc30dc01: Newegg 2026-12-17; listing url; in_stock true
- ram/teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl30-white-ff4d532g6000hc30dc01: price null → 569.99; Newegg 2026-12-17; listing url; in_stock false
- ram/teamgroup-t-force-delta-rgb-ddr5-32gb-6000-cl28-white-ff4d532g6000hc28adc01: Newegg 2026-12-17; listing url; in_stock true
- ram/teamgroup-t-force-delta-rgb-ddr5-32gb-6400-cl32-ff3d532g6400hc32adc01: Newegg 2026-12-17; listing url; in_stock true
- ram/teamgroup-t-force-delta-rgb-ddr5-32gb-7200-cl34-white-ff4d532g7200hc34adc01: Newegg 2026-12-17; listing url; in_stock true
- gpu/msi-geforce-rtx-5070-12g-ventus-2x-oc: listing url; in_stock false
- gpu/msi-geforce-rtx-5080-16g-gaming-trio-oc: listing url; in_stock false
- gpu/msi-geforce-rtx-5060-ti-16g-shadow-2x-oc-plus: price null → 849.99; B&H 2026-12-17; listing url; in_stock false
- gpu/msi-geforce-rtx-5050-8g-ventus-2x-oc: price null → 409.99; B&H 2026-12-17; listing url; in_stock false
- gpu/asus-tuf-gaming-geforce-rtx-5070-ti-16gb-oc: price null → 1579; B&H 2026-12-17; listing url; in_stock false
- gpu/asus-prime-geforce-rtx-5070-12gb-oc: price null → 949; B&H 2026-12-17; listing url; in_stock false
- gpu/asus-prime-geforce-rtx-5060-ti-16gb-oc: price null → 899.99; B&H 2026-12-17; listing url; in_stock false
- gpu/msi-geforce-rtx-5060-ti-8g-ventus-2x-oc-plus: price null → 489.99; Micro Center 2026-12-13; listing url; in_stock true
- gpu/msi-geforce-rtx-5060-8g-ventus-2x-oc: price 519.95 → 529.99; Micro Center 2026-12-12; listing url; in_stock true
- gpu/asus-prime-geforce-rtx-5080-16gb-oc: B&H 2026-12-17; listing url; in_stock false
- gpu/gigabyte-geforce-rtx-5060-ti-gaming-oc-16g: price 849.99 → 819.99; Best Buy 2026-12-10; listing url; in_stock null
- gpu/gigabyte-geforce-rtx-5060-windforce-oc-8g: price null → 499.99; Micro Center 2026-12-14; listing url; in_stock true
- gpu/pny-geforce-rtx-5080-argb-epic-x-oc-triple-fan: B&H 2026-12-17; listing url; in_stock true
- gpu/asus-tuf-gaming-radeon-rx-9070-xt-oc-edition: price null → 1199.99; B&H 2026-12-17; listing url; in_stock false
- gpu/sapphire-pulse-radeon-rx-9060-xt-16gb: in_stock true
- gpu/asrock-radeon-rx-9060-xt-challenger-16gb-oc: price null → 709.99; Micro Center 2026-12-17; listing url; in_stock true
- gpu/asrock-intel-arc-b580-challenger-12gb-oc: price 329.99 → 379.99; Micro Center 2026-12-15; listing url; in_stock true
- gpu/asrock-intel-arc-b570-challenger-10gb-oc: price 289.99 → 249.99; Central Computers 2026-12-17; listing url; in_stock true
- fan/arctic-p12-pro: price null → 9.99; Central Computers 2026-12-17; listing url; in_stock true
- fan/noctua-nf-a12x25-g2-pwm: price null → 34.99; Central Computers 2026-12-17; listing url; in_stock true
- fan/noctua-nf-p12-redux-1700-pwm: price null → 16.99; Central Computers 2026-12-17; listing url; in_stock true
- fan/noctua-nf-a14-pwm: price null → 24.95; Central Computers 2026-12-17; listing url; in_stock true
- fan/be-quiet-silent-wings-4-120mm-pwm: price null → 24.99; Central Computers 2026-12-17; listing url; in_stock true
- fan/be-quiet-pure-wings-3-120mm-pwm: price null → 11.9; Newegg 2026-12-17; listing url; in_stock true
- fan/lian-li-uni-fan-sl-inf-120: price null → 20.99; B&H 2026-12-17; listing url; in_stock false
- fan/corsair-icue-link-rx120-rgb: price null → 23.99; B&H 2026-12-17; listing url; in_stock true

**price-report, before → after** (today 2026-12-17; "priced" = current price ≤ 14 days old; Vision's "125 priced"
is our 120 current + 5 stale):

| Category | Priced before | Priced after | Stale before → after | Unpriced before → after | Out of stock after |
| --- | ---: | ---: | ---: | ---: | ---: |
| cpu | 14 | 19 | 1 → 0 | 20 → 16 | 1 |
| cooler | 7 | 10 | 2 → 3 | 21 → 17 | 0 |
| motherboard | 14 | 14 | 1 → 1 | 25 → 25 | 0 |
| ram | 10 | 15 | 2 → 0 | 18 → 15 | 1 |
| gpu | 13 | 22 | 0 → 0 | 27 → 18 | 9 |
| storage | 8 | 8 | 0 → 0 | 22 → 22 | 0 |
| psu | 16 | 16 | 1 → 1 | 13 → 13 | 0 |
| case | 8 | 8 | 0 → 0 | 27 → 27 | 0 |
| fan | 0 | 8 | 0 → 0 | 15 → 7 | 1 |
| **all (285)** | **90** | **120** | 7 → 5 | 188 → 160 | 12 |

**Starter builds re-picked** for value among priced, in-stock parts (all six offered again):

| Build | Total | Key parts |
| --- | ---: | --- |
| Budget | $1,402.84 | Ryzen 5 7600X, A620M, 16 GB DDR5-6000, Arc B580 12 GB (was AM4 / DDR4, $1,267.85) |
| 1080p | $2,195.84 | Ryzen 5 7600X, X870 Steel Legend, 32 GB DDR5, RX 9060 XT 16 GB, Pop Air |
| 1440p | $2,896.93 | Ryzen 7 7800X3D, X870 Steel Legend, 32 GB DDR5, RX 9070 XT 16 GB (the RTX 5070 is out of stock) |
| 4K | $3,961.93 | Ryzen 7 9800X3D, RTX 5090 FE ($2,000; every in-stock RTX 5080 costs more), 1200 W, Lancool 217 |
| Creator | $4,371.84 | Ryzen 9 9950X, **64 GB** DDR5 (now priced), RTX 5070 Ti 16 GB, 4 TB 990 Pro, Torrent |
| SFF (back) | $2,889.93 | Ryzen 7 9700X (65 W), Noctua NH-L9a-AM5 (37 mm), B650I Edge, RX 9070 XT, SF750, Fractal Ridge (16.3 L) |

**"Build for me" minimums** (lowest budget with a full, compatible, priced build; $10 steps):

| Use | Before | After |
| --- | ---: | ---: |
| Gaming 1080p | $1,280 | **$1,120** |
| Gaming 1440p / 4K, streaming | $1,400 | **$1,240** |
| Editing | $1,400 | **$1,360** |
| Office | $1,480 | **$1,060** |

The $600–$6,000 sweep ($100 steps) passes for every use case; the test now pins these minimums (rounded up to $100).
Two wizard bugs the new prices exposed, both fixed:
- Editing returned nothing at $1,800: a priced 64 GB DDR5 kit ($1,080) became the only RAM option on DDR5 platforms.
  RAM now steps down a size (64 → 32 GB) before a CPU/GPU pair is given up.
- Only the 12 best-scoring CPUs were tried per card, so at some budgets all 12 were DDR5 platforms that can't fit and
  the $189 Ryzen 7 5700X was never reached. CPUs whose cheapest possible full build is over budget are now skipped first.
- 16 GB of RAM is a last pass (not for editing), only when no 32 GB build fits; the result says so. At $1,500+
  every gaming build still has 32 GB (tested).

Tests: SFF is offered and really small (ITX, SFX, low-profile cooler, < 20 L); Budget is AM5/DDR5 under $1,500;
e2e scenarios regenerate from the new presets plus the old Budget build (keeps COOL-STOCK: 15 error types); the
"unpriced" picker test now searches an unpriced fan instead of assuming no fan has a price.
Screenshots: the first 1440p re-pick used the $110 A620 board, and the builder opened with "A620 boards: EXPO only on
some models" plus fix buttons; 1080p and 1440p moved to the X870 Steel Legend.

## 2026-12-17 (night): visual refinement pass

Designer feedback: "more tasteful animations, a little less heavy on the neon, higher quality renders". The goal was
a premium product-shot look, not gamer neon. Before/after shots are in `docs/screenshots/refine/` (`before-*` from
the last commit, `after-*` from this one: valid / exploded / errors × desktop / mobile × dark / light).

Less neon
- Bloom is now selective and much weaker: half strength (0.38), threshold 0.6, radius 0.28. Only real LEDs glow,
  and surfaces have no halos.
- RGB has a viewer toggle: Off / Subtle / Full. Subtle is the default, a single soft cool white. Full is the old
  rainbow, at a lower gain. The choice is remembered (localStorage `holorig.rgb`).
- The base is one thin, dim, antialiased ring with no pulse. The pool and the spinning dashed ring are gone.
- Errors get a thin, steady red line around the problem part (new `src/scene/outline.ts`). The blob glow is gone.
  Warnings get a thin amber rim from the material shader. Parts stay solid.
- UI: no blinking status dot, no glowing primary buttons (a neutral drop shadow instead), no skeleton shimmer, and
  no spinning brand mark. The row flash is a 0.4 s background fade.

Renders
- AgX tone mapping at exposure 1.45 (ACES and Neutral compared on close-up crops). The backdrop is a neutral
  charcoal radial gradient, with no navy and no fog.
- Studio lights: a warm key from high front-left with a soft PCF shadow, a dim cool fill, and two rims, plus the
  HDRI at 0.42 for reflections. The shadow map only re-renders while parts move (`requestShadow`).
- Materials: satin powder-coat case and PSU, brushed-metal CPU lid and cooler, matte storage and PCBs, and a
  tinted glass side panel with subtle reflections (it slides off when the panel opens).
- GTAO is tuned (radius 1.8, blend 0.75), with a soft contact shadow. The grid floor fades out by distance.
- HQ set (`src/scene/hq.ts`), loaded on desktops with a real GPU only: no coarse pointer, width ≥ 1024, texture size
  ≥ 8192, and not a software renderer; `?hq=0|1` overrides. It loads lazily and builds 512² procedural normal and
  roughness maps for the powder and brushed finishes, with a 4096 shadow map. Mobile and `?low=1` keep the current
  assets.

Animations
- Every curve is a cubic ease-out with no overshoot (easeOutBack is gone).
- Swap: the old part slides out along its install direction and shrinks (0.26 s). The new part settles in from
  3 units out (0.34 s), then one soft white rim highlight fades over 0.6 s.
- Explode: 1.1 s, staggered, and each part leaves along its install direction: the GPU, RAM and cooler come out of
  the side, and the PSU out of the back. The camera eases over 0.6 s. Auto-rotate is off.
- `prefers-reduced-motion`: explode and assemble cut straight to the end, swaps are instant, fans don't spin, and
  there is no intro (e2e test).

Mobile fix buttons
- Each fix shows the name (two lines at most), then a specs line (e.g. "DDR5 · 2x16 GB · 6000 MT/s · CL30"), then
  the price. When two fixes have the same specs line, the line also shows the words that set the names apart, e.g.
  "· Black" vs "· White". Before, three RAM fixes all read "TeamGroup T-Force Delta RGB DD…".

Performance (Iris Xe, real GPU, DPR 1.5, headless, auto-rotating, balanced power profile)
- Assembled build: 82–85 fps after, vs 57–67 before.
- Error build: ~62 fps after, vs ~62–64 before. The first version used three's OutlinePass for both red and
  amber; each pass re-renders the scene twice, and the error build fell to 53–57. Replacing it with the
  mask-and-edge pass recovered the loss.
- Exploded: 55–57 fps after, vs 52–54 before, so this is still under 60 (it was before too). The watchdog never
  had to step down quality during the runs.
- `?low=1`: 830 fps.

Critique, after vs before: it reads as a product shot now. The white case looks like painted steel on a dark
studio sweep, the GPU shroud and fans have real depth from the key light and AO, and nothing glows that isn't an
LED. The error view says where the problem is without turning the build into a red cloud. Still weaker than a real
product page: the glass panel is barely visible at rest, the procedural textures read only up close, and the
exploded view still misses 60 fps on the Iris Xe.

## 2026-12-17 (late night): Full RGB buffed; Subtle unchanged

Joani: Subtle stays exactly as in fd14bc9; Full should be the old version's colour and energy without its shine.
The interrupted attempt (new tone mapping, lighting, floor and Subtle changes) was reverted unpublished.

Why the old look felt alive: saturated rainbow strips, RGB on the GPU, fans and PSU, and colour on the floor.
Why it was too shiny: a wide bloom (threshold 0, radius 0.5) that hazed the white panels, plus three bright rings
and a spinning dashed ring flooding the floor.

What Full does now (every change is gated on Full, so Subtle and Off render as before):
- Strips at 0.85 (was 0.6), with deeper hues (`pow(hue, 1.7)`), so they stay saturated through AgX instead of
  going pastel or white.
- Bloom switches to a tight profile in Full (`Stage.setRgbFull`): strength 0.7, threshold 0.35, and only the two
  finest mip levels (factors 1 / 0.25 / 0 / 0 / 0, radius 0). It still only sees emitted light, so it glows on
  the LEDs and doesn't spread onto the case or the floor. Subtle and Off get fd14bc9's exact bloom back.
- A soft, dim rainbow pool on the floor under the PC (alpha 0.09, additive, never bloomed), turning with the
  strips. The thin ring is unchanged; there is no neon ring.
- The case's own floor halo is halved (0.12 → 0.06 × level), so it doesn't stack into a hotspot with the pool.
- `scripts/screenshots.mjs` takes `--rgb=off|subtle|full` and `--out=dir`.

Screenshots: `docs/screenshots/rgb-full/{old,subtle,full}-{valid,exploded}-{desktop,mobile}.jpg`. Full vs old:
the same colour, with clean white panels, a floor that keeps its grid, and no green flood when exploded. It is a
little less loud than the old one on purpose.
Tests: 214 unit, 41 e2e passed (1 skipped).

## 2026-12-17: exploded-label speed-up

The explode labels re-measured the five on-stage controls (getComputedStyle + getBoundingClientRect) every frame,
forcing a style and layout pass per frame while the exploded PC turned: about 6 fps on the Iris Xe. They are now
measured at most every 250 ms (and again after a resize), and the labels get their own compositor layer
(`will-change`), so moving them doesn't repaint their shadows. No visual change. Tests: 214 unit, 41 e2e passed.

## 2026-12-18 (Vision pass 3: final data pass)

Merged `~/Documents/holorig-vision-final.zip` (data/*.json + SCHEMA.md) with `scripts/merge-vision.mjs`, which now adds
new ids only when they pass check-data and logs the table below.

### 2026-12-18: merge-vision vision3/data

Before → after, research/holorig/data (priced = price on file, any age).

| Category | Parts | Priced | Priced but out of stock | New | Rejected |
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
| **total** | 285 → 358 | 125 → 252 | 12 → 33 | 73 | 3 |

After the merge (same day):
- check-data: `--json`, Adorama, `price_note` / `price_read_on`, `video_outputs` as text, `discontinued(_reason)`.
- build-data: `data/overlays/availability.json` → `discontinued` (43). gen-pages: `noindex` + `parts/unlisted.json`,
  which vite.config.ts keeps out of sitemap.xml.
- compat: unconfirmed display outputs = warning; 800-series BIOS mention = info; fixes skip out-of-stock/discontinued.
- Presets re-picked with scratch scripts that price a build and sweep one slot at a time for the fewest heads-ups;
  wizard swept every $100 from $600 to $6,000 per use case (REPORT.md, "Vision pass 3").
- Gigabyte's spec page (A620M S2H M.2 sizes) answered 403 to our fetcher; the "2580" size was left as Vision recorded it.

## 2026-12-18 (late): eBay listing prices
- Live test passed (token + Browse). MPN search alone found 0 for the Arc B570 ("B570 CL 10GO"): added a keyword fallback.
- Matcher built against real titles: first full run 211 shown / 84 %; eyeballing every accepted title found 11 wrong
  ones (accessories, sibling SKUs, generations); fixed, now 207 shown / 82 %, all 70 fixture titles pass.
- eBay's license PDF says listing data at most 6 h old → cache 6 h (brief said ~12 h); eBay content visually isolated.
- Fetching developer.ebay.com pages gets 403 for our fetcher; the 2018 license PDF was readable.
- Wrangler needs Node 22 (we have 20), so the function bundle was checked with esbuild (75 KB with the part index).

## 2026-12-26 (upgrade-v2)
- Swaps filmed frame by frame through the real picker; the board used to vanish under its parts, fixed.
- Pixel ratio 1.5 dropped the Iris Xe to 40 fps, so 1.25 is used (61 fps on the last run, 105 before).
- Phone test caught the parts list sliding over the step buttons on a scrolled page; fixed.
- New parts go into research/holorig/data first, then `npm run build-data`; a rebuild reproduces data/parts exactly.
- Rendering a small build showed a false "no mount for 280 mm" for the Corsair 2000D (its page gives no positions), so
  that case was removed.

## 2026-12-26: seo-v1
- Phone 3D: the wait was download, not drawing. Ten uncompressed .glb files (hosts don't gzip them) → one gzip pack, textures at most
  256 px, about a third of the triangles. Compared side by side at phone size, assembled and exploded: no visible difference.
- Desktop: 61 → 82-83 fps by computing GTAO at half resolution. Pixel ratio stays at 1.25 (smooth edges).
- Browser test for the head tags, sitemap, expiring prices and build links: `e2e/pages.spec.ts`.

## 2026-12-29: the night run (branch `overnight`)
- Four first-visitor reviews first (a beginner with $1,000, phones and accessibility, a PCPartPicker regular, someone from a search), then the work split
  by area, each in its own git worktree, merged one by one into `overnight`. Nothing went to `main` or the live site.
- Browser tests draw 3D on the processor. With six jobs side by side the load was about 100 on 16 cores and 90-second limits ran out on single clicks,
  so a timeout alone proves nothing: failing tests are run again alone, next to the original version.
- A merge once went to the preview with the home page's 3D stuck on its still picture (shader preparation tripped over a step that page doesn't have).
  Fixed the same hour; a browser test now opens the home page in full quality.
- The home page cards all showed the same white PC in the same light, cropped to a strip on phones. Now each has its own look and is shown whole.
- A failing browser test is one of three things here: a real bug, a test older than a deliberate change, or 3D on the processor. Each of the last seven was
  checked on a real graphics chip or alone before deciding which.
