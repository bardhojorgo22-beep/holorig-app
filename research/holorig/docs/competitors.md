# HoloRig: competitor study

Research date: 2026-12-17. Every claim has a link and the date I read it. Many pages came back as stored copies, and the fetch tool's own "retrieved" date is shown where it gave one.
Reddit itself (reddit.com) blocked the fetch tool, so Reddit threads and rules were read through public read-only mirrors (redlib/libreddit hosts) that showed up in search results. Those mirrors don't show a revision date, so check the live page before relying on them.
Quotes are paraphrased unless they're in quote marks. "(unverified)" means I couldn't confirm it.

> **TL;DR.** PCPartPicker wins on price coverage across 200+ retailers and on community habit: its list format is basically the standard way to share a build on Reddit. BuildCores wins on 3D, but its headline extras sit behind a paid Pro tier. Calculator sites like pc-builds.com get traffic from "bottleneck %" numbers that experts call meaningless. HoloRig's best openings: **show the clearance numbers and spec sources behind every check**, **free 3D with no paywall**, and **warnings about lane sharing, BIOS versions and power connectors that beginners actually hit**. Don't try to beat PCPartPicker on price tracking.

---

## 1. Market at a glance

Similarweb competitor page for pcpartpicker.com, data for **Nov 2026** (read 2026-12-17): https://similarweb.com/website/pcpartpicker.com/competitors

| Site | Similarweb global rank (Nov 2026) |
|---|---|
| pcpartpicker.com | #5,614 (US #2,541) |
| buildcores.com | #45,099 |
| pangoly.com | #97,583 |
| pcbuilder.net | #352,065 |
| logicalincrements.com | #434,358 |

Similarweb didn't label visit counts on that page, so read the ranks only as relative scale. PCPartPicker ranks roughly 8x higher than BuildCores. Everyone else is far behind.

---

## 2. Competitors

### 2.1 PCPartPicker (the incumbent)
- **What it does:** you pick parts with compatibility checks, compare prices across retailers, save and share lists, browse completed builds and build guides, get price-drop alerts, and read forums. An account is optional, but you need one to comment or make custom parts. Localized for 38 countries (as of 2023).
  Source: https://en.wikipedia.org/wiki/PCPartPicker (stored copy 2026-11-16, read 2026-12-17)
- **Founded:** 2011 by Philip Carmichael, Austin TX, run by PCPartPicker LLC (same source).
- **Business model: retailer affiliate links.** Its disclosure says it is compensated through affiliate relationships with merchants, and that this "in no way affects reviews, benchmarks, content, or this site's opinions". https://no.pcpartpicker.com/disclosure (read 2026-12-17)
  In a 2020 r/buildapc AMA, the founder said not every listed retailer is an affiliate, and that they drop retailers for manipulative behaviour or bad pricing even when the retailer pays well. He also said the site had a ~10-person team, 200+ retailers in 37 countries, "hundreds of millions of price updates a day", and some retailers that refuse to be price-compared (Micro Center wasn't listed at the time). https://axebps-redlib.hf.space/r/buildapc/comments/kd0f23/im_the_ownerfounder_of_pcpartpicker_celebrating/gftnp7h (Dec 14 2020 thread, read 2026-12-17)
- **What users love:**
  - Compatibility checks and price tracking that save money; beginner-friendly. Trustpilot reviews from Nov 2025 and Feb 2025. https://fi.trustpilot.com/review/pcpartpicker.com (read 2026-12-17; 4.6/5 from only 40 reviews)
  - Warnings that don't block a build but are worth knowing, e.g. a BIOS update needed or a case that's too small. A staff member described these in the AMA. https://lr.in.psf.lt/r/buildapc/comments/kd0f23/im_the_ownerfounder_of_pcpartpicker_celebrating/gftzhy0/?context=3 (read 2026-12-17)
- **What users complain about:**
  - Parts shown as compatible that weren't, leading to returns (Trustpilot, Nov 2021 and Jan 2022). Account bans with little support (Oct 2024, Jun 2025). No custom water-cooling support, and confusing USB header info (Jul 2024). Missing sellers (Dec 2024). Same Trustpilot link. Most harsh reviews are from 2021–22.
  - Filters are too thin, e.g. no PCIe 5.0 filter for M.2 SSDs or GPUs. A forum regular said "PCPartPicker have been wrong on many occasions", so people double-check on forums. Tom's Hardware forum thread, Jan 11 2023: https://forums.tomshardware.com/threads/is-there-anything-better-than-pcpartpicker.3792465 (stored copy 2026-11-12)
  - Long-standing requests for SSD PCIe-gen filters, Thunderbolt filtering and better motherboard documentation. Staff said these are hard because maker data is inconsistent (AMA, Dec 2020). https://lr.in.psf.lt/r/buildapc/comments/kd0f23/im_the_ownerfounder_of_pcpartpicker_celebrating/gfuf0if/?context=3
  - Criticism from a competitor (biased source): no budget-guided mode, no FPS data, and separate country sites that stay English-only. DropReference, Aug 2026 (updated Oct 24 2026): https://dropreference.com/en/blog/guide/best-pcpartpicker-alternatives-2026

### 2.2 BuildCores (the 3D challenger)
- **What it does:** a 3D PC builder and part picker. It has compatibility warnings (socket, memory type, case and board form factor), regional price comparison with history, completed community builds, a desk "Setup Builder", iOS and Android apps, and a B2B 3D Render API. Still labeled "BETA v0.69". https://au.buildcores.com/about (read 2026-12-17)
- **Scale:** 3,000+ 3D models per PC Gamer in May 2026. The API page claims "5,000+ accurate 3D models" and a database of "dimensions, sockets, and product identifiers". https://www.pcgamer.com/hardware/gaming-pcs/i-just-built-a-usd70-000-digital-pc-and-visualized-its-terrible-airflow-in-3d-with-this-neat-part-picking-website/ (May 5 2026), https://buildcores.com/api (read 2026-12-17)
- **Shipping pace:** roughly weekly releases in 2026, mostly new 3D models. Airflow analysis came in v0.47 (Apr 27 2026), Setup Builder in v0.50 (Jun 22), 3D compare in v0.51 (Jun 30). AR on iOS came Nov 2025 and 3DMark-based FPS estimates came May 2025. https://pt.buildcores.com/updates (stored copy 2026-10-13)
- **Business model:** affiliate links (it's an Amazon Associate), plus "Sponsored" placements (e.g. an Intel holiday bundle), B2B API access ("Book a demo", price not public), and a paid tier. https://buildcores.com/affiliate (read 2026-12-17). The iOS app lists "BuildCores PRO" in-app purchases from $7.99 to $34.99, plus a $19.99 yearly option and supporter tiers. It's rated 4.7 from 2.2K ratings. https://apps.apple.com/app/id1441971434 (stored copy 2026-11-10)
  DropReference says AR, airflow view and FPS estimates require Pro. That comes from a competitor, and I didn't confirm which features are paid (unverified).
- **What users love:** seeing what a build looks like, retailer links, price history graphs, lots of parts (App Store reviews, 2020 and undated). A case maker (HYTE) promotes it for checking GPU clearance and radiator layout in 3D. https://hyte.com/blog/buildcores-3d-building (Dec 29 2025)
- **What users complain about:**
  - "error loading 3d build", probably from parts without models. A cluttered sales tab. Users want to report outdated prices and choose a preferred retailer (App Store review, undated). Later release notes added a preferred-retailer option.
  - The airflow feature only shows fan direction. It doesn't simulate anything, can't show a GPU blocking a fan, and won't flag a fan mounted the wrong way. Some users pushed back on it (PC Gamer, May 2026, same link as above).
  - No community-made builds per DropReference, which contradicts BuildCores' own "Completed builds" page, so weigh it accordingly. Unclear retailer coverage outside its main regions.

### 2.3 PC Builds (pc-builds.com, calculator SEO play)
- **What it does:** a bottleneck calculator, FPS calculator, PSU calculator and tier list, RAM calculators, "What games can I run", upgrade calculator, build comparison, and a separate builder app at app.pc-builds.com. https://pc-builds.com/bottleneck-calculator (stored copy 2026-12-16)
- **Business model:** ads plus Amazon affiliate links ("We may earn a commission…"). Same link.
- **What users love:** it's quick and pretty. CGDirector called it the most popular and "the prettiest" calculator. https://www.cgdirector.com/best-pc-bottleneck-calculators/ (Feb 2 2024, stored copy 2026-12-16)
- **What users complain about:**
  - CGDirector says bottleneck calculators "can't be trusted": the metrics are "unclear at best and nonsensical at worst", "Bottleneck Percentage" isn't an actionable metric, and PC-Builds' own FAQ admits it's inaccurate.
  - r/bapccanada thread (2026; the mirror only said "28d ago"): a first-time builder asked if pc-builds results were reliable. Replies said all bottleneck calculators are considered unreliable, called them "nonsense" and "total garbage", and said to check real benchmark charts instead. https://r.enesgenc.dev/r/bapccanada/comments/1kpflg9/how_accurate_are_pcbuildscom_bottleneck
- **Lesson for HoloRig:** "bottleneck calculator" clearly pulls search traffic, but the enthusiast community hates fake percentages. An honest version is a gap (see idea #12).

### 2.4 Pangoly
- **What it does:** a free builder with compatibility checks and cross-retailer prices in 25 regions, price history up to 5 years, email alerts, and starter builds. Prices update daily, the UI looks dated, and there's no guided mode (DropReference, competitor source, Aug 2026). Its own guidance says some clearances, such as RAM vs heatsinks and radiators, need manual checks. https://www.itechguides.com/pc-part-picker-websites-for-2026-which-builder-fits-your-needs (Oct 8 2026)
- **What users complain about:** one AlternativeTo user said it "only works with Amazon" and felt slow. https://alternativeto.net/software/pcpartpicker/ (read 2026-12-17)
- **Business model:** probably affiliate (unverified; I ran out of fetch budget before reading its disclosure).

### 2.5 Logical Increments
- **What it does:** curated tiered build lists from budget to high end. It's not an interactive builder (TechBloat, May 18 2026: https://www.techbloat.com/10-best-pc-part-picker-websites-for-2026.html; low-depth listicle).
- **What users complain about:** an r/pcmasterrace post (~Oct 9 2024) tore its lists apart for poor value: 8GB single-channel RAM, needless 2TB HDDs, weak GPUs for the price, low-quality 650W PSUs and fanless cases. The poster rebuilt each tier better at the same price. https://libreddit.0x0c.link/r/pcmasterrace/comments/1fzx5t2/logical_increments_illogical_parts_lists_made
- **Lesson:** curated lists go stale fast and the community audits them. Any starter builds on HoloRig need a "last checked" date.

### 2.6 Retailer and brand builders (Newegg, Micro Center, Corsair, NZXT BLD)
- **Newegg PC Builder:** filters for compatibility, gives a direct path to checkout, and has combo deals, but is only useful for buying at Newegg (TechBloat, May 2026). Newegg disclaims compatibility (iTechGuides, Oct 2026). Its ChatGPT-based "Build with AI" (beta, Mar 2023) went over budget (all three "<$1000" builds cost more than $1,000), picked outdated parts, added unneeded coolers, gave inconsistent answers and left out a case. https://www.tomshardware.com/news/newegg-chatgpt-pc-builder (Mar 27 2023, stored copy 2026-10-19). **Lesson:** "AI builds you a PC" has a bad reputation. Back any AI feature with your own data and checks.
- **Micro Center builder:** tied to its stores, with in-store assembly and local bundles. Useless outside its service area (TechBloat, iTechGuides).
- **Corsair PC Builder:** almost all-Corsair parts and no prices for other brands. PC Gamer said it "completely misses the point" because buyers want neutral value comparisons. https://pcgamer.com/corsairs-released-a-rival-to-pcpartpicker-that-completely-misses-the-point (Mar 8 2022)
- **NZXT BLD:** a build service. You pick games, resolution and budget, and it recommends builds that NZXT assembles. 2018 review: $99 fee, 2-year warranty, 48-hour turnaround. https://www.pcgamer.com/bld-by-nzxt-review/ (Dec 6 2018, stored copy 2026-10-27). Current fee and flow in 2026: unverified.
- **Lesson:** brand-locked tools fail. Being neutral is a feature.

### 2.7 Others seen (light coverage)
- **DropReference** (French): EU and UK price comparison across ~28 retailers, Community/Guided/Expert modes, and measured FPS across 148 games. No 3D. It's the source of the alternatives article above.
- **AlternativeTo list** (read 2026-12-17) also names BuildMyPC (users say choices are too limited), ChooseMyPC (too basic, opinionated), PC-Kombo, riigg (an AI simulator), MaxMyFrames (upgrade advisor), MemRadar (RAM/SSD price tracker) and BlueprintPC. Like counts are tiny (1–8), so these have little traction.
- **CPUAgent** (bottleneck and pairing), **CGDirector builder** (workstations), **PCBuilder.net** (lightweight), **Scan 3XS** (UK configurator), from TechBloat May 2026.
- **SFF community data:** the "SFF PC Master List" Google Sheet by u/prayogahs, linked from r/sffpc's weekly thread. It has sheets for SFF GPUs <215mm, coolers <70mm, slim fans, and cases by volume (<10L, 10–20L, >20L). https://docs.google.com/spreadsheets/d/1AddRvGWJ_f4B6UC7_IftDiVudVc8CJ8sxLUqlxVsCz4 (read 2026-12-17; data tabs didn't load). That small-form-factor builders keep a spreadsheet at all shows a builder tool isn't serving them.

---

## 3. Gaps HoloRig can win on

1. **"Show me the numbers" compatibility.** PCPartPicker's top trust complaint is "marked compatible but wasn't", and forum regulars double-check it. HoloRig's data already stores mm clearances and an official `source_url` for every part. Show the margin (e.g. "GPU 338mm / case max 360mm = 22mm spare") with the spec source one click away. Neither big player puts the numbers and sources up front (as far as I saw).
2. **Free 3D, no Pro wall.** BuildCores charges for Pro (iOS IAP) and reportedly gates AR, airflow and FPS behind it (unverified). A fully free 3D view is an easy line to use at launch.
3. **Lane-sharing, BIOS and power-connector warnings.** HoloRig's schema has `lane_sharing_notes` ("M.2_3 disables SATA 5-6"), `bios_update_notes`, `power_connectors`, and the PSU's 12V-2x6 count. PCPartPicker staff themselves said motherboard data like this is hard. A curated set for popular boards beats nothing.
4. **SFF mode.** r/sffpc relies on a community spreadsheet. Case volume, GPU and cooler limits and radiator support are all in HoloRig's schema, so a dedicated SFF filter or view is cheap.
5. **An honest "bottleneck" tool.** Search demand exists (pc-builds.com, many clones), but enthusiasts hate fake percentages. A "pairing check" that explains things in plain words and links real benchmarks can rank for the keyword without being scorned.
6. **Neutral, no brand lock-in, no forced account.** The lesson from Corsair and Newegg. Also needed for r/InternetIsBeautiful and Show HN (no signup).
7. **Don't fight on:** price coverage and history across 200+ retailers (PCPartPicker's moat; needs retailer deals and feeds), or 5,000 3D models (BuildCores). Start with fewer, very accurate parts and say so.

---

## 4. 15 feature and UX ideas, ranked (impact vs effort)

Impact and effort are 1–5. "Score" = impact ÷ effort, used for the ranking. Data fields refer to `/mnt/project-files/holorig/data/SCHEMA.md`.

| # | Idea | Impact | Effort | Score | Why | Data it needs |
|---|---|---|---|---|---|---|
| 1 | **Spec source + "report wrong spec" on every part** (link to the maker's page; one-click report) | 5 | 1 | 5.0 | Answers the #1 trust complaint about PCPartPicker (wrong compatibility). Cheap because `source_url` already exists | `source_url`, `extra_sources`, `unverified`; a simple report form or email |
| 2 | **Reddit/Markdown build export + share link** (a table like the format r/buildapc users already paste) | 5 | 1 | 5.0 | The growth loop: every shared build advertises HoloRig. BuildCores already has a "Reddit-ready export" | Build state only; price + link per part |
| 3 | **Clearance margins in mm** (GPU length, cooler height, RAM vs cooler, PSU length) shown as "fits with X mm spare / doesn't fit by Y mm" | 5 | 2 | 2.5 | Turns a yes/no into numbers people can trust and screenshot | `gpu.length_mm`, `case.max_gpu_length_mm`, `cooler.height_mm`, `case.max_cooler_height_mm`, `ram.height_mm`, `cooler.ram_clearance_mm`, `psu.dimensions.depth_mm`, `case.max_psu_length_mm` |
| 4 | **BIOS-update warning** ("this board may need BIOS X for Ryzen 9000; it has BIOS Flashback, so you can update without a CPU") | 4 | 1 | 4.0 | A common first-build failure. PCPartPicker does it, so it's expected | `motherboard.bios_update_notes`, `bios_flashback`, `cpu_support` |
| 5 | **No account, everything free (3D included)** as an explicit promise on the landing page | 4 | 1 | 4.0 | Clear contrast with BuildCores Pro; needed for r/InternetIsBeautiful and Show HN rules | Local storage + share links |
| 6 | **Power check: wattage estimate + connector match** ("GPU needs 1x 12V-2x6; your PSU has 1 native cable"; "needs 3x 8-pin, PSU has 2") | 4 | 2 | 2.0 | A real-world mistake and adapter worry, absent from most simple builders | `gpu.board_power_w`, `recommended_psu_w`, `power_connectors`; `psu.wattage_w`, `pcie_8pin_count`, `connector_12v2x6_count`, `connector_16pin_type`; `cpu.max_power_w` |
| 7 | **Lane-sharing warnings** ("filling M.2_3 turns off SATA ports 5–6"; "GPU slot drops to x8 if M.2_2 is used") | 5 | 3 | 1.7 | Few if any builders do this (I found none); PCPartPicker staff called board data hard. Genuinely new | `motherboard.lane_sharing_notes`, `m2_slots`, `pcie_x16_slots`, storage count in build |
| 8 | **Plain-English explanations for every warning** (a one-line "why it matters" + "how to fix" with suggested swaps) | 4 | 2 | 2.0 | Beginners are the audience; turns errors into learning | Rule text written by hand per check |
| 9 | **SFF mode**: filter cases by litres, show GPU and cooler limits up front, a list of parts that fit | 4 | 2 | 2.0 | r/sffpc relies on a spreadsheet; a niche but very vocal sub | `case.dimensions` (volume = L×W×H), `max_gpu_length_mm`, `max_cooler_height_mm`, `psu_form_factor`, `cooler.low_profile` |
| 10 | **3D clearance highlight**: in the 3D view, colour the tight spot red/amber (GPU nose vs front radiator, cooler vs glass) | 4 | 4 | 1.0 | Makes the 3D view useful, not just pretty; BuildCores' airflow view was criticised as cosmetic | Same dims as #3 + rough 3D placement; existing HoloRig AR models |
| 11 | **Side-by-side build compare / "what changed" diff** (price, wattage, clearance deltas) | 3 | 2 | 1.5 | Helps "A or B?" decisions that dominate r/buildapc | Two builds' totals |
| 12 | **Honest pairing check** (not a fake %): "this CPU is fine for this GPU at 1440p" + links to real reviews | 3 | 2 | 1.5 | Captures "bottleneck calculator" search demand without enthusiast scorn | CPU/GPU tiers you write by hand + links to review sites (don't copy their charts) |
| 13 | **Starter builds by budget and use** (e.g. $800 1080p, $1,500 1440p, SFF), each with a "last checked" date, fully editable | 4 | 3 | 1.3 | Covers the guided mode PCPartPicker lacks; the "last checked" date avoids the Logical Increments staleness criticism | Curated lists + prices |
| 14 | **Fan & radiator placement planner** (what fits on front/top/side, intake vs exhaust) | 3 | 3 | 1.0 | Water-cooling support is missing on PCPartPicker (Trustpilot); BuildCores has a basic version | `case.radiator_support`, `fan_mounts`, `included_fans`; `cooler.radiator_mm`, `radiator_thickness_mm` |
| 15 | **Price history & drop alerts** | 3 | 5 | 0.6 | Users value it, but PCPartPicker owns it and it needs retailer feeds, scraping/affiliate APIs and a backend (hard on Cloudflare Pages alone). Do it last, if ever | Daily price snapshots per part per retailer; email or push |

**Recommended build order:** 1 → 2 → 5 → 4 → 3 → 6 → 8 → 9 → 7, then 13, 11, 12, then 10, 14. Skip 15 until there's traffic.

---

## 5. Open questions / unverified
- Which BuildCores features are Pro-only today (only a competitor claims AR, airflow and FPS are gated).
- Pangoly's and Logical Increments' current business model (fetch budget ran out).
- NZXT BLD's 2026 fee and flow (only the 2018 review was read).
- The r/bapccanada thread's exact date (mirror shows relative time only).
- Whether Amazon Associates or other affiliate programs pay out to someone living in Albania. This matters for HoloRig's revenue plan and wasn't researched here.
- The research ran out of web-search and fetch budget before covering BuildMyPC, PCPricer and NZXT in more depth.
