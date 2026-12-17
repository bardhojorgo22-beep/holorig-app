# Status — 2026-12-17 (start of the overnight run)

## Done
- Data pipeline: TechFuelHQ CC BY 4.0 import + hand-verified additions → `data/parts/*.json` (148 parts, 9 categories); `npm run check-data` validates the schema and flags prices older than 30 days.
- Compatibility engine (`src/logic/compat.ts`): 17 checks with plain-English messages, severities, "fix it" suggestions that never add errors; power estimate; rough-guide balance hint. 63 Vitest tests pass.
- Presets (Budget, 1080p, 1440p, 4K, Workstation), all valid against real data.
- Share links (`#b=`), Reddit Markdown export, saved builds (localStorage), static price provider with dates + store search links.
- 3D: three.js stage (HDRI, bloom, grid floor), the Lens GLB parts driven by the build (GPU length, RAM sticks, air/AIO, case size class), swap pop, explode with stagger, labels, red/amber glow on problem parts, click-to-spec, `?low=1`.
- Pages: Home (turntable hero), Builder, About, Credits, Privacy. Basic SEO tags, favicon SVG, sitemap.xml + robots.txt generated at build time.
- Playwright screenshot script (`npm run screenshots`): no console errors.

## Half-done
- Favicon PNGs + og.png not yet generated (`node scripts/screenshots.mjs --og`).
- Not yet deployed; no wrangler.toml / DEPLOY.md yet.
- Parts data is small (8–30 per category); no AM4 / LGA1851 boards in depth, no SFX-case data, no SATA/slot-width/fan-mount data.

## Broken / missing vs. the overnight brief
- No GPU slot-width, PSU form factor ↔ case, SATA ports, RAM speed, cooler TDP, fan mounts, no-display (iGPU) checks yet.
- No wizard, compare, rename for saved builds, short share codes, part pages, guides, e2e tests, Lighthouse numbers.
- Models are uncompressed (6.8 MB).
