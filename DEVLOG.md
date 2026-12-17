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
