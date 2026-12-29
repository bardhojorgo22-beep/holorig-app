/**
 * "Watch it get built": the order a PC goes together in, in plain words, about the exact parts in this build.
 * Only facts from the catalog and general assembly advice; nothing here is a claim about a specific product's manual.
 */
import type { Category } from "./types";
import type { ResolvedBuild } from "./catalog";
import { partName } from "./catalog";

export interface Step {
  /** The part that goes in (null = the cables, and the finished PC at the end). */
  category: Category | null;
  title: string;
  /** What you do. */
  text: string;
  /** The one thing people get wrong. */
  watch: string;
  /** Guides that say more, as [page, what the link says]. */
  more?: [string, string][];
}

export function buildSteps(rb: ResolvedBuild): Step[] {
  const s: Step[] = [];
  const name = (p: Parameters<typeof partName>[0]) => partName(p);
  const m2 = rb.storage.find((d) => d.specs.form_factor.startsWith("M.2"));
  const drives = (): void => {
    if (rb.storage.length) s.push({ category: "storage", title: rb.storage.length > 1 ? "Add the drives" : "Add the drive", text: `The ${name(m2 ?? rb.storage[0])} holds Windows and your games. ${m2 ? "Slide it into the M.2 slot at an angle, press it flat and hold it with its screw." : "Screw it into a drive bay and connect its data and power cables."}`, watch: m2 ? "If the board has a metal cover, peel the film off its pad before putting it back." : "The two plugs only fit one way round." });
  };
  if (rb.case) s.push({ category: "case", title: "Open up the case", text: `Take the side panel off the ${name(rb.case)} and lay it flat. Every other part goes inside.`, watch: "Put the glass somewhere soft. A tiled floor can shatter it." });
  if (rb.psu) s.push({ category: "psu", title: "Slide in the power supply", text: `The ${name(rb.psu)} turns wall power into what the parts need. Slide it into its bay and screw it to the back of the case.`, watch: "Point its fan at a vent, and leave it unplugged from the wall until the end." });
  if (rb.motherboard) s.push({ category: "motherboard", title: "Screw in the motherboard", text: `Everything plugs into the ${name(rb.motherboard)}. Line its ports up with the opening at the back, then add the screws.`, watch: "Many builders fit the next few parts on a table first. It's the same steps with more room." });
  if (rb.cpu) {
    const intel = rb.cpu.specs.socket.startsWith("LGA1");
    s.push({ category: "cpu", title: "Drop in the CPU", text: `The ${name(rb.cpu)} is the brain. Lift the socket lever, match the ${intel ? "notches" : "small gold triangle"}, set it down and close the lever.`, watch: "Never push. If it doesn't sit flat by its own weight, it's turned the wrong way." });
  }
  // an M.2 stick goes on the board before the cooler, which can cover its slot
  if (m2) drives();
  if (rb.cooler) {
    const aio = rb.cooler.specs.type === "aio";
    s.push({ category: "cooler", title: "Fit the cooler", text: `The ${name(rb.cooler)} keeps the CPU from overheating. ${aio ? "Screw the radiator to the case, then press the pump onto the CPU" : "Lower it straight onto the CPU"} and tighten the screws a little at a time, corner to corner.`, watch: "Peel off the plastic film, and use a pea-sized dot of thermal paste if none is pre-applied.", more: [["how-to-apply-thermal-paste", "How to apply thermal paste"]] });
  } else if (rb.cpu?.specs.cooler_included) s.push({ category: "cooler", title: "Fit the cooler from the CPU's box", text: "This CPU comes with its own cooler. Lower it straight on and fasten it evenly.", watch: "Its paste is usually already on, so don't add more." });
  if (rb.ram) {
    const n = rb.ram.part.specs.sticks * rb.ram.qty;
    s.push({ category: "ram", title: `Click in the memory`, text: `Open the clips, line up the notch and press ${n === 1 ? "the stick" : n === 2 ? "both sticks" : `all ${n} sticks`} down until the clips snap shut.`, watch: n === 2 ? "With four slots, use the second and fourth from the CPU. The board's manual shows which." : "It takes a firm push. Half-seated memory is the most common reason a new PC won't start.", more: [["which-ram-slots", "Which slots to use"]] });
  }
  if (!m2) drives();
  if (rb.gpu) s.push({ category: "gpu", title: "Seat the graphics card", text: `The ${name(rb.gpu)} draws your games. Push it into the top long slot until the latch clicks, then screw it to the case.`, watch: rb.gpu.specs.power_connectors.length ? "Plug in its power cable all the way, with no gap showing." : "This card needs no power cable of its own." });
  if (rb.psu && rb.motherboard) {
    const card = !!rb.gpu?.specs.power_connectors.length;
    s.push({ category: null, title: "Connect the cables", text: `From the power supply: the wide 24-pin plug to the side of the board, the CPU plug to its top corner${card ? ", and the graphics card's own cable" : ""}. From the case: the front USB, the fans and the thin power-button wires.`, watch: "Only use the cables that came with this power supply. Others can be wired differently.", more: card ? [["graphics-card-power-cables", "Which cable the graphics card takes"]] : undefined });
  }
  if (!s.length) return [{ category: null, title: "Nothing to build yet", text: "Choose a few parts first, then watch them go together.", watch: "" }];
  s.push({ category: null, title: "Plug in and press the button", text: `Close the side panel, plug the screen into the ${rb.gpu ? "graphics card" : "motherboard"}, switch on the power supply at the back and press the button.`, watch: rb.gpu ? "Screen stays black? Check that the cable is in the graphics card, not the motherboard." : "The screen plugs into the motherboard, since this build has no graphics card.", more: [["install-windows-on-a-new-pc", "Next: install Windows"], ["pc-wont-turn-on-or-no-display", "It won't start or stays black"]] });
  return s;
}
