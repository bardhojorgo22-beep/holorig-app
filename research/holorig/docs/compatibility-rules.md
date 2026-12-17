# HoloRig build checker: compatibility rules

Researched 2026-12-17 by Vision (research worker). This is the spec for HoloRig's build checker.

How to read this file:
- Each section starts with a **plain-English** version (with an example), then a **technical** version a developer can turn into code.
- Every claim has a source tag like **[S3]**. The tag points into the **Sources** list at the bottom, which has the URL and the date read.
- Official sources are AMD, Intel, NVIDIA, Intel's ATX PSU design guide, and motherboard maker spec pages. Tech press is used only as backup and is tagged **(press)**.
- **(unverified)** means I could not confirm it on a source this session. Treat those as best practice and make them warnings or info, never errors. The search and fetch budgets for this session ran out partway through (see the end of the file). Most unverified items are common knowledge, but the rule here is no guessing, so they stay marked.
- Field names match `/mnt/project-files/holorig/data/SCHEMA.md` (e.g. `cpu.specs.socket`, `motherboard.specs.m2_slots`). Fields the schema doesn't have yet are marked **NEW FIELD**.

Severity meanings:
- **error**: the build won't physically fit, won't boot, or won't power on. Block "build complete".
- **warning**: it can work but needs action (a BIOS update, an adapter, a setting) or may be unstable or underpowered.
- **info**: a heads-up (lost lanes, lower speed, something to buy).

---

## 1. Sockets, chipsets and CPU generations

### Plain English
The CPU has to physically fit the motherboard socket (AM5, AM4, LGA1700, LGA1851). Even when the socket matches, the board's BIOS has to know the CPU. Older boards often shipped with a BIOS that came out before newer CPUs, so they need an update first.

Example: a Ryzen 7 9700X fits every AM5 board. An early B650 board from 2022 may need a BIOS update before it can boot it. A Ryzen 5 5600X in an old B350 board needs a special BIOS from the board maker. Some B350/A320 boards never got one.

### Technical

**1a. Socket match (error)**
- `cpu.specs.socket == motherboard.specs.socket`. The socket values are `"AM5" | "AM4" | "LGA1700" | "LGA1851"`.
- None of these four sockets accepts another's CPUs. Each is a different physical socket: AM5 is "1718-pin LGA" [S2], LGA1700 CPUs are "FCLGA1700" [S12], LGA1851 CPUs are "FCLGA1851" [S13].

**1b. AM5 chipset/CPU matrix** [S1][S2][S11]
| Chipset | GPU slot PCIe (CPU) | NVMe PCIe (CPU) | USB4 | CPU OC | Memory OC |
|---|---|---|---|---|---|
| X870E | 5.0 | 5.0 | standard | yes | yes |
| X870 | 5.0 | 5.0 | standard | yes | yes |
| B850 | 4.0 | 5.0 | optional | yes | yes |
| B840 | 4.0 | 4.0 | optional | no | yes |
| X670E | 5.0 | 5.0 | optional | yes | yes |
| X670 | 4.0 | 5.0 | optional | yes | yes |
| B650E | 5.0 | 5.0 | — | yes | yes |
| B650 | 4.0 | 4.0 (5.0 optional) | — | yes | yes |
| A620 / A620A | 4.0 | 4.0 | optional | no | yes (EXPO "on select" boards) |

- AMD: with the 600- and 800-series chipsets, all AM5 boards work with all AM5 processors. **600-series boards may need a BIOS update for Ryzen 8000 and 9000** [S1].
- The Ryzen 7 9700X page lists supported chipsets "A620, X670E, X670, B650E, B650, X870E, X870, B840, B850" [S11].
- Rule `CPU-AM5-BIOS` (warning): if `motherboard.specs.chipset in {A620, B650, B650E, X670, X670E}` and the CPU series is in {Ryzen 8000, Ryzen 9000}, show "This board may need a BIOS update for this CPU. Check the board's CPU support list for the minimum BIOS." Use `motherboard.specs.bios_update_notes` if filled, to show the exact version.
- 800-series (B840/B850/X870/X870E) + Ryzen 7000/8000/9000: no warning, unless the board's own `bios_update_notes` says so. Newer CPU launches (for example Ryzen 9000X3D refreshes) can still need a newer BIOS. Keep that data-driven through `bios_update_notes` (unverified for any specific SKU).
- Rule `CPU-AM5-RYZEN8000-LANES` (info): Ryzen 8000 (APU) chips give fewer CPU PCIe lanes. On example boards, M.2_2 and M.2_3 are disabled with Ryzen 8000 [S16]. The x16 slot runs at PCIe 4.0 x8 with Ryzen 8700/8600/8400 and PCIe 4.0 x4 with Ryzen 8500/8300, and M2_2 is unavailable with 8500/8300 [S17]. If the CPU is Ryzen 8000, show "Some M.2 slots and full GPU bandwidth are not available with Ryzen 8000 APUs on this board. Check the manual." Make it a hard per-slot rule only if board data lists per-CPU slot availability (**NEW FIELD** `m2_slots[].unavailable_with`: array of CPU series).

**1c. AM4 chipset/CPU matrix** (AMD's own table, as shown on amd.com [S3])
| Chipset | Ryzen 1000 | Ryzen 2000 | Ryzen 2000 G | Ryzen 3000 | Ryzen 3000 G | Ryzen 4000 | Ryzen 5000 |
|---|---|---|---|---|---|---|---|
| X570 | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| B550 | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| A520 | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| X470 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| B450 | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| X370 | ✓ | ✓ | ✓ | beta BIOS | ✓ | beta BIOS | beta BIOS |
| B350 | ✓ | ✓ | ✓ | beta BIOS | ✓ | beta BIOS | beta BIOS |
| A320 | ✓ | ✓ | ✓ | ✗ | ✓ | beta BIOS | beta BIOS |

"beta BIOS" = AMD's wording "Selective Beta BIOS update needed". AMD also says "not all processors are supported on every chipset, and support may require a BIOS upgrade" and "check with your manufacturer" [S3].
Note: on AMD's page, the X470 row shows ✓ for every column, and the X570 row shows ✗ for Ryzen 1000 and 2000 G. That's copied as shown.

- Rule `CPU-AM4-MATRIX` (error): look up `(chipset, cpu.series)`. ✗ → error "AMD does not support this CPU on this chipset."
- Rule `CPU-AM4-300-BETA` (warning): X370/B350/A320 + Ryzen 4000/5000 (or X370/B350 + 3000) → "Needs a specific BIOS from the board maker. Not every 300-series board got one. Check this exact board's CPU support list." MSI's example: its 300-series boards need BIOS based on "AMD AGESA COMBO PI V2 1.2.0.7" for Zen 3 [S5].
- Rule `CPU-AM4-5000-BIOS` (warning): 400-series (X470/B450) or 500-series (X570/B550/A520) + Ryzen 5000 → "Boards made before Ryzen 5000 may need a BIOS update." Minimum firmware: 500-series needed AGESA ComboAM4v2 1.0.8.x (press) [S6]. 400-series support came through beta 1.1.0.0, then official 1.1.9.0/1.2.0.0 BIOS (press) [S7].
- Ryzen 5000X3D (5800X3D, 5700X3D) on 300/400-series: AMD's page has no special footnote. Treat it like Ryzen 5000 above and rely on the board's CPU support list. Board makers announced 5800X3D support for X370/B350/A320 via BIOS updates (press, headline only, not opened) [S8].
- The 300-series boards that dropped older CPUs to fit Ryzen 5000 in the BIOS chip: (unverified). Don't build a rule for it.

**1d. LGA1700 (Intel 600/700 series, 12th to 14th gen)** [S9][S10][S14]
- Intel says 600- and 700-series boards may "require a BIOS update to boot the Intel Core desktop processors (13th and 14th gen)". It recommends updating the BIOS **before** installing the new CPU [S9].
- Intel: "Intel Z690 chipset-based motherboards may not boot with the recently launched 13th Gen" processors, so update the BIOS [S10].
- The 14th-gen reference guide says "Intel 600 & Intel 700 Chipset-Based Motherboard Support" and "Check motherboard vendor for compatible BIOS" [S14].
- Rule `CPU-LGA1700-BIOS` (warning): 600-series chipset (Z690/H670/B660/H610) + 13th/14th gen → "Needs a BIOS update before this CPU will boot." 700-series (Z790/B760/H770) + 14th gen → same warning, softer wording ("may need"), because early 700 boards predate 14th gen [S9].
- Rule `CPU-LGA1700-0X12B` (warning, CPU-only): any 13th/14th-gen desktop Core CPU → "Update to a BIOS with Intel microcode 0x12B (or newer) to prevent the Vmin Shift instability." Intel: 0x12B "encompasses 0x125 and 0x129" plus a fix for elevated idle voltage, and "must be loaded via BIOS update". 13th/14th-gen **mobile** and Arrow Lake are unaffected [S15]. Intel's post calls this the desktop processor issue, so apply it to all 13th/14th-gen desktop SKUs.
- 12th gen on 600/700 boards: fine at socket level. Older 700 boards are fine with 12th gen (unverified that no BIOS is ever needed; Intel says upgrading between 12th, 13th and 14th gen "may require a BIOS update" [S9]).

**1e. LGA1851 (Intel 800 series, Core Ultra 200S)** [S13][S18][S19][S20]
- Core Ultra 200S CPUs are "LGA 1851 with Intel 800 Series Chipset" [S18]. The 800-series chipsets named by board makers: Z890, B860, H810, plus the business chipsets W880 and Q870 [S20].
- The **Core Ultra 200S Plus** refresh (e.g. 270K Plus, 250K/KF Plus) is listed by Intel [S18]. ASUS says W880/Z890/Q870/B860/H810 boards support it "with updated BIOS releases" (announced 2026-03-24) [S20].
- Rule `CPU-LGA1851-PLUS-BIOS` (warning): any 800-series board + a "200S Plus" CPU → "Update the BIOS first (released from about March 2026)."
- LGA1700 CPU in an LGA1851 board, or the reverse → error via `1a`.

**1f. BIOS Flashback: the fix for "needs a BIOS update" when you have no supported CPU**
- Plain English: some boards have a button on the back. You put the BIOS file on a USB stick, plug it into a marked port, press the button, and the board updates itself. You don't need an older CPU to do it.
- MSI names this "Flash BIOS button" as an update method next to M-Flash [S5]. That it works **without a CPU or RAM installed** is (unverified) this session. Every major maker markets it that way, but I couldn't open a page that states it.
- Logic: when a BIOS warning fires (`CPU-AM5-BIOS`, `CPU-AM4-*`, `CPU-LGA1700-BIOS`, `CPU-LGA1851-PLUS-BIOS`):
  - if `motherboard.specs.bios_flashback == true` → append "This board has BIOS Flashback, so you can update it without a compatible CPU."
  - else → upgrade the severity wording: "This board has no BIOS Flashback. You'd need an older supported CPU, or a shop to update it, unless it already ships with a new BIOS." Keep it a **warning**, not an error (new stock often ships updated).

---

## 2. Memory: DDR4 vs DDR5

### Plain English
RAM has to be the type the motherboard takes. AM5 and LGA1851 boards are DDR5 only. AM4 is DDR4 only. LGA1700 boards come in DDR4 versions and DDR5 versions, so check the board, not the CPU. You can't mix DDR4 and DDR5. A kit's advertised speed (like 6000 MT/s) needs EXPO/XMP turned on in the BIOS. Using 4 sticks usually means lower speeds than 2.

Example: a Ryzen 7 9700X runs DDR5-5600 officially with 2 sticks, but only DDR5-3600 officially with 4 [S11].

### Technical
**2a. Type match (error)**: `ram.specs.type == motherboard.specs.memory_type`.
- AM5: DDR5 only [S1][S2]. AM4: DDR4 [S3]. LGA1851: DDR5 only. Intel lists "Up to DDR5 6400 MT/s" with no DDR4 for Core Ultra 9 285K [S13], and the Core Ultra guide lists only DDR5 [S19]. LGA1700: the CPU supports both ("Up to DDR5 5600 MT/s / Up to DDR4 3200 MT/s" on the i9-14900K) [S12][S14], so **the board decides**. Use `motherboard.specs.memory_type`.
- DDR4 and DDR5 sticks are physically keyed differently and won't fit each other's slots (unverified).
- Also check `cpu.specs.memory_types` includes `ram.specs.type` (error). This catches data mistakes.

**2b. Stick count (error)**: `ram.specs.sticks (summed over all kits) <= motherboard.specs.dimm_slots`.
**2c. Capacity (error)**: total GB `<= motherboard.specs.max_memory_gb`. Also check `cpu` max memory if you add it (**NEW FIELD** `cpu.specs.max_memory_gb`; e.g. 14900K: 192 GB [S12], 285K: 256 GB [S13]).

**2d. Mixing kits (warning)**: more than one RAM item in a build → "Mixing kits isn't guaranteed to work even if they're the same model. Buy one kit with all the sticks you need." (unverified; common board-maker advice.)

**2e. Speed and profiles (info)**
- Official (JEDEC) CPU speeds: Ryzen 9000 = DDR5-5600 at 2 DIMMs (1R or 2R), DDR5-3600 at 4 DIMMs [S11]. Intel 14th gen = DDR5-5600 / DDR4-3200, "associated with 1 DIMM per Channel (1DPC)", and "additional DIMM loading on any channel may impact maximum memory speed" [S14]. Core Ultra 200S = DDR5-6400 1DPC (CUDIMM) with the same 1DPC note [S19]. The 245K/245KF, 270K Plus and 250K/KF Plus are listed at DDR5-7200 [S18].
- Rule `RAM-SPEED-OVER-SPEC` (info): `ram.specs.speed_mts > cpu.specs.max_memory_speed_ddr5/ddr4` → "This kit runs above the CPU's official speed. Turn on EXPO/XMP in the BIOS. The rated speed isn't guaranteed." AMD lists "AMD EXPO technology" as an AM5 feature [S2]. Overclocking "will void any applicable AMD product warranty" [S2]. XMP is Intel's equivalent (unverified this session).
- Rule `RAM-PROFILE-MISMATCH` (info): AMD build + kit `profiles` has only XMP → "Most XMP kits work on AMD, but EXPO kits are tested for it" (unverified). Intel build + EXPO-only kit → same idea (unverified).
- Rule `RAM-A620-OC` (info): A620 board + kit speed above the CPU's official speed → "A620 supports memory overclocking (EXPO) only on select boards" [S1].
- Rule `RAM-4DIMM` (warning): 4 sticks (2 per channel) and kit speed above the 4-DIMM official speed (AMD: 3600 for Ryzen 9000 [S11]) → "With 4 sticks, expect to run well below the kit's rated speed." For Intel, use the same warning without a number: Intel only says speed "may" drop and points to a separate design spec [S14][S19].
- Ryzen 9000 note: above DDR5-6000, the memory controller switches to a 1:2 FCLK:MCLK divider (press) [S21]. Optional info for kits above 6000 on AM5.

**2f. CUDIMM (info)**
- Intel's Core Ultra 6400 MT/s rating is for CUDIMM (clocked unbuffered DIMM) at 1DPC [S19]. Z890 boards like the ASUS ROG STRIX Z890-E list "Clocked Unbuffered DIMM (CUDIMM) support" [S22].
- Rule `RAM-CUDIMM` (info): if **NEW FIELD** `ram.specs.cudimm == true` and the platform isn't LGA1851 → "CUDIMM kits on other platforms run without the clock driver's benefit (bypass mode), if supported. Check the board's QVL." (unverified for AM5/LGA1700.) If LGA1851 and `motherboard.specs.cudimm_support` (**NEW FIELD**) is false → warning.
- Also check for ECC/RDIMM (server memory won't work on these consumer boards: (unverified)). Add `ram.specs.registered` only if you list server RAM. Not needed now.

---

## 3. M.2 / SATA / PCIe lane sharing

### Plain English
A CPU and chipset only have so many PCIe lanes. Board makers wire some slots to share them, so using one thing can slow down or switch off another. It's very common: every one of the four spec pages I opened had at least one sharing note. Typical patterns:
- Using a certain M.2 slot drops the main graphics slot from x16 to x8 (high-end X870E and Z890 boards).
- Using a certain M.2 slot halves the rear USB4 ports' bandwidth, or turns them off (X870).
- Using a certain M.2 slot slows or disables a small PCIe slot or some SATA ports.

Example: on the ASUS ROG STRIX X870E-E, putting an SSD in M.2_2 or M.2_3 makes the GPU slot run at x8 [S16].

### Technical
**Real examples (manufacturer spec pages):**
1. **ASUS ROG STRIX X870E-E GAMING WIFI** [S16]: "M.2_2 & M.2_3 slots share bandwidth with PCIEX16(G5)". If either one is in use, "PCIEX16(G5) will run in x8 mode". "M.2_2 & M.2_3 will be disabled when using AMD Ryzen 8000 Series".
2. **ASUS ROG STRIX Z890-E GAMING WIFI** [S22]: "M.2_3 & M.2_4 slots share bandwidth with PCIEX16(G5)". When occupied, "PCIEX16(G5) will run x8 only". M.2_7 supports "PCIe 4.0 x4 & SATA modes".
3. **MSI MAG X870 TOMAHAWK WIFI** [S17]: "USB 40Gbps Type-C ports on the back panel and M2_2 slot share PCIe 5.0 x4 bandwidth". Both run at PCIe 5.0 x2 when M2_2 is used. Switching M2_2 to x4 in the BIOS "will disable the USB 40Gbps Type-C ports". Also: "PCI_E3 slot will run at x2 speed when installing device in the M2_3 slot".
4. A board where an M.2 slot disables SATA ports: a very common pattern on chipset-wired M.2 slots, especially ones that accept SATA M.2 drives (unverified). I tried to open a spec page with that footnote (ASUS ROG STRIX B550-F), but the fetch budget ran out. None of the three pages above has a SATA-disable footnote.

**Data model:** the schema already has `motherboard.specs.lane_sharing_notes` (strings). For the checker, add a structured **NEW FIELD** `motherboard.specs.lane_sharing_rules`:
```json
[{ "when_used": "M.2_2", "affects": "PCIEX16_1", "effect": "x8" },
 { "when_used": "M.2_3", "affects": "PCIEX16_1", "effect": "x8" },
 { "when_used": "M.2_2", "affects": "USB4_REAR", "effect": "half_bandwidth" },
 { "when_used": "M.2_3", "affects": "SATA_5,SATA_6", "effect": "disabled" }]
```
`effect` ∈ `x8 | x4 | x2 | half_bandwidth | disabled`.

**Slot assignment algorithm:**
1. Sort the build's NVMe drives by `pcie_gen` descending. Assign each to the free M.2 slot with the highest gen that fits its form factor (2c). Prefer slots that trigger no rule, then slots whose rule only hits things the build doesn't use.
2. Assign SATA drives to SATA ports not disabled by step 1. If too few → `STO-SATA-PORTS` (error if SATA drives > usable ports, else fine).
3. If the only remaining option triggers `affects == primary x16` with `effect x8` and a GPU is present → `LANE-GPU-X8` (info: "Your GPU slot will run at x8. The performance hit is usually small on PCIe 5.0" (unverified magnitude)).
4. If M.2 drives > `m2_slots.length` → error `STO-M2-COUNT`.
5. If a USB4 sharing rule fires → info `LANE-USB4`.
6. Show the user which slot each drive went into.

**3a. Drive gen vs slot gen (info)**: a Gen5 SSD in a Gen4 slot works at Gen4 speed (backward compatible) (unverified; standard PCIe behaviour). Info only.

**3b. M.2 key and size**
- Board pages list supported lengths per slot, e.g. "2242/2260/2280", "2242/2260/2280/22110", "22110/2280" [S16][S17][S22]. Use `m2_slots[].sizes`.
- Rule `STO-M2-SIZE` (error): the drive's length (from `storage.specs.form_factor`, e.g. "M.2 2280" → 2280) must be in the slot's sizes list. 22110 drives only fit slots that list 22110.
- 2230 drives (Steam Deck style) in a 2280-only slot: fit only if the board has a 2230 standoff position or the user adds an adapter (unverified). → warning, not error, when 2230 isn't listed.
- SATA M.2 drives: need a slot that says "SATA mode" (e.g. Z890-E M.2_7 [S22]). **NEW FIELD** `m2_slots[].sata` (bool). Error if a SATA M.2 drive goes into a slot without SATA mode.
- Keying: NVMe drives are M-key (unverified). Not worth a rule, since all listed drives are M-key.

**3c. Gen5 SSD heatsinks (warning)** (unverified, no maker source opened)
- Many Gen5 SSDs ship with tall heatsinks or fans, and boards ship their own M.2 heatsinks. Using a drive's own heatsink usually means removing the board's. A tall drive heatsink in the slot right under the CPU socket can hit big air-cooler fans, or sit under the GPU's backplate.
- Rule `STO-GEN5-HEATSINK` (warning): `storage.specs.pcie_gen == 5 && storage.specs.heatsink == true` → "Check clearance: this drive's heatsink may replace the board's and can clash with a large air cooler or the GPU." Add **NEW FIELD** `storage.dimensions.height_mm` to make it a measured check later.

---

## 4. GPU power connectors

### Plain English
Graphics cards get up to 75 W from the slot. Anything more comes through power cables: 8-pin cables (150 W each) or one 16-pin cable (12VHPWR, now called 12V-2x6, up to 600 W). The PSU must have enough of the right cables, or you use the adapter that comes with the card.

Example: an RTX 5080 needs one 16-pin cable rated 450 W or more, or three separate 8-pin cables into the included adapter [S25].

### Technical
**Facts:**
- PCIe slot: up to 75 W [S23]. 6-pin (2x3): 75 W. 8-pin (2x4): 150 W. An 8-pin header also accepts a 6-pin plug for backward compatibility [S23].
- 12V-2x6 / 12VHPWR: the sense pins tell the card how much it may draw [S23]:
  | SENSE0 | SENSE1 | Initial power | Max sustained |
  |---|---|---|---|
  | Ground | Ground | 375 W | 600 W |
  | Open | Ground | 225 W | 450 W |
  | Ground | Open | 150 W | 300 W |
  | Open | Open | 0 W | 0 W |
- 12V-2x6 replaced 12VHPWR. The PCB header was renamed because its internal pin lengths changed, and **the cable plug side is unchanged** [S23]. So a 12VHPWR cable plugs into a 12V-2x6 card. "New power supply designs should mount only the 12V-2x6 connector and the 12VHPWR connector should be deprecated" [S23]. The connector "requires 16 AWG wire" at 9.2 A per pin [S23].
- NVIDIA's own figures (8-pin adapter count = power class / 150 W):
  | Card | TGP | Required system power | Cables |
  |---|---|---|---|
  | RTX 5090 | 575 W | 1000 W | 4x 8-pin (adapter supports 3 or 4) or 1x 600 W Gen5 cable [S24] |
  | RTX 5080 | 360 W | 850 W | 3x 8-pin or 1x ≥450 W Gen5 cable [S25] |
  | RTX 5070 Ti | 300 W | 750 W | 2x 8-pin or ≥300 W Gen5 cable [S26] |
  | RTX 5070 | 250 W | 650 W | 2x 8-pin or ≥300 W Gen5 cable [S26] |
  NVIDIA: "Recommend PCIe CEM 5.1 compliant PSU" [S24][S26].

**Rules:**
- Parse `gpu.specs.power_connectors` into **NEW FIELDS** `gpu.specs.pcie_8pin_needed`, `gpu.specs.pcie_6pin_needed`, `gpu.specs.connector_16pin_needed` (0/1), `gpu.specs.connector_16pin_watts` (300/450/600).
- `PWR-GPU-8PIN` (error): 8-pin card. `psu.specs.pcie_8pin_count >= gpu.pcie_8pin_needed + gpu.pcie_6pin_needed` (6+2-pin cables serve both).
- `PWR-GPU-16PIN` (decision):
  - if `psu.specs.connector_12v2x6_count >= 1` → OK. If the PSU cable's rating is known (**NEW FIELD** `psu.specs.connector_16pin_watts`) and it's below `gpu.connector_16pin_watts` → error.
  - else if `psu.specs.pcie_8pin_count >= ceil(gpu.connector_16pin_watts / 150)` → **warning** "Use the adapter in the box with N separate 8-pin cables."
  - else → error "PSU doesn't have enough PCIe cables for this card."
- `PWR-GPU-PIGTAIL` (info, shown when `gpu.specs.board_power_w > 225` and the card or adapter needs ≥2 8-pin plugs): "Use a separate PSU cable for each 8-pin plug. Don't use both ends of one daisy-chained (pigtail) cable." Seasonic: for "High power graphics cards (above 225 Watts)", it "highly recommends the use of two (or three) separate PCIe cables", and says to use only the PSU's own cables [S28]. Seasonic's page doesn't use the word "daisy-chain". The pigtail wording is my reading of "separate cables". NVIDIA also specifies "4x PCIe 8-pin cables" (separate cables) for the RTX 5090 adapter [S24]. When counting, treat `pcie_8pin_count` as the number of **separate cables**. If a PSU lists "x connectors on y cables", store **NEW FIELD** `psu.specs.pcie_8pin_cables` and use that instead.
- Modular cables: "use only cables provided by" the PSU maker [S28]. Modular PSU cables from different brands or series aren't interchangeable (unverified beyond that quote; rule not needed, HoloRig doesn't list loose cables).
- `PWR-GPU-16PIN-SEAT` (info): for 16-pin cards → "Push the 16-pin plug in all the way until it clicks." The design guide revised "12V-2x6 cable plug connection recommendations" in rev 2.1a [S23]. The exact seating/bend text is (unverified); the section wasn't readable.

---

## 5. ATX 3.0 / 3.1 basics

### Plain English
ATX 3.x is the current PSU standard. It made PSUs handle the very short power spikes modern GPUs create, and added the native 16-pin GPU cable. ATX 3.1 renamed that connector to 12V-2x6 after small pin-length changes. Older (ATX 2.x) PSUs still work, but they need more wattage headroom and use adapters for 16-pin cards.

### Technical
- Source: Intel "ATX Version 3 Multi Rail Desktop Platform Power Supply Design Guide", doc 336521 [S23][S27]. Revision history:
  - **Rev 2.0 (Feb 2022)**: added the PCIe add-in card section, the 12VHPWR connector and transient tables.
  - **Rev 2.1 (Sep 2023)**: renamed the 12VHPWR header to 12V-2x6 (pin lengths changed; plug unchanged), aligned to PCIe CEM 5.1.
  - **Rev 2.1a (Nov 2023)**: revised the 12V-2x6 plug connection recommendations.
- The marketing names "ATX 3.0" = rev 2.0 and "ATX 3.1" = rev 2.1/2.1a are the industry convention (unverified mapping; Intel's page shows only revision numbers [S27]).
- Power excursion (12 V rail, % of rated power the PSU must survive) [S23]:
  | Duration | ≤450 W PSU or no 12V-2x6 | >450 W PSU with 12V-2x6 |
  |---|---|---|
  | 100 µs | 150% | 200% |
  | 1 ms | 145% | 180% |
  | 10 ms | 135% | 160% |
  | 100 ms | 110% | 120% |
- Hold-up time: 12 ms at 100% load required, 17 ms at 80% recommended [S23]. Press reports ATX 3.1 relaxed hold-up compared with 3.0 (unverified).
- Rules:
  - `PSU-ATX3-RECOMMEND` (info): GPU `board_power_w >= 300` and `psu.specs.atx_version` not in {"ATX 3.0", "ATX 3.1"} → "An ATX 3.x PSU with a native 12V-2x6 cable is recommended for this card." NVIDIA recommends PCIe CEM 5.1 PSUs [S24].
  - `PSU-12VHPWR-OK` (none): a 12VHPWR PSU cable + 12V-2x6 card is compatible (plug unchanged [S23]), so no error.
  - Use ATX version in the wattage headroom (section 6).

---

## 6. PSU wattage estimation

### Plain English
Add up the CPU's maximum power, the GPU's board power, and about 75 W for everything else. Then add headroom, because GPUs spike briefly far above their rating and PSUs run best well below their limit. If the GPU maker gives a recommended PSU size, never go below it.

Example: RTX 5070 (250 W) + Ryzen 7 9700X (about 88 W PPT, unverified) + 75 W ≈ 413 W load. × 1.3 ≈ 540 W, but NVIDIA says 650 W [S26], so HoloRig recommends 650 W.

### Technical
**Inputs**
- `cpu_w` = `cpu.specs.max_power_w` (Intel: Maximum Turbo Power, e.g. 14900K 253 W [S12], 285K 250 W [S13]; AMD: PPT if listed).
  - AMD fallback when PPT isn't listed (AMD's 9700X page doesn't show it [S11]): `cpu_w = tdp_w × 1.35` (AMD's usual PPT ratio; **unverified**).
  - Intel fallback: `tdp_w × 2` (unverified; only if MTP is missing).
- `gpu_w` = `gpu.specs.board_power_w` (partner value if listed, else reference; e.g. 5090 575 W [S24]).
- `rest_w` = 50 W base + 5 W per drive + 3 W per fan beyond 3 + 10 W per AIO pump + 10 W per RGB-heavy item, capped at 100 W (unverified estimate; the brief asked for "~50–100 W rest").
- `load_w = cpu_w + gpu_w + rest_w`.

**Headroom**
- GPU spikes: the ATX 3.x guide requires PSUs >450 W with 12V-2x6 to survive 200% for 100 µs and 180% for 1 ms [S23]. Non-ATX3 PSUs have no such requirement, so they need more margin.
- NVIDIA's "Required System Power" is based on "a PC configured with a Ryzen 9 9950X processor" and "requirements can be different depending on system configuration" [S24][S26].
- Efficiency is usually best around 40–60% load (unverified; I couldn't read the efficiency curve guidance). Intel's minimums are 72% at 50%, 70% at 100%, 65% at 20% [S23].

**Formula HoloRig uses**
```
factor = (psu.atx_version in ["ATX 3.0","ATX 3.1"]) ? 1.25 : 1.4      // unverified margins
recommended_w = roundUpTo50( max(load_w * factor, gpu.specs.recommended_psu_w ?? 0) )
```
- `PSU-WATT-ERROR` (error): `psu.specs.wattage_w < load_w`.
- `PSU-WATT-LOW` (warning): `psu.specs.wattage_w < recommended_w`.
- `PSU-WATT-GPU-REC` (warning): `psu.specs.wattage_w < gpu.specs.recommended_psu_w` (when not null). Show the maker's figure.
- `PSU-WATT-HIGH` (info): `psu.specs.wattage_w > 2.5 × load_w` → "Much bigger than needed. Fine, but it costs more and runs at low load."
- Show the user `load_w`, `recommended_w` and the breakdown.

Sanity check vs NVIDIA: RTX 5090 + 14900K: 575 + 253 + 75 = 903 → ×1.25 = 1129 → 1150 W, vs NVIDIA's 1000 W with a 9950X [S24]. The 14900K draws more than a 9950X, so being stricter here is reasonable.

---

## 7. CPU cooler fit

### Plain English
The cooler has to fit the CPU socket (with the right mounting kit), be shorter than the case allows, and not hit tall RAM. A cooler's "TDP rating" is marketing with no shared standard, so treat it as a rough guide.

Example: a 165 mm tall tower cooler won't fit a case that lists 160 mm max cooler height.

### Technical
- `COOL-SOCKET` (error): `cpu.specs.socket in cooler.specs.supported_sockets`. Exceptions handled through equivalence:
  - **AM5 ↔ AM4**: AMD lists "Socket AM4 cooler compatibility" as an AM5 feature [S2]. Coolers that clip or screw into the stock AMD backplate carry over. Coolers needing their own AM4 backplate may need an AM5 kit (unverified). If the cooler lists AM4 but not AM5 → **warning** "AM5 uses AM4 cooler mounting. Check the maker confirms AM5," not error.
  - **LGA1851 ↔ LGA1700**: LGA1851 keeps the LGA1700 cooler mounting (unverified this session; Intel/Noctua pages couldn't be opened). If the cooler lists LGA1700 but not LGA1851 → **warning** "LGA1851 uses the same mounting as LGA1700 for most coolers. Check the maker's list."
  - LGA1200/115x-only coolers on LGA1700/1851 → error (different hole spacing) (unverified).
- `COOL-HEIGHT` (error): air cooler. `cooler.specs.height_mm > case.specs.max_cooler_height_mm` → error. Within 3 mm → warning "very tight" (unverified margin).
- `COOL-RAM` (warning): air cooler with `ram_clearance_mm` known and `ram.specs.height_mm > cooler.specs.ram_clearance_mm` → "RAM is taller than the cooler's clearance. You may need to raise the front fan, which adds to the cooler height." Re-run `COOL-HEIGHT` with height + (ram height − clearance) if the maker supports fan offset (unverified).
- `COOL-STOCK` (info): `cpu.specs.cooler_included == false` and no cooler in the build → **error** "This CPU doesn't come with a cooler" (e.g. Ryzen 7 9700X: "Thermal Solution: Not Included" [S11]). If `cooler_included == true` and no cooler → info "Uses the boxed cooler".
- `COOL-TDP` (info): `cooler.specs.tdp_rating_w` present and `< cpu_w` (from section 6) → "This cooler may struggle at the CPU's full boost power. Cooler TDP ratings aren't standardized" (unverified that no standard exists). Also: if the CPU maker says "premium air cooler recommended" (9700X [S11]) and the cooler is low-profile → info.
- `COOL-LOWPROFILE-ITX` (info): see section 10.

---

## 8. AIO radiator placement

### Plain English
All-in-one liquid coolers need a place in the case for their radiator. A 360 mm radiator needs a case with a 360 mm spot. Top mount is usually best. In a front mount, keep the tubes at the bottom. Never put the pump at the highest point of the loop, or air bubbles collect in it and it gets noisy. A front radiator takes space from the GPU.

Example: a case that supports 360 mm at the front but only 240 mm on top can't take a 360 AIO on top.

### Technical
All placement-advice items in this section are (unverified). I couldn't reach the Arctic/Corsair/NZXT/EK guides before the fetch budget ran out. Keep them as **info/warning**, never error, except the size fit.
- `AIO-FIT` (error): `cooler.specs.type == "aio"` → `cooler.specs.radiator_mm` must appear in at least one of `case.specs.radiator_support.{top,front,side,bottom,rear}`. Else error "Case has no mount for a {n} mm radiator."
- `AIO-POSITION` (info): pick the position automatically, in this order: top → front → side → bottom → rear. Show it: "Fits at: top, front."
- `AIO-THICKNESS` (warning): if **NEW FIELD** `case.specs.radiator_max_thickness_mm.{position}` is known and `radiator_thickness_mm + 25 (fan) > value` → warning (the 25 mm fan default is unverified). Top-mounted rads can clash with tall motherboard VRM heatsinks or RAM (unverified).
- `AIO-GPU-LENGTH` (error/warning): if the chosen position is **front** and **NEW FIELD** `case.specs.max_gpu_length_with_front_rad_mm` is known → use it instead of `max_gpu_length_mm` in section 9. If unknown → assume a reduction of `radiator_thickness_mm + 25` and show a **warning** only (unverified).
- `AIO-PUMP-HIGH` (info): if front-mounted → "Mount with the tubes at the bottom. Don't make the pump the highest point." If bottom-mounted → "Bottom mount is the least recommended. Keep the radiator's end tank higher than the pump if you can." (unverified)

---

## 9. Case fit

### Plain English
The motherboard size must be one the case supports. The GPU must be shorter than the case's max GPU length, the PSU must be a size the case takes, and the case needs enough expansion slots for a thick GPU.

Example: an ATX motherboard won't go in a Micro-ATX-only case. A 340 mm GPU won't fit a case that lists 330 mm.

### Technical
- `CASE-MB` (error): `motherboard.specs.form_factor in case.specs.motherboard_support`. Treat Mini-ITX as fitting any case that lists Micro-ATX or ATX only if the case's list includes it. Use the list as published, don't assume.
- `CASE-GPU-LEN` (error): `gpu.specs.length_mm > case.specs.max_gpu_length_mm` (adjusted by `AIO-GPU-LENGTH`). Within 10 mm → warning "tight, the power cable may need room" (unverified margin; 16-pin cables need bend space at the card's top edge (unverified)).
- `CASE-GPU-SLOTS` (error): `ceil(gpu.specs.slot_thickness) > case.specs.expansion_slots` → error. Also, if **NEW FIELD** `case.specs.max_gpu_thickness_mm` (or slot width) exists, check `gpu.dimensions.thickness_mm`.
- `CASE-GPU-WIDTH` (warning): if **NEW FIELD** `case.specs.max_gpu_width_mm` exists (common in SFF), check `gpu.dimensions.width_mm` (card height off the slot).
- `CASE-PSU-FF` (error/warning): `psu.specs.form_factor in case.specs.psu_form_factor` → OK. SFX/SFX-L in an ATX-only case → **warning** "Needs an SFX-to-ATX bracket" (the bracket is often included with SFX PSUs (unverified)). ATX PSU in an SFX-only case → error.
- `CASE-PSU-LEN` (error): `psu.dimensions.depth_mm > case.specs.max_psu_length_mm` (when not null). Within 20 mm → warning "cable room" (unverified margin).
- `CASE-FANS` (info): fans in the build > `case.specs.fan_mounts` (after counting radiator fans in their positions) → warning.
- `CASE-DRIVES` (error): 3.5" drives > `case.specs.drive_bays["3.5"]`. Same for 2.5" (count combo bays once).
- `CASE-USBC` (info): `case.specs.front_usb_c == true && motherboard.specs.usb_c_front_header == false` → "The case's front USB-C port won't work: this board has no USB-C front header." (From the schema fields; I didn't open a source saying the case port needs the header (unverified), but it's how the front panel connects.)

---

## 10. ITX / small form factor gotchas

### Plain English
Mini-ITX builds have less room for everything: often a second M.2 slot on the back of the board, an SFX PSU, a limit on GPU thickness, low cooler height, tight cable space, hot VRMs and few fan mounts. HoloRig should warn more loudly here.

### Technical (all info/warning; mostly unverified generalisations, so data-driven checks only)
- Trigger when `motherboard.specs.form_factor == "Mini-ITX"` or `case.specs.type in {"Mini-ITX","SFF"}`.
- `ITX-M2-BACK` (info): if **NEW FIELD** `m2_slots[].location == "back"` → "This M.2 slot is on the back of the board. Install the drive before mounting the board. There's no airflow there, so pick a cool-running drive." (unverified.)
- `ITX-PSU` (handled by `CASE-PSU-FF`).
- `ITX-GPU-THICK` (error): `CASE-GPU-SLOTS` plus width (`CASE-GPU-WIDTH`) are what matter most in SFF.
- `ITX-COOLER` (error): `COOL-HEIGHT` is the most common failure (SFF limits are often ~50–70 mm (unverified)). Low-profile coolers (`low_profile == true`) on CPUs with `cpu_w > 150` → warning "low-profile cooler on a high-power CPU" (unverified threshold).
- `ITX-RAD` (handled by `AIO-FIT`; many ITX cases only take 120/240).
- `ITX-THERMALS` (info): CPU `cpu_w >= 200` on Mini-ITX → "Small boards have smaller VRMs. Expect higher temperatures at full power." (unverified.)
- `ITX-CABLES` (info): SFF case + non-modular PSU (`modular == "none"`) → "Non-modular cables are hard to fit in small cases." (unverified.)
- `ITX-DIMM` (info): Mini-ITX boards usually have 2 DIMM slots, so the 4-stick check (`2b`) catches it.

---

## 11. Misc checks

### Plain English
If there's no graphics card, the CPU needs built-in graphics. Intel "F" chips and most Ryzen 5000 chips without a "G" have none. Ryzen 7000/9000 have basic graphics. Also check whether the CPU comes with a cooler, whether the board has Wi-Fi if you need it, and that the PC meets Windows 11's TPM requirement (all modern platforms do).

### Technical
- `IGPU-NEEDED` (error): no GPU in the build and `cpu.specs.integrated_graphics == false` → "No display output: add a graphics card or pick a CPU with integrated graphics."
  - Data examples: i9-14900K has "Intel UHD Graphics 770" [S12]. Core Ultra 9 285K lists "Intel Graphics" [S13]. Ryzen 7 9700X lists "AMD Radeon Graphics" [S11].
  - Intel F/KF SKUs have no integrated graphics (unverified this session). Ryzen 5000 non-G desktop parts have no iGPU (unverified this session). Don't hard-code by name: use the `integrated_graphics` field taken from each CPU's official page.
- `IGPU-BOARD-OUTPUT` (warning): no GPU, CPU has iGPU, and the board has no video outputs (**NEW FIELD** `motherboard.specs.video_outputs`, e.g. ["HDMI","DP"]) → "Board has no display outputs."
- `IGPU-AM4-A320X570` (info): AMD's AM4 table marks "Ryzen 2000/3000 with Radeon" as unsupported on some chipsets (e.g. X570 ✗ for Ryzen 2000 G; B550/A520 ✗ for 3000 G) [S3]. Handled by `CPU-AM4-MATRIX` if you store `cpu.specs.series` as "Ryzen 3000 G" etc.
- `COOL-STOCK`: see section 7.
- `WIFI` (info): if the user ticks "needs Wi-Fi" and `motherboard.specs.wifi == null` → "Board has no Wi-Fi. Add a PCIe or USB Wi-Fi adapter."
- `CASE-USBC`: see section 9.
- `OS-TPM` (info): "Windows 11 needs TPM 2.0 and Secure Boot. All AM4/AM5/LGA1700/LGA1851 boards provide firmware TPM (AMD fTPM / Intel PTT), which may need to be enabled in the BIOS on older boards." (unverified this session; I couldn't open Microsoft's requirements page.)
- `CPU-GEN-LANES` (info): see `CPU-AM5-RYZEN8000-LANES`.
- `GPU-PCIE-GEN` (info): GPU `pcie_interface` gen > board slot gen (e.g. PCIe 5.0 GPU in a B650/B850 PCIe 4.0 slot [S1]) → "Runs at PCIe 4.0. It works, with a small difference at most" (performance magnitude unverified).

---

## Rule table

| Rule id | Check | Severity | Data fields |
|---|---|---|---|
| CPU-SOCKET | cpu socket == board socket | error | cpu.specs.socket, motherboard.specs.socket |
| CPU-AM5-BIOS | 600-series AM5 board + Ryzen 8000/9000 | warning | motherboard.specs.chipset, cpu.specs.series, motherboard.specs.bios_update_notes |
| CPU-AM5-RYZEN8000-LANES | Ryzen 8000 on AM5: fewer lanes / M.2 off | info | cpu.specs.series, NEW m2_slots[].unavailable_with |
| CPU-AM4-MATRIX | AMD AM4 chipset×series table says ✗ | error | motherboard.specs.chipset, cpu.specs.series |
| CPU-AM4-300-BETA | X370/B350/A320 + Ryzen 3000/4000/5000 needs maker BIOS | warning | chipset, series, bios_update_notes |
| CPU-AM4-5000-BIOS | 400/500-series + Ryzen 5000 may need BIOS | warning | chipset, series |
| CPU-LGA1700-BIOS | 600-series + 13th/14th gen (or 700 + 14th) needs BIOS | warning | chipset, series |
| CPU-LGA1700-0X12B | 13th/14th gen desktop: BIOS with microcode 0x12B+ | warning | cpu.specs.series |
| CPU-LGA1851-PLUS-BIOS | 800-series + Core Ultra 200S Plus needs BIOS | warning | chipset, series |
| BIOS-FLASHBACK | append flashback advice to any BIOS warning | info | motherboard.specs.bios_flashback |
| RAM-TYPE | ram type == board memory type (and in cpu.memory_types) | error | ram.specs.type, motherboard.specs.memory_type, cpu.specs.memory_types |
| RAM-STICKS | total sticks ≤ DIMM slots | error | ram.specs.sticks, motherboard.specs.dimm_slots |
| RAM-CAPACITY | total GB ≤ board max (and CPU max) | error | ram.specs.capacity_gb, motherboard.specs.max_memory_gb, NEW cpu.specs.max_memory_gb |
| RAM-MIXED-KITS | more than one RAM kit | warning | count of ram items |
| RAM-SPEED-OVER-SPEC | kit speed > CPU official speed → needs EXPO/XMP | info | ram.specs.speed_mts, cpu.specs.max_memory_speed_ddr4/ddr5 |
| RAM-PROFILE-MISMATCH | EXPO-only on Intel / XMP-only on AMD | info | ram.specs.profiles, cpu.brand |
| RAM-A620-OC | A620 + kit above spec | info | chipset, ram.specs.speed_mts |
| RAM-4DIMM | 4 sticks + speed above 4-DIMM spec | warning | ram.specs.sticks, speed, NEW cpu.specs.max_memory_speed_2dpc |
| RAM-CUDIMM | CUDIMM on non-LGA1851 / board w/o CUDIMM | info/warning | NEW ram.specs.cudimm, NEW motherboard.specs.cudimm_support |
| STO-M2-COUNT | M.2 drives ≤ M.2 slots | error | storage.specs.form_factor, motherboard.specs.m2_slots |
| STO-M2-SIZE | drive length in slot's sizes list | error (2230: warning) | storage.specs.form_factor, m2_slots[].sizes |
| STO-M2-SATA | SATA M.2 drive needs a SATA-mode slot | error | storage.specs.interface, NEW m2_slots[].sata |
| STO-SATA-PORTS | SATA drives ≤ usable SATA ports (after sharing) | error | motherboard.specs.sata_ports, NEW lane_sharing_rules |
| STO-GEN5-HEATSINK | Gen5 + heatsink: clearance warning | warning | storage.specs.pcie_gen, storage.specs.heatsink, NEW storage.dimensions.height_mm |
| STO-GEN-DOWN | drive gen > slot gen | info | storage.specs.pcie_gen, m2_slots[].pcie_gen |
| LANE-GPU-X8 | chosen M.2 slot drops GPU slot to x8 | info | NEW lane_sharing_rules |
| LANE-USB4 | chosen M.2 slot halves/disables USB4 | info | NEW lane_sharing_rules |
| LANE-OTHER | chosen M.2 slot slows/disables another slot/port | info | NEW lane_sharing_rules |
| PWR-GPU-8PIN | PSU 8-pin cables ≥ GPU 8-pin + 6-pin | error | psu.specs.pcie_8pin_count (or NEW pcie_8pin_cables), NEW gpu.specs.pcie_8pin_needed |
| PWR-GPU-16PIN | native 16-pin, else adapter with ceil(W/150) 8-pins | error/warning | psu.specs.connector_12v2x6_count, NEW psu/gpu connector_16pin_watts, pcie_8pin_count |
| PWR-GPU-PIGTAIL | GPU >225 W: separate cable per 8-pin | info | gpu.specs.board_power_w, gpu 8-pin count |
| PWR-GPU-16PIN-SEAT | seat the 16-pin fully | info | gpu connector type |
| PSU-ATX3-RECOMMEND | GPU ≥300 W and PSU not ATX 3.x | info | gpu.specs.board_power_w, psu.specs.atx_version |
| PSU-WATT-ERROR | PSU W < estimated load | error | cpu.specs.max_power_w/tdp_w, gpu.specs.board_power_w, psu.specs.wattage_w |
| PSU-WATT-LOW | PSU W < recommended (load × 1.25 ATX3 / 1.4 else) | warning | same + psu.specs.atx_version |
| PSU-WATT-GPU-REC | PSU W < GPU maker's recommended PSU | warning | gpu.specs.recommended_psu_w |
| PSU-WATT-HIGH | PSU W > 2.5 × load | info | same |
| COOL-SOCKET | socket in cooler list (AM4→AM5, LGA1700→1851 = warning) | error/warning | cooler.specs.supported_sockets, cpu.specs.socket |
| COOL-HEIGHT | air cooler height ≤ case max (≤3 mm margin = warning) | error | cooler.specs.height_mm, case.specs.max_cooler_height_mm |
| COOL-RAM | RAM height ≤ cooler RAM clearance | warning | ram.specs.height_mm, cooler.specs.ram_clearance_mm |
| COOL-STOCK | no cooler and CPU has none in box | error | cpu.specs.cooler_included |
| COOL-TDP | cooler TDP rating < CPU max power | info | cooler.specs.tdp_rating_w, cpu power |
| AIO-FIT | radiator size supported somewhere in case | error | cooler.specs.radiator_mm, case.specs.radiator_support |
| AIO-POSITION | suggest top > front > side > bottom > rear | info | case.specs.radiator_support |
| AIO-THICKNESS | rad + fan thickness ≤ case limit | warning | cooler.specs.radiator_thickness_mm, NEW case.specs.radiator_max_thickness_mm |
| AIO-GPU-LENGTH | front rad reduces GPU length | error/warning | NEW case.specs.max_gpu_length_with_front_rad_mm, gpu.specs.length_mm |
| AIO-PUMP-HIGH | tubes down on front mount; pump not highest | info | chosen position |
| CASE-MB | board form factor in case list | error | motherboard.specs.form_factor, case.specs.motherboard_support |
| CASE-GPU-LEN | GPU length ≤ case max (≤10 mm = warning) | error | gpu.specs.length_mm, case.specs.max_gpu_length_mm |
| CASE-GPU-SLOTS | ceil(GPU slots) ≤ case expansion slots | error | gpu.specs.slot_thickness, case.specs.expansion_slots |
| CASE-GPU-WIDTH | GPU height off slot ≤ case limit (SFF) | warning | gpu.dimensions.width_mm, NEW case.specs.max_gpu_width_mm |
| CASE-PSU-FF | PSU form factor accepted (SFX in ATX = warning bracket) | error/warning | psu.specs.form_factor, case.specs.psu_form_factor |
| CASE-PSU-LEN | PSU depth ≤ case max | error | psu.dimensions.depth_mm, case.specs.max_psu_length_mm |
| CASE-FANS | fans ≤ fan mounts | warning | fan count, case.specs.fan_mounts |
| CASE-DRIVES | 3.5"/2.5" drives ≤ bays | error | storage.specs.form_factor, case.specs.drive_bays |
| CASE-USBC | case USB-C but board lacks header | info | case.specs.front_usb_c, motherboard.specs.usb_c_front_header |
| ITX-M2-BACK | rear M.2 slot advice | info | NEW m2_slots[].location |
| ITX-COOLER-POWER | low-profile cooler + CPU >150 W | warning | cooler.specs.low_profile, cpu power |
| ITX-THERMALS | ITX board + CPU ≥200 W | info | form_factor, cpu power |
| ITX-CABLES | SFF case + non-modular PSU | info | case.specs.type, psu.specs.modular |
| IGPU-NEEDED | no GPU and CPU has no iGPU | error | cpu.specs.integrated_graphics, gpu presence |
| IGPU-BOARD-OUTPUT | iGPU-only build but board has no video out | warning | NEW motherboard.specs.video_outputs |
| WIFI | user wants Wi-Fi, board has none | info | motherboard.specs.wifi |
| OS-TPM | Windows 11 TPM/Secure Boot note | info | none |
| GPU-PCIE-GEN | GPU gen > slot gen | info | gpu.specs.pcie_interface, motherboard.specs.pcie_x16_slots[].pcie_gen |

**Count: 64 rules.** (CPU 10, RAM 9, storage/lanes 9, power/PSU 9, cooler 5, AIO 5, case 8, ITX 4, misc 5.)

---

## Sources

All read 2026-12-17 through the fetch tool. Where the tool reported an older stored copy, that date is shown.

| Id | Source | URL | Type | Date read |
|---|---|---|---|---|
| S1 | AMD Socket AM5 chipsets page | https://www.amd.com/en/products/processors/chipsets/am5.html | official | stored copy 2026-12-16 |
| S2 | AMD Socket AM5 Quick Reference Guide (Nov 2024) | https://www.amd.com/content/dam/amd/en/documents/partner-hub/ryzen/amd-socket-am5-quick-reference-guide.pdf | official | 2026-12-17 (stored copy, date unknown) |
| S3 | AMD Socket AM4 chipsets page (compatibility matrix) | https://www.amd.com/en/products/processors/chipsets/am4.html | official | stored copy 2026-12-16 |
| S4 | (not used) | — | — | — |
| S5 | MSI news: 300-series boards support Zen 3 | https://msi.com/news/detail/A-Huge-Step-for-Unprecedented-Compatibility--MSI-300-series-Motherboards-Are-Ready-to-Support-Zen-3-Processors140163 | official (board maker) | 2026-12-17 (stored copy, date unknown) |
| S6 | KitGuru: Ryzen 5000 supported on A520/B550/X570 | https://www.kitguru.net/components/cpu/joao-silva/amd-ryzen-5000-processors-already-supported-on-most-a520-b550-and-x570-motherboards/ | press | 2026-12-17 |
| S7 | Wccftech: MSI Ryzen 5000 BIOS for B450/X470 | https://wccftech.com/msi-rolls-out-amd-ryzen-5000-cpu-support-bios-b450-x470-motherboards/amp/ | press | 2026-12-17 |
| S8 | Wccftech: ASUS & Gigabyte Ryzen 5000/5800X3D support on X370/B350/A320 (headline from search only) | https://wccftech.com/asus-gigabyte-roll-out-amd-ryzen-5000-ryzen-7-5800x3d-cpu-support-for-x370-b350-a320-motherboards/ | press (not opened) | 2026-12-17 |
| S9 | Intel support 000092294: BIOS update for 13th/14th gen on 600/700 boards | https://www.intel.com/content/www/us/en/support/articles/000092294.html | official | 2026-12-17 |
| S10 | Intel: Required BIOS updates for 600 series + 13th gen | https://compatibleproducts.intel.com/FeaturedLinks/BIOSUpdate.html | official | 2026-12-17 |
| S11 | AMD Ryzen 7 9700X product page | https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9700X.html | official | 2026-12-17 |
| S12 | Intel Core i9-14900K specifications | https://www.intel.com/content/www/us/en/products/sku/236773/specifications.html | official | stored copy 2026-12-16 |
| S13 | Intel Core Ultra 9 285K specifications | https://www.intel.com/content/www/us/en/products/sku/241060/specifications.html | official | stored copy 2026-12-15 |
| S14 | Intel 14th gen Desktop Quick Reference Guide | https://cdrdv2-public.intel.com/787258/Intel%20Core%20Desktop%20Processors%2014th%20gen%20Quick%20Reference%20Guide.pdf | official | stored copy 2026-12-16 |
| S15 | Intel community: 13th/14th gen instability root cause (0x12B) | https://community.intel.com/t5/Processors/Intel-Core-13th-and-14th-Gen-Desktop-Instability-Root-Cause/m-p/1633442 | official (Intel post) | 2026-12-17 |
| S16 | ASUS ROG STRIX X870E-E GAMING WIFI spec | https://rog.asus.com/motherboards/rog-strix/rog-strix-x870e-e-gaming-wifi/spec/ | official | stored copy 2026-12-16 |
| S17 | MSI MAG X870 TOMAHAWK WIFI specification | https://www.msi.com/Motherboard/MAG-X870-TOMAHAWK-WIFI/Specification | official | 2026-12-17 |
| S18 | Intel support 000099656: Core Ultra 200S (incl. Plus) memory/socket table | https://www.intel.com/content/www/us/en/support/articles/000099656/processors.html | official | 2026-12-17 |
| S19 | Intel Core Ultra desktop Quick Reference Guide | https://cdrdv2-public.intel.com/842314/intel-core-ultra-desktop-ph2-quick-reference-guide-public.pdf | official | stored copy 2026-12-15 |
| S20 | ASUS news: Core Ultra 200S Plus support on 800-series boards (2026-03-24) | https://www.asus.com/my/news/qfywuwcqrxwmcoov/ | official (board maker) | 2026-12-17 |
| S21 | TechPowerUp: AMD Zen 5 technical deep dive (memory) | https://techpowerup.com/review/amd-zen-5-technical-deep-dive/4.html | press | 2026-12-17 |
| S22 | ASUS ROG STRIX Z890-E GAMING WIFI spec | https://rog.asus.com/motherboards/rog-strix/rog-strix-z890-e-gaming-wifi/spec/ | official | stored copy 2026-12-16 |
| S23 | Intel ATX Version 3 Multi Rail Desktop PSU Design Guide, doc 336521 Rev 2.1a | https://cdrdv2-public.intel.com/336521/336521_Rev2p1a.pdf | official spec | stored copy 2026-12-16 |
| S24 | NVIDIA GeForce RTX 5090 page | https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/ | official | stored copy 2026-12-16 |
| S25 | NVIDIA GeForce RTX 5080 page | https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5080/ | official | stored copy 2026-12-16 |
| S26 | NVIDIA GeForce RTX 5070 family page | https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5070-family/ | official | stored copy 2026-12-16 |
| S28 | Seasonic knowledge base: Installation remark for high power consumption graphics cards | https://knowledge.seasonic.com/article/8-installation-remark-for-high-power-consumption-graphics-cards | official (PSU maker) | 2026-12-17 |
| S27 | Intel content page for doc 336521 (revision 2.1a, 2023-11-02) | https://www.intel.com/content/www/us/en/content-details/336521/atx-version-3-multi-rail-desktop-platform-power-supply-design-guide.html | official | stored copy 2026-12-15 |

### Couldn't reach (so the related claims stay unverified)
- pcisig.com (blocked), corsair.com explorer pages (site error), Intel EDC / cdrdv2.intel.com (robots), community.amd.com (redirected), one ASUS FAQ (site error), Seasonic article on 12VHPWR/12V-2x6 cable guidance (fetch budget ran out).
- The session's shared web-search budget (200) and web-fetch budget (400/hour) ran out partway through. Still to fetch in a follow-up: a SATA-sharing manual example, a PSU maker page on wattage headroom and adapter use (Seasonic article 72), AMD Radeon RX 9000 recommended PSU figures, Noctua/Intel pages on AM5 and LGA1851 cooler mounting, Arctic/Corsair/NZXT/EK AIO placement guides, Microsoft's Windows 11 TPM page, Intel F-SKU and Ryzen 5000 iGPU pages, a BIOS Flashback page that says it works without a CPU.
