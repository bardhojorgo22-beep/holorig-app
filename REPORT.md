# HoloRig: master plan report (2026-12-17)

Everything in Jarvis's master plan is built, tested and pushed to `main` on
github.com/bardhojorgo22-beep/holorig-app. **Nothing is deployed.** The steps are at the bottom and take
about five minutes once Joani signs in to Cloudflare.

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
| 8 Quality | 190 unit + 32 end-to-end tests, Lighthouse 100s, 40 screenshots, zero console errors |

## Tests

- **Unit (Vitest): 190 passed.** At least one test per rule id, plus a guard that fails if any rule has none.
  Also fast-check wattage properties, prices, share links, wizard, data integrity, and page claims ("65 checks",
  "285 parts") kept in sync with the engine.
- **End-to-end (Playwright): 32 passed**, on desktop Chromium and a Pixel 7 profile. Every test fails on any
  console error.
  - Build from scratch through the pickers.
  - Each error type the real catalog can produce with one part swap (14 types; `npm run e2e-scenarios`): it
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
| Builder, mobile | **100 / 100 / 100 / 100** | 70 / 100 / 100 / 100 |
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

## Screenshots

`docs/screenshots/` has 40 shots:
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
- **Prices:** only 97 of 285 parts have a dated price, so the rest show "check price". The wizard skips unpriced
  parts where it can, and at some budgets that leads it to Intel DDR4 builds. More dated prices fix this.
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
