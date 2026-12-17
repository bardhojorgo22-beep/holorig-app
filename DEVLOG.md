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
