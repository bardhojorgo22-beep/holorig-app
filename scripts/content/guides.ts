import { MORE_GUIDES } from "./guides-more";

/** The beginner guides. Plain words, correct, no made-up numbers (the power rule matches src/logic/power.ts). */
export interface Guide {
  slug: string;
  title: string;
  short: string;
  description: string;
  html: string;
  /** When it was written or last checked (guides-more.ts). */
  updated?: string;
  /** [what it is, URL] */
  sources?: [string, string][];
}

export const FIRST_GUIDES: Guide[] = [
  {
    slug: "what-is-a-cpu-socket",
    title: "What's a CPU socket?",
    short: "Why a CPU only fits some motherboards, and how to match them.",
    description: "A plain-English guide to CPU sockets (AM5, AM4, LGA1851, LGA1700): what they are, how to match a CPU and motherboard, and when you need a BIOS update.",
    html: `
<p class="lead">The socket is the CPU's plug shape on the motherboard. A CPU only fits a board with the <strong>same socket</strong>. It's the first thing to match.</p>
<h2>The sockets you'll see today</h2>
<ul>
  <li><strong>AM5</strong>: AMD Ryzen 7000, 8000G and 9000 CPUs. DDR5 memory only.</li>
  <li><strong>AM4</strong>: older AMD Ryzen 1000–5000 CPUs. DDR4 memory. Still a good budget option.</li>
  <li><strong>LGA1851</strong>: Intel Core Ultra 200S (for example Core Ultra 5 245K, 7 265K, 9 285K). DDR5 only.</li>
  <li><strong>LGA1700</strong>: Intel 12th, 13th and 14th gen Core (for example Core i5-14600K). Works with DDR4 <em>or</em> DDR5, but each board supports only one of them.</li>
</ul>
<h2>Socket is step one; the chipset is step two</h2>
<p>Boards with the same socket come with different <strong>chipsets</strong> (for example B650, B850, X870 on AM5). The chipset decides features such as USB ports, extra M.2 slots and overclocking. Almost every chipset on a socket runs every CPU for that socket, with one catch:</p>
<h2>"May need a BIOS update"</h2>
<p>When a CPU comes out after the board, the board needs newer firmware (the BIOS) to recognise it. Boards sold today usually ship with it, but older stock may not. If HoloRig shows "may need a BIOS update", either check the board's CPU support list, or pick a board with <strong>USB BIOS Flashback</strong>, which updates the BIOS from a USB stick without a CPU installed.</p>
<h2>Coolers care about the socket too</h2>
<p>A CPU cooler needs mounting hardware for your socket. AM4 and AM5 share the same cooler mounting holes, and LGA1700 and LGA1851 do too, so most current coolers support all four. HoloRig checks this for you.</p>
<h2>Quick checklist</h2>
<ol><li>Pick the CPU.</li><li>Pick a board with the same socket.</li><li>Check the board's memory type (DDR4 or DDR5) and buy RAM to match.</li><li>Make sure the cooler lists your socket.</li></ol>
`,
  },
  {
    slug: "how-much-psu-do-i-need",
    title: "How much power supply (PSU) do I need?",
    short: "A simple rule for PSU wattage, plus the plugs your graphics card needs.",
    description: "How to size a PC power supply: estimate the load (CPU max power + graphics card + 50-100 W), add 25-40% headroom depending on the PSU, never go below the card maker's figure, and check the power plugs.",
    html: `
<p class="lead">Add up what the PC can draw, then add some headroom. That's the whole trick.</p>
<h2>The rule HoloRig uses</h2>
<ol>
  <li><strong>Estimate the load</strong>: the CPU's <em>maximum</em> power + the graphics card's board power + <strong>50–100 W</strong> for everything else (board, RAM, drives, fans, pump, RGB).
    <ul>
      <li>Intel lists the CPU's maximum as "Maximum Turbo Power" (a Core i9-14900K: 253 W).</li>
      <li>AMD lists "PPT" for some chips; when it doesn't, we use the default TDP × 1.35 (a Ryzen 7 9700X: 65 W TDP → about 88 W).</li>
    </ul>
  </li>
  <li><strong>Add headroom</strong>: × 1.25 for an <strong>ATX 3.x</strong> power supply (built to handle graphics-card power spikes), × 1.4 for older ones. Round up to the next 50 W.</li>
  <li><strong>Never go below</strong> the graphics card maker's recommended PSU.</li>
</ol>
<p>Example: an RTX 5070 (250 W) and a Ryzen 7 9700X (about 88 W) plus about 55 W for the rest is about <strong>393 W</strong>. With headroom that's 500–550 W, but NVIDIA recommends <strong>650 W</strong> for this card, so 650 W is what we suggest.</p>
<p>The builder shows this sum for your exact parts: open <strong>"How we estimate power"</strong> under Fit &amp; power.</p>
<h2>Why headroom?</h2>
<p>Graphics cards have short power spikes above their rating. A power supply running near its limit is also louder and hotter. Headroom covers spikes, a future upgrade and ageing.</p>
<h2>Check the plugs, not just the watts</h2>
<ul>
  <li>Many new cards use one <strong>16-pin (12V-2x6, also called 12VHPWR)</strong> plug. Power supplies labelled ATX 3.0/3.1 usually include that cable. Otherwise the card comes with an adapter.</li>
  <li>Other cards need two or three <strong>8-pin (6+2) PCIe</strong> plugs. Use separate cables from the PSU; don't use splitters.</li>
</ul>
<h2>Size matters in small cases</h2>
<p>Most cases take a standard <strong>ATX</strong> power supply. Small cases often need an <strong>SFX</strong> or <strong>SFX-L</strong> unit. An SFX unit can go into an ATX case with a bracket; an ATX unit won't fit an SFX-only case.</p>
<h2>Quality beats wattage</h2>
<p>A good 750 W unit beats a cheap 1000 W one. Look for a known brand, an 80 PLUS Gold (or Cybenetics Gold) rating, and a long warranty.</p>
`,
  },
  {
    slug: "ddr4-vs-ddr5",
    title: "DDR4 vs DDR5: which RAM do I need?",
    short: "Your motherboard decides. Here's how to pick capacity and speed.",
    description: "DDR4 vs DDR5 explained for beginners: why the motherboard decides, how much RAM you need, what speed and CL mean, and what EXPO/XMP does.",
    html: `
<p class="lead">You don't really choose: your <strong>motherboard</strong> decides. DDR4 and DDR5 sticks are shaped differently and won't go into the wrong slot.</p>
<h2>Which boards take which</h2>
<ul>
  <li><strong>AM5</strong> and <strong>LGA1851</strong> boards: DDR5 only.</li>
  <li><strong>AM4</strong> boards: DDR4 only.</li>
  <li><strong>LGA1700</strong> boards: either DDR4 or DDR5, depending on the board (look for "D4" in the name for DDR4 versions).</li>
</ul>
<h2>How much?</h2>
<ul>
  <li><strong>16 GB</strong>: office work and light use.</li>
  <li><strong>32 GB</strong>: the sweet spot for gaming and general use.</li>
  <li><strong>64 GB or more</strong>: video editing, 3D, big code projects, lots of virtual machines.</li>
</ul>
<p>Buy a <strong>kit of two sticks</strong> (for example 2 × 16 GB) so the memory runs in dual channel. Two sticks are also easier to run at full speed than four.</p>
<h2>Speed and CL</h2>
<p>Speed (MT/s) is how fast the memory transfers data; CL is how quickly it responds (lower is quicker). For DDR5 on current platforms, <strong>6000 MT/s CL30–CL36</strong> is a common, well-supported choice. For DDR4, 3200–3600 MT/s is typical.</p>
<h2>EXPO and XMP</h2>
<p>New memory starts at a safe default speed. To run at the speed on the box, turn on its <strong>EXPO</strong> (AMD) or <strong>XMP</strong> (Intel) profile in the BIOS: one setting. HoloRig reminds you when a kit is faster than the CPU's official memory speed. That's normal and supported, just not automatic.</p>
`,
  },
  {
    slug: "air-cooler-vs-aio",
    title: "Air cooler vs AIO liquid cooler",
    short: "Which CPU cooler to pick, and how to make sure it fits.",
    description: "Air coolers vs AIO liquid coolers for beginners: pros and cons, how to check cooler height and radiator size against your case, and which CPUs need what.",
    html: `
<p class="lead">Both work well. A good air tower is simple, quiet and cheap; an all-in-one (AIO) liquid cooler handles more heat and frees space around the CPU.</p>
<h2>Air coolers</h2>
<ul>
  <li><strong>Pros</strong>: cheaper, nothing to leak, the only moving part is a fan, lasts many years.</li>
  <li><strong>Cons</strong>: big towers are tall and can block tall RAM; they're heavy.</li>
  <li><strong>Fit check</strong>: the cooler's <strong>height</strong> must be below the case's "CPU cooler height" limit. HoloRig checks it and warns when it's within 5 mm.</li>
</ul>
<h2>AIO liquid coolers</h2>
<ul>
  <li><strong>Pros</strong>: handles hot CPUs well, looks clean, no tall tower near the RAM.</li>
  <li><strong>Cons</strong>: costs more, has a pump that can wear out, needs a radiator mount.</li>
  <li><strong>Fit check</strong>: the radiator (120, 240, 280, 360 or 420 mm) needs a mount that size, usually at the <strong>top</strong> or the <strong>front</strong> of the case. Thick radiators plus fans can also collide with tall RAM or the motherboard's top edge in some cases.</li>
</ul>
<h2>Which do I need?</h2>
<ul>
  <li>Office or light use: the cooler in the CPU box (if it has one) is fine.</li>
  <li>Most gaming CPUs: a good single or dual tower air cooler.</li>
  <li>The hottest CPUs (around 250 W under full load): a big dual tower or a 280–360 mm AIO.</li>
</ul>
<p>Some makers publish a heat rating in watts. When they do, HoloRig compares it with the CPU's power and warns if the cooler looks too small.</p>
`,
  },
  {
    slug: "pc-case-sizes",
    title: "PC case sizes: ITX, mATX, ATX and full tower",
    short: "What fits in which case: boards, graphics cards, coolers and power supplies.",
    description: "PC case sizes explained: ITX, Micro-ATX, ATX mid towers and full towers. What motherboards, graphics card lengths, cooler heights and PSU sizes each one fits.",
    html: `
<p class="lead">Case size is mostly about which <strong>motherboard</strong> it takes, and then how much room it leaves for the graphics card, cooler and power supply.</p>
<h2>Board sizes</h2>
<ul>
  <li><strong>ATX</strong>: the standard full-size board, with the most slots.</li>
  <li><strong>Micro-ATX (mATX)</strong>: shorter, fewer expansion slots, often cheaper.</li>
  <li><strong>Mini-ITX (ITX)</strong>: small and square, usually two RAM slots.</li>
  <li><strong>E-ATX</strong>: extra-wide boards, mostly high-end.</li>
</ul>
<p>Bigger cases take smaller boards too: an ATX case fits ATX, mATX and ITX boards. A case can't take a board larger than it's designed for.</p>
<h2>Case classes</h2>
<ul>
  <li><strong>Mid tower (ATX)</strong>: the default. Fits most graphics cards, tall air coolers and 360 mm radiators.</li>
  <li><strong>Full tower</strong>: more room for E-ATX boards, big radiators and many drives.</li>
  <li><strong>Micro-ATX</strong>: a bit smaller; check the GPU length and cooler height.</li>
  <li><strong>ITX / small form factor</strong>: tiny, but often limits the graphics card's length <em>and thickness</em> and needs an SFX power supply.</li>
</ul>
<h2>The three numbers to check</h2>
<ol>
  <li><strong>Max GPU length</strong>: the graphics card must be shorter. Front radiators or fans can reduce it.</li>
  <li><strong>Max CPU cooler height</strong>: for air coolers.</li>
  <li><strong>Radiator support</strong>: for AIO coolers, which size fits at the top, front or side.</li>
</ol>
<p>HoloRig checks all three, plus the power supply's size, how many slots the card covers and the fan positions, every time you change a part.</p>
`,
  },
  {
    slug: "first-pc-build-checklist",
    title: "First PC build checklist",
    short: "Everything to check before you buy and before you press the power button.",
    description: "A beginner's checklist for building a first PC: compatibility checks before buying, tools, assembly order and what to do on first boot.",
    html: `
<p class="lead">Go through this before you order and again before you press the power button.</p>
<h2>Before you buy</h2>
<ul>
  <li>CPU and motherboard have the <strong>same socket</strong> (and the board's BIOS supports the CPU).</li>
  <li>RAM is the <strong>type the board takes</strong> (DDR4 or DDR5), ideally a 2-stick kit.</li>
  <li>The <strong>graphics card fits</strong> the case: length and thickness.</li>
  <li>The <strong>cooler fits</strong>: socket support plus height (air) or radiator size (AIO).</li>
  <li>The <strong>power supply</strong> is big enough, has the right GPU plugs and fits the case.</li>
  <li>You have <strong>storage</strong> (an NVMe SSD is the easy default) and an operating system.</li>
  <li>If your CPU has no built-in graphics, you have a graphics card, or the screen stays black.</li>
</ul>
<p>Every item above is checked automatically in the <a href="/builder/">HoloRig builder</a>.</p>
<h2>Tools</h2>
<ul><li>A Phillips #2 screwdriver (magnetic helps).</li><li>A clear table and good light.</li><li>Cable ties.</li><li>Touch the metal case now and then to discharge static.</li></ul>
<h2>A sensible order</h2>
<ol>
  <li>On the motherboard box, outside the case: install the CPU, the M.2 SSD and the RAM.</li>
  <li>Mount the cooler (remove the plastic film from the cooler's contact plate!).</li>
  <li>Install the power supply in the case, then the motherboard (with standoffs).</li>
  <li>Install the graphics card and plug in its power cable firmly. A 16-pin plug should sit fully in, with no gap.</li>
  <li>Connect the 24-pin and CPU power cables, front-panel buttons, USB, fans.</li>
</ol>
<p>Each step in more detail: <a href="/guides/how-to-build-a-pc/">how to build a PC, step by step</a>.</p>
<h2>First boot</h2>
<ul>
  <li>Plug the monitor into the <strong>graphics card</strong>, not the motherboard (unless you have no graphics card).</li>
  <li>The first start can take a minute or two while the memory trains. That's normal.</li>
  <li>In the BIOS: check that it sees the CPU, the RAM and the SSD; turn on EXPO/XMP for full memory speed.</li>
  <li>Install your operating system, then the graphics driver from the GPU maker.</li>
</ul>
`,
  },
];

/** All guides, in the order the guides page lists them: building first, then choosing parts. */
export const GUIDES: Guide[] = [...MORE_GUIDES.slice(0, 1), ...FIRST_GUIDES.slice(-1), ...MORE_GUIDES.slice(1), ...FIRST_GUIDES.slice(0, -1)];
