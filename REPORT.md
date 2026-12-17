# HoloRig: master plan report (2026-12-17)

Everything in Jarvis's master plan is built, tested and pushed to `main` on
github.com/bardhojorgo22-beep/holorig-app. **Pushing to `main` now deploys the live site** (Joani set up the
Cloudflare Git integration), so every push must pass `npm test`, `npm run e2e` and `npm run screenshots` first.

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
5. Amazon Associates. Then link `/affiliate/` from the footer and Privacy page.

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
