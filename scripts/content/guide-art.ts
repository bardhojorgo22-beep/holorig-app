/**
 * The drawings in the guides, as inline SVG in the page's own colours (src/styles/pages.css, .dw-*). They show one thing
 * each, say it in words too (aria-label), and never rely on colour alone. Where something is to scale the caption says so.
 */
import type { Part } from "../../src/logic/types";
import { num, SOLD } from "./common";
import { circ, fanAt, line, rect, svg, text } from "./draw";
import { pic } from "./pictures";

const fig = (s: string, caption: string) => `<figure class="draw">${s}<figcaption>${caption}</figcaption></figure>`;
/** An arrow as one filled shape, `t` thick. */
function arrow(x1: number, y1: number, x2: number, y2: number, c: string, t = 5): string {
  const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, h = t * 2.2;
  const p = (along: number, side: number) => `${+(x1 + ux * along - uy * side).toFixed(1)} ${+(y1 + uy * along + ux * side).toFixed(1)}`;
  return `<path d="M${p(0, t / 2)}L${p(d - h, t / 2)}L${p(d - h, t * 1.4)}L${p(d, 0)}L${p(d - h, -t * 1.4)}L${p(d - h, -t / 2)}L${p(0, -t / 2)}Z" class="${c}"/>`;
}
const photo = (name: string, alt: string, caption: string, eager = false) => `<figure class="shot">${pic(`/guide-img/${name}.webp`, 960, 640, alt, { eager })}${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
export const shot = photo;

/** Four memory slots next to the CPU; the second and fourth are filled. */
export function ramSlots(): string {
  let g = rect(16, 14, 348, 214, "dw-shell", 8) + rect(44, 84, 74, 74, "dw-gold", 4) + rect(53, 93, 56, 56, "dw-ihs", 4) + text(81, 126, "CPU", "dw-in", "middle");
  ["A1", "A2", "B1", "B2"].forEach((n, i) => {
    const x = 160 + i * 50, full = i % 2 === 1;
    g += rect(x, 44, 14, 150, full ? "dw-ghost" : "dw-slot", 2) + (full ? rect(x - 2, 40, 18, 158, "dw-part", 3) + rect(x + 2, 48, 10, 142, "dw-core", 2) : "");
    g += text(x + 7, 32, `${i + 1}`, full ? "dw-n" : "dw-r", "middle") + text(x + 7, 216, n, full ? "dw-n" : "dw-r", "middle");
  });
  return fig(svg(240, "Part of a motherboard: the CPU on the left, then four memory slots. The second and the fourth, A2 and B2, hold a stick. The first and third are empty.", g), "Count from the CPU: slots two and four, usually marked A2 and B2.");
}

/** A PC from the glass side: front on the right, like in our 3D view. */
export function airflow(): string {
  const g = rect(92, 34, 210, 206, "dw-shell", 8)
    + rect(108, 176, 178, 50, "dw-ghost", 4) + text(197, 205, "power supply", "dw-r", "middle")
    + rect(118, 126, 124, 26, "dw-part", 4) + text(180, 143, "graphics card", "dw-r", "middle")
    + rect(134, 66, 44, 44, "dw-part", 4) + text(156, 92, "cooler", "dw-r", "middle")
    + rect(286, 60, 9, 48, "dw-metal", 2) + rect(286, 116, 9, 48, "dw-metal", 2) + rect(99, 62, 9, 48, "dw-metal", 2) + rect(196, 41, 60, 9, "dw-metal", 2)
    + arrow(372, 84, 306, 84, "sr1", 7) + arrow(372, 140, 306, 140, "sr1", 7) + arrow(88, 86, 24, 86, "sr2", 7) + arrow(226, 32, 226, 2, "sr2", 7)
    + text(339, 66, "in", "dw-n", "middle") + text(56, 68, "out", "dw-n", "middle") + text(242, 18, "out", "dw-n") + text(92, 258, "back", "dw-r") + text(302, 258, "front", "dw-r", "end");
  return fig(svg(264, "A PC seen from its glass side. Two fans at the front, on the right, blow cool air in. One fan at the back and one at the top blow warm air out.", g), "Seen from the glass side: in at the front, past the graphics card and the cooler, out at the back and the top.");
}
export function fanSides(): string {
  const g = fanAt(66, 62, 44) + rect(18, 14, 96, 96, "dw-shell", 8) + text(66, 130, "open side", "dw-t", "middle")
    + arrow(126, 62, 172, 62, "sr1", 7) + arrow(208, 62, 254, 62, "sr1", 7) + rect(178, 14, 24, 96, "dw-part", 4) + text(190, 130, "from the side", "dw-r", "middle")
    + rect(266, 14, 96, 96, "dw-shell", 8) + circ(314, 62, 44, "dw-part2") + line(314, 62, 278, 26, "dw-strut") + line(314, 62, 350, 26, "dw-strut") + line(314, 62, 278, 98, "dw-strut") + line(314, 62, 350, 98, "dw-strut") + circ(314, 62, 15, "dw-metal") + text(314, 130, "side with bars", "dw-t", "middle");
  return fig(svg(140, "The two sides of a fan. Air goes in at the open side, where you see the blades, and comes out at the side with the plastic bars.", g), "Air goes in where you see the blades and comes out on the side with the bars.");
}

const PLUGS = {
  atx: { name: "24-pin", what: "Motherboard. On its right edge.", pins: [12], w: 11 },
  cpu: { name: "8-pin CPU (4+4)", what: "Top left of the motherboard.", pins: [2, 2], w: 11 },
  pcie: { name: "8-pin PCIe (6+2)", what: "Graphics card.", pins: [3, 1], w: 11 },
  hpwr: { name: "16-pin (12V-2x6)", what: "Graphics card, one plug for all its power.", pins: [6], w: 8 },
};
/** The plugs as you see them from the front, with the right number of pins. */
export function plugs(which: (keyof typeof PLUGS)[], caption: string): string {
  let g = "";
  which.forEach((k, r) => {
    const p = PLUGS[k], y = 14 + r * 66; let x = 16;
    p.pins.forEach((n) => {
      g += rect(x, y, n * p.w + 6, 2 * p.w + 6, "dw-part", 3);
      for (let i = 0; i < n * 2; i++) g += rect(x + 4.5 + (i % n) * p.w, y + 4.5 + Math.floor(i / n) * p.w, p.w - 3, p.w - 3, "dw-slot", 1.5);
      x += n * p.w + 9;
    });
    if (k === "hpwr") { g += rect(23, y + 23, 30, 9, "dw-part", 2); for (let i = 0; i < 4; i++) g += rect(26 + i * 6.4, y + 26, 3.6, 3.6, "dw-slot"); }
    g += text(172, y + 13, p.name, "dw-n") + text(172, y + 31, p.what, "dw-r");
  });
  const h = 14 + which.length * 66 - 22;
  return fig(svg(h, `The plugs from the front: ${which.map((k) => `${PLUGS[k].name}, ${PLUGS[k].what.toLowerCase().replace(/\.$/, "")}`).join("; ")}.`, g), caption);
}

/** Paste on an AM5 CPU, to scale: 40 mm wide, one 4 mm dot and four of 2 mm. */
export function pasteDots(): string {
  const s = 4.4, x = 30, y = 14, w = 40 * s, c = [x + w / 2, y + w / 2], d = 9 * s;
  let g = rect(x, y, w, w, "dw-gold", 5) + rect(x + 12, y + 12, w - 24, w - 24, "dw-ihs", 9) + circ(c[0], c[1], 2 * s, "dw-paste");
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g += circ(c[0] + i * d, c[1] + j * d, s, "dw-paste");
  g += line(c[0] + 14, c[1], 232, c[1], "dw-dim") + text(238, c[1] - 2, "one dot, 3-4 mm", "dw-n") + text(238, c[1] + 16, "in the middle", "dw-r")
    + line(c[0] + d + 8, c[1] - d, 232, c[1] - d, "dw-dim") + text(238, c[1] - d - 2, "four dots, 2 mm", "dw-n") + text(238, c[1] - d + 16, "towards the corners", "dw-r");
  return fig(svg(y + w + 14, "The top of a CPU with one dot of paste of about 4 mm in the middle and four small dots of 2 mm towards the corners.", g), "To scale for an AM5 CPU, which is 40 mm wide. It's really that little.");
}

const fastest = (gen: number | null, type: string) => SOLD("storage").filter((d) => d.specs.type === type && (gen === null || d.specs.pcie_gen === gen) && d.specs.read_mbps).sort((a, b) => b.specs.read_mbps! - a.specs.read_mbps!)[0] as Part<"storage"> | undefined;
/** The fastest drive of each kind in our list, to scale. */
export function driveSpeeds(): string {
  const l = ([["SATA SSD", fastest(null, "SATA SSD")], ["NVMe, PCIe 3.0", fastest(3, "NVMe SSD")], ["NVMe, PCIe 4.0", fastest(4, "NVMe SSD")], ["NVMe, PCIe 5.0", fastest(5, "NVMe SSD")]] as [string, Part<"storage"> | undefined][]).filter((x): x is [string, Part<"storage">] => !!x[1]);
  const max = Math.max(...l.map(([, d]) => d.specs.read_mbps!)), say = (d: Part<"storage">) => `${d.specs.read_mbps!.toLocaleString("en-US")} MB/s`;
  const g = l.map(([n, d], i) => text(16, 20 + i * 50, n, "dw-t") + text(364, 20 + i * 50, say(d), "dw-n", "end") + rect(16, 28 + i * 50, 348, 12, "dw-ghost", 3) + rect(16, 28 + i * 50, (348 * d.specs.read_mbps!) / max, 12, "sr1", 3)).join("");
  return fig(svg(l.length * 50 + 4, `Reading speed of the fastest drive of each kind in our list: ${l.map(([n, d]) => `${n} ${say(d)}`).join(", ")}.`, g), "Reading speed of the fastest drive of each kind in our list, by their makers' figures. In daily use the difference is much smaller.");
}

/** The three board sizes on top of each other, to scale. */
export function boardSizes(): string {
  const s = 0.72, x = 20, y = 14;
  const g = rect(x, y, 244 * s, 305 * s, "dw-ghost", 5) + rect(x, y, 244 * s, 244 * s, "dw-shell", 5) + rect(x, y, 170 * s, 170 * s, "dw-part", 5)
    + text(x + 10, y + 24, "Mini-ITX", "dw-n") + text(x + 10, y + 244 * s - 12, "Micro-ATX", "dw-n") + text(x + 10, y + 305 * s - 12, "ATX", "dw-n")
    + [["ATX", "305 × 244 mm"], ["Micro-ATX", "244 × 244 mm"], ["Mini-ITX", "170 × 170 mm"]].map(([n, d], i) => text(222, 50 + i * 62, n, "dw-n") + text(222, 68 + i * 62, d, "dw-t")).join("");
  return fig(svg(y + 305 * s + 12, "Three motherboard sizes on top of each other, to scale: ATX 305 by 244 mm, Micro-ATX 244 by 244 mm, Mini-ITX 170 by 170 mm.", g), "The three common sizes, to scale. A big case takes the small boards too, but not the other way round.");
}

/** Two memory sticks: the notch is in another place, so the wrong one doesn't go in. */
export function notches(): string {
  const stick = (y: number, name: string, n: number, cls: string) => rect(16, y, 348, 52, cls, 4) + [0, 1, 2, 3].map((i) => rect(34 + i * 40, y + 12, 28, 22, "dw-slot", 2) + rect(198 + i * 40, y + 12, 28, 22, "dw-slot", 2)).join("")
    + rect(24, y + 52, n - 28, 7, "dw-gold") + rect(n + 4, y + 52, 352 - n, 7, "dw-gold") + text(16, y - 7, name, "dw-n") + `<path d="M${n} ${y + 78}l-6 10h12z" class="sr2"/>` + text(n + 12, y + 88, "notch", "dw-t");
  return fig(svg(226, "A DDR4 stick above a DDR5 stick. The notch between the gold contacts sits in a different place on each.", stick(24, "DDR4", 204, "dw-shell") + stick(134, "DDR5", 182, "dw-part")), "Same length, but the notch sits in another place. So a stick only goes into the slot it was made for. (Not to scale.)");
}

/** The four lights many boards have; the memory one is lit. */
export function boardLights(): string {
  const l: [string, string][] = [["CPU", "the processor"], ["DRAM", "the memory"], ["VGA", "the graphics card"], ["BOOT", "the drive"]];
  const g = l.map(([n, w], i) => {
    const y = 34 + i * 44, on = i === 1;
    return (on ? circ(44, y, 15, "dw-glow") : "") + circ(44, y, 7, on ? "sr4" : "dw-ghost") + text(74, y + 5, n, on ? "dw-n" : "dw-t") + text(150, y + 5, on ? `${w} (this one is on)` : w, on ? "dw-n" : "dw-r");
  }).join("");
  return fig(svg(200, "Four small lights on a motherboard: CPU, DRAM, VGA and BOOT. The DRAM light is on, which points at the memory.", rect(16, 10, 348, 180, "dw-shell", 8) + g), "A light that stays on tells you where the start got stuck. Here it's the memory.");
}

/** The back of a PC: the monitor goes into the lower group of ports. */
export function backPorts(): string {
  const port = (x: number, y: number, w: number, h: number) => rect(x, y, w, h, "dw-slot", 2);
  const g = rect(16, 10, 190, 238, "dw-shell", 8)
    + rect(30, 26, 50, 116, "dw-ghost", 4) + port(38, 34, 14, 8) + port(58, 34, 14, 8) + port(38, 48, 14, 8) + port(58, 48, 14, 8) + port(38, 66, 34, 10) + port(38, 82, 34, 10) + port(42, 100, 26, 22) + circ(47, 132, 3.5, "dw-metal") + circ(57, 132, 3.5, "dw-metal") + circ(67, 132, 3.5, "dw-metal")
    + circ(148, 72, 40, "dw-part2") + rect(108, 32, 80, 80, "dw-ghost", 4)
    + rect(30, 164, 160, 30, "dw-part", 4) + port(44, 174, 26, 10) + port(78, 174, 26, 10) + port(112, 174, 26, 10) + port(146, 174, 26, 10)
    + rect(30, 208, 160, 32, "dw-ghost", 4) + text(110, 228, "power supply", "dw-r", "middle")
    + line(72, 71, 218, 71, "dw-dim") + text(224, 66, "Not here", "dw-bad") + text(224, 84, "the motherboard's", "dw-r") + text(224, 99, "own ports", "dw-r")
    + line(190, 179, 218, 179, "dw-dim") + text(224, 176, "Here", "dw-good") + text(224, 194, "the graphics card", "dw-r");
  return fig(svg(258, "The back of a PC. The motherboard's ports are at the top left. The graphics card's ports are lower down, in a row: the monitor goes there.", g), "The back of a typical PC. The graphics card's ports sit lower down, in a row on their own.");
}

/** Memory speed before and after the one setting. */
export function profileBars(): string {
  const bar = (y: number, name: string, v: number, c: string) => text(16, y, name, "dw-t") + text(364, y, `${v} MT/s`, "dw-n", "end") + rect(16, y + 9, 348, 20, "dw-ghost", 4) + rect(16, y + 9, (348 * v) / 6000, 20, c, 4);
  return fig(svg(130, "Example: a kit sold as 6000 MT/s starts at 4800 and reaches 6000 after the profile is turned on.", bar(22, "As it starts", 4800, "sr2") + bar(82, "With the profile on", 6000, "sr1")), "An example: a DDR5 kit with \"6000\" on the box. Many start at 4800.");
}

/** Windows: other PC, stick, new PC. */
export function usbSteps(): string {
  const pc = (x: number, label: string, l2: string, c: string) => rect(x, 26, 86, 58, c, 5) + rect(x + 34, 84, 18, 10, "dw-metal") + rect(x + 20, 94, 46, 5, "dw-metal", 2) + text(x + 43, 122, label, "dw-n", "middle") + text(x + 43, 139, l2, "dw-r", "middle");
  const g = pc(16, "1", "a PC that works", "dw-shell") + arrow(112, 56, 142, 56, "sr1", 6) + rect(152, 44, 50, 24, "dw-part", 4) + rect(202, 49, 18, 14, "dw-metal", 1) + text(186, 122, "2", "dw-n", "middle") + text(186, 139, "USB stick, 8 GB", "dw-r", "middle")
    + arrow(230, 56, 260, 56, "sr1", 6) + pc(276, "3", "your new PC", "dw-part");
  return fig(svg(150, "Three steps: make a USB stick on a PC that works, move the stick, start the new PC from it.", g), "Make the stick on another PC, then start the new one from it.");
}

/** The power supply goes in with its fan to the vent. */
export function psuPlace(): string {
  const g = rect(60, 12, 250, 170, "dw-shell", 8) + rect(74, 100, 112, 68, "dw-part", 4) + text(130, 128, "power supply", "dw-in", "middle")
    + rect(86, 158, 88, 7, "dw-metal", 2) + text(130, 151, "fan", "dw-r", "middle") + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => rect(88 + i * 11, 179, 6, 5, "dw-slot")).join("")
    + arrow(108, 214, 108, 190, "sr1", 6) + arrow(152, 214, 152, 190, "sr1", 6) + text(172, 210, "air in, through the vent", "dw-t")
    + arrow(56, 134, 20, 134, "sr2", 6) + text(16, 118, "out", "dw-n") + [0, 1, 2, 3].map((i) => line(186, 112 + i * 9, 226 + i * 12, 112 + i * 9, "dw-strut")).join("") + text(276, 130, "cables", "dw-r");
  return fig(svg(222, "A case from the side. The power supply sits at the bottom back with its fan facing the vent in the floor, its cables inside the case.", g), "The usual place: bottom, at the back, fan towards the vent in the floor.");
}

/** Where the heat goes with each kind of cooler. */
export function coolerKinds(): string {
  const box = (x: number) => rect(x, 30, 160, 190, "dw-shell", 8);
  const g = text(16, 18, "Air cooler", "dw-n") + box(16) + rect(52, 82, 52, 62, "dw-part", 4) + [0, 1, 2, 3, 4].map((i) => line(56, 92 + i * 11, 100, 92 + i * 11, "dw-grid")).join("") + rect(104, 84, 9, 58, "dw-metal", 2) + rect(70, 146, 16, 6, "dw-gold") + rect(44, 152, 68, 5, "dw-slot") + arrow(150, 112, 118, 112, "sr1", 6) + arrow(48, 112, 6, 112, "sr2", 6) + text(96, 182, "a tower on the CPU", "dw-r", "middle")
    + text(204, 18, "Liquid cooler (AIO)", "dw-n") + box(204) + rect(220, 38, 128, 13, "dw-part", 3) + rect(224, 53, 36, 7, "dw-metal", 2) + rect(266, 53, 36, 7, "dw-metal", 2) + rect(308, 53, 36, 7, "dw-metal", 2)
    + `<path d="M262 60C262 92 276 96 278 120M272 60C272 88 290 92 291 120" class="dw-strut"/>` + circ(284, 132, 13, "dw-core") + rect(250, 147, 68, 5, "dw-slot") + arrow(342, 34, 342, 4, "sr2", 6) + text(284, 176, "a pump on the CPU,", "dw-r", "middle") + text(284, 191, "a radiator at the top", "dw-r", "middle");
  return fig(svg(230, "Left, an air cooler: a metal tower with a fan on the CPU. Right, a liquid cooler: a small pump on the CPU, two tubes and a radiator with fans at the top of the case.", g), "Both move the same heat out of the case. One does it with a tower, the other with a pump and a radiator.");
}

/** What's in our list, for "how big are they" sentences. */
export const range = (l: (number | null)[], unit: string): string => { const v = l.filter((n): n is number => n !== null); return `${num(Math.min(...v))} to ${num(Math.max(...v))} ${unit}`; };
