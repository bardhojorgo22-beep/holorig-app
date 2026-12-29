/**
 * The words on a spec sheet, in plain English, with an example from our own list. The explanations are the builder's own
 * (src/logic/glossary.ts), so both always say the same. Spec tables link here, word by word.
 */
import { GLOSSARY } from "../../src/logic/glossary";
import type { Category, Part } from "../../src/logic/types";
import { chipOf, num, partLink, shortName, SOLD } from "./common";
import { crumbs, esc, page, SITE } from "./kit";

export const GLOSSARY_PATH = "/guides/pc-parts-glossary/";
export const termLink = (key: string, label: string): string => (GLOSSARY[key] ? `<a class="term" href="${GLOSSARY_PATH}#${key}">${esc(label)}</a>` : esc(label));

/** The part with the most (or least) of something, to make a number mean something. */
const top = <C extends Category>(c: C, of: (p: Part<C>) => number | null | undefined, least = false): Part<C> => SOLD(c).filter((p) => of(p) != null).sort((a, b) => (of(b)! - of(a)!) * (least ? -1 : 1))[0];
const link = (p: Part) => partLink(p, shortName(p));
type Term = { name: string; guide?: [string, string]; ex?: () => string };
const range = <C extends Category>(c: C, of: (p: Part<C>) => number | null | undefined, say: (p: Part<C>, v: number) => string) => () => { const a = top(c, of, true), b = top(c, of); return `In our list: from ${say(a, of(a)!)} to ${say(b, of(b)!)}.`; };

export const TERM_GROUPS: { title: string; terms: Record<string, Term> }[] = [
  { title: "Processor (CPU)", terms: {
    socket: { name: "Socket", guide: ["what-is-a-cpu-socket", "What is a CPU socket?"], ex: () => { const p = SOLD("cpu").find((x) => x.id === "amd-ryzen-7-9800x3d") ?? SOLD("cpu")[0]; return `The ${link(p)} has the ${p.specs.socket} socket, so it needs an ${p.specs.socket} motherboard.`; } },
    cores: { name: "Cores", ex: range("cpu", (p) => p.specs.cores, (p, v) => `${v} (${link(p)})`) },
    threads: { name: "Threads" },
    boost: { name: "Boost clock", ex: range("cpu", (p) => p.specs.boost_clock_ghz, (p, v) => `${v} GHz (${link(p)})`) },
    tdp: { name: "TDP", guide: ["how-much-psu-do-i-need", "How much power supply do I need?"] },
    max_power: { name: "Max power (PPT, turbo power)", ex: range("cpu", (p) => p.specs.max_power_w, (p, v) => `${v} W (${link(p)})`) },
    igpu: { name: "Built-in graphics (iGPU)", guide: ["monitor-to-graphics-card", "Which port does the monitor go in?"], ex: () => { const n = SOLD("cpu").filter((p) => !p.specs.integrated_graphics); return `${n.length} of the ${SOLD("cpu").length} CPUs in our list have none, for example the ${link(n[0])}. They need a graphics card to show a picture.`; } },
  } },
  { title: "Motherboard", terms: {
    chipset: { name: "Chipset", ex: () => `The names tell you a lot: ${link(SOLD("motherboard").find((b) => b.specs.chipset === "B650")!)} has the B650 chipset.` },
    form_factor: { name: "Form factor (board size)", guide: ["pc-case-sizes", "PC case sizes"] },
    ram_slots: { name: "Memory slots", guide: ["which-ram-slots", "Which slots do two sticks go in?"] },
    m2_slots: { name: "M.2 slots", guide: ["nvme-vs-sata-ssd", "NVMe or SATA SSD?"], ex: range("motherboard", (p) => p.specs.m2_slots.length, (p, v) => `${v} (${link(p)})`) },
    sata: { name: "SATA ports" },
    lanes: { name: "Lanes and lane sharing" },
    flashback: { name: "BIOS Flashback", guide: ["do-i-need-a-bios-update", "Do I need a BIOS update?"], ex: () => `${SOLD("motherboard").filter((b) => b.specs.bios_flashback).length} of the ${SOLD("motherboard").length} boards in our list have it.` },
  } },
  { title: "Memory (RAM)", terms: {
    memory_type: { name: "DDR4 and DDR5", guide: ["ddr4-vs-ddr5", "DDR4 or DDR5?"] },
    capacity: { name: "Capacity", ex: range("ram", (p) => p.specs.capacity_gb, (p, v) => `${v} GB (${link(p)})`) },
    speed: { name: "Memory speed (MT/s)", ex: range("ram", (p) => p.specs.speed_mts, (p, v) => `${v} MT/s (${link(p)})`) },
    cas: { name: "Latency (CL)" },
    sticks: { name: "Sticks", guide: ["which-ram-slots", "Which slots do two sticks go in?"] },
    profile: { name: "XMP and EXPO", guide: ["turn-on-xmp-expo", "Turn on XMP or EXPO"] },
  } },
  { title: "Graphics card (GPU)", terms: {
    vram: { name: "Video memory (VRAM)", ex: range("gpu", (p) => p.specs.vram_gb, (p, v) => `${v} GB (${chipOf(p)})`) },
    length: { name: "Card length", guide: ["will-my-graphics-card-fit", "Will my graphics card fit?"], ex: range("gpu", (p) => p.specs.length_mm, (p, v) => `${num(v)} mm (${link(p)})`) },
    slots: { name: "Slots (thickness)", ex: range("gpu", (p) => p.specs.slot_thickness, (p, v) => `${num(v)} slots (${link(p)})`) },
    board_power: { name: "Board power", ex: range("gpu", (p) => p.specs.board_power_w, (p, v) => `${v} W (${chipOf(p)})`) },
    psu_min: { name: "Recommended power supply", guide: ["which-power-supply-for-my-graphics-card", "Which power supply for my graphics card?"] },
    connectors: { name: "Power plugs", guide: ["graphics-card-power-cables", "Graphics card power cables"] },
    pin8: { name: "8-pin PCIe plug", guide: ["graphics-card-power-cables", "Graphics card power cables"] },
    pin16: { name: "16-pin plug (12V-2x6)", guide: ["graphics-card-power-cables", "Graphics card power cables"], ex: () => `${SOLD("gpu").filter((g) => g.specs.connector_16pin_needed).length} of the ${SOLD("gpu").length} graphics cards in our list use it.` },
    pcie: { name: "PCIe generation" },
  } },
  { title: "Storage", terms: {
    interface: { name: "NVMe and SATA", guide: ["nvme-vs-sata-ssd", "NVMe or SATA SSD?"] },
    read: { name: "Read speed", ex: range("storage", (p) => p.specs.read_mbps, (p, v) => `${v.toLocaleString("en-US")} MB/s (${link(p)})`) },
  } },
  { title: "Power supply (PSU)", terms: {
    wattage: { name: "Wattage", guide: ["how-much-psu-do-i-need", "How much power supply do I need?"], ex: range("psu", (p) => p.specs.wattage_w, (p, v) => `${v.toLocaleString("en-US")} W (${link(p)})`) },
    draw: { name: "Estimated draw" },
    efficiency: { name: "Efficiency (80 PLUS, Cybenetics)" },
    modular: { name: "Modular cables" },
    psu_form: { name: "ATX and SFX", ex: () => `${link(SOLD("psu").find((p) => p.specs.form_factor === "SFX")!)} is SFX; ${SOLD("case").filter((c) => c.specs.psu_form_factor && !c.specs.psu_form_factor.includes("ATX")).length} of the cases in our list take only the small sizes.` },
    atx3: { name: "ATX 3.0 and 3.1" },
  } },
  { title: "Case, cooler and fans", terms: {
    max_gpu: { name: "Longest graphics card", guide: ["will-my-graphics-card-fit", "Will my graphics card fit?"], ex: range("case", (p) => p.specs.max_gpu_length_mm, (p, v) => `${num(v)} mm (${link(p)})`) },
    max_cooler: { name: "Tallest CPU cooler", guide: ["will-my-cpu-cooler-fit", "Will my CPU cooler fit?"], ex: range("case", (p) => p.specs.max_cooler_height_mm, (p, v) => `${num(v)} mm (${link(p)})`) },
    height: { name: "Cooler height", guide: ["will-my-cpu-cooler-fit", "Will my CPU cooler fit?"] },
    radiator: { name: "Radiator size", guide: ["air-cooler-vs-aio", "Air cooler or liquid cooler?"] },
    ram_clearance: { name: "Memory clearance" },
    cooler_tdp: { name: "Cooler rating (W)" },
    airflow: { name: "Airflow (CFM)", ex: range("fan", (p) => p.specs.airflow_cfm, (p, v) => `${v} CFM (${link(p)})`) },
    noise: { name: "Noise (dBA)" },
    fan_mounts: { name: "Fan positions", guide: ["case-fan-direction", "Which way should case fans blow?"] },
    rgb: { name: "RGB lighting" },
  } },
  { title: "Words the builder uses", terms: {
    clearance: { name: "Clearance" },
    unconfirmed: { name: "Unconfirmed" },
    tier: { name: "Performance class" },
  } },
];

export function glossaryPage(): string {
  const n = TERM_GROUPS.reduce((a, g) => a + Object.keys(g.terms).length, 0);
  const title = "PC parts glossary: specs in plain English", description = `What do socket, TDP, VRAM and M.2 mean? ${n} words from PC spec sheets, each explained in one or two plain sentences with an example from real parts.`;
  return page({
    path: GLOSSARY_PATH, title: `${title} | HoloRig`, description, nav: "guides",
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/guides/">Guides</a></nav>
    <h1>PC parts glossary</h1>
    <p class="lead">Spec sheets are full of short words that nobody explains. Here are ${n} of them in plain English, with examples from the parts in our list.</p>
    <p class="jump">${TERM_GROUPS.map((g, i) => `<a href="#g${i + 1}">${esc(g.title)}</a>`).join("")}</p>
    ${TERM_GROUPS.map((g, i) => `<section><h2 id="g${i + 1}">${esc(g.title)}</h2><dl class="gloss">${Object.entries(g.terms).map(([k, t]) => `<div id="${k}"><dt>${esc(t.name)}</dt><dd>${esc(GLOSSARY[k])}${t.ex ? ` <span class="eg">${t.ex()}</span>` : ""}${t.guide ? ` <a href="/guides/${t.guide[0]}/">${esc(t.guide[1])}</a>` : ""}</dd></div>`).join("")}</dl></section>`).join("\n    ")}
    <div class="cta"><p><strong>In the builder:</strong> turn on beginner mode and point at any spec to see the same explanations.</p><a class="btn primary" href="/builder/">Open the builder</a></div>`,
    jsonld: [
      crumbs([["Guides", "/guides/"], ["PC parts glossary", GLOSSARY_PATH]]),
      { "@context": "https://schema.org", "@type": "DefinedTermSet", name: title, url: `${SITE}${GLOSSARY_PATH}`, hasDefinedTerm: TERM_GROUPS.flatMap((g) => Object.entries(g.terms).map(([k, t]) => ({ "@type": "DefinedTerm", name: t.name, description: GLOSSARY[k], url: `${SITE}${GLOSSARY_PATH}#${k}` }))) },
    ],
  });
}
