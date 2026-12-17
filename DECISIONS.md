# Decisions made without Joani (overnight run)

Each entry: what I decided and why. Change any of these freely.

1. **Hosting: Cloudflare Pages, static `dist/`.** Per Joani's instruction. Site URL defaults to `https://holorig.pages.dev`; override at build time with `SITE_URL=https://your-domain npm run build` once the real project name/domain is known.
2. **Multi-page static site** (real HTML per page) rather than a single-page app, so every page has its own title/description for Google.
3. **Vitest pinned to 3.2.x** because Vitest 5 needs Node ≥ 21 and this machine has Node 20.
4. **Prices without a dated retailer source stay `null`** and show "No price on file" / "Check price"; totals say how many parts are excluded.
5. **Problem glow skips the case shell** when another part shares the issue (a whole glowing case looked like a ghost and hid the actual culprit).
6. **The case side panel is hidden** (cut-away view, as in the AR Lens default) so the parts are visible.
7. **RAM speed:** above the *board's* listed max → warning; above only the *CPU's* official speed → info note
   ("turn on EXPO/XMP"). Nearly every DDR5-6000 kit exceeds AMD/Intel's official 5200–5600, so a warning there
   would fire on every good build and teach people to ignore warnings.
8. **SFX PSU in an ATX case** → info (needs a bracket, often included), not an error. ATX PSU in an SFX-only case → error.
9. **Radiator fans count against case fan positions** in the fan-mount check.
10. **GPU thickness** uses the case's stated max GPU slot width; when only the expansion-slot count is known, that count is the limit.

## Master plan (Jarvis, 2026-12-17)

11. **Seed data replaced by Vision's 285 parts** (`research/holorig/data/*.json`, SCHEMA.md). The old TechFuelHQ import,
    `data/source/` and `import-techfuel.mjs` are deleted. `npm run build-data` writes `data/parts/` from the research
    files plus small overlays; it never edits a value Vision recorded.
12. **Category `fans` renamed `fan`** (SCHEMA.md). Old share links that used `fans` still decode.
13. **NEW FIELDS are derived, not invented.** `scripts/build-data.mjs` derives them from fields Vision recorded
    (e.g. `pcie_8pin_needed` from `power_connectors`, `family` from the model name, `volume_l` from the case's outside
    dimensions). A derived field inherits "unverified" from its source field. Anything that can't be derived is `null`,
    and the checks then say "couldn't check" instead of guessing.
14. **Lane-sharing rules, M.2 SATA support and CUDIMM support live in `data/overlays/motherboard.json`**, transcribed
    from the boards' own lane-sharing notes (which came from maker manuals), so `research/` stays as Vision delivered it.
15. **Performance classes (1–4) live in `data/editorial/classes.json`**, kept apart from maker specs because they're
    our judgement, not a spec. They're used only for the "rough guide" pairing hint and to rank wizard picks. No FPS and
    no bottleneck percentage anywhere.
16. **65 rule ids, not 64.** The doc's tables list 65 ids, and all 65 are implemented and tested. `PSU-12VHPWR-OK`
    means "no error", so it has no code path. Three helper ids aren't in the doc: `MISSING`, `UNKNOWN` (data not on file)
    and `PAIRING` (rough guide).
17. **PSU-WATT-LOW only fires when PSU-WATT-GPU-REC doesn't**, so one weak PSU doesn't show two near-identical warnings.
18. **The unverified downgrade for PSU wattage only counts the CPU's figure when it decides the outcome.** Most AMD
    CPUs have no published PPT, so the CPU watts are an estimate (TDP × 1.35). If the graphics card plus the rest
    already exceed the PSU, it stays a hard error.
19. **PWR-GPU-PIGTAIL counts only the 8-pin plugs actually used.** It ignores the 16-pin adapter when the PSU has a
    native 16-pin cable.
20. **AM4 matrix columns also read the model number** (e.g. "Ryzen 5 3600" → 3000, "3400G" → 3000G), so the whole
    AMD table works even though the catalog only has Ryzen 5000 chips today.
21. **"Unconfirmed" badge only for compatibility-relevant fields** (`COMPAT_FIELDS` in `types.ts`). 190 of 285 parts
    have *some* unverified field, often trivia like a part number or a BIOS note, so badging all of them would make the
    badge meaningless. It now shows on 98 parts. The spec table still marks every unconfirmed row.
22. **Prices:** shown as "checked on <date> at <store>". Hidden ("Check price") when older than 14 days, when null, or
    when the store is Amazon or Walmart (only allowed from their official APIs, none connected). Static part pages
    carry the date, and a 1-line script hides a price once it goes stale, even if the site isn't rebuilt.
23. **"Report wrong spec" opens a pre-filled GitHub issue** on the public repo. There's no public e-mail address to
    use, and I won't publish Joani's personal one. Set `VITE_REPORT_EMAIL` at build time to switch it to a `mailto:`
    link (see BLOCKED.md).
24. **SFF mode** = case picker limited to ≤ 20 litres, smallest first, plus a "Your case: …" limits banner in the
    GPU / cooler / PSU / board pickers. 20 L covers the common ITX shoebox cases (NR200P is 20.1 L, so it sits just
    outside; "Show all" is one click).
25. **Wizard keeps returning the first build that fits the budget**, preferring the strongest graphics card. With
    only ~90 of 285 parts carrying a fresh price, it may pick an Intel DDR4 platform over AM5 because DDR5 kits are
    expensive. It counts parts without a price as "check price", never as free.
