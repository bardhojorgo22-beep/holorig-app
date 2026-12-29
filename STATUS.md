# Status

## Overnight (29 Dec 2026): **overnight run DONE**, on branch `overnight`, waiting for Joani before merging to main
Preview: https://overnight.holorig-app.pages.dev (not listed by search engines). `main`, the live site and the submission are untouched.
Decisions: DECISIONS.md up to 97. What the first visitors found: `docs/OVERNIGHT-REVIEW.md`. A second round of new visitors was skipped to save usage.

**Tests:** 1,147 unit tests pass. The full browser run on 5094a25 gave 200 passed, 6 failed, 4 skipped. Two came from the new cards (the order on /builds/, a demo shop without
the new card) and are fixed; two pass when run alone. Two still fail where 3D is drawn on the processor: "less motion asked for" (builds:73) and "phones: drawn at the
screen's own resolution" (three-d:79). On a real graphics chip both things worked earlier on 29 Dec.

**For Joani to decide:**
- Merge `overnight` into `main` (that puts it live).
- 4K: the only RTX 5090 price we can use ($6,999.99, Newegg, read 17 Dec) runs out after 31 Dec. From 1 January the builder's 4K button swaps to an RTX 5080 ($4,042.93)
  while /builds/4k/ still describes the 5090. Either read a new 5090 price or make the RTX 5080 the 4K card.

**Open:**
- Prices hide themselves 14 days after they were read: the starter totals run out by about 11 January without a new price check.
- Not confirmed on 29 Dec (shops refuse automated reading): RTX 5070/5080/5090 Founders Edition prices, Core Ultra 5 245KF at $129.99 (doubtful).
- Not read again: minimum BIOS versions, monitor plugs and fan counts of most parts. Albanian texts are only half reviewed.
- Not looked at after the builder rework: 320 px screens, landscape, tablets, 200% zoom, a real phone.
- `/builds/` scored 65 for speed on phones in Lighthouse. RAM and CPU sit slightly off their slots in 3D.
- `public/og.jpg` (the general share picture) still shows the old 4K card: the photo renderer crashes on this graphics chip.
- The laptop's battery sleep settings stay off because Joani asked for that.

**2026-12-27, later:** branch `easier-v1` (DECISIONS 80), waiting for Joani to try it. Not merged.

**2026-12-27:** `shops-v1` is merged into `main` with Joani's yes: the free site has the new look (`photo-mode` is included),
and the shop builder has its own addresses, which the free site doesn't mention (DECISIONS 79).
`earn-v1` is not going live as it is.

## upgrade-v2 (2026-12-26): **on a branch, waiting for Joani before merging to main**
- Install animations, one-tap repair, step-by-step build, introduction, phone pass, 365 parts, README. See REPORT.md.
- Preview: https://upgrade-v2.holorig-app.pages.dev
- Most prices were checked 12-18 Dec and are hidden after 14 days, so a new price pass is needed by 1 January.

## eBay listing prices (2026-12-18): **live in production** (verified on holorig-app.pages.dev)
- `/api/prices` Pages Function (Browse API, strict matcher, 6 h cache); "eBay: $X · as of HH:MM" box on the builder
  part card and part pages. 207 of 252 priced parts get a confident match. See REPORT.md "eBay prices".

## Vision pass 3 (2026-12-18): **done, pushed to main**
- 358 parts (73 new; 3 rejected by check-data), 249 priced on the site, 33 priced-but-out-of-stock (badge, never in
  presets/wizard/fixes), 43 discontinued (hidden, noindex, not in sitemap). Seven starter builds ($818 Budget on DDR4
  to $3,945 Creator, plus a new "Small & affordable"); wizard works from $900 (1080p) / $600 (office). See REPORT.md.

## Polish pass (2026-12-17 evening): **done, pushed to main (main auto-deploys)**
- 3D error state (problem part glows, all solid), non-overlapping explode labels, prices hidden until priced,
  priced-only starter builds and wizard, `price_url` / `in_stock`, `npm run price-report`, picker shows every part
  with Won't fit reasons. 211 unit + 39 e2e pass, 44 screenshots, Lighthouse 100s (builder mobile 99). See REPORT.md.
- Vision's price pass merged (2026-12-17 late): 120 of 285 priced, all six starter builds offered, lower wizard
  minimums. Still unpriced: most cases (27), boards (25), storage (22). `npm run price-report` lists the gaps;
  next delivery: `node scripts/merge-vision.mjs <folder>` then `npm run build-data`.

## Master plan run (2026-12-17): **complete, not deployed**
Read **REPORT.md** first.
- Phases 0–3: done (data, 65-rule engine, tests).
- Phase 4: dated prices, hidden after 14 days, Check price, eBay stub + mock Pages Function.
- Phase 5: wizard, compare, saved builds, share links, SFF mode, Wi-Fi need, Report wrong spec, glossary.
- Phase 6: data-driven 3D variants, swap lift/drop, camera ease, explode labels, selective bloom, SMAA, GTAO,
  contact shadow; 186 / 96 fps on Iris Xe (1× / 2× screens); 2.2 MB of assets.
- Phase 7: all pages, 6 guides, 285 part pages, sitemap, light theme.
- Phase 8: 190 unit + 32 e2e tests; Lighthouse 100/100/100/100 on home and builder (mobile + desktop);
  40 screenshots in docs/screenshots/; zero console errors.
- Waiting on Joani: Cloudflare deploy and the other items in BLOCKED.md.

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
