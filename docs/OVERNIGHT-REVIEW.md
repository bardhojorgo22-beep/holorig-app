# First-visitor reviews, night of 29 December 2026

Four reviewers used the site as it was on `main` (6680bd3) before anything was changed: a 16-year-old first-time builder with $1,000,
a PCPartPicker regular, a phone + accessibility + speed tester, and a visitor from a search engine who also judged the design.
All four are AI reviewers working in an emulated browser, not real people or real phones. This is what they wrote, unedited apart from
local file paths. What was done about it is in DEVLOG.md.


---

# The first-time builder

## First-time visitor review: 16 years old, $1,000, Fortnite/GTA/Minecraft

Tested 2026-12-29 on http://127.0.0.1:4190 (repo at b9363ea), desktop 1440x900 and phone 390x844, dark theme, mostly `?low=1`.
Wizard numbers also come from running the site's own logic (sweep.ts, facts.ts, mono.ts in this folder).
Severity: B = blocker, I = important, N = nice.

### A. Wrong or misleading results

1. **B. "Build for me" hands over the wrong build after you change the budget.** Ran $3,000/4K, then moved the slider to $1,000/1080p. The page showed "$1,000" next to "TOTAL $2,550.85" and the button still said "Use this build". Pressing it loaded the $2,550.85 PC. (d04-stale-wiz.jpg)
   Fix: on any slider or use change, clear the result and set the button back to "Find my build", or recalculate live (30-500 ms in Node). ui/tools.ts `run`/`use`.
2. **B. "I need Wi-Fi" offers the same board as its own fix.** Small & affordable + tick "I need Wi-Fi": "Board has no Wi-Fi", FIX IT: "Gigabyte B860M D3HP $129.99", which is the board already in the build and has no Wi-Fi. Cause: `suggestFixes` calls `evaluate(next, cat)` without `wantWifi`, so every board seems to fix it. The second offer is a Mini-ITX board.
   Fix: pass the options through (also fixbar.ts `repairBuild`/`evaluate`), skip the current part.
3. **B. A one-click fix silently removes Wi-Fi, then loops.** Budget and $1,000 builds, note "Front USB-C port won't work": the fix is "MSI B550M PRO-VDH" (no Wi-Fi). Even with "I need Wi-Fi" ticked nothing visible says so. That board then shows "May need a BIOS update for Ryzen 5000", whose fix is the original ASUS board. (d10-wififix.jpg)
   Fix: a fix may not add a new warning or lose Wi-Fi; no one-click fix on "nothing to fix" notes.
4. **B. The wizard overpays for the same card, or gives a weaker card for more money.**
   - 1080p at $1,750-2,000 picks an RTX 5070 at $899.99-929.99; at $1,500 it picks an RTX 5070 at $549.99.
   - Streaming at $1,500: RTX 5070. At $1,700-1,800: RX 9060 XT / RTX 5060 Ti at up to $849.99, a class lower in the site's own classes.json. Editing does the same at $1,700-1,850.
   - The text still says "The strongest card in our list that fits your budget".
   Likely causes: cards sort by score then dearest first (`cost(b) - cost(a)`), and only the 12 best-scoring CPUs are tried per card.
   Fix: cheapest card per chip; never a lower class than a smaller budget gives. Test: sweep every $50 for both.
5. **I. "The cheapest working build for this is about $950" is false.** $700/1080p says $950, $800 says $1,050, $600 says $1,100. The real minimum is $870 (total $861.80), and the Budget starter build is $876.74 on the same page. Office: says $950 from $700, real $760. Streaming: says $1,700 from $700, real $1,220. Cause: `suggestBudget` jumps 250/500/1000/1500.
   Fix: search in $10-50 steps.
6. **I. A warning contradicts itself.** Streaming at $2,500-3,000 and editing at $2,000-4,000: "Update the BIOS first ... need an updated BIOS", then "supported since BIOS 1.10, so no update is needed". "How to fix" still says to update. (CPU-LGA1851-PLUS-BIOS)
   Fix: when the maker's list covers the CPU from the first BIOS, no warning.
7. **I. The office build may have no picture, and its fix is a $290 graphics card.** Every office budget I tried from $900 to $6,000 gives the same $789.94 PC with 3 heads-ups: "Update the BIOS for this CPU's stability fix" ("microcode 0x12B", "Vmin Shift"), "May need a BIOS update", "Display outputs unconfirmed". One-click fix: Arc B570 at $289.99.
   Fix: wizard only uses boards with confirmed video outputs when there's no graphics card, and prefers builds with no warnings; verify the Gigabyte B760M DS3H WIFI6E GEN5 outputs on the maker's page.
8. **I. Stock is unknown for most prices and the site never says so.** About 170 of 257 priced parts have `in_stock: null`; the data note says "stock not shown". The UI shows only price, date and shop. It matters most for the NVIDIA Founders Edition cards that four starter builds and most wizard builds rest on: 5070 $549.99 (next 5070: $899.99), 5080 $999.99 (next in stock or unknown: $2,119.99), 5090 $1,999.99 (next: $6,999.99). If they are sold out, the 4K build is about $5,000 short. I did not check Best Buy.
   Fix: "Stock not checked" beside the price, and "if it's sold out, the next one is $899.99".
9. **I. Intel Arc needs a BIOS setting nobody mentions.** Budget, 1080p, Small & affordable and every wizard gaming build up to $1,300 use Arc B570/B580. Intel asks for Resizable BAR to be on for Arc. No mention in the checks, builds or guides (searched). From my own knowledge: confirm on Intel's page before writing it.
   Fix: a note next to the EXPO/XMP one, plus a guide paragraph.
10. **I. The wizard's text argues with itself.** $1,000: "We picked 16 GB ... 32 GB would be better for this", then "16 GB ...: the sweet spot for games in 2026". Streaming: "more CPU cores", then a 6-core CPU as "room to game and encode a stream at once".
11. **N. Wizard picks look careless high up.** $3,000/4K: RTX 5080 on a $109.99 A620 board with one drive slot and "EXPO only on some models". $4,000: a $2,000 card on the same board. At $3,000, $449 of the budget is left and unexplained. Office: "650 W ... costs more ... A 300 W unit is enough" about our own pick.
12. **N. Bad cross-platform fixes.** With an AM5 CPU on an AM4 board, the USB-C note offers "ASRock B760M Pro-A/D4 LGA1700". A fix should never keep a socket mismatch.

### B. Getting lost

13. **B. Nobody asks for the budget.** Home has "Build your PC" and "Start from a budget build"; "Build for me" is not on the home page. "Build your PC" opens a $2,304.85 PC. A $1,000 buyer thinks the site isn't for them.
    Fix: home asks "How much can you spend?" and opens the wizard with the answer.
14. **I. The wizard speaks monitor language.** "Gaming at 1080p / 1440p / 4K", default $2,000 and 1440p. The visitor knows Fortnite, GTA, Minecraft.
    Fix: ask "What do you play?" and "What screen do you have? Not sure = 1080p". Default $1,000 and 1080p.
15. **B. No way to buy from the parts list.** The row shows "$166.86, Dec 27, 2026 · Best Buy" as plain text; clicking the part opens the picker. The "View at Best Buy" button only appears after clicking the part in the 3D view. Export is "Export for Reddit". No shopping list.
    Fix: "Shopping list" button: every part, shop link, price with date, tick boxes, plus the things below.
16. **I. The included cooler looks missing.** Budget build: an empty dashed row, "Pulls heat off the CPU so it stays fast and safe. + Choose", and a bare CPU in 3D. (d13-fixed.jpg)
    Fix: "Comes with the CPU: AMD Wraith Stealth, $0" and a small cooler in 3D.
17. **I. Missing things are easy to miss.** "Don't forget" is collapsed near the bottom, has no links and no word on cost, though the total leaves out Windows, monitor, keyboard and mouse. Wi-Fi isn't in it. $951.79 is not a $1,000 PC if you own nothing.
    Fix: "Do you already have...?" in the wizard and shopping list; link the guides.
18. **I. Small & affordable has no Wi-Fi and the builder never says so.** /builds/sff-value/ does. "I need Wi-Fi" is a small, unticked box at the bottom, and even when ticked a board without Wi-Fi is only a hidden note under a green "Compatible".
    Fix: ask in the wizard; make it a visible warning when ticked; show a Wi-Fi / No Wi-Fi chip on boards.
19. **I. "Fixed." hides the price jump.** Picking a 7800X3D in the $951.79 build, then "Change the motherboard and memory instead": "Fixed. New motherboard and memory." and the total is $1,325.85. The extra is only inside a closed line.
    Fix: put the price on the button ("adds $374 in all"), keep the wizard budget and show "$326 over your $1,000".
20. **I. Your build is lost when you leave.** Open Budget (or a friend's link), press Save, visit another page, press Builder: the $2,304.85 PC is back. Only changed builds are remembered (`rememberLast` is only in `setBuild`).
    Fix: remember on load too.
21. **I. The friend doesn't know it's a friend's PC.** A shared link opens on "New to this? ... This one is already complete", generic tab title, no "shared with you", no name. The link preview is generic too (the build is after the #).
    Fix: banner "Someone shared this PC with you: $876.74, everything fits. Keep a copy / Make your own".
22. **I. The builder never links to the guides.** No /guides/ link in src/ui or src/pages. "Watch it get built" ends at "switch it on" with a "Done" button, though the new PC has no Windows.
    Fix: last step links "Install Windows", "Screen stays black?", "Full guide"; warnings link to their guide.
23. **I. The 3D steps skip what beginners get wrong.** No CPU power plug, 24-pin plug, case power button wires or standoffs; one line: "Connect the power cables". The board goes in before the CPU, the opposite of our own guide.
    Fix: add a cables step; use the guide's order or explain the difference.

### C. Words

24. **I. BIOS lists shown to beginners.** "Per MSI's CPU support list: ... Ryzen 5000 (B0) 7C95v24; Ryzen 5000 B2 and 5000G 7C95v28 ..." fills the warning; the 4K and Creator starters have the same in notes.
    Fix: "Needs BIOS 7C95v28 or newer. Ask the shop, or use the Flashback button", full list behind a link.
25. **I. Beginner mode doesn't work on phones.** Tapping "AM4" shows the tip and also opens the picker; the tip sits on top of the list (m29-chip-tap.jpg). Home says "Turn it on and hover any spec": no hover on phones, and it's on already.
    Fix: tap on a term opens only the tip.
26. **I. Lists don't help you choose.** CPU list: "6C/12T", "65 W", and no speed words on the AM4 CPUs. Cards from $289.99 to $509.99 all say "Smooth at 1080p". 33 of 36 CPUs "won't fit" with "you can still pick them".
    Fix: "Good pick for you" on one or two, hide misfits behind "Show 33 that need other changes", plain chips in Beginner mode ("6 cores").
27. **N.** Other hard words: "heads-ups", "GPU ≤ 366 mm", "2 / 7 slots max", "Small build (SFF) mode", "The CPU's memory controller can't use it", "seat the 16-pin plug", "EXPO/XMP", "Export", "reference prices", "eBay shown separately".
28. **N.** "8 parts to go" with "Show 1 note (nothing to fix)" on an empty build. "8 parts" while the list has 9 rows.
29. **N.** Tooltips use an em dash ("AM4 — ..."), against house style.

### D. Layout

30. **I. The fix button is cut off.** "Change the motherboard, memory and CPU cooler instead" runs past the panel edge on desktop and phone (d12-misfit.jpg, m35-misfit.jpg). `.fix-bar .fb-b` needs wrapping text. The lone line "AMD Ryzen 5 5600X" above it has no meaning: write "Your old CPU: ...".
31. **I. Phone wizard result is below the fold.** After "Find my build" you still see the six choices; "Use this build" is under nine cards (m32-wiz-result.jpg).
    Fix: collapse the questions, scroll to the total, stick the button to the bottom.
32. **I. After using a build, the intro is still there.** "This one is already complete ... 1 of 4" covers the top of the list (m33-applied.jpg).
    Fix: close the intro when a build is applied; show "Next: check the parts / shopping list / watch it".
33. **N.** "Copy link" text spills out of its button on phones once the total has four digits.
34. **N.** Wi-Fi and SFF tick boxes are 16 px on phones; "3D model credits" and "Full graphics" 20 px.
35. **N.** Desktop wizard: a list scrolling inside the dialog, with the buttons touching the bottom edge.
36. **N.** Part page lists Length and Thickness twice.
37. **N.** Compare marks "111 vs 133 mm spare" and lower watts as wins, which means nothing to a beginner.
38. **N.** Guides are text only. A still from the 3D steps in each section would help.

### Works well, don't break

- Free, no account, no pop-ups; the page is usable at once.
- Prices with date and shop everywhere; "Not live prices" on build pages.
- Misfits explained by the mismatch itself ("LGA1700 CPU, your board is AM4"), nothing blocked, Undo.
- "Put back my old CPU" as the first choice after a misfit.
- "Watch it get built": one part at a time, close-up for the drive, one "what people get wrong" line per step.
- Explode with labels on the phone.
- /builds/ and its pages: "Good for / Not for / What to change first / When you build it".
- Guides: short, right order, sources; Windows and black-screen guides are what this visitor needs.
- Short share link that opens the exact build; saved builds without an account.
- "Smooth at 1080p" with its source instead of invented numbers.
- No console errors in any run.

### Five ideas: more fun, easier, no made-up data

1. **"What do you play?" start.** Tap games, budget and screen; the PC assembles itself in 3D as the answers come in.
2. **Budget bar you play against.** The $1,000 stays on screen as a bar; each swap shows "+$90, $42 left" and the part flies in.
3. **Build day mode.** The shopping list becomes a checklist: tick a part when it arrives and it appears in the 3D case; when all are there, the step-by-step starts on your phone with big buttons.
4. **Share card.** A picture of your exact 3D PC with name, parts, total and price date, made in the browser, for Discord or a parent ("What I'd like and why").
5. **"What if?" button.** One tap: "$100 more" or "$100 less" shows the one swap that changes most, using the site's own classes, prices and fit checks.

### Not tested

- Full graphics mode and real speed: this machine renders 3D in software, so slowness here says nothing.
- Light theme. Real shop stock and today's prices. eBay offers (no API on the local server).
- Desktop explode labels weren't in my screenshot; it may just have been taken too early.

---

# The PCPartPicker regular

## HoloRig, reviewed as a PCPartPicker regular (29 Dec 2026)

Reviewed: branch `overnight` at 530af32, site on 127.0.0.1:4190, logic called through vite-node. Nothing in the repo was changed.
Browser tests ran in headless Chromium with 3D switched off, so nothing here judges the 3D view.

How sure each point is:
- **[run]** I ran it (engine script or browser) and saw the result.
- **[code]** I read it in the source.
- **[web]** checked on the web today; source named.
- **[knowledge]** my own PC-building knowledge, not looked up. Check before changing text.

Severity: blocker / important / nice.

### Verdict
Not yet for "send my friend here instead". The checker's explanations, the picker's fit groups and the starter builds with reasons are better than PCPartPicker for a beginner. What stops me: totals that rest on Founders Edition list prices, a wizard that sometimes gives a worse PC for more money, and a "Compatible" badge on a 5090 with a 650 W power supply.

---

### A. Prices the builds rest on

#### A1. Founders Edition list prices carry most builds [blocker] [run]
| Chip | Founders price used (Best Buy, 28 Dec, `in_stock` null, "stock not shown") | Next cheapest of the same chip that isn't marked out of stock |
|---|---|---|
| RTX 5070 | $549.99 | $899.99 (MSI Ventus 2X) |
| RTX 5080 | $999.99 | $2,119.99 (Gigabyte Gaming OC) |
| RTX 5090 | $1,999.99 | $6,999.99 (Gigabyte Gaming OC) |

- Same builds with the next card: 1440p starter $2,304.85 -> $2,654.85; SFF $2,173.44 -> $2,523.44; Creator $4,132.92 -> $5,252.92; 4K $3,982.93 -> $8,982.93.
- Nearly every wizard result from about $1,350 up uses one of these three cards.
- Without Founders cards the wizard gives: 1080p $1,600 -> RTX 5060 Ti 16 GB; 4K $5,000 -> 7800X3D + $2,400 RTX 5080.
- /builds/4k/ says "The RTX 5080 is half the price at the makers' list prices" but never says these cards are hard to get at that price.
- Stock today is NOT confirmed either way: Best Buy's page did not load for me. [web] search results show the 5090 FE at $1,999 and out of stock at Best Buy in late July 2026 (itc.ua), and older reports of FE restocks selling out in minutes. Nothing from December 2026.
- Fix: when a price has unknown stock and is more than ~25% under the next listing of the same chip, mark it "List price, often sold out". Don't let the wizard use it as the only basis; show "or about $X with a card you can buy today". Put both totals on the 1440p, 4K, Creator and SFF pages.

#### A2. All prices vanish within two weeks [blocker if nobody refreshes] [run]
With the 14-day limit: on 2 Jan priced GPUs drop to 30/50 and boards to 20/55. On 12 Jan 2027 no part has a price, no starter build has a total and the wizard only has its old-price fallback.
Fix: a refresh routine, or show older prices greyed out with their date instead of hiding them.

#### A3. "Price coming soon" is a promise nobody made [important] [run]
Shown on unpriced parts and in the Reddit export, also for discontinued parts. Part pages say "We're checking current prices for this part".
Fix: "No current price".

---

### B. Build for me

Results at the requested budgets (spent; main parts). FE = Founders Edition.

| Budget | 1080p | 1440p | 4K | Streaming | Editing | Office |
|---|---|---|---|---|---|---|
| 700 | nothing, "about $950" | nothing, $1,200 | nothing, $1,200 | nothing, $1,700 | nothing, $1,700 | nothing, $950 |
| 900 | $862 5600X+B570, 16 GB, 500 GB | nothing, $1,150 | nothing, $1,150 | nothing, $1,400 | nothing, $1,400 | $790 |
| 1,200 | $1,137 5600X+B580, 32 GB, 1 TB | $1,122 5600X+B570, 16 GB, 2 TB | same as 1440p | nothing, $1,450 | nothing, $1,450 | $790 |
| 1,600 | $1,312 5600X+5070 FE | $1,482 same, 2 TB | same as 1440p | $1,504 5700X+5070 FE | $1,504 same | $790 |
| 2,000 | $1,692 5600X+ASUS 5070 $930 | $1,982 5600X+9070 XT | same as 1440p | $1,884 5700X+ASUS 5070 $930 | $1,899 250KF+ + 5070 FE | $790 |
| 2,500 | $2,381 7800X3D+5080 FE, A620, 1 TB | $2,409 7700X+5080 FE, A620 | same as 1440p | $2,409 250KF+ + 5080 FE | same | $790 |
| 3,500 | $2,381, the same PC | $2,551 7800X3D+5080 FE | $3,499 7700X+5090 FE, A620 | $2,649 270K+ + 5080 FE | $3,119 same, 64 GB | $790 |
| 5,000 | $3,471 7800X3D+5090 FE, A620, 1 TB | $3,641 7800X3D+5090 FE, A620 | same as 1440p | $3,825 9900X3D+5090 FE, A620 | $4,295 same, 64 GB | $790 |

#### B1. Changing the answers applies the OLD build [blocker] [run]
Get an office result, then move the slider to $5,000 and choose 4K: the button still says "Use this build" and applies the $789.94 office PC. Screenshot w6-stale.jpg.
Fix: any input change clears the result and turns the button back to "Find my build", or reruns the search.

#### B2. More money, worse PC [important] [run]
- Streaming: $1,550 -> 5700X + RTX 5070 ($1,504). $1,700 -> RX 9060 XT ($1,699). $1,750 -> 5600X + 9060 XT ($1,747). $1,800 -> 5060 Ti 16 GB ($1,799).
- Editing: $1,550 -> RTX 5070; $1,700 and $1,800 -> RX 9060 XT.
- Editing: $2,200 -> Core Ultra 7 270K Plus + 5070 ($2,169); $2,250 -> 250KF Plus + 5070 Ventus ($2,249).
- Likely cause [code]: `fixedFloor` uses the cheapest of all drives, not of the allowed ones, and `fits.slice(0,12)` fills up with CPUs that can't complete.
- Fix: use the allowed drives for the floor, then keep the best result of any lower budget. Add a test: in $50 steps, GPU class and CPU class never both fail to hold.

#### B3. Pays more for the same graphics chip [important] [run]
- 1080p $1,600 -> 5070 FE, $1,312. $2,000 -> the identical PC with the ASUS Prime 5070 at $929.99, $1,692. That is $380 for nothing.
- 1440p: $2,000 -> Pulse 9070 XT $1,050; $2,100 -> Nitro+ $1,100; $2,150 -> TUF $1,150; $2,200 -> Reaper $1,250.
- Cause [code]: ties in class are sorted by cost, highest first. Fix: cheapest card per chip; spend the rest on CPU, board, memory, SSD.

#### B4. Wrong "cheapest working build" figure [important] [run]
It says "The cheapest working build for this is about $X", but `suggestBudget` only tries +250, +500, +1000, +1500.
| Use, budget | Says | A build is really found at |
|---|---|---|
| Office $700 | $950 | $800 (build costs $789.94) |
| 1080p $700 | $950 | $900 (build costs $861.80) |
| 1440p $700 | $1,200 | $1,150 (build costs $1,121.79) |
| Streaming/editing $700 | $1,700 | $1,250 (build costs about $1,239) |
Fix: search upward in $50 steps. Start the slider at $800, or let $700 show the closest build.

#### B5. Money left over with no word about it [important] [run]
1080p $3,500: $1,119 left (32%). 1440p $3,500: $949. 1440p/4K $5,000: $1,359. Streaming $5,000: $1,175. Office is $789.94 at every budget: $4,210 left at $5,000.
Fix: an upgrade pass (better CPU, board, cooler, case, 2 TB, 64 GB), then say "You don't need to spend the rest: $X left for a monitor".

#### B6. RTX 5090 builds on the cheapest parts in the shop [important] [run]
- $5,000 1440p/4K: RTX 5090 (575 W), 7800X3D, $109.99 A620M board, $19.99 Hyper 212, $54.99 QUBE 340 with one fan. $1,359 is unspent, and the 9800X3D is $444 against $375.92.
- $3,500 4K: 5090 with a 7700X on the same board.
- $5,000 streaming/editing: 12-core 9900X3D on the same A620M and Hyper 212.
- Fix: minimum board, cooler, case and fan level by GPU power and budget. For cards over 300 W ask for at least three case fans.

#### B7. "1440p" and "4K" at $1,200 give a weaker card than "1080p" [important] [run]
1080p: B580 12 GB, 32 GB, 1 TB. 1440p and 4K: B570 10 GB, 16 GB, 2 TB. The $349.99 drive is kept while the card and memory are cut. The B580 + 32 GB + 1 TB build costs $1,136.79 and passes with no warnings.
For 4K the note says the card is "a class lower than we'd like"; it is two classes lower.
Fix: drop to 1 TB before touching GPU or memory. For 4K say "this budget doesn't make a 4K PC".

#### B8. Six-core AM4 chip with a $1,050-$1,250 card [important] [run]
Up to $2,200 the gaming answer is a 5600X on a B550 board, then it jumps to 7700X + 5080 at $2,250 (1080p) and $2,450 (1440p). It follows from memory prices (32 GB DDR4 $199.99, DDR5 $529.99), which is defensible, but the wizard never says so.
Fix: one line: "DDR4 saves $330 today. The catch: AM4 has no newer CPUs to move to."

#### B9. Office pick brings three warnings the wizard doesn't mention [important] [run]
i5-14400 + B760M DS3H: 0x12B, BIOS update, display outputs unconfirmed. Core Ultra 5 225 + B860M D3HP costs $849.94 with one warning.
Fix: prefer fewer warnings when the price is within ~10%, and list any warning in the result.

#### B10. Wording [important] [code/run]
- "the sweet spot for games in 2026" is printed for 16 GB builds as well as 32 GB, and the note under it says 32 GB would be better.
- "The strongest card in our list that fits your budget" is untrue at 1080p $2,000: a 9070 XT build fits for $1,812.
- Prices in the result list have no dates.

---

### C. Starter builds

All seven show 0 errors and 0 warnings: Budget $876.74, Small & affordable $1,152.42, 1080p $1,283.86, SFF $2,173.44, 1440p $2,304.85, 4K $3,982.93, Creator $4,132.92.

- **C1 [important] [run]** 1080p and Small & affordable use the Core Ultra 5 225F ($159.99, the site's label: "Good for everyday gaming"). The 245KF is $129.99, 14 cores, same socket, label "Fast in games". Swapped into both: 0 errors, 0 warnings; 1080p falls to $1,253.86. Both builds already include a cooler, which the 245KF needs. The SFF build uses the boxed cooler, so a swap there needs a low-profile cooler. Note: the git log says Small & affordable "keeps its Intel parts" by the owner's choice; this swap stays Intel.
- **C2 [important] [run]** Creator uses the 9950X at $649 while the 9950X3D is $624. Swap: $4,107.92, 0 errors, 0 warnings.
- **C3 [important] [run]** 1440p: the graphics card is only 24% of the money, on a $258.99 X870 board. With the MSI B650 Gaming Plus WiFi ($129.99) it is $2,175.85, but the checker adds one "may need a BIOS update" warning. The board has to be weighed against that.
- **C4 [nice] [web]** "Intel's current socket" is sold as a plus. Press reports say the next Intel desktop chips (Nova Lake) use LGA1954 and arrive in early 2027 (Tom's Hardware, Wccftech, TechPowerUp headlines); Intel hasn't launched them. Drop it as a selling point.
- **C5 [important] [web]** The Budget, Small & affordable and 1080p builds use Intel Arc cards. Intel's quick start guide says Resizable BAR must be enabled for optimal performance on Arc B-series (read through a search summary; the page itself redirected). The site never mentions Resizable BAR: 0 hits in src, data or guides. Fix: an info note on any Arc build plus a line in "When you build it".

---

### D. Compatibility checker

#### D1. RTX 5090 on a 650 W supply says "Compatible · 1 heads-up" [blocker] [run]
4K starter with the 650 W Century II: load 792 W, recommended 1000 W. The status pill says "Compatible · 1 heads-up" above a card titled "Power supply is too weak". Screenshot c4-5090on650.jpg. A 750 W unit gives the same.
Cause: compat.ts:693-704. AMD's power limit is unverified, so the error is downgraded whenever PSU >= GPU + rest (630 W).
Fix: use the confirmed base TDP as a floor (575 + 55 + 120 = 750 W), and make it an error when the PSU is also far under the card maker's figure. Never print "Compatible" while a "too weak" card is showing.

#### D2. No warning for a tiny cooler on a 250 W CPU [important] [run]
14900K (253 W), 285K (250 W) and 9950X (230 W) with the $19.99 Hyper 212: no cooler remark at all, because `COOL-TDP` needs a maker rating and that is null. Even a 190 W rated cooler only gives an info note. The site's own guide says big dual tower or 280-360 mm liquid at about 250 W.
Fix: a warning by cooler type and size when CPU power is over ~180 W and there is no rating. Say it is a rule of thumb.

#### D3. The 13th/14th gen warning misquotes Intel [important] [web]
compat.ts:201 says "Intel says every 13th and 14th gen desktop Core CPU ... needs a BIOS with microcode 0x12B". Intel's statement, as quoted by Lowyat.net (2024), lists "Core 13th and 14th Gen i5 (non-K) & i3 desktop processors" as not affected. Intel's own post now redirects, so I read the quote second-hand. Intel does still advise everyone to install the latest BIOS.
Wrong for: i3-14100/F, i5-14400/F, i5-14500. The warning also pushes them down the picker.
Fix: warning only for K-series i5, i7 and i9; an info note for the rest. Same change in src/ui/sq.ts:312.

#### D4. "Display outputs unconfirmed" on almost every board [important] [run]
`video_outputs` is empty for 53 of 55 boards, so every build without a graphics card gets a heads-up. Fix: fill it from the makers' pages, starting with the boards used in office builds.

#### D5. Power chips aren't comparable [important] [run]
Intel K chips show maximum turbo power (270K Plus "250 W", 245KF "159 W"); AMD shows TDP (9800X3D "120 W", 9600X "65 W"), while the checker itself uses 162 W for the 9800X3D. Fix: "up to N W" with one measure, or label "TDP" and "max".

#### D6. Two drives show the same slot [important] [run]
Four identical drives all say "in M2_1", including the one with no slot. The engine assigns them correctly; the row looks up by drive id. Fix: match by position.

#### D7. Smaller [nice]
- BIOS note pastes the board maker's whole list ("Per ASRock's CPU support list (Since BIOS): ... 4.70") at beginners in the 4K and Creator builds. [run]
- "Intel says extra sticks per channel" appears on AMD builds. [run]
- Fractal North: the maker's page gives 300 mm for the card with a 360 mm front radiator; the data has null and the checker estimates about 292 mm. [web/run]
- 360 mm liquid cooler in the Terra gives the right error plus an odd case-fan warning. [run]

#### Tried to break it, and it held [run]
Four M.2 drives on a three-slot board; two kits in a Mini-ITX board; 360 mm liquid cooler in the Terra; 240 mm in the A4-H2O; no graphics card with a 225F (error) and with a 7800X3D (fine); 9950X on B550; long card with a front radiator in the North.

---

### E. Picker

- **E1 [important] [run]** Search "5070 ti": the top two results are plain RTX 5070 cards, because "ti" matches "Edition". "5070ti" finds 1 of 3 cards, "9070xt" 5 of 8, "16gb" 17 of 27. "850w", "850 w gold", "fully modular" and "quiet" find nothing; "matx" finds one. Fix: match whole tokens and normalise 5070ti, 16gb/16G, 850w, mATX, modular, gold.
- **E2 [important] [run]** "A quiet white case under $100 that fits a 330 mm card" can't be answered. "white" gives 11 cases, but rows don't show colour or which colour the price is for. No colour filter, no "fits a card of N mm" filter, no "in stock" filter, nothing on noise. Fix: colour, minimum GPU length and in-stock filters.
- **E3 [important] [run]** Popular parts missing: no G.Skill or Crucial memory at all; no 7500F, 7600X3D, 5800X or 265KF. In the list without a price: 7600, 7700, 5700X3D, 5600, 265K, 12400F, RX 9070, Phantom Spirit. No priced B850 board except Mini-ITX. 257 of 365 parts have a price.
- **E4 [important] [run]** No side-by-side for two parts. Compare only takes whole builds.
- **E5 [nice] [run]** Price sort works inside each fit group with no group title, so a $99.99 i3-14100F sits below a $649 9950X.
- **E6 [nice] [run]** Some CPUs have no speed label, including the 5600X, which is in the Budget build and most wizard results under $2,200.
- **E7 [nice] [run]** /parts/ is a plain list of names and prices: no search, sort or filter, and no price date next to the price.
- **Works well:** "all 16 GB cards by price": VRAM filter plus price sort gives 27 cards from $709.99 to $2,399.99, with out-of-stock marked.

---

### F. Trust and guides

- **F1 [important] [run]** Credits contradicts itself. Its description and CREDITS.md credit the TechFuelHQ dataset (CC BY 4.0), as does the home page; its body says all specs were researched from "official manufacturer pages only". It says 358 parts, About says 365. It names four shops; the data also uses Central Computers (67 prices), Corsair (20), Adorama (10), SabrePC, NZXT and HYTE. Fix: one true statement everywhere; keep the attribution.
- **F2 [important] [web]** Windows guide: the network driver advice is under "4. Afterwards", but the problem comes up during setup, at the network screen (ASUS FAQ 1048624). Move "put the board's Wi-Fi/LAN driver on the USB stick" before step 2.
- **F3 [important] [run]** DDR4 vs DDR5 guide says "You don't really choose" and never mentions price, while 32 GB is $199.99 vs $529.99 and that decides most builds here. It calls 16 GB "office work and light use", though three gaming starters ship with 16 GB. "CL lower is quicker" only holds at the same speed [knowledge].
- **F4 [nice] [knowledge]** Power supply guide offers 80 PLUS Gold as a sign of quality. It measures efficiency only.
- **F5 [nice] [knowledge]** Socket guide: "Almost every chipset on a socket runs every CPU" needs the AM4 exceptions, and a line on upgrade paths. Its LGA1851 list leaves out the 200S Plus chips the site sells.
- **F6 [nice] [knowledge]** Build guide: say the plastic socket cover pops off by itself, the lever needs force, and never touch the pins.
- **Good:** dated prices with shop names in the builder, "not live" on every page, no frame-rate claims, speed labels with a named source, 65 rules (the count is right). The other guides (paste, cables, SSD, fans, case sizes, black screen, XMP/EXPO, slots, monitor) read as correct.

---

### G. Sharing and robustness

- **G1 [important] [run]** Links lose parts without a word. One unknown part: opens with the card missing and "1 problem to fix". Cut-off link: "4 parts to go". Upper-cased link: empty builder. `#s=garbage!!`: opens the 1440p starter as if it were the friend's build. Fix: a banner such as "1 part in this link isn't in our list", a part count in the link, and codes that ignore case.
- **G2 [important] [run]** Back leaves the builder. With the picker open, Back goes to the home page, because only `replaceState` is used. Worst on phones. Fix: push a state for picker, dialogs and part cards.
- **G3 [important] [run]** Reddit export is valid Markdown, but has no shop and no links: "$375.92 (checked Dec 28, 2026)". An empty build exports "$0" and "No compatibility problems found". Fix: `[AMD Ryzen 7 7800X3D](part page) | $375.92 @ SabrePC (Dec 28)`, and block export of an empty build.
- **G4 [important] [run]** Editing a friend's link replaces your own remembered build. Fix: keep yours and offer "Back to my build".
- **G5 [important] [run]** Saving a 31st build deletes the oldest and only says "Saved". Delete is one tap with no undo. Fix: warn at 30; add undo.
- **G6 [nice] [run]** Compare marks the lower wattage and more spare millimetres as "better", so a 5070 build beats a 5090 build on "Estimated load". No price per part. Fix: green only for price and speed class; add part prices.
- **G7 [nice] [run]** Opening a `#preset=` link while already in the builder does nothing.
- **Held:** two tabs keep separate builds after a refresh; Forward restores the build.

---

### Not checked
3D view, phone layout of the picker, screen readers, load speed, live shop prices, and the specs of individual parts beyond a few spot checks.

### Five changes that would most make me recommend it
1. Honest graphics card prices (A1), and prices that don't disappear (A2).
2. A wizard that never gets worse with more money, spends it sensibly, and never applies an old result (B1, B2, B3, B5, B6).
3. A checker that calls a weak power supply an error and a small cooler a warning (D1, D2).
4. Search and filters that work the way people type, plus the popular missing parts (E1, E2, E3).
5. Sharing as good as PCPartPicker's: shop and link per part, a message for damaged links, a working Back button (G1, G2, G3).

---

# Phones, accessibility, speed

## Phones, accessibility, speed: review of commit b9363ea (site on :4190)

How measured: Playwright Chromium, touch emulation. Widths were re-measured with Roboto (Android) and Inter (stand-in for iPhone's font),
because the test machine's fallback font (DejaVu) is wider than any phone font and exaggerates overflow. "Tried" = the fix was injected as CSS
(tryfix.mjs) or built into a temp folder (trybuild.mjs) and measured again. The repo was not touched.
Not tested: a real phone, iOS Safari, a real on-screen keyboard, a real screen reader, a real graphics chip.
The laptop was very busy (load 30-47), so times are rough. Bytes are exact.

### Ranked (B = blocker, I = important, N = nice)

1. B | part pages, phones | 160 of 365 part pages scroll sideways at 360 px (page 450 to 578 px wide). Unbreakable source link.
   base.css: `.prose a { overflow-wrap: anywhere }`. Tried: 160 -> 4. The 4 left are a spec table (asrock-b550m-pro4,
   asus-tuf-gaming-z790-plus-wifi, fractal-design-define-7-xl, msi-b550m-pro-vdh): `table.specs td { overflow-wrap: anywhere }`, not tried.
2. B | all pages 761-809 px, builder 761-862 px | header wider than the screen (builder needs 850-862 px): iPad portrait 768/810/820/834,
   landscape phones 844/852. Sideways scroll, theme and sound buttons off screen. base.css: collapse the menu at 900 px instead of 760, and
   `.site-header > * { flex-shrink: 0 }` except the spacer. Tried: 820/820 and 844/844. The second rule is also meant for the theme button,
   squeezed to 21-23 px wide at 390.
3. B | builder, landscape phone 844x390 | header 64 + 3D 300 (min-height) + total bar 85 = no parts list visible; a swipe on the 3D scrolls 0 px.
   Step-by-step: the PC is about 35 px tall. Wizard: "Find my build" below the fold. builder.css: for max-width 860 and max-height 500 use the
   desktop two-column grid (or static 3D without min-height and a one-line total bar). Not tried.
4. I | builder part rows | name column 55 px at 360, 15 px at 320; memory name cut even at 412; at 360 chips lie over the price (CPU, memory, GPU).
   Put price + date under the chips below 480 px. Tried: narrowest name 226 px at 360, none cut, list 1861 -> 1437 px. CSS in tryfix.mjs, picture m18.jpg.
5. I | builder, keyboard | focus drops to the top of the page after: picking a part, + / -, Remove, Esc in the picker, closing the part panel,
   "Find my build". builder.ts closePicker/closeCard/setBuild: remember the opener, focus the same row after renderList. tools.ts run(): focus the result.
6. I | picker | aria-modal but no focus trap: Tab past the last part and Shift+Tab before Close reach covered page buttons.
   Reuse the trap in dom.ts dialog(), or `inert` on header and main.
7. I | picker | all rows are `<button role="listitem">`, so they are not exposed as buttons. builder.ts openPicker: drop the role; div instead of aside.
8. I | part panel | cannot be opened by keyboard: exploded labels are plain divs, rows open the picker. So no store link or full specs without a mouse.
   Add a "Details" button per row that calls showCard(c); make .label3d focusable; move focus in and back.
9. I | beginner mode on phones | tapping a dotted word in a row opens the picker under the tip; 0 of 29 words are focusable; the text says "hover".
   dom.ts installTips: capture the click on .term in beginner mode (stop it, show the tip); say "tap" on touch. In picker rows a tap would pick the part (from code).
10. I | home, phones | the 3D fills y 64-418 of 844 and swallows swipes (scroll 0; same swipe on text 185 px). home.css: `touch-action: pan-y !important`
    on the canvas and zoom off, as /builds/ does (there the swipe works).
11. I | every guide/part/about page | downloads the whole parts catalog: 94 of 104 KB. Cause: dom.ts imports glossary.ts, which vite.config.ts puts in the
    "catalog" chunk. Change that test to `[\\/]src[\\/]logic[\\/](?!glossary)`. Tried in a trial build: page JS 97 -> 4.3 KB. Unit/e2e tests not run on it.
12. I | light theme | gradient text too pale: build total 1.40-2.58:1, "in 3D." 1.37-2.52, card prices 1.48-2.72; the wizard total uses the same gradient.
    Use #0f766e -> #6d28d9 in light (5.19 and 6.74 on the total bar).
13. I | home | 911 KB on a phone, 2,521 KB on desktop, without a tap. The catalog (94 KB) is there for the build cards and the 3D. Write the cards into the
    HTML (gen-pages), and with slowNet() (lite.ts) keep hero.webp until a tap.
14. I | Compare, phones | column B cut off: content 352 in 330 px at 360, 376 in 360 at 390 (Inter). `.cmp { table-layout: fixed }` + wrapping. Tried: fits at 320-390.
15. I | wizard result, phones | "Use this build" is below the fold; the picks scroll in a 34vh box inside a scrolling dialog (axe: serious, not focusable).
    Sticky .row-btns; no max-height on phones.
16. I | picker, phones | the page behind scrolls: 900 -> 1026 -> 1211. `html:has(.picker, .dialog) { overflow: hidden }`, `overscroll-behavior: contain` on the list.
17. I | builder, 200% zoom (720x450) | no list visible at the top; 17 of 63 tab stops hidden behind sticky bars (8 of 63 at 390x844).
    `html { scroll-padding: 76px 0 110px }` in the builder, plus item 3.
18. I | tap sizes at 390 | theme 23x40, Low graphics 82x20, checkboxes 22 high, beginner switch 23, power summary 22, notes 29, presets 31, Undo 31,
    case colour 30, RGB 33, Copy/Export/Save 34, filter chips 33, sort 32, picker close 42x32, price slider 16, footer links 23. Extend the `pointer: coarse` block.
19. I | first screen, builder 390x844, first visit | first part row at y 993; 256 px (30%) left for the list; the 3D controls take three rows.
    3D at about 44svh; move RGB, Reset and credits behind one "View" button.
20. I | fix bar, phones | fix bar + total = 321 px (390, 412) or 361 px (320, 360), always on top. Put the two secondary buttons side by side, shrink to one line on scroll.
21. I | menu, phones | after opening, Tab goes to the page, not the menu; Esc does not close it; no outside-tap handler in the code. dom.ts installMenu.
22. I | forced colours | beginner switch invisible, chosen wizard card not marked, light dots empty, power bar and status dot gone. Add a `forced-colors: active` block.
23. N | screen readers | one wrong pick puts 972 characters in #issues (live) plus 192 in the fix bar. Keep aria-live on the verdict line only.
    "Loading the 3D parts" stays readable after loading: .skeleton.done needs visibility: hidden.
24. N | reduced motion | shimmer still loops forever at 0.01 ms (can flicker): add `animation-iteration-count: 1 !important`. Smooth scrolls in builder.ts ignore the setting.
25. N | desktop 3D files | live site sends GLB and HDR uncompressed: HDR 410 KB (phones use a 27 KB one), GLBs 1.78 MB (1.33 MB gzipped). Try a 256 px HDR, or a gzipped pack like lite.bin.
26. N | dimmed filter chips | 3.42:1 dark, 2.47:1 light. Dashed border instead of opacity 0.4.
27. N | wizard at 320 px | budget amount past the edge (330 in 290). Let .wiz-budget wrap. Tried: fits.
28. N | "Copy link" | spills with the test font at 390 (70 in 68). Roboto at 360: 58 in 60, tight; at 320: 58 in 47, spills. Phones with a share sheet show "Share" (from code).
    Trial CSS still spilled at 320 (53 in 50): use "Copy" there.
29. N | small things | builder has no h1; wizard choices ignore arrow keys; the E key explodes the PC while the picker is open; the panel's grab handle does nothing when dragged;
    .qty and .hero-3d have aria-label without a role; empty first header cell in Compare.
30. N | small text and headers | 10.5 px exploded labels, 11.5 px "Build total" and "Out of stock", 12 px dates; address bar colour stays black in light theme;
    hero.webp and builds-img are rechecked every visit although builds-img links carry ?v=p4.

### Speed (phone 390x844, slow 4G: 562 ms, 1.44 Mbit/s; brotli like Cloudflare; no JS source maps or fonts downloaded)

4x CPU slowdown, 3D blocked (software 3D would drown the numbers):
| page | first paint | largest paint | blocking time | layout shift | sent |
|---|---|---|---|---|---|
| home | 1.6 s | 2.4 s (hero.webp) | 133 ms | 0.0007 | 364 KB, part of three.js included |
| builder | 2.3 s | 2.6 s tour text (5.5 s is the no-3D picture, caused by the test) | 1391 ms, see note | 0.015 | 216 KB |
| builds | 1.6 s | 2.2 s | 157 ms | 0.0007 | 191 KB |
| part page | 1.6 s | 1.6 s | 0 | 0.0007 | 105 KB |
| guide | 1.6 s | 1.6 s | 0 | 0.0007 | 104 KB |

With 3D, no CPU slowdown: 3D ready at 7.4 s (home) and 8.9 s (builder); 911 and 912 KB. Desktop, no throttling: 2,521 / 2,522 / 2,554 KB (home, builder, builds).
Note: in a CPU profile 611 of 621 ms of the builder's idle start-up task was webglAvailable() (dom.ts) making a test 3D context in software. I expect far less on a real chip; not measured.
First paint waits for: HTML, then dom.css + home/builder/builds.css. Scripts are modules and do not block, but the builder's side panel stays hidden until its JS has run.
Chunks (raw / brotli 11): photo 1,125 / 247 KB (only on Photo), three 822 / 189 KB (home, builder, builds; after load), catalog 617 / 86 KB (about 499 KB is parts data), builder 69 / 22 KB.
Cache: /assets immutable for a year (good), models 7 days, env and sfx 30 days, HTML and pictures rechecked each visit.

### Good already
axe: no violations on 11 static pages in both themes (desktop size). Layout shift near zero. Dialogs from dom.ts trap and return focus. Skip links and focus rings present on the 62 stops checked.
Text over the 3D view at least 4.5:1 in all four lights (dark theme run; the light run stopped before the builder).

### Evidence
sweep-*.json (overflow, tap sizes, small text), axe-*.json, shots/, contact sheets m1-m18.jpg, scripts *.mjs in this folder.
Gaps: 844 and 820 builder sweeps are missing some states; 430 light stopped at Compare; the forced-colours picker shot failed.

---

# Search and design

## v-search: search visibility + design review (29 Dec 2026, commit b9363ea, dist/ + http://127.0.0.1:4190)

Method: `crawl.mjs` parsed all 402 HTML files in dist/; `stats.mjs`, `dupes.mjs` counted; `data.mts`, `wiz.mts`, `stock.mts`,
`stale.mts` asked the site's own catalog/engine (read-only); `shoot.mjs` 44 shots (11 pages x desktop/phone x dark/light) in shots/;
`nojs.mjs` = no-JavaScript shots + bytes loaded; `render.mjs` = proof that the 3D scene can make step pictures (shots/r-*.png).
The live site's status codes and headers were checked with plain GETs. Ten standard web searches.
Not checked: real Google index status, Search Console, Lighthouse, real-GPU 3D look (the browser here draws 3D in software).

### A. What is already good (don't touch)
- 402 pages: every title and description unique, canonicals right, one h1 on every content page, no broken internal links,
  no missing alts, img sizes set, all JSON-LD parses. Sitemap: 355 URLs, no noindex pages in it, nothing indexable missing.
- Live: real 404 status, slash-less addresses 308 to the slash version, robots.txt fine.
- /builds/ is the best page of the site: one PC, one row, one decision. The rest should borrow from it.
- The guides' text is short, right in tone and has the right topics.

### B. Search findings
B1  Only /builds/* have pictures. 0 of 365 part pages and 0 of 16 guides contain an <img>. 395 of 402 pages share the same og.jpg.
B2  Part descriptions: all 322 indexable ones are over 160 characters (median 181) and the useful half is cut off. They end in the
    same sentence, and open with "specs, dimensions and compatibility notes", without one number.
B3  Part titles: 171 of 322 over 60 characters; "specs and compatibility" is what nobody types. RAM titles reach 110+.
B4  101 indexable part pages have under 150 words (31 PSU, 33 storage, 24 cooler, 13 fan): they have no "works with" part at all
    except the cooler's one line. 28 of them also have no price. 46 pairs of part pages share over 70% of their 5-word runs.
B5  277 part pages have exactly one inbound link (the /parts/ list). Guides link to parts 2 times in total and to builds 3 times
    (one guide). Part pages never link to a guide (0 of 365).
B6  /parts/#cpu etc. are fragments: there is no page for "CPUs", "graphics cards", "cases". The breadcrumb JSON-LD points at them, so
    steps 1 and 2 are the same URL for a search engine.
B7  "Motherboards for this CPU" on the 9800X3D page: first is the $566 X870E Hero; two of the eight are noindex pages nobody sells;
    the priced ones from $91 to $140 are behind "10 more in the builder". No prices, no BIOS note, although the engine knows that every
    A620/B650 board needs a BIOS check with this CPU. 79 part pages link to noindex pages this way.
B8  GPU pages: "fits 47 of the 47 cases", no case named. Case pages: "48 of the 49 cards fit", the one that doesn't is not named.
    Both sentences say the builder "also checks thickness, slots and front radiators": the thickness, width and front-radiator limits
    are empty for all 47 cases (0 values in data/parts/case.json), so thickness in mm is never checked and the front radiator is an
    estimate. /about/ line 60 ("graphics card length, thickness and height") says the same.
B9  Duplicate rows: 65 part pages (49 GPU, 16 cooler) list the same size twice ("Length 304", "Thickness", then "Length 304", "Width",
    "Thickness" again). 121 pages say "Not stated [unverified]", which reads like a contradiction. 99 pages: "one value ... Check them".
B10 No Product data on 249 priced pages. Google's product-snippet page asks for name + one of offers/review/rating; Offer needs price,
    and recommends availability, priceCurrency, priceValidUntil; a past priceValidUntil may hide the snippet. Aggregator pages are
    named as eligible. Possible honestly, see C-item 12.
B11 Six older guides have no date in the page, the Article data or the sitemap (air-cooler, ddr4-vs-ddr5, checklist, psu, case-sizes,
    cpu-socket) and no sources. 81 sitemap URLs have no lastmod, among them /, /builder/, /builds/, /guides/.
B12 Without JavaScript the home page has an empty "Start from a build that works" (the cards are made by home.ts), and /builder/ says
    "Loading the 3D parts..." for ever, with no noscript text, no h1 and 398 characters of text.
B13 Every guide, part page and even 404 downloads catalog-*.js: 616,716 bytes (105 KB gzipped) to run a menu button. Cause: ui/dom.ts
    imports `explain` from logic/glossary, and the glossary is bundled into the shared catalog chunk. The guide's own HTML is 9.6 KB.
B14 257 part pages carry a 3 KB inline eBay script in the middle of the content.
B15 FAQ and HowTo are not in Google's current list of supported result types, so don't build markup for them. ItemList on a build
    page earns no special result either; harmless. WebApplication needs a rating to show stars: never invent one.
B16 A web search for "HoloRig" and the address returned nothing about the site. That search is not Google, so index status is unknown.
    Search Console / Bing Webmaster need Joani's account: ask him.
B17 Build titles ("1080p gaming PC build") carry no price and no part, while searchers and all rivals use "$1,000", "RTX 5070", "2026".

### C. Trust problems found on the way (for the prices/engine people)
T1  1440p, SFF, 4K and Creator totals stand on Founders Edition cards at list price, stock "not known". The next cheapest card of the
    same chip in our own data: RTX 5070 $549.99 -> $899.99, RTX 5080 $999.99 -> $1,899.99, RTX 5090 $1,999.99 -> $6,999.99.
    So 1440p is $2,305 or $2,655, Creator $4,133 or $5,033, 4K $3,983 or $8,983. The pages say nothing. One line fixes it:
    "This total uses NVIDIA's own card at $549.99. We couldn't see if it was in stock. The next cheapest RTX 5070 in our list is $899.99."
T2  The RTX 5070 Founders Edition is drawn with three fans on the home page, /builds/ and the 1440p page (fan_count is null, so
    visualSpec.ts falls back to 3 for cards this long). As far as I know the real card has two; read NVIDIA's page before changing it.
T3  The Small & affordable total leans on a price of 18 Dec and disappears around 1 January; 42 part prices share that date.

### D. Design findings (looked at every shot)
D1  Parts index = wall of links. 249 underlined teal links in 3 columns, 4,726 px on desktop, 11,070 px on a phone (13 screens), no
    picture, no search, no filter, no sort by price. 185 of the links are under 24 px high on a phone.
D2  Part page = database printout. Title, grey box, 14-row table, bullets. "Add to my build" and "See it in 3D" are the same link.
    "Check current prices" repeats the price box's shop 1,500 px lower. Nothing shows the part.
D3  Guides index = 16 identical grey boxes in one column. No order, no "start here", no picture. Gap is 22 px where the CSS asks for
    10 (.prose li margin adds up). In light the cards are grey on grey while the home cards are white.
D4  Guides = text only. "How to build a PC" has nine steps and no picture, on a site whose whole point is 3D pictures of PCs.
    Every guide ends in a bare list of the 15 others.
D5  Home below the hero is the standard template: 6 icon cards (2 of them half empty because the middle one is taller), 7 build cards
    without pictures leaving a hole in the grid, 2 text cards, a CTA. 6,885 px on a phone. The builds have path-traced pictures already
    (public/builds-img, 45-60 KB each) and home doesn't use them.
D6  Light theme, home: price numbers and "in 3D." are a teal-to-violet gradient on near-white: 1.48:1 to 2.5:1. Unreadable-ish.
    "Out of stock" badge in light: #d97706 on #eaedf2 = 2.7:1.
D7  Light theme, home hero: the dark panel stops at a hard vertical line at 46% of the page (chosen on purpose in home.css:19).
D8  Build page: good text, but after the picture it is one narrow column of ten headings with bullet lists; the price is under the
    button, "Read next" and "Other builds" are bare lists. Desktop leaves 330 px empty on both sides.
D9  Footer starts at x=160, prose at 332 or 202, home at 122: three left edges.
D10 404 page is four buttons and a black void.
D11 Phone: h1 + lead + price take the whole first screen of a part page; the first useful fact (does it fit) is on screen 2.

### E. Proof that our own scene can make the pictures
render.mjs used `window.holorig.view` on /builder/: setStaged([...], false), focus("gpu"), explodeTo(1), snapshot(). All four gave a PNG
(shots/r-step3, r-step6, r-gpu, r-explode). scripts/photos.mjs already does the path-traced version of a preset (needs a real
graphics chip, about 100 s each). Check each picture against its step: in r-step3 the board already seems to show memory in the slots.

See the final report for the ranked list and the 12 page proposals.

### F. Ranked list (top 25). S = under an hour, M = a few hours, L = most of a night
1  (S) Say what the Founders Edition totals rest on (T1). Four of seven builds. Trust before traffic.
2  (M) Part pages: a drawing at the top, made at build time as inline SVG from our own numbers, to scale, no script. GPU: the card's
   length bar inside the case outlines it does and doesn't fit. Case: the longest card and tallest cooler inside it. Cooler: its height
   against case limits. PSU: a watt scale with tick marks for each chip. No other free picker shows this, and it is never fake.
3  (M) Real "works with" on every part page, from evaluate(): named links, price, one-word verdict, cheapest in stock first, never a
   noindex part. CPU: boards with BIOS note + Wi-Fi. GPU: the cases that say no, PSUs that are big enough with the right plug.
   Case: the cards/coolers that don't fit, by name. PSU: which chips it runs. Cooler: cases it is too tall for (16 air coolers x 47
   cases = 752 pairs, 115 fail). Fixes B4, B5, B7, B8 at once.
4  (S) Correct the "also checks thickness, slots and front radiators" sentence on GPU pages and /about/ (B8), or fill the case data.
5  (M) Nine category pages (/parts/graphics-cards/ ...) instead of #fragments: h1, two sentences on how to choose, a table with the
   three facts that matter, sort + filter, links to the guide. /parts/ becomes nine picture tiles + a search box + "Show all".
6  (S) Titles and descriptions from the data. "ASUS Prime RTX 5070 OC: size, PSU and cases that fit". "304 mm long, 2.5 slots, 250 W,
   one 16-pin plug, ASUS asks for a 750 W PSU. Fits all 47 cases in our list by length." Case: "Fractal Design North: what fits".
   RAM: drop "AMD EXPO & Intel XMP Grey" from the title. Keep under 60 / 155.
7  (M) Step pictures for "How to build a PC": nine shots of the same PC, one part more each time (setStaged + photo mode). Same set
   gives RAM slots, fan direction (with SVG arrows), power plugs. WebP ~30 KB, lazy. Link each step to that step in the builder.
8  (S) Break the 617 KB catalog out of static pages: import the glossary only where it is used, or give it its own chunk (B13).
9  (M) Home: replace the six icon cards by three wide rows, each a real moment from the scene: (a) short card -> long card with the mm
   counter, (b) the red "358 mm / 341 mm" case and the fix, (c) Explode. Text left, picture right, alternating. Drop "Private by
   default" and "Share" to one line under the hero.
10 (S) Home builds: static HTML with the pictures we already have, cheapest first, 1 large (1440p) + 6 small, linking to /builds/<id>/
   and the builder. Fixes the empty no-JS section (B12), the grid hole and the missing internal links.
11 (S) Light theme: price and "in 3D." gradient -> solid #0f766e or a darker gradient; "Out of stock" -> --warn-text (D6).
12 (M) Product + Offer data on parts with a current price: price, USD, seller name and URL, availability only when known,
   priceValidUntil = checked date + 14 days (the site's own rule); STALE_SCRIPT must remove it together with the price.
13 (S) Guides index: "Your first PC in 5 steps" path (choose budget -> check fit -> buy checklist -> build -> Windows) as numbered
   picture cards, then three groups: Choose, Build, Fix. "Black screen?" gets its own red-tinted card at the top right.
14 (S) Guides <-> parts <-> builds links: each category page and part page gets its one relevant guide; each guide gets 3 real parts
   ("Short cards in our list: ..."), generated from data. Replace the 15-link list by 3 related guides.
15 (S) One Open Graph picture per guide group and per part category; builds already have theirs.
16 (S) Remove double size rows, "Not stated [unverified]" -> "Not published by AMD", "one value ... check it" (B9).
17 (S) Build titles and h1 with the facts people type: "1440p gaming PC build (about $2,300): RTX 5070 + Ryzen 7 7800X3D". Generate at
   build time; leave the price out when a price is stale.
18 (M) Build page on desktop: two columns. Left sticky: picture, total, button, a stacked bar "where the money goes" (1440p: 24% card,
   23% memory). Right: the parts. Hovering a part lights it up in the picture (we have the 3D focus shots).
19 (S) /builder/: visually hidden h1, a noscript message, and a short text for search under or in the noscript (B12).
20 (S) Dates: "Checked on" for the six old guides after really re-checking them, plus sources; lastmod for /, /builds/, /parts/ (B11).
21 (S) Part page order on phone: smaller h1 (28 px), price + one button in one row, then the fit drawing, then specs. One button, not
   two that do the same; move sources into a <details>.
22 (S) Three-fan Founders Edition (T2): check NVIDIA's page, set fan_count.
23 (S) Hero in light theme: keep the dark studio but as an inset rounded panel (24 px margin, 24 px radius) instead of a hard edge.
24 (S) Align footer, home and prose to one left edge; undo the double gap in the guide list.
25 (S) 404: the exploded PC picture with "This part doesn't fit anywhere" + search box for parts.
Ask Joani: Search Console + Bing Webmaster (account), own domain (money). Without the first nobody knows whether pages are indexed.

### G. The 12 pages (order = value). None promises a ranking.
Rule for all: made from data/parts + evaluate() at build time, dates visible, page not generated when prices or data are missing.
Numbers come from final.mts, wiz.mts, stock.mts, bios.mts.

1  /graphics-cards/rtx-5070/ "RTX 5070: every card compared, the PSU it needs and the cases it fits". All listed cards of the chip: mm,
   slots, W, plug, the maker's PSU figure, dated price; length bars; cases that block one; Tom's Hardware line; builds that use it.
   Useful oddity: NVIDIA asks for 650 W, ASUS for 750 W, same chip. Same template only for chips with 3+ cards: 5070 Ti (4), 5080 (5),
   5060 Ti (10), 5060 (4), 5090 (3), 9070 XT (8), 9060 XT (5), B580 (4). One strong page per chip above thin single-card pages.
2  /guides/which-psu-for-which-graphics-card/ "What power supply do I need? A table for current graphics cards". 12 chips x 3 CPU
   classes from power.ts (5070 + 9800X3D: 462 W load, 650 W PSU; 5070 + i9-14900K: 800 W), plug, cheapest listed PSU with that plug.
   The sum is shown, not only the answer.
3  /guides/will-my-graphics-card-fit/ "Will this graphics card fit my case?" Two selects, drawing to scale, full table without script.
   By length only 65 of 2,303 pairs fail and 10 cases cause all of them: list them. ONE page, not 2,303 "X in Y" pages (nearly all
   would say yes: doorway pages).
4  /guides/will-my-cpu-cooler-fit/ "Will this CPU cooler fit my case?" 16 air coolers x 47 cases, 115 of 752 fail (15%); the NH-D15 G2
   is too tall for 16. Also which CPUs come with a cooler.
5  /builds/1000/ "$1,000 gaming PC build". The engine finds $952 (Ryzen 5 5600X, Arc B570, 1 TB). Hand-check it, write the why, show what
   the next $100 buys.
6  /builds/1500/ "$1,500 gaming PC build". Engine: $1,482 with the RTX 5070 Founders Edition on AM4. Needs T1's sentence, a plan B
   without that card, and a human look at pairing it with a 5600X.
7  /guides/gaming-pc-under-800/ "Can you build a gaming PC for $800 right now?" Honest no: with our prices the engine finds nothing at
   $800; its cheapest complete gaming PC is $862. What each part costs, what to reuse, when used or prebuilt is smarter.
8  /guides/motherboard-for-ryzen-7-9800x3d/ "Which motherboard for the Ryzen 7 9800X3D?" All 18 AM5 boards: price, size, Wi-Fi, Flashback,
   and which A620/B650 boards may need a BIOS update first. One pick per need. More CPUs only where the answer differs.
9  /guides/do-i-need-a-bios-update/ "Will my motherboard need a BIOS update for this CPU?" Rules exist for AM4, AM5, LGA1700 and LGA1851,
   plus Flashback per board. Pick CPU + board, get the answer and the steps, with makers' links.
10 /compare/rtx-5070-ti-vs-rx-9070-xt/ "RTX 5070 Ti vs RX 9070 XT: price, size, power and plugs". 4 vs 8 real cards, dated prices from
   $1,499.99 vs $999.99, W, plugs, PSU, cases, Tom's bands with date. Says we have no FPS of our own. At most 3-4 such pairs.
11 /guides/how-much-does-a-pc-cost/ "What a gaming PC costs right now, part by part". Stacked bars of the seven builds (graphics card
   24-50%, memory 12-26%), cheapest dated memory (16 GB DDR4 $104.99, 16 GB DDR5 $249.99, 32 GB DDR5 $529.99), and what totals leave out.
12 /guides/pc-parts-glossary/ "PC part words, in plain English". The 50 terms in logic/glossary.ts, each with an example from the catalog
   and a link to its guide; part pages link their spec names to it.
Upkeep: prices hide after 14 days, so 5, 6, 7 and 11 need a price check every two weeks or must fall back to parts without totals.
