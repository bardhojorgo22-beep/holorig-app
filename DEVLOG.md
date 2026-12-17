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
