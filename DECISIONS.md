# Decisions made without Joani (overnight run)

Each entry: what I decided and why. Change any of these freely.

1. **Hosting: Cloudflare Pages, static `dist/`.** Per Joani's instruction. Site URL defaults to `https://holorig-app.pages.dev`; override at build time with `SITE_URL=https://your-domain npm run build` once the real project name/domain is known.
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
26. **Bloom only on emitted light (selective bloom).** A half-resolution pass renders every surface as its emissive
    light only (ARGB strips, fan rings, the stand, issue tints at 12 %), blurs it with threshold 0 and adds it on top.
    The old threshold bloom made a white case glow because lit white panels exceed 1.0 in HDR. Nothing is see-through.
27. **Post chain: GTAO (subtle, blend 0.55) → bloom mix → OutputPass → SMAA**, no MSAA. Plus a soft radial contact
    shadow under the PC on top of the key-light shadow map. Home hero skips GTAO (small canvas, first impression speed).
28. **No mesh LOD.** The scene is 81k triangles / 72 meshes; frame time is fill-bound (fps scales with pixel count),
    so quality steps by resolution instead: render pixel ratio capped at 1.5 with SMAA, a watchdog that turns off AO
    then drops to pixel ratio 1 below 55 fps, and `?low=1` (no post, no shadows). `?q=high` pins quality for tests.
29. **Swaps:** the old part lifts out and shrinks away (0.24 s), the new one drops in under gravity and squashes on
    landing with a short cyan flash. Opening a part card eases the camera toward that part; closing eases back;
    dragging cancels the ease.
30. **Data-driven 3D variants added:** GPU 1–3 fans (unused openings capped with solid shroud plates), card thickness
    from slots, RAM height off the board from `height_mm`, RAM lighting only on RGB kits, AIO radiator drawn where the
    compatibility engine mounted it (top, or front; side/bottom mounts are drawn at the front). The board now sits
    the same 0.75 cm under the lid in every case size, and a top radiator is fitted under the actual lid, so small-
    form-factor builds stay inside the case.
31. **A board's socket counts as confirmed when its chipset settles it.** Every desktop chipset exists for one socket
    (B550 = AM4 only), so an "unverified" socket on a board whose chipset implies the same socket no longer softens
    CPU-SOCKET to a warning or shows the Unconfirmed badge. The data file is unchanged. Found by the e2e test: the
    picker's "Only parts that fit" offered an AM4 board for an LGA1851 CPU. A unit test checks every board's chipset
    against its socket.
32. **e2e runs the builder with `?low=1`** (software GL in CI-like runs would starve the UI thread); one spec runs full
    quality to cover the 3D path. Error-type coverage is generated: `npm run e2e-scenarios` finds, for every error
    the real catalog can produce with one part swap, a build that triggers it (14 types). The other rule ids need
    multi-part setups and are covered by the unit suite (≥1 test per rule id).
33. **CSP allows `'wasm-unsafe-eval'`** (WebAssembly only, not JS `eval`): the meshopt model decoder needs it.
    Without it the 3D never starts on the live site. Source maps are published (the repo is public).
34. **3D starts when the browser is idle after load**, not right away: the part list, checks and prices paint
    first. Lighthouse is reported both ways in DEVLOG (default headless = no WebGL; and with the real GPU).
35. **Light theme** follows the system setting, with a sun/moon toggle in the header (saved per browser). An inline
    script in every page head sets it before first paint. The 3D stage and the home hero stay a dark studio in
    both themes (ARGB lighting reads on dark; configurators commonly do this). Colors are tokens:
    `rgb(var(--ink) / a)` for overlays, plus semantic text tokens. Light text tokens are ≥ 4.5:1 on light panels.
36. **Screenshots live in docs/screenshots/** (40 JPEGs, 4.9 MB): every page on desktop in dark and light, and
    home, part page, guide and builder on mobile in both themes. Builder shots cover valid, errors, exploded,
    picker, wizard and compare. `npm run screenshots` regenerates them and fails on any console error.
37. **3D error state: only the problem part glows, everything stays solid.** The issue tint is now an edge glow that
    follows the part's silhouette (fresnel) plus a slight darkening toward red/amber, never a lightening wash, and
    only a third of it reaches the bloom. The case and the board are big shells: they only ever get the thin edge
    glow, and when a smaller part shares an issue (DDR4 kit on a DDR5 board, card too long for the case) only the
    smaller part glows. No material changes opacity; nothing turns see-through.
38. **Explode labels are laid out, not nudged.** Each label tries spots around its part (above, below, the sides, then
    further out; last frame's spot first so labels don't hop while the PC turns) and takes the first one that is
    inside the stage, clear of every placed label and clear of the stage controls (status pill, buttons, part card).
    Labels away from their part get a leader line to a dot on it. Stages under 640 px wide use short labels
    (category only). A label with no free spot is hidden rather than drawn over another. `e2e/labels.spec.ts`
    checks 9 camera angles and 4 window sizes on desktop, and the Pixel 7 on mobile.
39. **Unpriced parts are hidden by default** (no price, a price older than 14 days, or an Amazon/Walmart price we may
    not show): in the picker, the one-click fix suggestions and the /parts/ list, behind "Show unpriced parts" (off;
    remembered for the visit only). Part pages for unpriced parts stay (search engines, links) and say "Price coming
    soon"; the stale-price script on static pages does the same after 14 days. "Check price" is gone everywhere.
40. **Starter builds and "Build for me" use priced, in-stock parts only.** Presets were rewritten with parts that are
    priced on 2026-12-17 (Budget moved to a Ryzen 5 5600X + DDR4 + Arc B580 because DDR5 kits cost $570+; the Creator
    build is 32 GB). When a preset part later loses its price, `presetBuild()` swaps in the most similar priced part
    that keeps the build error-free (`src/logic/priced.ts`); optional fan packs with no priced alternative are dropped.
    A preset that can't be made complete, error-free and fully priced isn't offered: today that's **Small form
    factor** (no priced low-profile cooler fits the Fractal Ridge); `npm run price-report` lists the parts to price.
    Budget keeps one heads-up (Ryzen 5000 on B550 may need a BIOS update), which no priced swap can remove.
41. **"$X + N unpriced"** next to the total wherever a build can hold an unpriced part (old share links, the switch
    on): the builder, compare, the Reddit export and the home cards. Unpriced rows say "Price coming soon".
42. **price_url and in_stock** (nullable, in SCHEMA.md and the types): price_url becomes the "View at <store>" button
    (first, highlighted), followed by plain searches at the other stores. check-data rejects tracking/affiliate
    parameters in it. `in_stock: false` keeps the price but shows "Out of stock" and keeps the part out of starter
    builds and the wizard. null means not recorded and is treated as in stock.
43. **The picker never hides a part for not fitting** (Joani, via Jarvis): every part in the category is listed,
    compatible first, then heads-ups, then parts that won't fit. Each row has a green "Fits", amber "Fits, with a
    heads-up" or red "Won't fit" badge plus a one-line reason (the issue's first sentence, which names the parts).
    Picking a part that won't fit is allowed: it goes into the build, glows in 3D, and the compatibility panel
    explains it with one-click priced fixes. "Show compatible only" exists but is off. Search covers all parts.
    Unpriced parts are the exception (missing data, not compatibility) and stay behind their own switch.
44. **Rule tests and e2e scenarios no longer depend on the presets.** The rule tests start from a fixed build
    (`RULES_BASE`, the old 1440p starter), and the e2e scenario generator also starts from the old 1440p and 4K
    builds, so re-pricing a preset never changes what a rule test checks (15 error types covered, was 14).
    `e2e/share-v1.json` is frozen: an old link must keep opening exactly the build it named.
45. **Light theme: accent-coloured text uses the dark text tokens.** Teal #14b8a6 on white is 2.3:1. Prose links, the
    home page's eyebrow and "Open in builder" links, and the builder's "+ Choose" now use `--link` / `--accent-text`
    in the light theme (dark theme unchanged). Lighthouse runs in the light theme by default, which is how this
    showed up (home and /parts/ accessibility 95 → 100).
46. **Vision's data is merged, never copied over ours** (`scripts/merge-vision.mjs`): by id, Vision's price fields and
    changed specs win, our extra fields stay, new ids must pass check-data. Store names are normalised to SCHEMA's
    ("B&H Photo" → "B&H").
47. **A search or category page is not a listing.** Such a `price_url` keeps its price but gets no "View at <store>"
    button (the page wouldn't show that product at that price); check-data warns so Vision can replace them.
48. **Budget is AM5 / DDR5 now** ($1,403 with the Ryzen 5 7600X, A620 and a 16 GB DDR5 kit). It is $135 more than the
    AM4 build but has a socket with upgrades ahead and no BIOS heads-up. It keeps the A620 board, with an
    accurate info note (EXPO only on some A620 boards, so the kit may run at 5200 MT/s). The next AM5 board up costs
    $133 more. 1080p and 1440p use the X870 Steel Legend so the starter shown first has no caveats.
49. **4K uses the RTX 5090 Founders Edition**: at $1,999.99 it costs less than every RTX 5080 in stock today.
50. **The wizard trades RAM size before giving up**, and only to 16 GB when no 32 GB build fits (editing never below
    32 GB). A lower first working budget beats "nothing fits", and the note says what we gave up.
51. **AgX tone mapping, exposure 1.45.** ACES crushed the white case's shading and shifted the GPU's reds; Neutral looked flat.
52. **Swaps slide and scale; they never fade.** Turning `transparent` on mid-swap switches three.js to another
    shader program, so the swap would stall on a compile the first time.
53. **Errors get an outline; warnings get a rim.** Each extra outline pass cost frames on the Iris Xe. Errors get
    the custom mask-and-edge line (`outline.ts`, a few draw calls). Warnings, which are less urgent, use the
    material's thin amber rim, which costs nothing.
54. **The HQ textures are procedural (generated at load), not downloaded.** That adds no bytes and no licensing
    questions, and they only load on desktops with a real GPU.
55. **RGB defaults to Subtle (one soft colour).** Full rainbow is one click away and is remembered.
56. **Motherboard `video_outputs` is Vision's text** (e.g. "1x HDMI 2.1, 2x USB4 Type-C", or "none"), not a list. With
    no graphics card and a CPU with graphics, "none" warns "Board has no display outputs"; null (53 of 54 boards today)
    warns "Display outputs unconfirmed", never an error. It is not in `COMPAT_FIELDS`, so a board doesn't get the
    "Unconfirmed" badge for it: the check only matters for builds without a card, and it says so itself.
57. **Out of stock and discontinued parts** (Joani, via Jarvis, 2026-12-18): out-of-stock parts stay in the picker with
    the "Out of stock" badge but are never used by presets, Build for me or one-click fixes (`suggestFixes` now skips
    them whatever "Show unpriced parts" says). Unpriced parts that no allowed shop sells new any more, or that only
    marketplace sellers offer, get `discontinued: true` from a hand-reviewed list (`data/overlays/availability.json`,
    43 parts, from the reasons in Vision's PRICES.md). They stay hidden like every unpriced part, say "No longer sold" /
    "Marketplace only" where they do show, and their part pages get `noindex` and leave `sitemap.xml`. Notes that only
    say "sold out", "page wouldn't load" or "search budget ran out" are not on the list: those parts are still sold.
58. **800-series boards: a BIOS mention is a note, not a warning.** Vision pass 3 filled in each board's CPU-list BIOS
    ("Ryzen 9000 from BIOS 7E59v2A0"), which named the launch BIOS for every AM5 CPU and turned every X870/B850 build
    amber. On X870E/X870/B850/B840 a mention is now an info note ("Check the BIOS version for this CPU"); the
    600-series warning for Ryzen 8000/9000 is unchanged.
59. **Build for me fills a build in steps, so it ignores "this CPU has no cooler" until the cooler step**, prefers
    boards whose M.2 slot takes ordinary 2280 drives (the Gigabyte A620M S2H lists only 2580), keeps the CPU at most one
    class below the card in games (tried first; unbalanced pairs only when nothing else fits), and skips any CPU a
    board maker's CPU list says needs "the latest beta BIOS" (today: Ryzen 5 5500F, 7500, 7700X3D).
60. **Budget uses a Ryzen 5 5600X, not the $90 5500F** ($818 instead of $730). MSI's B550 CPU lists say the 5500F needs
    the newest beta BIOS, and the cheap B550 boards have no BIOS Flashback: a first build that may not start. The 5600X
    has been supported since 2020. Budget keeps one heads-up (Ryzen 5000 on B550, unavoidable on AM4).
61. **Budget presets may use DDR4** (Joani). A DDR4 preset shows "DDR4 saves ~$X right now", computed from the data
    (`ddr4Saving`): the cheapest in-stock DDR5 kit of the same size and stick count minus the preset's kit, rounded
    to $10. Only Budget is DDR4 today; 1080p is DDR5 on a Core Ultra 5 225F because that build has no heads-up at all.
62. **A seventh starter build, "Small & affordable"**: the same Fractal Ridge as Small form factor, with a Ryzen 5
    7600X, an RTX 5060 and 16 GB. It uses the 37 mm Noctua NH-L9a, not Intel's boxed cooler: our data has no height
    for the Laminar RM2, so a Core Ultra build in the Ridge's 70 mm couldn't be confirmed to fit. Home cards are 4 per row.
63. **Performance classes for Vision's new CPUs and GPUs** (`data/editorial/classes.json`), each the same class as its
    nearest existing sibling (14400 = 14400F, 245KF = 245K…); "GeForce RTX 5060 Ti 16GB/8GB" chip names map to the
    5060 Ti. A part without a class is invisible to Build for me; a test now fails if any buyable CPU or card lacks one.
64. **eBay (Job 2) stops at the live test until the keys exist.** No `.env` and no `EBAY_*` variables on this machine,
    so the token + Browse search couldn't run. The brief makes the Pages Function conditional on that test working,
    and production Browse access may need extra approval, so the function, matcher, cache and UI wait for a passing
    `npm run ebay-live-test` instead of being built against an API we can't yet call. The script and Joani's steps
    (BLOCKED.md 4) are ready; the site keeps the mock endpoint and shows no live prices.
65. **eBay prices: a wrong price is worse than none.** The matcher (`functions/_lib/ebay-match.js`) accepts a listing
    only if its title has the brand, every model word (chip, line, Ti/XT/X3D, board suffix), no variant word our model
    lacks (Ti, Super, X3D, Plus, WiFi, RGB, RS, SE, XL, Flow, "Gaming X"…), matching sizes (VRAM, kit layout, CL,
    capacity, watts, radiator), no other CPU/GPU code, and no used/parts/bundle/lot/tray/laptop/PC/accessory words.
    Also: condition 1000 (New) only, Buy It Now, located in the US, known shipping (total = item + cheapest shipping),
    seller with ≥ 20 feedback at ≥ 97 %, and a total within 50–200 % of our retailer price. The first full run
    showed 11 false matches (a heatsink *cover*, a 240 mm AIO for our 360 mm, B860M for B860, "Pop 2 Vision" for
    "Pop Air", "Gaming X Trio" for "Gaming Trio"…); each is now a test case. Lookup: MPN first, then brand + model
    words + key spec, in the part's eBay category: at most 2 calls per part.
66. **eBay API License Agreement** (read from eBay's own PDF, `developer.ebay.com/cms/files/api_license_2018-10-26.pdf`,
    dated June 13, 2018; the live license page and the Browse docs refuse automated fetches, so Joani should skim the
    current version once). What it asks and what we do:
    - s. 2.b(c) "Displayed item listing information may not be more than six (6) hours older than information displayed
      on the eBay Site": the cache is **6 hours, not the 12 the brief suggested**, and the box says "as of HH:MM".
    - s. 2.b(b)(2) "all eBay Content in a Public Display must be visually isolated from third-party listings or other
      non-eBay information": the eBay price sits in its own dashed box labelled "Marketplace listing", apart from the
      retailer price, and is never added into totals.
    - s. 2.b(d) / 9.6: no derived statistics (average prices, price history) and no "suggesting prices": we show one
      listing's price and store nothing beyond the 6-hour cache.
    - No eBay User IDs collected or stored: seller feedback is read to filter, never kept or shown.
    - Logos are optional (s. 3.4 licenses them, nothing requires them); the box says "Data from eBay" in words.
    - Links are the plain item page (`https://www.ebay.com/itm/<id>`): no tracking parameters, no affiliate tags (the
      Partner Network declined Albania).
67. **Where the eBay box shows:** the builder's part card and the static part pages, i.e. one part someone is looking at,
    after the page has painted. Not in the build list or picker rows (that would look up every part in view). Local
    previews never call it (no Pages Functions there); `localStorage["holorig-ebay"]="1"` forces it on for tests.
68. **No affiliate income anywhere** (eBay Partner Network declined: Albania not supported; 2026-12-18). The unlisted
    `/affiliate/` draft ("As an Amazon Associate, HoloRig earns from qualifying purchases…") was reachable by URL and
    claimed commissions we don't earn, so it is **deleted**, and `/affiliate` 301-redirects to the about page's new
    "Links and money" section (`public/_redirects`): HoloRig earns nothing from links, every link is plain. The privacy
    page says the same. Redirect, not a rewritten page: one honest paragraph doesn't need its own URL, and the draft
    is in git history if a program ever approves.
69. **"Small & affordable" is now actually affordable: $1,067.77** (was $1,851.96). A 34.5-litre Micro-ATX case
    (Cooler Master Q300L V3) instead of Mini-ITX + SFX: Core Ultra 5 225F, Hyper 212 Black, Gigabyte B860M D3HP,
    16 GB DDR5-6000, Arc B570 10 GB, Kingston NV3 1 TB, ASRock PRO-650G. Error- and warning-free (only the Windows TPM
    note). Why not the parts the brief suggested, with prices of 2026-12-18: the same build with an Arc B580 is
    $1,197.77 (over the $1,150 cap); 32 GB of DDR5 costs $490; the Lian Li A3-mATX and Montech Air 100 are out of
    stock and the Jonsbo D31 is discontinued; an i5-14400F + 32 GB DDR4 + B580 build fits ($1,127.77) but opens with
    two LGA1700 BIOS warnings (the 0x12B stability microcode). **The old $1,852 Mini-ITX build is dropped**: the
    "Small form factor" preset already covers Mini-ITX (Ridge, SFX), and a second ITX build under a cheap-sounding
    name was the problem. The id stays `sff-value` so old share links open the new build. A test now checks that any
    preset whose name or blurb says budget / affordable / cheap / value is under $1,150 and among the 3 cheapest.
70. **Part panel: a drawer over the right sidebar, a bottom sheet on phones** (Joani, 2026-12-18). It no longer floats
    over the 3D view. Order: header (category, name, one-line summary), price block (big price, "Checked … at Store",
    one "View at Store" button, then one eBay line "Also on eBay: $X (new, incl. shipping) · as of HH:MM →"), other
    stores, "In this build" (this part's issues and fit bars, the PSU's load bar), then "Show all specs" collapsed.
    One eBay link only: the plain eBay store search disappears once a listing shows (also on part pages). Back, ✕ and
    Esc close it; on phones opening it no longer scrolls the page, so the 3D view stays above the sheet (≤ 48 % of
    the screen). "Unconfirmed" is now "Some specs unverified" with a tooltip; the total says "Prices from
    retailers, checked Dec 17+. eBay shown separately." instead of "Not live prices".
71. **"Build for me" when prices have expired (2026-12-26):** if no build can be made from current prices, it picks with
    the last known shop prices (at most 90 days old), says how old they are, and shows no amounts for them and no
    total. eBay offers appear per part in their own box and are never used to pick parts or saved: eBay's API licence
    doesn't allow mixing its content with other shops' (see 66). A builder total with no current price at all reads
    "No total" instead of "$0". To try a later day: `/builder/?today=2027-01-10` (later dates only, so it can hide
    prices but never bring one back).
72. **Calmer, safer builder (2026-12-26):**
    - "Build for me" never picks a board that may need a BIOS update and has no (or no confirmed) Flashback. That raises
      the lowest budget for office from $600 to $800 and for streaming from $1,100 to $1,200. At the lowest 1080p
      budgets it uses the boxed cooler, 16 GB and a 500 GB drive (from about $840) and says so.
    - A fix never swaps an SSD for a hard drive. Power supply warnings (not only errors) get a one-tap swap with Undo.
    - Speed words come from Tom's Hardware's published tests (GPU table updated 2026-11-19, CPU 2026-11-20, read
      2026-12-26): `data/editorial/speed.json` holds the group each chip falls in, not their numbers. GPU: the highest
      resolution with 60+ fps on average at ultra, no ray tracing. CPU: 1080p gaming score. 20 CPUs weren't in that
      table and show nothing. Intel F/KF chips use the same chip with graphics, and say so.
    - ASRock PRO-650G: ASRock's spec tab lists one 6+2-pin PCIe connector, as we had it.
    - NZXT C1200 Gold: $199.99 on NZXT's own US site on 2026-12-26 (was $119.99 at Newegg on 17 Dec). The page has only
      a "Where to Buy" button, so stock is unknown.
73. **Starter parts and the Budget board (2026-12-26):**
    - Budget now uses the ASUS PRIME B550M-K WIFI. ASUS's CPU list supports the Ryzen 5 5600X from BIOS 0305, and its
      BIOS page marks 0305 (2026-05-08) as "First Release", so no update is ever needed. New field `first_bios_cpus`
      holds the CPUs we found on that list; the BIOS warning is skipped only for those (the plain 5600 isn't on it).
    - Vision's research reported the Kingston NV3 1TB, Ryzen 7 9700X, ROG B850-I and Fractal Ridge as out of stock. We
      couldn't confirm that, so their catalog stock is unchanged, but the starter builds no longer use them.
      NV3 -> SanDisk Optimus 5100 1TB. Small form factor -> Core Ultra 5 225F with its boxed cooler, ROG B860-I,
      Fractal Terra and RTX 5070 Founders Edition (the RX 9070 XT leaves only 2 mm in the Terra).
    - Research prices not used: Newegg, B&H, Central Computers, Micro Center, Best Buy and Adorama refused our page
      reader on 2026-12-26. Two maker stores differ from the shop prices: Samsung 990 PRO 2TB $639.99 (B&H $379.74 on
      18 Dec), Hyper 212 Black $26.99 (Central Computers $19.99 on 18 Dec). The 18 Dec shop prices were kept.
74. **Photo mode (2026-12-26):** a Photo button renders the PC on screen with real light transport (path tracing).
    - `src/scene/photo.ts` copies the live meshes into a studio scene and bakes in what our shader patches do (theme
      colour, RGB). The live view is never changed. Library: three-gpu-pathtracer 0.0.31 (MIT), which needs WebGPU.
      Without WebGPU, or with only a software renderer, the button isn't shown.
    - 64 samples, then `clean.ts`: our own edge-aware filter (wavelet, guided by the surface colour and direction the
      tracer provides). Intel's denoiser was not used: it needs an extra model file.
    - Triangles whose glow texture is black are split off, because each one counted as a lamp. In a test at 16 samples,
      turning those glow textures off cut the grain on the back panel by about a quarter (44.8 to 34.0).
    - Its code (about 1.1 MB, not compressed) downloads only on the first press. The ordinary 3D download grew by about
      1 %. `vite.config.ts` claims the shared three.js code first; `e2e/photo.spec.ts` fails if photo code leaks in.
    - Time on this laptop's Intel Iris Xe: about 35 s at 1225x1045, about 20 s at phone size (emulated on the laptop,
      not a real phone).
    - `npm run photos` makes the share picture and the starter-build pictures with it.
75. **Studio look in the live 3D view (2026-12-26):** the floor grid is gone; the floor mirrors the PC, sharper where it
    touches and softer further out, and the backdrop and light follow photo mode.
    - The mirror is a second camera under the floor at half resolution. Not in Low graphics; the frame-rate watchdog
      drops it at its last step. Phone-size views also get 4 samples per pixel (clean light strips and edges).
    - Tried and dropped: shadows from the lamp inside the case (barely visible, about 4 fps) and 4 samples per pixel on
      desktop (72 -> 44 fps on this laptop's Iris Xe).
76. **Full resolution (2026-12-26):** Joani's phone showed blocky 3D. Four causes, all fixed:
    - The 3D was drawn at 1.5 pixels per CSS pixel. Now a still picture uses every pixel the screen has (at least 2 per
      CSS pixel, up to about 4K in all): 585x658 -> 1170x1317 on a 390 px wide 3x phone, 1225x1045 -> 1960x1672 on a
      1440x900 desktop. While something moves, big views drop to about 1.6 million pixels.
    - The bloom pass's output includes its low-resolution input, so every light was drawn twice, once in coarse steps.
      Only the blurred part is added now; `uLitBoost` keeps the lights as bright as before.
    - Phones kept the light models (256 px textures, a third of the triangles). They still start with them, then swap in
      the full ones (about 1.8 MB) unless the browser reports a slow connection or data saver.
    - Light strips were too thin for one pixel at phone size.
    - A still picture is redrawn about 30 times a second, not 60-120, to save battery. The watchdog now judges moving and
      still separately.
    - Measured on this laptop's Iris Xe, turning the PC: phone size 75-80 fps, desktop 57-62 fps (live site: 128 and 84-89).
    - Photos are at least 1440 pixels on the short side, with 48 samples instead of 64.
77. **Moods (2026-12-26):** Joani found the studio look sharp but bland. The PC is now shown in one of four lights, picked
    with dots in the top right corner and remembered: Dusk (default), Aurora, Ember, Studio (the neutral one).
    - A mood is data (`src/scene/moods.ts`): backdrop, four lamps around the PC, two inside it, light-strip colours,
      floor. The live view and photo mode use the same numbers.
    - The two lamps inside the case do most of the work: a white case only looks good when it glows. They follow the RGB
      switch: plain light when it's off, turning colours in Full.
    - Saturation is raised by 28 % before tone mapping, which washes colour out.
    - The camera swings in while the PC appears (not with reduced motion). The ring under the PC only shows in Low
      graphics now; it cut through the reflection.
    - Open question: in long automated runs that also took photos, 4 page loads crashed (the page itself, no error
      message). 86 further loads in the same setup, 31 of them with a photo, had none. Cause unknown.
78. **White or black case (2026-12-26):** Joani wanted to choose. White stays the default; the button under the mood dots
    switches the case, its panels and the fans, and is remembered. "Black" is a dark grey: true black hid the detail
    inside. The 3D case is one generic model, so its colour says nothing about the case you picked.
79. **Free site and shop version (2026-12-27, Joani):** branch `shops-v1`.
    - The free site gets the new look (75-78) and never mentions shops: no link, no wording. Shop pages are reached by their
      own address and don't show the free site's menu.
    - Shared code changes behaviour for a shop only when the page belongs to one (`currentShop()`).
    - The 32 parts only shops get live in `data/shop-parts.json` and are written into the shop pages, so the free site neither
      lists nor downloads them. `check-data` applies the same rules to them. "Will it fit?" stays on `earn-v1`.
    - The builder starts when storage is blocked. A first CPU isn't "Won't fit" while other parts are still to come. Enter on a
      part's remove button only removes it. Computers without a graphics chip get the light 3D view (`?low=0` overrides).
    - `/for-shops/` was rewritten to be understood quickly: three steps with pictures (`scripts/shop-shots.mjs`), one main
      button, details under questions. Customers in a shop get a three-line guide instead of the four cards.
    - The privacy page is unchanged. What happens to a price list and an order is said on `/for-shops/`.
80. **More convenient (2026-12-27, from a friend of Joani's who tried it):** branch `easier-v1`.
    - Pulled apart, opening a part no longer moves the camera, so the others stay in view. On a wide screen each label has
      arrows that open that part's list directly. Esc puts the PC back together. On phones the button stays in one place.
    - Memory can be filtered by speed and capacity (drives by capacity), and sorted fastest first. Filter buttons that would
      leave nothing are dimmed. Filters and "Show compatible only" are kept while the page is open, with Clear filters.
    - Undo and Redo (also Ctrl+Z), Start empty, and a "Next: ..." button while required parts are missing.
    - Starter builds wrap onto several lines on a wide screen instead of being cut off.
81. **After Jarvis's review of `easier-v1` (2026-12-27):** each point was reproduced first.
    - The parts still needed include a cooler and a graphics card until a CPU makes one unnecessary, so the count only goes
      down and Next leads to a PC that works.
    - When keeping a pick would mean changing several other parts, undoing the pick is offered first.
    - Start empty and starter builds clear the filters; a new CPU or board clears those of the parts that depend on it.
    - Exploded labels sit in a column on each side of the PC, names only on stages under 1100px, so they don't cover parts.
82. **Drives where they belong (2026-12-28):** M.2 sticks were drawn on the case floor. They now sit on the motherboard.
    - `src/scene/drives.ts` holds four M.2 places measured on the board model, the first being its real connector between
      the CPU and the top long slot. They move and scale with the board. Which slot a stick is drawn in is for show; the
      compatibility check still works from each board's own slot list.
    - 2.5" and 3.5" drives lie on the power supply cover, at its real height in every case size.
    - An M.2 stick slides in at an angle and is then pressed flat. In "Watch it get built" the camera moves in for it, and it
      goes in before the cooler, which can hide the slot on a small board. SATA drives still come after the memory.
    - When a big cooler hangs over the slot, it's held aside while the stick is swapped.

83. **Price list of 28 Dec 2026:** 155 of its 158 rows went in with their own checked dates (27 or 28 December).
    - Not used: the 7800X3D row (ours from SabrePC, 28 December, is newer) and the RTX 5080 and 5090 Founders Edition, which
      were to be read again at Best Buy first; its pages didn't answer.
    - The list has no stock column, so stock is "not known". The exception is 13 parts whose same shop had them out of
      stock when we last looked: they stay marked out of stock, so no build picks them.
    - Nine links pointed at a question or phone version of a Newegg page; they now go to the product page itself.
    - Prices rose, so three tests have new limits: Budget starter up to $870 (now $862), 1080p starter up to $1,220 (now $1,215), the lowest 1080p "Build for me" up to
      $870, and the first working budget $100 higher for 1440p, 4K, streaming and editing.

84. **Five more rows of 28 Dec 2026, with stock:** Arc B580 Challenger, X870 Steel Legend WiFi, RTX 5080 and 5090 Founders
    Edition, Eclipse G370A Black.
    - B580 is in stock but for in-store pickup only (6 stores), X870 Steel Legend is in stock, and the other three pages
      didn't show stock, so theirs is "not known". The notes are in `price_note`.
    - The G370A went from $49.99 (Newegg, 18 Dec) to $69.93 (Best Buy), so two limits in the tests rose again: Budget starter
      up to $890 (now $882), 1080p starter up to $1,240 (now $1,235).
    - Don't run `npm run build-data` for a price change: it rebuilds data/parts from older source files and undoes prices
      that were written straight into data/parts.

85. **1080p starter changes board, 28 Dec 2026:** Gigabyte B860M D3HP -> ASRock B860 Challenger WiFi ($158.99, Best Buy).
    - Newegg, B&H and Micro Center all refused the page reader, and search results gave prices without dates, so the
      Gigabyte board has no current price. The ASRock board fits with no errors or warnings and adds Wi-Fi.
    - Joani checked three prices by hand: SanDisk Optimus 5100 1TB $199.99 and 2TB $349.99 (Best Buy, stock not shown) and
      PNY DDR4 16GB $104.99 (B&H, in stock).
    - 1080p is now $1,284, so its test limit is $1,290. "Small & affordable" still has the Gigabyte board: a swap is
      proposed to Joani, not made.

86. **Small & affordable keeps its Intel parts (Joani, 28 Dec 2026):** a move to AM4 (Ryzen 5 5600X, ASUS B550M-K WIFI, $974) was
    proposed and turned down.
    - With the SanDisk 1TB at $199.99 it costs $1,152, so Joani raised its limit from $1,150 to $1,155.
    - That total uses the Gigabyte B860M D3HP at $129.99 (Newegg, 18 Dec), which can be shown until 1 January.

87. **/builds/ is a showroom, not seven cards (28 Dec 2026):** one live 3D PC (the builder's own viewer, unchanged) with a row of seven,
    cheapest first. The chosen PC's name, price, parts and "Open in builder" sit beside it.
    - All seven sets of details are in the HTML, and the seven links with their descriptions are plain text below, so search
      engines and visitors without a script lose nothing. Without 3D, the picture of the chosen build stays.
    - Each build has its own light, and a case sold as black is drawn black, so no two neighbours look alike. The builder
      still opens in the visitor's own light and case colour.
    - The mouse wheel and an up or down swipe on the PC scroll the page; dragging sideways turns the PC.
    - Also fixed: the 1080p page still said "No Wi-Fi" after its board changed to the ASRock B860 Challenger WiFi (85).

88. **Changing PC on /builds/ is a show of 1.2 seconds (28 Dec 2026):** the old parts fly out one after another, the case grows or
    shrinks into the new one, and the new parts land in the order of a real build (board, CPU, cooler, memory, drives,
    graphics card, power supply). Light in the new build's colour sweeps across, cables plug in, the fans spin up.
    - The new board comes in before the old one is gone, so there is never an empty moment. The camera is not touched.
    - A tap during the show runs it to its end at four times the speed; builds tapped in between are skipped.
    - Asked for less motion, or no graphics chip: a crossfade of half a second instead.
    - The page holds on to the 3D shaders: building the same ones again for every PC was most of the wait.
    - It lives in `src/pages/assemble.ts` (timetable in `show-plan.ts`) on top of the builder's viewer, which is unchanged.
    - An M.2 drive lands after the cooler here because that was asked for; the builder's step-by-step build does it before
      (a large cooler can cover the slot).

89. **Night of 29 Dec 2026: what a compatibility verdict means.** The checker was rewritten and every rule has tests (`docs/OVERNIGHT-REVIEW.md` lists
    what first visitors ran into).
    - A power supply that can't cover the parts, or is under 80% of the size the graphics card's maker asks for, is an error. Before, an RTX 5090
      on 650 W was "Compatible".
    - A spec we couldn't confirm gives a warning, not an error, unless the part is more than 10% over the limit.
    - A front radiator that leaves too little room for the card is an error when the case maker states the length, a warning when it's our estimate.
    - No Wi-Fi is a warning only when the visitor asked for Wi-Fi. A suggested fix has to remove the problem, add no new one, and keep the Wi-Fi.
    - AMD's CPU power is shown as "up to about" 1.35 x TDP, because AMD's own maximum isn't confirmed for 25 CPUs.
    - 186 spec values changed, each with its old value and the maker's page: `docs/spec-corrections-2026-12-29.txt`.

90. **Prices age in the open (29 Dec 2026):** up to 14 days a price counts. From day 15 to 30 it's only shown as "last seen", with shop and date, and never
    added to a total. After 30 days it's gone. A total with a missing price says it isn't complete.

91. **No total rests on a price that looks too good (29 Dec 2026):** when a part costs far less than the next one like it and we couldn't see if it's in stock
    (NVIDIA's own RTX 5070, 5080 and 5090, the Core Ultra 5 245KF), Build for me takes the next one and shows the cheap one as a tip. Starter builds that
    use such a card say so next to the total, with the next price.

92. **The site asks what the PC is for and what you can spend (29 Dec 2026):** on the home page and in four questions in the builder. More money never gives
    a worse PC (tested over every budget step), and every part comes with its reason.

93. **Small & affordable is left alone (29 Dec 2026):** its memory went from $249.99 to $279.99, so it costs $1,182.42 against Joani's limit of $1,155. The
    parts and the limit are Joani's (86), so only the test carries a dated exception until Joani decides.

94. **Small & affordable moves to AMD (Joani, 29 Dec 2026, replaces 86 and 93):** Ryzen 5 5600X, ASUS PRIME B550M-K WIFI, 16 GB of DDR4 and a Kingston NV3 1TB,
    $954.29 instead of $1,182.42. Same case, graphics card, cooler and power supply, and it now has Wi-Fi. The catch: AM4 gets no newer CPUs. The limit
    stays $1,155.

95. **Home page cards (Joani, 29 Dec 2026: "pretty ugly, almost the same badly cropped image"):** each starter build has its own light, case colour and angle, and
    on phones the picture sits on top, whole, instead of a narrow strip at the side. The recipe is CARDS in scripts/home-shots.mjs.

96. **No ready build rests on an unconfirmed price (Joani, 29 Dec 2026):** the four PCs with an NVIDIA Founders Edition card now have the cheapest card with the same
    chip whose price is on file from a shop: MSI RTX 5070 Ventus 2X ($899.99, Central Computers, 27 Dec), Gigabyte RTX 5080 Gaming OC ($2,119.99, Best Buy, 28 Dec) and
    Gigabyte RTX 5090 Gaming OC ($6,999.99, Newegg, 17 Dec). Automatic swaps skip unconfirmed prices too. The shops block automatic reading, so these weren't read again on the 29th.
97. **1080p stays as it is (Joani's rule: switch only if nothing gets worse):** the $1,151.80 PC has the same card and drive and twice the memory, but 6 cores instead of 10,
    DDR4 on a socket that gets no newer CPUs, two memory slots instead of four and Wi-Fi 6 instead of 7.
