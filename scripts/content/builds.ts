/**
 * The words on the starter-build pages (/builds/<id>/). Parts, prices, power and checks come from the catalog and the
 * compatibility engine at build time; only opinions and reasons live here. No frame rates: we haven't measured any.
 */
import type { Category } from "../../src/logic/types";
import type { Preset } from "../../src/logic/presets";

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
      motherboard: "A basic board that does the job. It has two memory slots and no Wi-Fi.",
      ram: "DDR4 costs less than DDR5 right now. Two sticks, so both memory channels are used.",
      storage: "A fast NVMe drive, but small. This is the first thing to upgrade.",
      psu: "650 W is a step above what's recommended for this build, from an ATX 3.1 unit.",
      case: "Roomy for the price: cards up to 375 mm fit, so a later upgrade won't need a new case.",
    },
    change: ["Go to a 1 TB SSD if you can. A handful of big games fills 500 GB.", "Then 32 GB of memory. The board has only two slots, so you'd replace the kit.", "Need Wi-Fi? Add a card or a USB adapter, because the board has none."],
    tips: ["Ask the shop whether the board's BIOS already supports Ryzen 5000. This board has no BIOS Flashback, so an old one can't be updated without an older CPU.", "The cooler from the CPU's box usually has paste on it already. Don't add more.", "Neither the CPU nor the board gives you a picture. The monitor has to go into the graphics card."],
    guides: ["how-to-build-a-pc", "what-is-a-cpu-socket", "pc-wont-turn-on-or-no-display"],
  },
  "1080p": {
    title: "1080p gaming PC build",
    description: "A 1080p gaming PC with a Core Ultra 5 225F, a 12 GB Arc B580 and DDR5: every part, why it's there, the power it needs and what to upgrade first.",
    lead: "A step up from the budget build: a current platform, more video memory and twice the storage, for games at 1080p with the settings turned up.",
    goodFor: ["1080p gaming at high settings", "A current socket and DDR5 memory", "Streaming video and everyday work"],
    notFor: ["4K gaming", "Heavy video editing: 16 GB of memory is tight"],
    why: {
      cpu: "Ten cores at a low price on Intel's current LGA1851 socket.",
      gpu: "12 GB of video memory, 2 GB more than the budget build's card. It still needs only one 8-pin plug.",
      motherboard: "Four memory slots, so you can add a second kit later. No Wi-Fi.",
      ram: "DDR5 is all this board takes. 16 GB keeps the price down while memory is expensive.",
      storage: "1 TB: Windows and a decent number of games.",
      cooler: "The CPU has a cooler in its box. This tower costs little and has a much bigger fan and heatsink.",
      psu: "650 W is exactly what we recommend for these parts.",
      case: "Takes cards up to 375 mm and coolers up to 170 mm.",
    },
    change: ["Memory first: 32 GB is the comfortable amount for new games.", "Planning a bigger graphics card later? Buy a 750 W power supply now.", "Need Wi-Fi? Look for a board with \"WiFi\" in its name."],
    tips: ["The F in 225F means no built-in graphics, so the monitor goes into the graphics card.", "Turn on XMP in the BIOS to run the memory at its rated speed.", "The cooler tower is 152 mm tall. Keep that in mind if you change the case."],
    guides: ["how-to-build-a-pc", "turn-on-xmp-or-expo", "monitor-refresh-rate"],
  },
  "1440p": {
    title: "1440p gaming PC build",
    description: "A 1440p gaming PC with a Ryzen 7 7800X3D, RTX 5070 and 32 GB of DDR5: every part, why it's there, the power it needs and what to change first.",
    lead: "The build we'd point most people to. It has a CPU made for games, a strong graphics card and nothing you'd want to replace soon. It's also the one the builder opens with.",
    goodFor: ["1440p gaming on a high-refresh monitor", "Gaming and streaming from one PC", "Keeping for years: AM5 is AMD's current socket"],
    notFor: ["4K with everything turned up", "Tight budgets: memory alone is a big part of the price"],
    why: {
      cpu: "Its extra 3D V-Cache helps a lot in games. Eight cores are plenty for them.",
      gpu: "A strong fit for 1440p, and short at 242 mm, so it fits almost any case.",
      motherboard: "Wi-Fi, four memory slots and BIOS Flashback, which can update the BIOS from a USB stick.",
      ram: "32 GB in two sticks, the comfortable amount for new games.",
      storage: "2 TB of fast NVMe storage, so you won't be deleting games.",
      cooler: "A twin-tower air cooler that costs little. This CPU needs one, because there's none in its box.",
      psu: "750 W where 650 W is recommended, with the right 16-pin cable for the card.",
      case: "Four fans included, and room for a 180 mm cooler.",
    },
    change: ["To save money, go to 1 TB of storage before you touch the CPU or the graphics card.", "For 4K, put the money into the graphics card and check the power supply again."],
    tips: ["Push the card's 16-pin plug in until it clicks and there's no gap.", "Turn on EXPO in the BIOS, or the memory runs well below 6000 MT/s.", "The cooler is 155 mm tall and wide. Plug in the CPU power cable before you mount it."],
    guides: ["graphics-card-power-cables", "turn-on-xmp-or-expo", "how-to-build-a-pc"],
  },
  "4k": {
    title: "4K gaming PC build",
    description: "A 4K gaming PC with an RTX 5090 and a Ryzen 7 9800X3D: every part, why it's there, why it needs a 1200 W power supply and where to save.",
    lead: "A no-compromise gaming PC. Most of the money goes into the graphics card, because at 4K that's the part that decides how games run.",
    goodFor: ["4K gaming with the settings turned up", "High-refresh 4K monitors", "Work that needs a lot of video memory"],
    notFor: ["1080p or 1440p: you'd pay for power you don't use", "Quiet, cool rooms: the card alone can draw 575 W"],
    why: {
      cpu: "AMD's 3D V-Cache gaming chip on the current socket. At 4K it rarely holds the card back.",
      gpu: "32 GB of video memory and the most powerful card in our list.",
      motherboard: "The same solid board as the 1440p build. A dearer one wouldn't make games faster.",
      ram: "32 GB is enough for games, even at 4K.",
      storage: "2 TB. Games with 4K textures are big.",
      cooler: "This CPU doesn't need liquid cooling. A good twin tower is enough.",
      psu: "NVIDIA recommends 1000 W for this card. 1200 W leaves room.",
      case: "Large front fans, and space for cards up to 380 mm. This card needs a lot of air.",
    },
    change: ["The RTX 5080 is half the price of this card at the makers' list prices. Try that swap before you cut anything else.", "Add a second drive if you play many large games. The board has more M.2 slots."],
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
      cooler: "A 360 mm liquid cooler. This CPU can draw about 230 W for hours during an export.",
      psu: "1000 W, a step above the recommended 850 W.",
      case: "Takes a 360 mm radiator at the top, and cards up to 430 mm.",
    },
    change: ["Working with photos or Full HD video? 32 GB of memory saves a lot.", "Add a hard drive or an external drive for finished projects, and keep a backup somewhere else."],
    tips: ["Mount the radiator at the top, blowing out. Its frame is 38 mm thick before you add the fans, so fit it before the big cables.", "The memory is 44 mm tall. That's fine with a liquid cooler, but a big air tower might not clear it.", "This board switches off its second long slot when the third M.2 slot is in use. Check the manual before you add cards."],
    guides: ["air-cooler-vs-aio", "nvme-vs-sata-ssd", "ddr4-vs-ddr5"],
  },
  sff: {
    title: "Mini-ITX small gaming PC build",
    description: "A 16-litre Mini-ITX gaming PC with a Ryzen 7 9700X and RX 9070 XT: every part, the clearances that matter and what building this small costs you.",
    lead: "A powerful gaming PC in a 16-litre case, less than half the size of a normal tower. Everything has to fit to the millimetre, so change parts with care.",
    goodFor: ["A living room or a small desk", "1440p gaming in very little space", "Builders with some patience"],
    notFor: ["A first build, if you're nervous: there's little room for hands", "Saving money: small parts cost more"],
    why: {
      cpu: "Eight cores at only 65 W. In a case this small, low heat matters more than a bit of extra speed.",
      gpu: "16 GB of video memory. At 320 mm it just fits the case's 335 mm limit.",
      motherboard: "Mini-ITX is the only size that fits. Wi-Fi is built in.",
      ram: "32 GB in two sticks. The board has only two slots, so buy what you need now.",
      storage: "One 2 TB drive, so you don't have to open the case again soon.",
      cooler: "Only 37 mm tall. The case allows 70 mm.",
      psu: "SFX is the smaller power supply size this case needs. 750 W is what the card's maker recommends.",
      case: "16 litres. The graphics card sits in its own space, next to the board.",
    },
    change: ["On a budget? The small and affordable build is a bit bigger and much cheaper.", "A different graphics card must be under 335 mm long. Check its thickness too."],
    tips: ["Plan the cables before you fit the card. There's no room to hide a mess.", "Give each of the card's two 8-pin plugs its own cable from the power supply.", "Do a test start before you close everything up."],
    guides: ["pc-case-sizes", "graphics-card-power-cables", "pc-case-fan-setup"],
  },
  "sff-value": {
    title: "Small and affordable gaming PC build",
    description: "A compact, affordable gaming PC in a 34-litre Micro-ATX case with a Core Ultra 5 225F and Arc B570: every part, why it's there and what to upgrade.",
    lead: "Smaller than a normal tower, without the high prices of truly tiny parts. A Micro-ATX case takes a normal power supply and a normal cooler, and that's where the savings are.",
    goodFor: ["1080p gaming on a small desk", "A first build that's easy to work in", "Upgrading later with standard parts"],
    notFor: ["Carrying it around: 34 litres is compact, not tiny", "Large game libraries on one drive"],
    why: {
      cpu: "Ten cores at a low price on Intel's current socket.",
      gpu: "10 GB of video memory and only 249 mm long, so it fits a small case.",
      motherboard: "Micro-ATX: smaller than a full board, but it still has four memory slots.",
      ram: "16 GB of DDR5 keeps the total down while memory is expensive.",
      storage: "1 TB: Windows and a decent number of games.",
      cooler: "A simple tower that costs little and cools better than a small stock fan.",
      psu: "A normal ATX unit, much cheaper than the small SFX kind. 650 W leaves room.",
      case: "34 litres, and it takes standard parts.",
    },
    change: ["32 GB of memory is the best upgrade. The board has two free slots, but one new 2 × 16 GB kit runs better than four sticks.", "A stronger graphics card fits too: the case takes cards up to 366 mm. Check the power supply when you swap."],
    tips: ["The F in 225F means no built-in graphics, so the monitor goes into the graphics card.", "The board has no Wi-Fi. Use a network cable or add an adapter.", "Turn on XMP in the BIOS to run the memory at its rated speed."],
    guides: ["pc-case-sizes", "how-to-build-a-pc", "which-ram-slots"],
  },
};
