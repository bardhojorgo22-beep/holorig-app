import { boardSizes, coolerKinds, notches, shot } from "./guide-art";
import { caseParts, caseTable, coolerParts, gapSentence, memoryGap, psuExample, psuExampleText, psuParts, radiatorSpots, socketTable } from "./guide-data";
import { MORE_GUIDES } from "./guides-more";

/**
 * The beginner guides. Plain words, correct, no made-up numbers (the power rule matches src/logic/power.ts). What comes
 * from our own list (prices, sizes, counts) is a function, so it is worked out when the page is made: `{{name}}` in the
 * text is where it goes.
 */
export interface Guide {
  slug: string;
  title: string;
  short: string;
  description: string;
  /** Which part of the job it belongs to, on the guides page and for the picture shown when it's shared. */
  group: "choose" | "build" | "fix";
  /** The drawing or picture next to the answer. */
  art: () => string;
  html: string;
  live?: Record<string, () => string>;
  /** Three pages that come next (guide-page.ts, ALL). */
  next: string[];
  /** The day every claim in it was last checked against `sources`. */
  updated: string;
  /** [what it is, URL] */
  sources: [string, string][];
}
/** The text of a guide with everything from our list filled in. */
export const guideHtml = (g: Guide): string => g.html.replace(/\{\{(\w+)\}\}/g, (_, k: string) => { if (!g.live?.[k]) throw new Error(`${g.slug}: nothing for {{${k}}}`); return g.live[k](); });

export const FIRST_GUIDES: Guide[] = [
  {
    slug: "what-is-a-cpu-socket", group: "choose",
    title: "What's a CPU socket?",
    short: "Why a CPU only fits some motherboards, and how to match them.",
    description: "A plain-English guide to CPU sockets (AM5, AM4, LGA1851, LGA1700): what they are, how to match a CPU and motherboard, and when you need a BIOS update.",
    updated: "2026-12-29",
    art: () => shot("step-cpu", "Close-up of a motherboard with a processor sitting in its socket", "A processor in its socket. The shape and the contacts have to match.", true),
    live: { table: socketTable },
    html: `
<p class="lead">The socket is the place on the motherboard where the CPU goes. A CPU only fits a board with the <strong>same socket</strong>, so match that first.</p>
<h2>The sockets you'll see today</h2>
{{table}}
<h2>Which one should I buy?</h2>
<ul>
  <li><strong>AM5</strong> if you want to swap the CPU for a faster one some day. AMD says it will support this socket through 2029.</li>
  <li><strong>AM4</strong> if money is tight. The boards and DDR4 memory cost less. It's an old socket, so buy the CPU you want to keep.</li>
  <li><strong>LGA1851</strong> or <strong>LGA1700</strong> if you want an Intel CPU. LGA1851 is the newer one.</li>
</ul>
<h2>Then the chipset</h2>
<p>Boards with the same socket come with different <strong>chipsets</strong>, for example B650, B850 or X870 on AM5. The chipset decides the extras: USB ports, M.2 slots, overclocking. It doesn't make games faster.</p>
<p>Not every chipset runs every CPU with that socket. On AM4 this matters most: by AMD's own table, <strong>B550 and A520 boards don't run Ryzen 1000 and 2000 CPUs</strong>, nor the 3200G and 3400G. If you reuse an old CPU, check the board's CPU list first.</p>
<h2>"May need a BIOS update"</h2>
<p>When a CPU is newer than the board, the board needs newer software (the BIOS) to start it. Many boards can do that from a USB stick, without a CPU. <a href="/guides/do-i-need-a-bios-update/">Check your CPU and board</a>.</p>
<h2>The cooler needs to match too</h2>
<p>A cooler comes with brackets for certain sockets. Intel says coolers made for LGA1700 fit LGA1851 too, and most coolers on sale fit both AMD sockets. The cooler's page lists its sockets, and HoloRig checks them for you.</p>
<h2>Quick checklist</h2>
<ol><li>Pick the CPU.</li><li>Pick a board with the same socket.</li><li>Check whether the board takes DDR4 or DDR5, and buy that memory.</li><li>Make sure the cooler lists your socket.</li></ol>
`,
    next: ["/guides/do-i-need-a-bios-update/", "/guides/ddr4-vs-ddr5/", "/guides/motherboard-for-ryzen-7-9800x3d/"],
    sources: [["AMD: which CPUs run on which AM4 chipset", "https://www.amd.com/en/products/processors/chipsets/am4.html"], ["AMD: AM5 supported through 2029", "https://www.amd.com/en/blogs/2026/amd-computex-2026-10-years-of-am4-am5-support-through.html"], ["Intel: LGA1700 coolers on LGA1851", "https://www.intel.com/content/www/us/en/support/articles/000099700/processors.html"]],
  },
  {
    slug: "how-much-psu-do-i-need", group: "choose",
    title: "How much power supply (PSU) do I need?",
    short: "A simple rule for the watts, plus the plugs your graphics card needs.",
    description: "How to size a PC power supply: add up what the parts draw, add 25 to 40% headroom, never go below the card maker's figure, and check the plugs.",
    updated: "2026-12-29",
    art: () => psuExample().art,
    live: { example: psuExampleText, parts: psuParts },
    html: `
<p class="lead">Add up the most your parts can draw, then add a quarter on top. If your graphics card's maker asks for more than that, take the maker's number.</p>
{{example}}
<p>Don't want to do the sum? <a href="/guides/which-power-supply-for-my-graphics-card/">The table has the answer for every card</a>.</p>
<h2>The rule in three steps</h2>
<ol>
  <li><strong>Add up the load.</strong> The CPU's <em>maximum</em> power, the graphics card's board power, and 50 to 100 W for everything else.</li>
  <li><strong>Add headroom.</strong> A quarter more for a power supply made to the <strong>ATX 3</strong> standard, 40% more for an older one. Round up to the next 50 W.</li>
  <li><strong>Never go below</strong> what the graphics card's maker recommends.</li>
</ol>
<p>The CPU's maximum isn't the "TDP" on the box. Intel calls it Maximum Turbo Power: 253 W for a Core i9-14900K. AMD calls it PPT. When AMD doesn't list it, we take the TDP times 1.35, so a 65 W Ryzen counts as 88 W.</p>
<p>The builder does this for your exact parts. Open <strong>"How we estimate power"</strong> under Fit &amp; power.</p>
<h2>Why the headroom?</h2>
<p>Graphics cards jump above their rating for tiny moments. That's what ATX 3 is about: strong units made to it have to survive <strong>twice their rated power</strong> for a ten-thousandth of a second. A power supply that isn't near its limit also stays cooler and quieter.</p>
<h2>Check the plugs too</h2>
<ul>
  <li>Many new cards use one <strong>16-pin</strong> plug. Power supplies made to ATX 3 usually have a cable for it. If yours doesn't, use the adapter that comes with the card.</li>
  <li>Other cards need one, two or three <strong>8-pin PCIe</strong> plugs. For a hungry card, run a separate cable to each.</li>
</ul>
<p><a href="/guides/graphics-card-power-cables/">What the plugs look like, and how to push them in</a></p>
<h2>And the size</h2>
<p>Most cases take a normal <strong>ATX</strong> power supply. Very small cases need a smaller <strong>SFX</strong> or <strong>SFX-L</strong> one. An SFX unit can go into a big case with a bracket. An ATX unit won't go into an SFX case.</p>
<h2>What makes a good one</h2>
<p>A good 750 W unit beats a bad 1000 W one. Look for the ATX 3 standard, a long warranty and reviews that opened it up and measured it.</p>
<p><strong>80 PLUS Gold is not a mark of quality.</strong> It only says how little electricity the unit wastes. Cybenetics is a second badge that tests the noise as well.</p>
<h2>Three to look at</h2>
{{parts}}
`,
    next: ["/guides/which-power-supply-for-my-graphics-card/", "/guides/graphics-card-power-cables/", "/guides/pc-case-sizes/"],
    sources: [["Seasonic: power spikes and what ATX 3 asks for", "https://seasonic.com/insights/gpu-power-spikes-explained/"], ["Seasonic: 80 PLUS rates efficiency, not build quality", "https://seasonic.com/the-importance-of-efficiency/"], ["Corsair: 80 PLUS and Cybenetics", "https://www.corsair.com/us/en/explorer/diy-builder/power-supply-units/80-plus-vs-cybenetics/"]],
  },
  {
    slug: "ddr4-vs-ddr5", group: "choose",
    title: "DDR4 vs DDR5: which RAM do I need?",
    short: "Your motherboard takes only one of them, and the price gap is big.",
    description: "DDR4 or DDR5 for a new PC? Your motherboard takes only one of them. What each costs, how many GB you need, and what speed, CL, EXPO and XMP mean.",
    updated: "2026-12-29",
    art: notches,
    live: { gap: memoryGap, more: gapSentence },
    html: `
<p class="lead">Your motherboard takes only one of them, so you choose when you pick the CPU and board. DDR5 is newer and faster. DDR4 is older and cheaper.</p>
<p>{{more}} That can pay for a better graphics card, which does more for games.</p>
<h2>What they cost</h2>
{{gap}}
<h2>Which boards take which</h2>
<ul>
  <li><strong>AM5</strong> and <strong>LGA1851</strong>: DDR5 only.</li>
  <li><strong>AM4</strong>: DDR4 only.</li>
  <li><strong>LGA1700</strong>: some boards take DDR4 and others DDR5, never both. Read the board's page before you buy.</li>
</ul>
<p>You can't put in the wrong one by accident. The notch sits in a different place, so the stick doesn't go in.</p>
<h2>When DDR4 is the smart choice</h2>
<ul>
  <li>You're on a tight budget. An AM4 board with a Ryzen 5000 CPU and DDR4 leaves more for the graphics card.</li>
  <li>You already have good DDR4 sticks. <a href="/guides/gaming-pc-under-800/">Reusing parts</a> is the easiest way to save.</li>
</ul>
<p>Otherwise take DDR5. It's what new CPUs use, so it can move with you to the next PC.</p>
<h2>How much?</h2>
<ul>
  <li><strong>16 GB</strong> runs today's games. It's where our cheapest builds start, and you can add more later.</li>
  <li><strong>32 GB</strong> is comfortable: a game, a browser and a chat at the same time. Kingston recommends it for new games.</li>
  <li><strong>64 GB or more</strong> is for video editing, 3D and other heavy work.</li>
</ul>
<p>Buy <strong>one kit with two sticks</strong>, for example 2 × 16 GB. Two sticks work as a pair, and that's faster than one.</p>
<h2>Speed and CL</h2>
<p>Speed (MT/s) is how much the memory moves. CL is how many beats it waits before it starts. A lower CL is only better <strong>at the same speed</strong>, because at a higher speed each beat is shorter. The real wait is CL × 2000 ÷ speed:</p>
<table class="mini"><thead><tr><th>Kit</th><th>Real wait</th></tr></thead><tbody>
<tr><th>DDR4-3200 CL16</th><td>10 billionths of a second</td></tr>
<tr><th>DDR5-6000 CL30</th><td>10 billionths of a second</td></tr>
<tr><th>DDR5-6000 CL36</th><td>12 billionths of a second</td></tr>
</tbody></table>
<p>So don't be put off by DDR5's bigger CL numbers. DDR5-6000 with CL30 to CL36 and DDR4-3200 to 3600 are normal, safe choices.</p>
<h2>One setting to change</h2>
<p>New memory starts slower than the box says. <a href="/guides/turn-on-xmp-or-expo/">Turn on EXPO or XMP</a> in the BIOS to get the full speed.</p>
`,
    next: ["/guides/which-ram-slots/", "/guides/turn-on-xmp-or-expo/", "/guides/what-does-a-gaming-pc-cost/"],
    sources: [["Kingston: RAM guide for gamers", "https://www.kingston.com/en/blog/gaming/the-ultimate-ram-guide-for-gamers"], ["Kingston: CAS latency explained", "https://www.kingston.com/en/blog/gaming/cas-latency-cl-ram-timing-explained"], ["Corsair: DDR4 and DDR5 don't mix", "https://www.corsair.com/us/en/explorer/diy-builder/memory/is-ddr5-backwards-compatible/"]],
  },
  {
    slug: "air-cooler-vs-aio", group: "choose",
    title: "Air cooler vs AIO liquid cooler",
    short: "Which CPU cooler to pick, and how to make sure it fits.",
    description: "Air coolers vs AIO liquid coolers for beginners: pros and cons, how to check cooler height and radiator size against your case, and which CPUs need what.",
    updated: "2026-12-29",
    art: coolerKinds,
    live: { parts: coolerParts, spots: radiatorSpots },
    html: `
<p class="lead">For a gaming PC, a tower air cooler is enough: simple, cheap and quiet. Take a liquid cooler (AIO) for a very hot CPU, for long heavy work, or because you like the look.</p>
<h2>Side by side</h2>
<table class="mini"><thead><tr><th></th><th>Air tower</th><th>Liquid (AIO)</th></tr></thead><tbody>
<tr><th>Price</th><td>Lower</td><td>Higher</td></tr>
<tr><th>Moving parts</th><td>A fan or two</td><td>Fans and a pump</td></tr>
<tr><th>Long heavy work</th><td>Good</td><td>Better</td></tr>
<tr><th>If something breaks</th><td>Swap a cheap fan</td><td>Usually a new cooler</td></tr>
<tr><th>Must fit</th><td>Its height</td><td>The radiator's size</td></tr>
</tbody></table>
<h2>Which do I need?</h2>
<ul>
  <li><strong>Office PC:</strong> the cooler in the CPU's box. <a href="/guides/will-my-cpu-cooler-fit/#in-the-box">Some CPUs don't come with one</a>.</li>
  <li><strong>Gaming PC:</strong> a tower air cooler.</li>
  <li><strong>The hottest CPUs</strong>, the ones that draw around 250 W at full load: a big tower with two fans, or a 280 to 360 mm AIO.</li>
</ul>
<h2>Will it fit?</h2>
<p><strong>Air:</strong> the cooler's height has to be below the case's limit. Big towers can also hang over the memory, so very tall sticks may not go under them.</p>
<p><strong>AIO:</strong> the case needs a spot for the radiator, mostly at the top or the front. {{spots}}</p>
<p><a href="/guides/will-my-cpu-cooler-fit/">Check a cooler against your case</a></p>
<h2>How to mount an AIO</h2>
<p>Put the radiator at the top if it fits. There's always a little air in the loop, and it collects at the highest point. That should be the radiator and never the pump.</p>
<h2>Three to look at</h2>
{{parts}}
`,
    next: ["/guides/will-my-cpu-cooler-fit/", "/guides/how-to-apply-thermal-paste/", "/guides/pc-case-fan-setup/"],
    sources: [["Corsair: air cooler or AIO", "https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/air-cooler-vs-aio-cooler-which-should-you-buy/"], ["Noctua: air or water cooling", "https://www.noctua.at/en/expertise/guides/air-cooling-or-water-cooling-which-one-to-choose"], ["Corsair: what an AIO is, and where the pump goes", "https://www.corsair.com/us/en/explorer/diy-builder/cpu-coolers/what-is-an-aio-cooler-do-you-actually-need-one/"]],
  },
  {
    slug: "pc-case-sizes", group: "choose",
    title: "PC case sizes: ITX, mATX, ATX and full tower",
    short: "What fits in which case: boards, graphics cards, coolers and power supplies.",
    description: "PC case sizes explained: Mini-ITX, Micro-ATX, mid tower and full tower. Which motherboards, graphics cards, coolers and power supplies fit in each.",
    updated: "2026-12-29",
    art: boardSizes,
    live: { table: caseTable, parts: caseParts },
    html: `
<p class="lead">If you don't know which one to take, take a <strong>mid tower</strong>. It fits every normal board and almost every graphics card, and there's room for your hands.</p>
<h2>What each kind takes</h2>
{{table}}
<h2>Board sizes</h2>
<ul>
  <li><strong>ATX</strong>, 305 × 244 mm: the normal full size, with the most slots.</li>
  <li><strong>Micro-ATX</strong>, up to 244 × 244 mm: shorter, with fewer slots, and often cheaper.</li>
  <li><strong>Mini-ITX</strong>, 170 × 170 mm: small and square, with two memory slots and one slot for a card.</li>
  <li><strong>E-ATX</strong>: as tall as ATX but wider, for expensive boards.</li>
</ul>
<p>A case also takes the boards that are smaller than its own size. A bigger board never fits.</p>
<h2>The four numbers to check</h2>
<ol>
  <li><strong>Graphics card length.</strong> A radiator at the front takes some of that space away. <a href="/guides/will-my-graphics-card-fit/">Will my graphics card fit?</a></li>
  <li><strong>CPU cooler height</strong>, for an air cooler. <a href="/guides/will-my-cpu-cooler-fit/">Will my CPU cooler fit?</a></li>
  <li><strong>Radiator size and place</strong>, for a liquid cooler.</li>
  <li><strong>Power supply size.</strong> Many tiny cases need a small SFX one, which costs more.</li>
</ol>
<p>HoloRig checks all four, and more, every time you change a part.</p>
<h2>Why not a tiny one?</h2>
<p>They look great. But the parts for them cost more, there's little room for your hands, and fewer coolers and graphics cards fit. For a first build, a mid tower is easier.</p>
<h2>Three to look at</h2>
{{parts}}
`,
    next: ["/guides/will-my-graphics-card-fit/", "/guides/will-my-cpu-cooler-fit/", "/guides/pc-case-fan-setup/"],
    sources: [["Corsair: ATX, Micro-ATX and Mini-ITX", "https://www.corsair.com/us/en/explorer/diy-builder/cases/atx-vs-microatx-vs-mini-itx-whats-the-difference/"], ["Corsair: case sizes and layouts", "https://www.corsair.com/us/en/explorer/diy-builder/cases/pc-cases-101-sizes-and-layouts/"]],
  },
  {
    slug: "first-pc-build-checklist", group: "build",
    title: "First PC build checklist",
    short: "Everything to check before you buy and before you press the power button.",
    description: "A checklist for your first PC: what to check before you order, the tools you need, the order to build in and what to do at the first start.",
    updated: "2026-12-29",
    art: () => shot("exploded", "A PC with its parts floating apart: case, motherboard, cooler, processor, memory, drive, graphics card and power supply", "Eight parts make a PC. The builder can take yours apart like this too.", true),
    html: `
<p class="lead">Go through the first list before you order, and the last one before you press the power button. The builder checks everything marked with a tick for you.</p>
<h2>Before you order</h2>
<ul class="ticks">
  <li>The CPU and the motherboard have the <a href="/guides/what-is-a-cpu-socket/">same socket</a>.</li>
  <li>The board <a href="/guides/do-i-need-a-bios-update/">knows the CPU</a>, or can be updated from a USB stick.</li>
  <li>The memory is <a href="/guides/ddr4-vs-ddr5/">the type the board takes</a>, as a kit of two sticks.</li>
  <li>The <a href="/guides/will-my-graphics-card-fit/">graphics card fits the case</a>: length and thickness.</li>
  <li>The <a href="/guides/will-my-cpu-cooler-fit/">cooler fits the case</a> and the socket.</li>
  <li>The <a href="/guides/how-much-psu-do-i-need/">power supply</a> is strong enough and has the right plugs.</li>
  <li>There's an SSD to install Windows on.</li>
  <li>The CPU has built-in graphics, or there's a graphics card. Without either the screen stays black.</li>
  <li>The board has Wi-Fi, if you can't run a network cable to the PC.</li>
</ul>
<p>And three things only you can check: a monitor with its cable, a keyboard and mouse, and a <a href="/guides/install-windows-on-a-new-pc/">USB stick with Windows</a>.</p>
<h2>Tools</h2>
<ul><li>A Phillips #2 screwdriver. A magnetic one is a joy.</li><li>A clear table and good light.</li><li>A few cable ties.</li></ul>
<p>Touch the bare metal of the case now and then. It takes static electricity off your hands.</p>
<h2>The order</h2>
<ol>
  <li>On the motherboard's box: CPU, memory, M.2 SSD.</li>
  <li>The cooler. Peel the plastic film off its base first.</li>
  <li>The power supply goes into the case, then the motherboard.</li>
  <li>The cables: 24-pin, CPU power, the case's buttons and USB, fans.</li>
  <li>The graphics card and its power cable.</li>
</ol>
<p><a href="/guides/how-to-build-a-pc/">Every step with a picture</a></p>
<h2>Before you press the button</h2>
<ul>
  <li>The CPU power plug at the top left of the board is in. It's the one people forget.</li>
  <li>The graphics card's plug is all the way in, with no gap.</li>
  <li>The CPU cooler's fan is plugged into CPU_FAN.</li>
  <li>The monitor is plugged into the <strong>graphics card</strong>, not the motherboard.</li>
</ul>
<p>The first start can take a few minutes with a black screen while the board tests the memory. That's normal.</p>
<h2>When it runs</h2>
<ol>
  <li>Look in the BIOS: does it list the CPU, all of the memory and the SSD?</li>
  <li><a href="/guides/install-windows-on-a-new-pc/">Install Windows</a>, then the graphics driver.</li>
  <li><a href="/guides/turn-on-xmp-or-expo/">Turn on EXPO or XMP</a> and <a href="/guides/monitor-refresh-rate/">set the monitor's refresh rate</a>.</li>
</ol>
`,
    next: ["/guides/how-to-build-a-pc/", "/guides/install-windows-on-a-new-pc/", "/guides/pc-wont-turn-on-or-no-display/"],
    sources: [["ASUS: installing a CPU", "https://www.asus.com/support/faq/1047659/"], ["ASUS: installing memory", "https://www.asus.com/support/faq/1047257/"]],
  },
];

/** All guides: building first, then choosing parts. */
export const GUIDES: Guide[] = [...MORE_GUIDES.slice(0, 1), ...FIRST_GUIDES.slice(-1), ...MORE_GUIDES.slice(1), ...FIRST_GUIDES.slice(0, -1)];
