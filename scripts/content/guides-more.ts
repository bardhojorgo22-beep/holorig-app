/** More beginner guides. Facts were checked on the `updated` date against the pages under `sources`
 * (some of those sites block automated readers, so those were checked through search results quoting them). */
import { airflow, backPorts, boardLights, driveSpeeds, fanSides, pasteDots, plugs, profileBars, psuPlace, ramSlots, shot, usbSteps } from "./guide-art";
import { driveParts, fanParts, kitParts, plugTable } from "./guide-data";
import type { Guide } from "./guides";

/** One step of the build with its picture. The pictures are made from our own 3D PC and checked against the step. */
const step = (n: number, title: string, art: string, html: string) => `<section class="step"><div><h2 id="step-${n}">${n}. ${title}</h2>${html}</div>${art}</section>`;

export const MORE_GUIDES: Guide[] = [
  {
    slug: "how-to-build-a-pc", group: "build",
    title: "How to build a PC, step by step",
    short: "The whole build in order, with the mistake to avoid at each step.",
    description: "How to build a PC for the first time: every step in order, from the CPU to the first start, with the one mistake to avoid at each step.",
    updated: "2026-12-29",
    art: () => shot("step-done", "A finished white PC with a glass side, switched on", "The PC in the pictures is from our own 3D builder.", true),
    live: {
      s1: () => step(1, "Put the CPU in the motherboard", shot("step-cpu", "A processor sitting flat in its socket on the motherboard", ""), `
<p>Lay the board on its box. Lift the socket lever and open the metal frame. Line up the small triangle on the CPU with the one on the socket, set the CPU down and close the lever.</p>
<p>The lever takes some force at the end. That's normal. If the socket has a black plastic cover, leave it on: it pops off by itself when the lever closes. Keep it.</p>
<p><strong>Avoid:</strong> pushing the CPU, and touching the pins in the socket. The CPU should lie flat by its own weight. If it doesn't, it's turned the wrong way.</p>`),
      s2: () => step(2, "Click in the memory", shot("step-ram", "Two memory sticks standing in the second and fourth of four slots", ""), `
<p>Open the clips, line up the notch and press each stick straight down until the clips lock. With two sticks and four slots, use the <a href="/guides/which-ram-slots/">second and fourth from the CPU</a>.</p>
<p><strong>Avoid:</strong> stopping too early. Memory that isn't all the way in is a common reason for a black screen.</p>`),
      s3: () => step(3, "Fit the M.2 SSD", shot("step-ssd", "A small flat SSD lying on the motherboard below the processor", ""), `
<p>Slide it into the slot at a slight angle, press it flat and fasten it. Use the slot closest to the CPU.</p>
<p><strong>Avoid:</strong> forgetting the film. If the board has a metal cover for the SSD, peel the film off the pad under it first.</p>`),
      s4: () => step(4, "Mount the cooler", shot("step-cooler", "A tower cooler with two fans standing on the motherboard, next to the memory", ""), `
<p>Add <a href="/guides/how-to-apply-thermal-paste/">thermal paste</a> if there's none on the cooler. Lower the cooler straight down and tighten the screws a little at a time, corner to corner. Plug its fan into the header marked CPU_FAN.</p>
<p><strong>Avoid:</strong> leaving the plastic film on the cooler's metal base.</p>
<p>A big tower can get in the way of the case screws. If yours does, mount it after step 6. With a liquid cooler, the radiator goes into the case first.</p>`),
      s5: () => step(5, "Put the power supply in the case", psuPlace(), `
<p>Take off both side panels. Slide the power supply in with its fan facing a vent and screw it to the back.</p>
<p><strong>Avoid:</strong> cables from another power supply. The plugs can look the same and be wired differently, which can destroy parts.</p>`),
      s6: () => step(6, "Screw in the motherboard", shot("step-inside", "The motherboard with cooler and memory inside the open case", ""), `
<p>Fit the metal port cover first if it isn't already on the board. Check that the case has a standoff (a small brass post) behind each screw hole, and none where the board has no hole.</p>
<p>Then add the screws, snug but not tight.</p>
<p><strong>Avoid:</strong> an extra standoff behind the board. It can short it out.</p>`),
      s7: () => step(7, "Connect the cables", plugs(["atx", "cpu", "pcie"], "The three power plugs from the front. Count the pins if you're not sure which one you're holding."), `
<ul>
  <li>The wide 24-pin plug on the side of the board.</li>
  <li>The CPU power plug (4+4 pins) at the top left. It's easy to forget, and the PC won't start without it.</li>
  <li>The case's power button, USB and audio plugs. The manual shows the pins.</li>
  <li>The case fans. <a href="/guides/pc-case-fan-setup/">Which way round?</a></li>
</ul>`),
      s8: () => step(8, "Add the graphics card", shot("step-gpu", "The graphics card in the top long slot, below the cooler", ""), `
<p>Remove the slot covers at the back, press the card into the top long slot until it clicks, and screw it to the case. Then <a href="/guides/graphics-card-power-cables/">connect its power cable</a>.</p>
<p><strong>Avoid:</strong> a plug that's only halfway in. There should be no gap at all.</p>`),
      s9: () => step(9, "Start it", backPorts(), `
<p>Plug the monitor into the <strong>graphics card</strong>, connect the wall cable, flip the switch on the power supply and press the button. The first start can take a few minutes with a black screen while the board tests the memory.</p>
<p>If you see the BIOS or a "no boot device" message, it works. Next: <a href="/guides/install-windows-on-a-new-pc/">install Windows</a>.</p>
<p>Still black? Go through <a href="/guides/pc-wont-turn-on-or-no-display/">the black screen checklist</a>.</p>`),
    },
    html: `
<p class="lead">Building a PC is mostly slotting parts together and tightening screws. Take your time and keep the motherboard's manual open: it shows where every plug goes on <em>your</em> board.</p>
<p>You need a Phillips #2 screwdriver, a clear table and good light. Leave the power supply unplugged from the wall until the last step.</p>
{{s1}}{{s2}}{{s3}}{{s4}}{{s5}}{{s6}}{{s7}}{{s8}}{{s9}}
<h2>See your own PC go together</h2>
<p><a href="/builder/#preset=1440p">Open a build</a> and press <strong>Watch it get built</strong>. It shows every step in 3D with the parts you picked.</p>
`,
    next: ["/guides/first-pc-build-checklist/", "/guides/install-windows-on-a-new-pc/", "/guides/pc-wont-turn-on-or-no-display/"],
    sources: [["ASUS: installing a CPU", "https://www.asus.com/support/faq/1047659/"], ["Intel: installing a boxed processor", "https://www.intel.com/content/www/us/en/support/articles/000058166/processors.html"], ["Gigabyte: motherboard quick guide (PDF)", "https://download.gigabyte.com/FileList/Manual/mb_manual_quick-guide.pdf"], ["ASUS: installing memory", "https://www.asus.com/support/faq/1047257/"], ["Noctua: NT-H1 paste manual", "https://cdn.noctua.at/media/noctua_nt_h1_3.5g_am5_edition_manual_en_web.pdf"]],
  },
  {
    slug: "pc-wont-turn-on-or-no-display", group: "fix",
    title: "New PC won't turn on, or the screen stays black",
    short: "What to check, in order, starting with the easy fixes.",
    description: "New PC won't start or shows a black screen? Check these in order: power, monitor cable, memory, the lights on the motherboard, then a minimal start.",
    updated: "2026-12-29",
    art: boardLights,
    html: `
<p class="lead">This happens to a lot of first builds, and it's usually a loose plug, not a dead part. Work down the list. Switch the power supply off before you touch anything inside.</p>
<h2>Nothing happens at all: no lights, no fans</h2>
<ol>
  <li>Is the switch on the back of the power supply on, and does the wall socket work?</li>
  <li>Is the wide 24-pin plug fully in? Is the CPU power plug (4+4 pins, top left of the board) connected?</li>
  <li>Is the case's power button on the right pins? Check the front-panel page of the board's manual.</li>
</ol>
<h2>Fans spin, but the screen is black</h2>
<ol>
  <li><strong>Wait.</strong> The first start can take a few minutes while the board tests the memory. It may even restart by itself.</li>
  <li><strong>Move the monitor cable</strong> to the graphics card's ports, lower down on the back, not the motherboard's. Check that the monitor is on the right input.</li>
  <li><strong>Reseat the memory.</strong> Take the sticks out and press them back in until the clips lock. Then try a single stick in the slot the manual recommends.</li>
  <li><strong>Reseat the graphics card</strong> and check that its power plugs are all the way in.</li>
</ol>
<h2>Let the motherboard tell you</h2>
<p>Many boards have four small lights, often near the 24-pin plug or the memory slots. ASUS calls them Q-LED; other makers have their own name. They flash past during a normal start. One that <strong>stays on</strong> shows where the start got stuck:</p>
<table class="specs"><tbody>
<tr><th>CPU</th><td>The CPU isn't detected. Check the CPU power plug, then reseat the CPU and look for bent pins. The board may also need a <a href="/guides/do-i-need-a-bios-update/">BIOS update</a> for that CPU.</td></tr>
<tr><th>DRAM</th><td>The memory. Reseat it, check the slots, and try one stick at a time.</td></tr>
<tr><th>VGA</th><td>The graphics card. Reseat it and check its power cable. This light also comes on if there's no card and the CPU has no graphics of its own.</td></tr>
<tr><th>BOOT</th><td>No drive to start from. On a new PC with an empty SSD that's normal: it's time to <a href="/guides/install-windows-on-a-new-pc/">install Windows</a>.</td></tr>
</tbody></table>
<h2>Still stuck: start with the minimum</h2>
<p>Unplug everything except the CPU, its cooler, one memory stick and the graphics card (or no card, if the CPU has graphics). If that starts, add parts back one at a time. The part you added when it stopped is where to look.</p>
<p>You can also reset the BIOS settings (the manual calls it "Clear CMOS"). This helps if the PC stopped starting after you changed a setting, such as <a href="/guides/turn-on-xmp-or-expo/">EXPO or XMP</a>.</p>
<h2>When to stop</h2>
<p>If you smell burning or see damage, switch it off and unplug it. Don't open the power supply itself: it can hold a dangerous charge even when it's unplugged. Ask the shop for a replacement.</p>
`,
    next: ["/guides/do-i-need-a-bios-update/", "/guides/which-ram-slots/", "/guides/graphics-card-power-cables/"],
    sources: [["ASUS: what the Q-LED lights mean", "https://www.asus.com/support/faq/1042678/"], ["ASUS: installing memory", "https://www.asus.com/support/faq/1047257/"]],
  },
  {
    slug: "install-windows-on-a-new-pc", group: "build",
    title: "How to install Windows on a new PC",
    short: "Make the USB stick, start from it, and what to install afterwards.",
    description: "Install Windows 11 on a PC you just built: what you need, how to make the USB stick with Microsoft's tool, how to start from it, and what to do after.",
    updated: "2026-12-29",
    art: usbSteps,
    html: `
<p class="lead">A new SSD is empty, so the PC has nothing to start. You put Windows on a USB stick using another computer, then start the new PC from it.</p>
<h2>What you need</h2>
<ul>
  <li>A working Windows PC to make the stick.</li>
  <li>A USB stick of at least <strong>8 GB</strong>. Everything on it is deleted.</li>
  <li>A Windows 11 licence.</li>
  <li>The internet and a <strong>Microsoft account</strong>. Setup asks for both, by Microsoft's own list.</li>
</ul>
<p>Windows 11 needs <strong>TPM 2.0</strong> and Secure Boot, two security features. All AM4, AM5, LGA1700 and LGA1851 boards have them. If the installer says the PC can't run Windows 11, look for "fTPM" (AMD) or "PTT" (Intel) in the BIOS and turn it on.</p>
<h2>1. Make the USB stick</h2>
<ol>
  <li>On the other PC, open <a href="https://www.microsoft.com/en-us/software-download/windows11" rel="noopener">Microsoft's Windows 11 download page</a>. Download it only from there.</li>
  <li>Under "Create Windows 11 Installation Media", download the tool and run it.</li>
  <li>Choose the language and edition, then "USB flash drive".</li>
  <li><strong>Then copy your motherboard's Wi-Fi and network drivers onto the stick.</strong> They're on the board's support page. Windows may not know the Wi-Fi of a new board, and setup needs the internet.</li>
</ol>
<h2>2. Start the new PC from it</h2>
<ol>
  <li>Plug the stick into the new PC and switch it on.</li>
  <li>If it doesn't start from the stick, restart and press the boot menu key. It's often F2, F8, F11, F12, Esc or Delete, depending on the board. Pick the USB stick.</li>
  <li>Follow the steps and choose your new SSD when asked where to install.</li>
</ol>
<p><strong>Careful:</strong> if there's another drive with files on it, unplug it first. Then you can't erase the wrong one.</p>
<h3>Setup can't find a network?</h3>
<ol>
  <li>With the stick plugged in, press <strong>Shift + F10</strong>. A black window opens.</li>
  <li>Type <code>C:\\Windows\\explorer.exe</code> and press Enter.</li>
  <li>Open the stick in the window that appears and double-click the driver's setup file.</li>
</ol>
<h2>3. Take the stick out at the first restart</h2>
<p>Windows restarts a few times. If you land back at the first setup screen, the PC started from the stick again. Remove it and restart.</p>
<h2>4. Afterwards</h2>
<ol>
  <li>Run Windows Update until it finds nothing new.</li>
  <li>Install the graphics driver from NVIDIA, AMD or Intel.</li>
  <li><a href="/guides/turn-on-xmp-or-expo/">Turn on EXPO or XMP</a> and <a href="/guides/monitor-refresh-rate/">set your monitor's refresh rate</a>. Neither happens by itself.</li>
</ol>
`,
    next: ["/guides/turn-on-xmp-or-expo/", "/guides/monitor-refresh-rate/", "/guides/pc-wont-turn-on-or-no-display/"],
    sources: [["ASUS: no network while installing Windows 11", "https://www.asus.com/us/support/faq/1048624/"], ["Microsoft: download Windows 11", "https://www.microsoft.com/en-us/software-download/windows11"], ["Microsoft: Windows 11 requirements", "https://www.microsoft.com/en-us/windows/windows-11-specifications"]],
  },
  {
    slug: "turn-on-xmp-or-expo", group: "build",
    title: "How to turn on XMP or EXPO",
    short: "Your memory probably runs below the speed on the box until you change one setting.",
    description: "What XMP and EXPO are, how to turn them on in the BIOS, how to check that it worked in Windows, and what to do if the PC stops starting.",
    updated: "2026-12-29",
    art: profileBars,
    html: `
<p class="lead">Fast memory starts at a slower, safe speed. To get the speed you paid for, turn on its profile in the BIOS. It takes about two minutes.</p>
<h2>What it is</h2>
<p>The profile is a set of speed, timing and voltage values stored on the memory by its maker. <strong>XMP</strong> is Intel's version and <strong>EXPO</strong> is AMD's. Many kits carry both.</p>
<h2>Turn it on</h2>
<ol>
  <li>Restart and press <strong>Delete</strong> or <strong>F2</strong> again and again until the BIOS opens.</li>
  <li>Look for "EXPO", "XMP" or "DOCP". It's often on the first screen.</li>
  <li>Pick profile 1.</li>
  <li>Save and exit, usually with <strong>F10</strong>.</li>
</ol>
<p>The next start can take longer than usual, with a black screen, while the board tests the new speed. Give it a few minutes.</p>
<h2>Check that it worked</h2>
<p>In Windows, press Ctrl + Shift + Esc, open <strong>Performance</strong>, then <strong>Memory</strong>. The speed should match the box, for example 6000 MT/s.</p>
<h2>If the PC won't start or crashes</h2>
<ul>
  <li>Most boards go back to the safe speed after a few failed starts. If yours doesn't, reset the BIOS settings ("Clear CMOS" in the manual).</li>
  <li>Try a slightly lower speed: keep the profile on and set, say, 5600 instead of 6000.</li>
  <li>A newer BIOS often improves memory support.</li>
  <li>Four sticks are harder to run at full speed than two.</li>
</ul>
<h2>Is it safe?</h2>
<p>It's very common, but it counts as overclocking when the profile is faster than the CPU's official memory speed. Intel says that running outside its specifications may void the processor's warranty. For an AMD CPU, check AMD's own warranty terms. HoloRig tells you when a kit is above your CPU's official speed.</p>
`,
    next: ["/guides/which-ram-slots/", "/guides/ddr4-vs-ddr5/", "/guides/monitor-refresh-rate/"],
    sources: [["Intel: what XMP is, with its warranty note", "https://www.intel.com/content/www/us/en/gaming/extreme-memory-profile-xmp.html"]],
  },
  {
    slug: "which-ram-slots", group: "build",
    title: "Which RAM slots should I use?",
    short: "Two sticks, four slots: use the second and fourth from the CPU.",
    description: "Two sticks of RAM and four slots? On most boards, use the second and fourth slots from the CPU (A2 and B2). Why it matters and how to check it.",
    updated: "2026-12-29",
    art: ramSlots,
    live: { parts: kitParts },
    html: `
<p class="lead">With two sticks and four slots, use the <strong>second and fourth slots</strong> counting from the CPU. Most boards label them <strong>A2</strong> and <strong>B2</strong>. Your board's manual has the final word.</p>
<h2>Quick answer</h2>
<table class="specs"><tbody>
<tr><th>One stick</th><td>A2, the second slot from the CPU</td></tr>
<tr><th>Two sticks</th><td>A2 and B2, the second and fourth</td></tr>
<tr><th>Four sticks</th><td>All four</td></tr>
<tr><th>Board with two slots</th><td>Both. There's nothing to choose.</td></tr>
</tbody></table>
<h2>Why it matters</h2>
<p>The CPU talks to memory over two channels, A and B. With one stick on each, it can use both at once ("dual channel"). Put both sticks on the same channel and you lose that. The PC still works, just slower, so it's easy to miss.</p>
<h2>How to push them in</h2>
<ol>
  <li>Switch off and unplug the PC.</li>
  <li>Open the clips. Some slots have a clip at only one end.</li>
  <li>Match the notch in the stick to the bump in the slot. It only fits one way.</li>
  <li>Press straight down until the clips close by themselves. It takes more force than you'd expect.</li>
</ol>
<h2>Check it</h2>
<p>The BIOS lists each stick and its slot. Make sure the total is right: if you bought 32 GB and it shows 16 GB, one stick isn't seated.</p>
<h2>Buying tips</h2>
<ul>
  <li>Buy one kit of two sticks. Two separate kits, even of the same model, aren't tested together.</li>
  <li>Want 32 GB? Take 2 × 16 GB rather than 4 × 8 GB. It's easier to run at full speed and leaves room for more.</li>
  <li>Not sure about the type? See <a href="/guides/ddr4-vs-ddr5/">DDR4 vs DDR5</a>.</li>
</ul>
<h2>Two kits to look at</h2>
{{parts}}
`,
    next: ["/guides/turn-on-xmp-or-expo/", "/guides/ddr4-vs-ddr5/", "/guides/how-to-build-a-pc/"],
    sources: [["ASUS: installing memory", "https://www.asus.com/support/faq/1047257/"], ["Corsair: which RAM slots to use", "https://www.corsair.com/us/en/explorer/diy-builder/memory/which-ram-slots-should-i-use/"]],
  },
  {
    slug: "how-to-apply-thermal-paste", group: "build",
    title: "How to apply thermal paste",
    short: "How much, where, and when you don't need any.",
    description: "How much thermal paste to use on AM5, LGA1700 and LGA1851 CPUs, when the cooler already has some, and how to clean off the old paste.",
    updated: "2026-12-29",
    art: pasteDots,
    html: `
<p class="lead">Thermal paste fills the tiny gaps between the CPU and the cooler so heat can get across. You need very little, and the cooler spreads it for you.</p>
<h2>First: do you need any?</h2>
<p>Look at the metal base of the cooler. If there's a neat grey patch on it, paste is already applied and you shouldn't add more. Coolers that come in the CPU's box usually have it. If the base is bare metal, look for a small tube in the box.</p>
<h2>How much</h2>
<p>Noctua, which makes coolers and paste, recommends this for AM5, LGA1700 and LGA1851:</p>
<ul>
  <li>one dot of <strong>3–4 mm</strong> in the centre</li>
  <li>four small dots of about <strong>2 mm</strong>, one near each corner</li>
</ul>
<p>Don't spread it. The cooler's pressure does that. If your paste or cooler came with its own instructions, follow those.</p>
<h2>Step by step</h2>
<ol>
  <li>Peel the plastic film off the cooler's base.</li>
  <li>Put the dots on the CPU's metal lid, with the CPU already in the socket.</li>
  <li>Lower the cooler straight down. Try not to slide it or lift it again.</li>
  <li>Tighten the screws a few turns each, corner to corner, until they stop.</li>
</ol>
<h2>Too much or too little?</h2>
<p>A bit of paste at the edge is only messy. A lot too much makes cooling worse, because metal carries heat better than paste does. Far too little leaves dry spots, and the CPU runs hot.</p>
<h2>Taking the cooler off again</h2>
<p>Clean both surfaces and use fresh paste each time. Wipe the old paste off with a lint-free cloth or paper towel, with a little isopropyl alcohol if it's stubborn. On AM4, twist the cooler gently as you lift it: old paste can pull the CPU out of the socket.</p>
<p>Otherwise you can leave it alone for years. Noctua says its NT-H1 paste is good for up to five years.</p>
<p>Still choosing a cooler? See <a href="/guides/air-cooler-vs-aio/">air cooler vs AIO</a>.</p>
`,
    next: ["/guides/air-cooler-vs-aio/", "/guides/will-my-cpu-cooler-fit/", "/guides/how-to-build-a-pc/"],
    sources: [["Noctua: applying and removing paste", "https://www.noctua.at/en/support/faqs/how-should-i-apply-the-nt-h1-or-nt-h2-thermal-paste-on-the-cpu-and-how-can-i-remove-it"], ["Noctua: NT-H1 AM5 manual (PDF)", "https://cdn.noctua.at/media/noctua_nt_h1_3.5g_am5_edition_manual_en_web.pdf"]],
  },
  {
    slug: "graphics-card-power-cables", group: "build",
    title: "Graphics card power cables: 8-pin and 16-pin",
    short: "Which cable goes where, and how to be sure the 16-pin plug is all the way in.",
    description: "How to connect power to a graphics card: 8-pin and 16-pin (12V-2x6, 12VHPWR) plugs, how to seat them fully, and which cables never to use.",
    updated: "2026-12-29",
    art: () => plugs(["pcie", "hpwr", "cpu"], "The plugs from the front. The bottom one looks like the top one, but it's for the CPU."),
    live: { table: plugTable },
    html: `
<p class="lead">Most graphics cards need their own power cable from the power supply. Forget it and the card won't work. Push it in halfway and the plug can overheat.</p>
<h2>Which plug do you have?</h2>
{{table}}
<h2>Don't mix up PCIe and CPU cables</h2>
<p>The 8-pin <strong>CPU</strong> cable looks similar but is wired differently. The graphics card one splits into 6+2 and is marked PCIe or VGA. The CPU one splits into 4+4. If a plug doesn't go in easily, don't force it.</p>
<h2>Seating a 16-pin plug</h2>
<ol>
  <li>Bend the cable to shape <strong>before</strong> you plug it in, not after.</li>
  <li>Push it straight in until it clicks.</li>
  <li>Look from the side: there should be <strong>no gap</strong> at all.</li>
  <li>Keep the first <strong>35 mm</strong> or so next to the plug straight.</li>
  <li>Check it again when you've tidied the cables. Pulling on them can loosen it.</li>
</ol>
<p>The side panel shouldn't press on the cable either. If it does, you need a wider case or a cable with a 90° plug that's approved for your card and power supply.</p>
<h2>Cable or adapter?</h2>
<p>If your power supply has its own 16-pin cable, use that: one cable, two plugs, less to go wrong. If not, use the adapter that came with the card and give each 8-pin plug its own cable from the power supply.</p>
<h2>Two or three 8-pin plugs</h2>
<p>Some cables have two plugs on one lead. For a power-hungry card, run a separate cable to each socket instead. HoloRig reminds you when your card draws enough for this to matter.</p>
<h2>Never reuse cables from another power supply</h2>
<p>The end that goes into the power supply isn't standard. A cable from another brand, or even another model, can fit and still put the wrong voltage on the wrong pin. Use only the cables from your unit's own box, or ones its maker lists for it.</p>
<p>Not sure how many watts you need? See <a href="/guides/how-much-psu-do-i-need/">how much power supply you need</a>.</p>
`,
    next: ["/guides/which-power-supply-for-my-graphics-card/", "/guides/how-much-psu-do-i-need/", "/guides/how-to-build-a-pc/"],
    sources: [["Seasonic: 12VHPWR and 12V-2x6 guidance", "https://knowledge.seasonic.com/article/72-psu-recommendations-for-nvidia-rtx-4000-cards"], ["CableMod: 12VHPWR cable guide", "https://cablemod.com/12vhpwr/"]],
  },
  {
    slug: "nvme-vs-sata-ssd", group: "choose",
    title: "NVMe vs SATA SSD: which one, and how big?",
    short: "Same small stick, very different speed. What to buy and what to check.",
    description: "NVMe or SATA SSD for a new PC? What the difference is, why M.2 doesn't always mean fast, how much storage you need, and what to check on your motherboard.",
    updated: "2026-12-29",
    art: driveSpeeds,
    live: { parts: driveParts },
    html: `
<p class="lead">For a new PC, get an <strong>M.2 NVMe SSD</strong>. It's much faster than SATA, needs no cables and fits every current motherboard.</p>
<h2>Three words that get mixed up</h2>
<ul>
  <li><strong>M.2</strong> is the <em>shape</em>: a small stick that screws flat onto the motherboard. It says nothing about speed.</li>
  <li><strong>SATA</strong> is the older connection. It tops out at about <strong>550–600 MB/s</strong>.</li>
  <li><strong>NVMe</strong> is the newer connection, over PCIe. A good PCIe 4.0 drive reads at around <strong>7,000 MB/s</strong>.</li>
</ul>
<p>So an M.2 drive can be either. Look for "NVMe" or "PCIe" in the name.</p>
<h2>Will you notice?</h2>
<p>Going from a hard drive to any SSD is a huge step. From SATA to NVMe is smaller in daily use: you see it most when copying big files. The step from PCIe 4.0 to 5.0 is smaller still for games, so most people should spend that money on a bigger drive.</p>
<h2>How big?</h2>
<ul>
  <li><strong>500 GB</strong>: Windows, programs and a few games. It fills up fast.</li>
  <li><strong>1 TB</strong>: a good starting point.</li>
  <li><strong>2 TB</strong>: comfortable for a game library. Large games can take over 100 GB each.</li>
</ul>
<p>You can add a second drive later if the board has a free slot.</p>
<h2>What to check</h2>
<ol>
  <li><strong>Length:</strong> almost all drives are "2280", which is 22 mm wide and 80 mm long.</li>
  <li><strong>A free M.2 slot:</strong> count them if you want two drives. On some boards, using one slot switches off another connector.</li>
  <li><strong>Slot speed:</strong> a fast drive in a slower slot works, at the slot's speed. Put your main drive in the slot closest to the CPU.</li>
</ol>
<p>The builder checks slots and shared connectors for you.</p>
<h2>Three to look at</h2>
{{parts}}
<p><a href="/parts/storage/">Every drive in our list</a></p>
<h2>Is a hard drive still worth it?</h2>
<p>For storing a lot of video or backups cheaply, yes. Not for Windows or games.</p>
`,
    next: ["/guides/what-does-a-gaming-pc-cost/", "/guides/how-to-build-a-pc/", "/guides/install-windows-on-a-new-pc/"],
    sources: [["Kingston: SATA and NVMe M.2 drives", "https://www.kingston.com/en/blog/pc-performance/two-types-m2-vs-ssd"], ["Kingston: what NVMe is, and SATA's limit", "https://www.kingston.com/en/ssd/what-is-nvme-ssd-technology"]],
  },
  {
    slug: "pc-case-fan-setup", group: "build",
    title: "Case fans: how many, and which way round?",
    short: "Air in at the front, out at the back and top. How to tell which way a fan blows.",
    description: "How to set up PC case fans: front and bottom in, back and top out, how many you need, how to tell which way a fan blows, and where to plug them in.",
    updated: "2026-12-29",
    art: airflow,
    live: { sides: fanSides, parts: fanParts },
    html: `
<p class="lead">Cool air goes in at the front and bottom, and warm air goes out at the back and top. Two or three fans are enough for most PCs.</p>
<h2>Where each fan goes</h2>
<table class="specs"><tbody>
<tr><th>Front</th><td>In. These feed the graphics card, so they matter most.</td></tr>
<tr><th>Bottom</th><td>In, if your case has room under the card.</td></tr>
<tr><th>Back</th><td>Out, right behind the CPU cooler.</td></tr>
<tr><th>Top</th><td>Out. Warm air rises that way anyway.</td></tr>
</tbody></table>
<p>Some cases are built differently. In a case with a glass front, the side or bottom fans do the job of the front ones. Follow the case's manual.</p>
<h2>Which way does a fan blow?</h2>
<p>Air comes out on the side with the <strong>plastic bars</strong> that hold the motor. Many fans also have small arrows on the frame. Fans with reversed blades exist, so check for arrows first.</p>
{{sides}}
<h2>How many?</h2>
<ul>
  <li><strong>Start with what the case includes.</strong> Many come with two or more.</li>
  <li><strong>One in, one out</strong> is the minimum.</li>
  <li><strong>Two in, one out</strong> is a good target for a gaming PC.</li>
  <li>After that, each extra fan helps less. Look at your temperatures before you buy more.</li>
</ul>
<h2>A bit more in than out</h2>
<p>If more air is pulled in than pushed out, air leaks out through the gaps instead of dust being sucked in through them. Put your intake fans behind the dust filters and clean the filters now and then.</p>
<h2>Where to plug them in</h2>
<ul>
  <li>Case fans go on the headers marked SYS_FAN or CHA_FAN. The CPU cooler goes on CPU_FAN.</li>
  <li><strong>4-pin</strong> fans (PWM) and <strong>3-pin</strong> fans both fit the same headers. If a 3-pin fan always runs at full speed, change that header from PWM to DC in the BIOS.</li>
  <li>Not enough headers? A cheap splitter or a fan hub fixes that.</li>
</ul>
<h2>Fans to look at</h2>
{{parts}}
<h2>Using a liquid cooler?</h2>
<p>Its radiator takes up fan spots. Mounted at the top, blowing out, is the simplest choice. See <a href="/guides/air-cooler-vs-aio/">air cooler vs AIO</a>.</p>
`,
    next: ["/guides/air-cooler-vs-aio/", "/guides/pc-case-sizes/", "/guides/how-to-build-a-pc/"],
    sources: [["Noctua: airflow set-up ideas", "https://www.noctua.at/en/support/faqs/airflow-guide-setup-ideas"], ["Corsair: how many fans a PC should have", "https://www.corsair.com/us/en/explorer/diy-builder/blogs/how-many-fans-should-a-pc-have/"]],
  },
  {
    slug: "monitor-refresh-rate", group: "build",
    title: "Connect your monitor and get its full refresh rate",
    short: "The right port, the right cable, and the Windows setting people forget.",
    description: "Bought a 144 Hz monitor and it runs at 60 Hz? Plug it into the graphics card, use the right HDMI or DisplayPort cable, and change one Windows setting.",
    updated: "2026-12-29",
    art: backPorts,
    html: `
<p class="lead">A fast monitor often starts at 60 Hz until you tell Windows otherwise. Three things have to be right: the port, the cable and one setting.</p>
<h2>1. Plug it into the graphics card</h2>
<p>The back of your PC has two groups of video ports. The ones near the USB ports belong to the motherboard. The ones lower down, on the graphics card, are the ones you want. Use the motherboard's only if you have no graphics card.</p>
<p>In the wrong port you get a black screen, or a picture from the CPU's much weaker built-in graphics.</p>
<h2>2. Use a cable that's fast enough</h2>
<table class="specs"><tbody>
<tr><th>DisplayPort 1.4 or newer</th><td>Handles 4K at up to 144 Hz. A safe default for a PC monitor.</td></tr>
<tr><th>HDMI 2.1</th><td>Handles 4K at 120 Hz. Use a cable labelled "Ultra High Speed".</td></tr>
<tr><th>HDMI 2.0</th><td>Has less bandwidth: fine for 4K at 60 Hz.</td></tr>
</tbody></table>
<p>The slowest link decides: the card's port, the cable and the monitor's port all have to support it. The cable in the monitor's box is normally right. Some monitors reach their top speed on only one of their ports, so check the manual.</p>
<h2>3. Change the setting in Windows 11</h2>
<ol>
  <li>Open <strong>Settings → System → Display → Advanced display</strong>.</li>
  <li>Pick the monitor if you have more than one.</li>
  <li>Choose the highest number under <strong>Refresh rate</strong>.</li>
</ol>
<p>If the number you want isn't there, check that the graphics driver is installed, then try another cable or port.</p>
<h2>4. Check in the game too</h2>
<p>Some games have their own refresh rate or frame limit. Look in the video settings, and turn on G-Sync or FreeSync if your monitor has it: it makes uneven frame rates look smoother.</p>
<h2>Match the monitor to the PC</h2>
<p>A higher resolution needs a stronger graphics card. Our starter builds show the idea: <a href="/builds/1080p/">1080p</a>, <a href="/builds/1440p/">1440p</a> and <a href="/builds/4k/">4K</a>.</p>
`,
    next: ["/guides/install-windows-on-a-new-pc/", "/guides/what-does-a-gaming-pc-cost/", "/guides/turn-on-xmp-or-expo/"],
    sources: [["Microsoft: change your refresh rate", "https://support.microsoft.com/en-us/windows/change-your-display-refresh-rate-in-windows-c8ea729e-0678-015c-c415-f806f04aae5a"], ["ASUS: HDMI, DisplayPort and USB-C compared", "https://www.asus.com/blog/hdmi-vs-displayport-vs-usb-c/"], ["ASUS: which port to use on a graphics card", "https://edgeup.asus.com/2026/hdmi-vs-displayport-which-port-should-you-use-on-your-graphics-card/"]],
  },
];
