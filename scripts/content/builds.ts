/**
 * The words on the starter-build pages (/builds/<id>/). Parts, prices, power and checks come from the catalog and the
 * compatibility engine at build time; only opinions and reasons live here. No frame rates: we haven't measured any.
 * Sizes and watts are never typed in: `{{case.max_gpu_length_mm}}` is that spec of the build's own part, so a corrected
 * spec corrects the sentence. buildWords() fills them in. What the words claim is held against the parts in
 * tests/facts.test.ts.
 */
import { resolve, type Catalog, type ResolvedBuild } from "../../src/logic/catalog";
import { cpuPower, estimatePower } from "../../src/logic/power";
import type { Category, Part } from "../../src/logic/types";
import type { Preset } from "../../src/logic/presets";
import { num } from "./common";
import { cat } from "./kit";

export interface BuildPage {
  title: string;
  description: string;
  lead: string;
  goodFor: string[];
  notFor: string[];
  why: Partial<Record<Category, string>>;
  /** What to change first, and what to know while building it. */
  change: string[];
  tips: string[];
  guides: string[];
}

export const BUILD_PAGES: Record<Preset["id"], BuildPage> = {
  budget: {
    title: "Budget gaming PC build",
    description: "A cheap first gaming PC with a Ryzen 5 5600X and Arc B570: every part, why it's there, what to upgrade first and what to watch out for.",
    lead: "The cheapest complete gaming PC we'd suggest to a first-time builder. It saves money on an older platform, where the board and memory cost less, and keeps a real graphics card.",
    goodFor: ["A first gaming PC for 1080p", "School work, browsing and video next to games", "Learning to build without risking a lot of money"],
    notFor: ["Large game libraries: the SSD is 500 GB", "Upgrading for many years: AM4 is an older socket"],
    why: {
      cpu: "Six cores, and a cooler in the box, so you don't have to buy one.",
      gpu: "10 GB of video memory at a low price, and it needs just one 8-pin plug.",
      motherboard: "A basic board that does the job, with Wi-Fi built in. It works with this processor out of the box, with no BIOS update. It has two memory slots.",
      ram: "DDR4 costs less than DDR5 right now. Two sticks, so both memory channels are used.",
      storage: "A fast NVMe drive, but small. This is the first thing to upgrade.",
      psu: "{{psu.wattage_w}} W is {{psu.room}}, from an {{psu.atx_version}} unit.",
      case: "Roomy for the price: cards up to {{case.max_gpu_length_mm}} mm fit, so a later upgrade won't need a new case.",
    },
    change: ["Go to a 1 TB SSD if you can. A handful of big games fills 500 GB.", "Then 32 GB of memory. The board has only two slots, so you'd replace the kit."],
    tips: ["Screw the two Wi-Fi antennas onto the back of the board, or the signal will be weak.", "The cooler from the CPU's box usually has paste on it already. Don't add more.", "Neither the CPU nor the board gives you a picture. The monitor has to go into the graphics card."],
    guides: ["how-to-build-a-pc", "what-is-a-cpu-socket", "pc-wont-turn-on-or-no-display"],
  },
  "1080p": {
    title: "1080p gaming PC build",
    description: "A 1080p gaming PC with a Core Ultra 5 225F, a 12 GB Arc B580 and DDR5: every part, why it's there, the power it needs and what to upgrade first.",
    lead: "A step up from the budget build: DDR5 memory, more video memory and twice the storage, for games at 1080p with the settings turned up.",
    goodFor: ["1080p gaming at high settings", "Adding a second memory kit later: the board has four slots", "Streaming video and everyday work"],
    notFor: ["4K gaming", "Heavy video editing: 16 GB of memory is tight"],
    why: {
      cpu: "Ten cores at a low price, and its cooler is in the box.",
      gpu: "12 GB of video memory, 2 GB more than the budget build's card. It still needs only one 8-pin plug.",
      motherboard: "Four memory slots, so you can add a second kit later, and Wi-Fi 7 is built in.",
      ram: "DDR5 is all this board takes. 16 GB keeps the price down while memory is expensive.",
      storage: "1 TB: Windows and a decent number of games.",
      psu: "{{psu.wattage_w}} W is {{psu.room}}.",
      case: "Takes cards up to {{case.max_gpu_length_mm}} mm and coolers up to {{case.max_cooler_height_mm}} mm.",
    },
    change: ["Memory first: 32 GB is the comfortable amount for new games.", "Planning a bigger graphics card later? Buy a 750 W power supply now."],
    tips: ["The F in 225F means no built-in graphics, so the monitor goes into the graphics card.", "Turn on XMP in the BIOS to run the memory at its rated speed.", "The cooler from the box is fine for this CPU. If you want it quieter, a tower cooler up to {{case.max_cooler_height_mm}} mm tall fits this case."],
    guides: ["how-to-build-a-pc", "turn-on-xmp-or-expo", "monitor-refresh-rate"],
  },
  "1440p": {
    title: "1440p gaming PC build",
    description: "A 1440p gaming PC with a Ryzen 7 7800X3D, RTX 5070 and 32 GB of DDR5: every part, why it's there, the power it needs and what to change first.",
    lead: "The build we'd point most people to. It has a CPU made for games, a strong graphics card and nothing you'd want to replace soon.",
    goodFor: ["1440p gaming on a high-refresh monitor", "Gaming and streaming from one PC", "Keeping for years: AM5 is AMD's current socket"],
    notFor: ["4K with everything turned up", "Tight budgets: memory alone is a big part of the price"],
    why: {
      cpu: "Its extra 3D V-Cache helps a lot in games. Eight cores are plenty for them.",
      gpu: "A strong fit for 1440p, and short at {{gpu.length_mm}} mm, so it fits almost any case.",
      motherboard: "Wi-Fi, four memory slots and BIOS Flashback, which can update the BIOS from a USB stick.",
      ram: "32 GB in two sticks, the comfortable amount for new games.",
      storage: "2 TB of fast NVMe storage, so you won't be deleting games.",
      cooler: "A twin-tower air cooler that costs little. This CPU needs one, because there's none in its box.",
      psu: "{{psu.wattage_w}} W is {{psu.room}}, and it has the right 16-pin cable for the card.",
      case: "{{case.fans}} fans included, and room for a cooler up to {{case.max_cooler_height_mm}} mm tall.",
    },
    change: ["To save money, go to 1 TB of storage before you touch the CPU or the graphics card.", "For 4K, put the money into the graphics card and check the power supply again."],
    tips: ["Push the card's 16-pin plug in until it clicks and there's no gap.", "Turn on EXPO in the BIOS, or the memory runs well below 6000 MT/s.", "The cooler is {{cooler.height_mm}} mm tall and wide. Plug in the CPU power cable before you mount it."],
    guides: ["graphics-card-power-cables", "turn-on-xmp-or-expo", "how-to-build-a-pc"],
  },
  "4k": {
    title: "4K gaming PC build",
    description: "A 4K gaming PC with an RTX 5090 and a Ryzen 7 9800X3D: every part, why it's there, why it needs a {{psu.wattage_w}} W power supply and where to save.",
    lead: "A no-compromise gaming PC. Most of the money goes into the graphics card, because at 4K that's the part that decides how games run.",
    goodFor: ["4K gaming with the settings turned up", "High-refresh 4K monitors", "Work that needs a lot of video memory"],
    notFor: ["1080p or 1440p: you'd pay for power you don't use", "Quiet, cool rooms: the card alone can draw {{gpu.board_power_w}} W"],
    why: {
      cpu: "AMD's 3D V-Cache gaming chip on the current socket. At 4K it rarely holds the card back.",
      gpu: "32 GB of video memory and the most powerful card in our list.",
      motherboard: "The same solid board as the 1440p build. A dearer one wouldn't make games faster.",
      ram: "32 GB is enough for games, even at 4K.",
      storage: "2 TB. Games with 4K textures are big.",
      cooler: "This CPU doesn't need liquid cooling. A good twin tower is enough.",
      psu: "NVIDIA recommends at least {{gpu.recommended_psu_w}} W for this card. This one has {{psu.wattage_w}} W.",
      case: "Large front fans, and space for cards up to {{case.max_gpu_length_mm}} mm. This card needs a lot of air.",
    },
    change: ["The graphics card is most of the price. An RTX 5080 costs far less, so try that swap before you cut anything else.", "Add a second drive if you play many large games. The board has more M.2 slots."],
    tips: ["Check the 16-pin plug twice: fully in, no gap, no sharp bend near it. At this power it matters most.", "Use the power supply's own 16-pin cable rather than the adapter.", "Give the PC space at the front and the back. All that heat goes into your room."],
    guides: ["graphics-card-power-cables", "how-much-psu-do-i-need", "monitor-refresh-rate"],
  },
  workstation: {
    title: "Video editing and creator PC build",
    description: "A creator PC for video editing and 3D: a 16-core Ryzen 9 9950X, 64 GB of DDR5, an RTX 5080 and two 2 TB drives, with the reason for every part.",
    lead: "For people whose PC earns its keep: video editing, 3D, music, code. It spends on cores, memory and drives, not only on the graphics card.",
    goodFor: ["Video editing and exporting", "3D rendering and large projects", "Gaming after work: the graphics card is strong"],
    notFor: ["Gaming only: the 1440p and 4K builds spend the money better", "Small desks: it needs a full-size case for the radiator"],
    why: {
      cpu: "16 cores and 32 threads. Exports and renders use all of them.",
      gpu: "16 GB of video memory for effects, previews and 3D work.",
      motherboard: "Wi-Fi, several M.2 slots and BIOS Flashback.",
      ram: "64 GB, so big projects don't slow down. It's one of the most expensive parts here while memory prices are high.",
      storage: "Two drives: one for Windows and programs, one for the project you're working on.",
      cooler: "A {{cooler.radiator_mm}} mm liquid cooler. This CPU can draw about {{cpu.watts}} W for hours during an export.",
      psu: "{{psu.wattage_w}} W is {{psu.room}}.",
      case: "Takes a {{cooler.radiator_mm}} mm radiator at the top, and cards up to {{case.max_gpu_length_mm}} mm.",
    },
    change: ["Working with photos or Full HD video? 32 GB of memory saves a lot.", "Add a hard drive or an external drive for finished projects, and keep a backup somewhere else."],
    tips: ["Mount the radiator at the top, blowing out. Its frame is {{cooler.radiator_thickness_mm}} mm thick before you add the fans, so fit it before the big cables.", "The memory is {{ram.height_mm}} mm tall. That's fine with a liquid cooler, but a big air tower might not clear it.", "This board switches off its second long slot when the third M.2 slot is in use. Check the manual before you add cards."],
    guides: ["air-cooler-vs-aio", "nvme-vs-sata-ssd", "ddr4-vs-ddr5"],
  },
  sff: {
    title: "Mini-ITX small gaming PC build",
    description: "A Mini-ITX gaming PC of {{case.litres}} litres with a Core Ultra 5 225F and RTX 5070: every part, the clearances that matter and what building this small costs you.",
    lead: "A 1440p gaming PC in a case of {{case.litres}} litres, a fraction of the size of a normal tower. Everything has to fit to the millimetre, so change parts with care.",
    goodFor: ["A living room or a small desk", "1440p gaming in very little space", "Builders with some patience"],
    notFor: ["A first build, if you're nervous: there's little room for hands", "Saving money: small parts cost more"],
    why: {
      cpu: "Ten cores at a base power of {{cpu.tdp_w}} W. In a case this small, low heat matters more than a bit of extra speed. Its cooler is in the box.",
      gpu: "Only {{gpu.length_mm}} mm long and {{gpu.thickness}} mm thick. The case takes cards up to {{case.max_gpu_length_mm}} mm long.",
      motherboard: "Mini-ITX is the only size that fits. Wi-Fi is built in.",
      ram: "32 GB in two sticks. The board has only two slots, so buy what you need now.",
      storage: "One 2 TB drive, so you don't have to open the case again soon.",
      psu: "SFX is the smaller power supply size this case needs. NVIDIA recommends at least {{gpu.recommended_psu_w}} W for this card. This one has {{psu.wattage_w}} W.",
      case: "{{case.litres}} litres. The graphics card sits in its own space, behind the board.",
    },
    change: ["On a budget? The small and affordable build is a bit bigger and much cheaper.", "A different graphics card can be up to {{case.max_gpu_length_mm}} mm long. Check its thickness too."],
    tips: ["Set the case's movable middle wall before you fit the card. This card is {{gpu.thickness}} mm thick.", "Plan the cables before you fit the card. There's no room to hide a mess.", "The card uses one 16-pin plug. Push it in until it clicks, and don't bend the cable right at the plug.", "Do a test start before you close everything up."],
    guides: ["pc-case-sizes", "graphics-card-power-cables", "pc-case-fan-setup"],
  },
  "sff-value": {
    title: "Small and affordable gaming PC build",
    description: "A compact, affordable gaming PC in a {{case.litres}}-litre Micro-ATX case with a Ryzen 5 5600X and Arc B570: every part, why it's there and what to upgrade.",
    lead: "Smaller than a normal tower, without the high prices of truly tiny parts. A Micro-ATX case takes a normal power supply and a normal cooler, and that's where the savings are.",
    goodFor: ["1080p gaming on a small desk", "A first build that's easy to work in", "Wi-Fi without an extra adapter"],
    notFor: ["Carrying it around: {{case.litres}} litres is compact, not tiny", "Large game libraries on one drive"],
    why: {
      cpu: "Six cores, enough for games with this graphics card, and it stays cool enough for a small case.",
      gpu: "10 GB of video memory and only {{gpu.length_mm}} mm long, so it fits a small case.",
      motherboard: "Micro-ATX: smaller than a full board. Wi-Fi is built in, and it takes DDR4 memory, which costs much less than DDR5.",
      ram: "16 GB of DDR4 keeps the total down while memory is expensive.",
      storage: "1 TB: Windows and a decent number of games.",
      cooler: "A simple tower that costs little and cools better than a small stock fan.",
      psu: "A normal ATX unit, much cheaper than the small SFX kind. {{psu.wattage_w}} W is {{psu.room}}.",
      case: "{{case.litres}} litres, and it takes standard parts.",
    },
    change: ["32 GB of memory is the best upgrade. The board has only two slots, so a 2 × 16 GB kit replaces these sticks.", "A stronger graphics card fits too: the case takes cards up to {{case.max_gpu_length_mm}} mm. Check the power supply when you swap."],
    tips: ["This CPU has no built-in graphics, so the monitor goes into the graphics card.", "Screw the Wi-Fi antennas onto the back of the board, or the signal will be weak.", "AM4 gets no newer processors: a much faster one later means a new board and new memory."],
    guides: ["pc-case-sizes", "how-to-build-a-pc", "which-ram-slots"],
  },
};

const FANS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
/** The names that aren't simply a spec of a part. null = not on file. */
const WORKED_OUT: Record<string, (b: ResolvedBuild) => string | null> = {
  "psu.room": (b) => {
    const rec = estimatePower(b).recommendedW, more = b.psu!.specs.wattage_w - rec;
    if (more < 0) throw new Error(`${b.psu!.id}: ${-more} W less than we recommend for a starter build`);
    return more === 0 ? "exactly what we recommend for these parts" : `${more <= 150 ? "a step" : "well"} above the ${rec} W we recommend for these parts`;
  },
  "case.litres": (b) => (b.case!.specs.volume_l == null ? null : String(Math.floor(b.case!.specs.volume_l))),
  "case.fans": (b) => FANS[[...(b.case!.specs.included_fans ?? "").matchAll(/(\d+)x /g)].reduce((a, m) => a + +m[1], 0)] ?? null,
  "gpu.thickness": (b) => (b.gpu!.dimensions.thickness_mm == null ? null : num(b.gpu!.dimensions.thickness_mm)),
  "cpu.watts": (b) => String(cpuPower(b.cpu).w),
};
function value(b: ResolvedBuild, part: Category, key: string): string | null {
  const made = WORKED_OUT[`${part}.${key}`];
  if (made) return made(b);
  const x = b[part] as { part?: Part; specs?: unknown } | null, v = ((x?.part?.specs ?? x?.specs) as Record<string, unknown> | undefined)?.[key];
  return typeof v === "number" ? num(v) : typeof v === "string" ? v : null;
}
/** A sentence that needs a number we don't have (any more) is left out: the page then says less, and nothing wrong. */
const fill = (b: ResolvedBuild, text: string): string => text.split(/(?<=[.!?]) +/).map((line) => {
  let hole = false;
  const out = line.replace(/\{\{(\w+)\.(\w+)\}\}/g, (_, part: Category, key: string) => { const v = value(b, part, key); hole ||= v === null; return v ?? ""; });
  return hole ? "" : out;
}).filter(Boolean).join(" ");

/** The words of one build, with the sizes and watts of its parts. */
export function buildWords(p: Preset, from: Catalog = cat): BuildPage {
  const c = BUILD_PAGES[p.id], b = resolve(p.build, from), f = (t: string) => fill(b, t), list = (l: string[]) => l.map(f).filter(Boolean);
  return { ...c, description: f(c.description), lead: f(c.lead), goodFor: list(c.goodFor), notFor: list(c.notFor), change: list(c.change), tips: list(c.tips), why: Object.fromEntries(Object.entries(c.why).map(([k, t]) => [k, f(t)])) };
}
