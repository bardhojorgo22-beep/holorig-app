# Status

## Master plan run (2026-12-17), in progress
- Phase 0: done (previous work committed; Cloudflare Pages config + DEPLOY.md exist).
- Phase 1: Vision's research imported to `research/` (raw worker notes git-ignored).
- Phase 2: **done.** 285 parts from Vision's data, schema types, NEW FIELDS, overlays, `npm run build-data`, and a new
  `npm run check-data` that validates SCHEMA.md (enums, duplicates, dimension sanity, PCPartPicker ban, stale prices).
- Phase 3: **done.** All 65 rule ids in `src/logic/compat.ts` with why / how-to-fix, the unverified downgrade,
  clearance margins in mm, the doc's PSU formula with breakdown, and M.2 slot assignment with lane-sharing notes.
  183 tests (one or more per rule, plus a guard that fails if a rule has none), and fast-check wattage properties.
- Phases 4–8: in progress (see below).

---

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

## Overnight progress (stopped early: usage limit reached)
Done since the start of the run:
- Phase 1: Cloudflare Pages config (wrangler.toml, public/_headers, DEPLOY.md); dev and preview builds have no console errors or warnings.
- Phase 2: research merge pipeline; the catalog grew from 148 to about 300 parts (CPUs incl. AM4, 40 coolers, 38 boards across AM5/AM4/LGA1700/LGA1851, 40 GPUs, 30 SSDs, 31 PSUs incl. SFX, 35 cases). Specs come from maker pages; uncertain values are flagged `unverified`. check-data has sanity ranges and a gap report.
- Phase 3: new rules (RAM speed, SATA ports, lane sharing, GPU thickness in slots or mm, cooler TDP, radiator top/front/side/bottom, PSU form factor, 8-pin counts, fan mounts, no display); 160+ tests including fast-check properties.
- Phase 4 (part): models meshopt + WebP (6.8 MB → 1.7 MB), HDRI 512 px, MP3 sounds; total 3D payload about 2.1 MB.
- Phase 5 (part): short share codes (#s=…, old #b= links still open); "Build for me" logic in src/logic/wizard.ts.

Left to do:
- **Wizard:** returns null for gaming-1440 @ $1500. Two tests are skipped in tests/wizard.test.ts. Likely too few *priced* parts in some slots (most new parts have no retailer price). The wizard UI isn't built yet.
- RAM and fans research: the agent may still be writing data/source/research/ram.json and fans.json. Run `npm run import-data` and then `npm run check-data`.
- Phase 4: GPU slot/fan variants, radiator placement in 3D, swap lift-out animation, SMAA/SSAO, LOD.
- Phase 5: compare view, rename saved builds, the price stub in Cloudflare Pages Functions.
- Phase 6: part pages, six guides, OG image (`node scripts/screenshots.mjs --og`), favicon PNGs.
- Phase 7: Playwright e2e, Lighthouse, final screenshots, REPORT.md.
- Prices: most new parts have none because retailers blocked automated access (see the agent notes in data/source/research/CONFLICTS.txt and the per-part `unverified_fields`).
