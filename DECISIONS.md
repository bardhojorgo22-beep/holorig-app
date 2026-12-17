# Decisions made without Joani (overnight run)

Each entry: what I decided and why. Change any of these freely.

1. **Hosting: Cloudflare Pages, static `dist/`.** Per Joani's instruction. Site URL defaults to `https://holorig.pages.dev`; override at build time with `SITE_URL=https://your-domain npm run build` once the real project name/domain is known.
2. **Multi-page static site** (real HTML per page) rather than a single-page app, so every page has its own title/description for Google.
3. **Vitest pinned to 3.2.x** because Vitest 5 needs Node ≥ 21 and this machine has Node 20.
4. **Prices without a dated retailer source stay `null`** and show "No price on file" / "Check price"; totals say how many parts are excluded.
5. **Problem glow skips the case shell** when another part shares the issue (a whole glowing case looked like a ghost and hid the actual culprit).
6. **The case side panel is hidden** (cut-away view, as in the AR Lens default) so the parts are visible.
