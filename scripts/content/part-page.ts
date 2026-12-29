/**
 * One page per part: the answer in two lines (what it fits), the dated price, a to-scale drawing, the parts it works
 * with as the builder's checker sees it, then the specs with their sources.
 */
import { partName } from "../../src/logic/catalog";
import { coolerLimit, evaluate, withPart } from "../../src/logic/compat";
import { cpuPower } from "../../src/logic/power";
import { unconfirmedOn } from "../../src/logic/price-note";
import { formatDate, listingUrl, partLinks, shownPrice, STALE_DAYS } from "../../src/logic/prices";
import { PRESETS } from "../../src/logic/presets";
import { speedOf } from "../../src/logic/speed";
import { emptyBuild, type Category, type Part } from "../../src/logic/types";
import { specLines } from "../../src/ui/describe";
import { reportSpecUrl } from "../../src/ui/report";
import { BUILD_PAGES } from "./builds";
import { byPrice, chipOf, count, LISTS, listPath, num, or, partLink, partPath, PRICE_NOTE, priceTag, shortName, shareArt, SOLD, whilePriced } from "./common";
import { draw, figure } from "./draw";
import { termLink } from "./glossary-page";
import { cat, crumbs, esc, page, priceBlock, SITE } from "./kit";
import { pair, reason, sortOut, type Verdict } from "./pairs";
import { splitSources } from "./sources";

const an = (word: string): string => (/^(8|11|18|[aeio]|[AEFHILMNORSX][A-Z]|AM\d|ATX|M\.2)/.test(word) ? "an" : "a");
const An = (word: string): string => an(word).replace("a", "A");

/** What the part is and what it fits, from the data. The first is the page's lead, both together the search description. */
export function answer(p: Part): string[] {
  switch (p.category) {
    case "cpu": {
      const s = (p as Part<"cpu">).specs;
      return [
        `${An(String(s.cores))} ${s.cores}-core processor for ${s.socket} motherboards with ${or(s.memory_types)} memory. ${s.cooler_included ? "It comes with its own cooler" : "The cooler is sold separately"}.`,
        s.integrated_graphics ? "It has basic built-in graphics, so the PC works without a graphics card too." : "It has no built-in graphics: without a graphics card the screen stays black.",
      ];
    }
    case "gpu": {
      const g = p as Part<"gpu">, s = g.specs, c = sortOut(g, SOLD("case")), ok = c.yes.length + c.check.length, all = ok + c.no.length;
      const rec = s.recommended_psu_w ? `Its maker recommends a ${s.recommended_psu_w} W power supply` : "";
      if (s.length_mm === null) return [`${An(chipOf(g))} ${chipOf(g)} with ${s.vram_gb} GB of memory. The maker doesn't publish its size, so measure before you choose a small case.`, rec && `${rec}.`].filter(Boolean);
      return [
        `${num(s.length_mm)} mm long${s.slot_thickness ? ` and ${num(s.slot_thickness)} slots thick` : ""}: it fits ${c.no.length ? `${ok} of the ${all}` : `all ${all}`} cases in our list. ${rec ? `${rec}.` : ""}`.trim(),
        `It has ${s.vram_gb} GB of memory.`,
      ];
    }
    case "motherboard": {
      const s = (p as Part<"motherboard">).specs, c = sortOut(p, SOLD("cpu"));
      return [
        `${An(s.form_factor)} ${s.form_factor} board for ${s.socket} processors and ${s.memory_type} memory. It has ${count(s.m2_slots.length, "slot")} for M.2 SSDs and ${s.wifi ? `${s.wifi.replace(/ \(.*$/, "")} built in` : "no Wi-Fi"}.`,
        `${c.yes.length + c.check.length} processors in our list fit it.`,
      ];
    }
    case "ram": {
      const s = (p as Part<"ram">).specs, b = sortOut(p, SOLD("motherboard"));
      return [
        `${s.capacity_gb} GB of ${s.type} memory in ${count(s.sticks, "stick")}. It only fits ${s.type} motherboards: ${b.yes.length + b.check.length} of the ${SOLD("motherboard").length} in our list.`,
        s.profiles.length ? `To reach ${s.speed_mts} MT/s you switch on ${or([...new Set(s.profiles.map((x) => x.replace(/ .*/, "")))])} once in the BIOS.` : "",
      ].filter(Boolean);
    }
    case "storage": {
      const s = (p as Part<"storage">).specs, size = s.capacity_gb >= 1000 ? `${num(s.capacity_gb / 1000)} TB` : `${s.capacity_gb} GB`;
      const read = s.read_mbps ? ` that reads up to ${s.read_mbps.toLocaleString("en-US")} MB/s` : "";
      if (s.type === "HDD") return [`A ${size} hard drive${read}. Good for big files and backups, slow for Windows and games: put those on an SSD.`, "It needs a 3.5-inch bay in the case, a SATA port and a power cable."];
      if (s.type === "SATA SSD") return [`${An(size)} ${size} SATA SSD${read}. It works in any PC with a free SATA port and needs two cables: data and power.`];
      const b = sortOut(p, SOLD("motherboard")), fits = [...b.yes, ...b.check], full = fits.filter((m) => !pair(p, m).issues.some((i) => i.code === "STO-GEN-DOWN")).length;
      return [`${An(size)} ${size} M.2 SSD${read}. It screws onto the motherboard, no cables needed.`, full === fits.length ? `It runs at full speed on every board in our list that takes it (${fits.length}).` : `It fits ${fits.length} boards in our list and runs at full speed on ${full} of them. In the others it runs at the speed of their older slot.`];
    }
    case "psu": {
      const s = (p as Part<"psu">).specs, g = sortOut(p, SOLD("gpu")), all = SOLD("gpu").length;
      return [
        `${s.wattage_w} W, ${s.form_factor === "ATX" ? "standard ATX size" : `${s.form_factor}, a small size for compact cases`}. By the card makers' own advice it is enough for ${g.yes.length === all ? "every graphics card" : `${g.yes.length} of the ${all} graphics cards`} in our list.`,
        s.modular === "full" ? "All cables come off, so you only plug in the ones you need." : s.modular === "semi" ? "The main cables are fixed, the rest come off." : s.modular === "none" ? "The cables are fixed, so spare ones have to be tucked away in the case." : "",
      ].filter(Boolean);
    }
    case "case": {
      const s = (p as Part<"case">).specs, g = sortOut(p, SOLD("gpu").filter((x) => x.specs.length_mm !== null)), ok = g.yes.length + g.check.length, all = ok + g.no.length;
      const lim = [s.max_gpu_length_mm ? `graphics cards up to ${num(s.max_gpu_length_mm)} mm long` : "", s.max_cooler_height_mm ? `CPU coolers up to ${num(s.max_cooler_height_mm)} mm tall` : ""].filter(Boolean);
      return [`It takes ${or(s.motherboard_support, "and")} boards${lim.length ? `, ${lim.join(" and ")}` : ""}.`, `${ok === all ? `All ${all}` : `${ok} of the ${all}`} graphics cards in our list fit.`];
    }
    case "cooler": {
      const s = (p as Part<"cooler">).specs, c = sortOut(p, SOLD("case")), ok = c.yes.length + c.check.length, all = SOLD("case").length;
      const socks = `Fits ${or(s.supported_sockets, "and")} processors.`;
      if (s.type === "aio") return [`A liquid cooler with a ${s.radiator_mm} mm radiator. ${ok} of the ${all} cases in our list have a place for it.`, socks];
      if (s.height_mm === null) return [`An air cooler. The maker's page doesn't give its height, so check it against your case before you buy.`, socks];
      return [`An air cooler, ${num(s.height_mm)} mm tall. It fits ${c.no.length ? `${ok} of the ${all}` : `all ${all}`} cases in our list${c.no.length ? `; ${c.no.length} are too low for it` : ""}.`, socks];
    }
    case "fan": {
      const s = (p as Part<"fan">).specs;
      return [`${An(String(s.size_mm))} ${s.size_mm} mm case fan${s.pack_count > 1 ? `, ${s.pack_count} in the box` : ""}. Your case needs a free ${s.size_mm} mm fan position for each one.`, s.rgb ? "It has lights, which need their own plug on the motherboard or a controller." : "No lights, so one cable is all it needs."];
    }
  }
}

// ------------------------------------------------------------------ titles
/** The first text that fits a search result, with the site's name where there's room. */
export const fitTitle = (list: string[], max = 60): string => {
  const t = list.find((x) => x.length <= max) ?? `${list.at(-1)!.slice(0, max - 1).trim()}…`;
  return t.length + 10 <= max ? `${t} | HoloRig` : t;
};
/** Whole sentences up to `max` letters; the last resort cuts at a word. */
export const fitText = (sentences: string[], max = 158): string => {
  let out = "";
  for (const s of sentences) { const t = out ? `${out} ${s}` : s; if (t.length > max) break; out = t; }
  return out || `${sentences[0].slice(0, max - 1).replace(/[\s,;:.]+\S*$/, "")}…`;
};
/** The search description: the part's name, then the answer, so that no two parts say the same. */
export const describe = (p: Part, said: string[]): string => fitText([`${p.category === "ram" ? partName(p) : shortName(p)}: ${said[0].replace(/^(An?|It) /, (m) => m.toLowerCase())}`, ...said.slice(1)]);
const SUFFIX: Record<Category, string[]> = {
  cpu: ["which motherboards, coolers and memory fit", "motherboards and coolers that fit", "which motherboards fit", "what fits"],
  gpu: ["size, power supply and cases that fit", "size, PSU and cases that fit", "size and cases that fit", "cases that fit", "size and fit"],
  motherboard: ["CPUs, memory and SSDs that fit", "which CPUs and memory fit", "CPUs that fit", "what fits"],
  ram: ["boards and coolers it fits", "boards it fits", "what it fits"],
  storage: ["size, speed and boards that fit", "speed and boards that fit", "speed and fit", "specs"],
  psu: ["which graphics cards it can run", "graphics cards it can run", "what it can run"],
  case: ["graphics cards and coolers that fit", "what fits inside", "what fits"],
  cooler: ["size, sockets and cases that fit", "which cases it fits", "cases it fits", "what fits"],
  fan: ["size, airflow and noise", "size and airflow", "specs"],
};
/** Two memory kits can differ in colour or profile only: then the title says so. */
const titleName = (() => {
  const names = new Map<string, string>();
  for (const c of Object.keys(SUFFIX) as Category[]) {
    const list = cat.list(c), n = new Map<string, number>(), of = (p: Part) => shortName(p).replace(/ \(\d×\d+ GB\)/, "");
    for (const p of list) n.set(of(p), (n.get(of(p)) ?? 0) + 1);
    for (const p of list) {
      const s = of(p);
      const extra = n.get(s) === 1 ? "" : p.category === "ram" ? [/EXPO/.test(p.model) ? "EXPO" : "", /(Black|White|Gr[ea]y|Silver\/Black)\b/.exec(p.model)?.[1] ?? ""].filter(Boolean).join(" ") : p.category === "gpu" ? `${(p as Part<"gpu">).specs.vram_gb} GB` : p.model;
      names.set(p.id, extra ? `${s} ${extra}` : s);
    }
  }
  return names;
})();
export const partTitle = (p: Part): string => { const n = titleName.get(p.id)!; return fitTitle([...SUFFIX[p.category].map((x) => `${n}: ${x}`), n]); };

// ------------------------------------------------------------------ "works with"
const WORD: Record<Verdict, string> = { yes: "Fits", check: "Check first", no: "Doesn't fit", unknown: "Not sure" };
interface RowStyle<P> { v?: (p: P) => Verdict; why?: (p: P) => string; more: string; n?: number; yes?: string }
/** The best few in view, the others one tap away: parts without a catch first, then in stock and cheapest. */
function rows<P extends Part>(list: P[], o: RowStyle<P>): string {
  const n = o.n ?? 5, v = o.v, rank = (p: P) => (v && v(p) !== "yes" ? 1 : 0);
  const l = list.slice().sort((a, b) => rank(a) - rank(b) || byPrice(a, b));
  const li = (x: P[]) => `<ul class="ww">${x.map((p) => {
    const k = v?.(p), why = o.why?.(p) ?? "", word = k ? `<b class="v-${k}">${k === "yes" ? o.yes ?? WORD.yes : WORD[k]}</b>` : "";
    return `<li><span class="ww-n">${partLink(p, shortName(p))}${word || why ? `<small>${[word, esc(why)].filter(Boolean).join(" · ")}</small>` : ""}</span>${priceTag(p)}</li>`;
  }).join("")}</ul>`;
  if (!l.length) return "";
  // one more row is shorter than a button for one more row
  if (l.length <= n + 1) return li(l);
  return `${li(l.slice(0, n))}<details class="more"><summary>${esc(o.more.replace("%", String(l.length)))}</summary>${li(l.slice(n))}</details>`;
}
const h2 = (t: string) => `<h2>${esc(t)}</h2>`;
/** The ones that don't fit, by name: a sentence for a few, a list to open for many (on a phone it would fill the screen). */
const wont = <P extends Part>(list: P[], label: string, many: string, why: (p: P) => string): string => (list.length < 5
  ? `<p><b>${esc(label)}</b> ${nameList(list, why)}.</p>`
  : `<details class="more no"><summary>${esc(many.replace("%", String(list.length)))}</summary><ul class="cols">${list.map((p) => `<li>${nameList([p], why)}</li>`).join("")}</ul></details>`);
/** "Terra (16 mm), North (2 mm)" */
const nameList = <P extends Part>(list: P[], why: (p: P) => string) => list.map((p) => { const w = why(p); return `${partLink(p, shortName(p))}${w ? ` (${esc(w)})` : ""}`; }).join(", ");

function forCpu(p: Part<"cpu">): string {
  const b = sortOut(p, SOLD("motherboard")), fits = [...b.yes, ...b.check], bios = b.check.length;
  const flash = (m: Part<"motherboard">) => (m.specs.bios_flashback ? ", possible without a CPU" : "");
  const note = (m: Part<"motherboard">) => [m.specs.form_factor, p.specs.memory_types.length > 1 ? m.specs.memory_type : "", m.specs.wifi ? "Wi-Fi" : "no Wi-Fi", pair(p, m).verdict === "check" ? `may need a BIOS update first${flash(m)}` : ""].filter(Boolean).join(" · ");
  const pw = cpuPower(p).w, tame = SOLD("cooler").filter((c) => pair(c, p).verdict === "yes" && (c.specs.type === "air" || pw > 120));
  const ram = SOLD("ram").filter((r) => p.specs.memory_types.includes(r.specs.type) && r.specs.capacity_gb >= 32);
  // Intel's fix for 13th and 14th gen chips is about this CPU, whatever board it goes in
  const fix = evaluate(withPart(emptyBuild(), "cpu", p.id), cat).issues.find((i) => i.code === "CPU-LGA1700-0X12B");
  return `${fix ? `<div class="note warn"><b>${esc(fix.title)}.</b> ${esc(fix.message)} <a href="/guides/do-i-need-a-bios-update/">How to update</a></div>` : ""}${h2("Motherboards that fit")}<p>${count(fits.length, "board")} in our list ${fits.length === 1 ? "has" : "have"} the right ${termLink("socket", `${p.specs.socket} socket`)}. ${bios ? `${bios === fits.length ? "All of them" : `${bios} of them`} may have left the factory before this CPU came out and need a <a href="/guides/do-i-need-a-bios-update/?cpu=${p.id}">BIOS update</a> first.` : "Our checker flags none of them for a BIOS update."}</p>${rows(fits, { v: (m) => pair(p, m).verdict, why: note, more: "Show all % boards" })}
    ${h2("Coolers for it")}<p>${p.specs.cooler_included ? `${esc(p.specs.cooler_name ?? "A cooler")} is in the box and is enough for normal use. A bigger one is quieter.` : "There's no cooler in the box."} It can use up to about ${pw} W, and the cooler has to carry all of that away as heat. ${pw > 180 ? "That is a lot: choose a big air cooler or a liquid one. " : ""}These have the right mounting parts:</p>${rows(tame, { why: (c) => (c.specs.type === "aio" ? `${c.specs.radiator_mm} mm liquid cooler` : `air cooler, ${c.specs.height_mm === null ? "height not published" : `${num(c.specs.height_mm)} mm tall`}`), more: "Show all % coolers", n: 4 })}
    ${h2("Memory for it")}<p>${p.specs.memory_types.length > 1 ? `It works with ${or(p.specs.memory_types)}, and the motherboard decides which. ` : ""}These 32 GB and bigger kits match:</p>${rows(ram, { why: (r) => `${r.specs.sticks} × ${r.specs.capacity_per_stick_gb} GB, ${r.specs.type}-${r.specs.speed_mts}`, more: "Show all % kits", n: 3 })}`;
}

/** "two 8-pin plugs": "2 8-pin plugs" reads like a typing error. */
const words = (n: number, one: string) => `${["no", "one", "two", "three", "four"][n] ?? n} ${one}${n === 1 ? "" : "s"}`;
/** Spare or missing room, in the words of the check that decided. */
function cardInCase(g: Part<"gpu">, c: Part<"case">): string {
  const r = reason(pair(g, c)), room = c.specs.max_gpu_length_mm !== null && g.specs.length_mm !== null ? c.specs.max_gpu_length_mm - g.specs.length_mm : null;
  if (r && r.severity === "error" && r.code !== "CASE-GPU-LEN") return r.code === "CASE-GPU-SLOTS" ? "too thick" : r.code === "CASE-GPU-WIDTH" ? "too tall off the board" : r.title.toLowerCase();
  if (room === null) return "";
  return room < 0 ? `${num(-room)} mm too long` : `${num(room)} mm to spare${r ? ", tight" : ""}`;
}
export const PSU_ERROR: Record<string, string> = { "PWR-GPU-8PIN": "too few 8-pin plugs", "PWR-GPU-16PIN": "no plug for this card", "PSU-WATT-ERROR": "too weak", "PSU-WATT-GPU-REC": "smaller than the card's maker recommends" };

function forGpu(p: Part<"gpu">): string {
  const c = sortOut(p, SOLD("case")), fits = [...c.yes, ...c.check], s = p.specs;
  const psu = sortOut(p, SOLD("psu")), chip = chipOf(p), twins = SOLD("gpu").filter((g) => g.id !== p.id && chipOf(g) === chip);
  const plugs = s.connector_16pin_needed ? "a 16-pin plug" : s.pcie_8pin_needed ? `${words(s.pcie_8pin_needed, "8-pin plug")}${s.pcie_6pin_needed ? ` and ${words(s.pcie_6pin_needed, "6-pin plug")}` : ""}` : "";
  const adapter = [...psu.check].filter((x) => pair(p, x).issues.some((i) => i.code === "PWR-GPU-16PIN" && i.severity === "warning") && !pair(p, x).issues.some((i) => i.code === "PSU-WATT-GPU-REC"));
  return `${h2("Cases it fits")}${s.length_mm === null ? `<p>The maker doesn't publish this card's length, so we can't say which cases it fits.</p>` : `${c.no.length ? wont(c.no, "Doesn't fit:", "It doesn't fit % cases", (x) => cardInCase(p, x)) : ""}<p>${c.no.length ? `It does fit these${whilePriced(fits, ", cheapest first")}:` : `Every case in our list${whilePriced(fits, ", cheapest first")}:`}</p>${rows(fits, { v: (x) => pair(p, x).verdict, why: (x) => cardInCase(p, x), more: "Show all % cases that fit" })}<p class="more-link"><a href="/guides/will-my-graphics-card-fit/?card=${p.id}">Check it against your case, with a drawing</a></p>`}
    ${h2("Power supplies that run it")}<p>It ${plugs ? `needs ${plugs}` : "takes its power from the slot, with no cable of its own"}${s.recommended_psu_w ? ` and a power supply of ${s.recommended_psu_w} W or more, says its maker` : ""}. These have ${plugs ? "the plug and " : ""}enough power:</p>${rows(psu.yes, { v: () => "yes", yes: "Runs it", why: (x) => `${x.specs.wattage_w} W${x.specs.form_factor === "ATX" ? "" : `, small ${x.specs.form_factor} size`}`, more: "Show all % power supplies" })}${adapter.length ? `<p class="note">${count(adapter.length, "other unit has", "other units have")} enough power but no 16-pin cable. They work with the adapter from the card's box.</p>` : ""}
    ${s.chip_maker === "Intel" ? `${h2("Switch on Resizable BAR")}<p>Intel says <a href="https://www.intel.com/content/www/us/en/support/articles/000091128/graphics/intel-arc-dedicated-graphics-family.html" rel="nofollow noopener">Resizable BAR must be on for the best speed</a> with this card. It's a BIOS setting, called Re-Size BAR Support or Smart Access Memory; Above 4G Decoding has to be on too. Intel's free Driver &amp; Support Assistant shows whether it is on.</p>` : ""}
    ${twins.length ? `${h2(`Other ${chip} cards`)}<p>Cards with the same chip play games at nearly the same speed. What differs is size, noise and price.${CHIPS.has(chip) ? ` <a href="${chipPath(chip)}">Compare every ${esc(chip)} card</a>.` : ""}</p>${rows(twins, { why: (g) => [g.specs.length_mm === null ? "" : `${num(g.specs.length_mm)} mm long`, g.specs.slot_thickness ? `${num(g.specs.slot_thickness)} slots` : ""].filter(Boolean).join(", "), more: "Show all % cards", n: 4 })}` : ""}`;
}

function forCase(p: Part<"case">): string {
  const cards = SOLD("gpu").filter((g) => g.specs.length_mm !== null), g = sortOut(p, cards), air = SOLD("cooler"), c = sortOut(p, air), s = p.specs;
  const chips = [...new Set(cards.map(chipOf))].map((n) => { const l = cards.filter((x) => chipOf(x) === n), ok = l.filter((x) => pair(p, x).verdict !== "no"); return { n, all: l.length, ok: ok.length, w: l[0].specs.board_power_w }; }).sort((a, b) => b.w - a.w);
  const tooTall = c.no.filter((x) => x.specs.type === "air"), noRad = [...new Set(c.no.filter((x) => x.specs.type === "aio").map((x) => x.specs.radiator_mm!))].sort((a, b) => a - b);
  const places = Object.values(s.radiator_support ?? {}) as (number[] | null)[], rads = [...new Set(places.flatMap((x) => x ?? []))].sort((a, b) => a - b);
  const psu = SOLD("psu").filter((x) => pair(p, x).verdict !== "no"), easy = psu.filter((x) => pair(p, x).verdict === "yes");
  return `${h2("Graphics cards that fit")}<p>${s.max_gpu_length_mm ? `Cards up to ${num(s.max_gpu_length_mm)} mm long. ` : ""}${g.no.length ? "" : "Every card in our list fits."}</p>${g.no.length ? wont(g.no, "Doesn't fit:", "% cards don't fit", (x) => cardInCase(x, p)) : ""}
    <table class="mini"><thead><tr><th>Chip</th><th>Cards that fit</th></tr></thead><tbody>${chips.map((x) => `<tr><th>${CHIPS.has(x.n) ? `<a href="${chipPath(x.n)}">${esc(x.n)}</a>` : esc(x.n)}</th><td class="${x.ok === 0 ? "bad" : x.ok < x.all ? "part" : "good"}">${x.ok === x.all ? (x.all === 1 ? "The one in our list" : `All ${x.all}`) : x.ok === 0 ? "None" : `${x.ok} of ${x.all}`}</td></tr>`).join("")}</tbody></table>
    <p class="more-link"><a href="/guides/will-my-graphics-card-fit/?case=${p.id}">Check a card against this case</a></p>
    ${h2("CPU coolers that fit")}<p>${s.max_cooler_height_mm ? `Air coolers up to ${num(s.max_cooler_height_mm)} mm tall${s.max_cooler_height_no_bracket_mm ? `, or ${num(s.max_cooler_height_no_bracket_mm)} mm if you leave out its side fan bracket` : ""}. ` : ""}${tooTall.length ? "" : "Every air cooler in our list fits. "}${rads.length ? `For liquid coolers it has places for ${or(rads.map(String), "and")} mm radiators${noRad.length ? `, not for ${or(noRad.map(String))} mm` : ""}.` : places.some((x) => x === null) ? "The maker's page doesn't say which radiators fit, so choose an air cooler or ask first." : "It has no place for a radiator, so choose an air cooler."}</p>${tooTall.length ? wont(tooTall, "Too tall:", "% air coolers are too tall", (x) => `${num(x.specs.height_mm! - s.max_cooler_height_mm!)} mm over`) : ""}${rows([...c.yes, ...c.check], { v: (x) => pair(p, x).verdict, why: (x) => (x.specs.type === "aio" ? `${x.specs.radiator_mm} mm radiator` : x.specs.height_mm === null || s.max_cooler_height_mm === null ? "" : `${num(s.max_cooler_height_mm - x.specs.height_mm)} mm to spare`), more: "Show all % coolers that fit", n: 4 })}
    ${h2("Power supplies that fit")}<p>${s.psu_form_factor ? `It takes ${or(s.psu_form_factor)} power supplies` : "The maker's page doesn't say which power supply size it takes"}${s.max_psu_length_mm ? ` up to ${num(s.max_psu_length_mm)} mm long` : ""}. ${easy.length < psu.length ? "Some fit with little room for cables or need a bracket; these are easy:" : "These fit:"}</p>${rows(easy.length ? easy : psu, { v: (x) => pair(p, x).verdict, why: (x) => `${x.specs.wattage_w} W, ${x.specs.form_factor}`, more: "Show all % that fit", n: 4 })}`;
}

function forPsu(p: Part<"psu">): string {
  const cards = SOLD("gpu"), names = [...new Set(cards.map(chipOf))];
  const chips = names.map((n) => {
    const l = cards.filter((g) => chipOf(g) === n), v = l.map((g) => pair(p, g)), ok = v.filter((x) => x.verdict === "yes").length;
    const why = v.map(reason).find((r) => !!r);
    const recs = l.map((g) => g.specs.recommended_psu_w).filter((x): x is number => !!x);
    return { n, all: l.length, ok, adapter: v.every((x) => x.verdict !== "no" && x.issues.every((i) => i.severity === "info" || (i.code === "PWR-GPU-16PIN"))) && ok < l.length, why, rec: recs.length ? [Math.min(...recs), Math.max(...recs)] : null, w: l[0].specs.board_power_w };
  }).sort((a, b) => a.w - b.w);
  const say = (x: (typeof chips)[number]) => (x.ok === x.all ? ["good", "Yes"] : x.adapter ? ["part", "Yes, with the adapter from the card's box"] : x.ok ? ["part", `${x.ok} of ${x.all} cards`] : ["bad", `No, ${PSU_ERROR[x.why?.code ?? ""] ?? "not recommended"}`]);
  const cases = SOLD("case"), c = sortOut(p, cases), nofit = c.no.length;
  return `${h2("Graphics cards it can run")}<p>Compared with the power supply size each card's maker recommends, and the plugs it needs.</p>
    <table class="mini"><thead><tr><th>Graphics chip</th><th>Maker recommends</th><th>This one?</th></tr></thead><tbody>${chips.map((x) => { const [k, t] = say(x); return `<tr><th>${CHIPS.has(x.n) ? `<a href="${chipPath(x.n)}">${esc(x.n)}</a>` : esc(x.n)}</th><td>${x.rec ? (x.rec[0] === x.rec[1] ? `${x.rec[0]} W` : `${x.rec[0]} to ${x.rec[1]} W`) : "not given"}</td><td class="${k}">${esc(t)}</td></tr>`; }).join("")}</tbody></table>
    <p class="more-link"><a href="/guides/which-power-supply-for-my-graphics-card/">The sum for every card and CPU</a></p>
    ${h2("Cases it fits")}<p>${p.specs.form_factor === "ATX" ? "It's the standard ATX size." : `${p.specs.form_factor} is made for small cases. In a normal case it needs an adapter bracket.`} ${nofit ? `${count(cases.length - nofit, "case")} of the ${cases.length} in our list take it.` : `Every case in our list takes it.`} These have room for its cables too:</p>${rows(c.yes, { v: () => "yes", why: (x) => (x.specs.max_psu_length_mm && p.dimensions.depth_mm ? `${num(x.specs.max_psu_length_mm - p.dimensions.depth_mm)} mm to spare` : x.specs.type), more: "Show all % cases" })}`;
}

function forCooler(p: Part<"cooler">): string {
  const c = sortOut(p, SOLD("case")), s = p.specs, aio = s.type === "aio";
  const why = (x: Part<"case">) => (aio ? pair(p, x).issues.find((i) => i.code === "AIO-POSITION")?.title.replace("Radiator goes at the ", "radiator at the ") ?? "" : x.specs.max_cooler_height_mm === null || s.height_mm === null ? "" : `${num(Math.abs(coolerLimit(x, s.height_mm)! - s.height_mm))} mm ${coolerLimit(x, s.height_mm)! < s.height_mm ? "too tall" : s.height_mm > x.specs.max_cooler_height_mm ? "to spare without its side fan bracket" : "to spare"}`);
  const cpus = sortOut(p, SOLD("cpu")), hot = cpus.check.filter((x) => pair(p, x).issues.some((i) => i.code === "ITX-COOLER-POWER"));
  return `${h2("Cases it fits")}${!aio && s.height_mm === null ? "<p>The maker's page doesn't give its height, so we can't tell which cases it fits.</p>" : `${c.no.length ? (aio ? wont(c.no, `No place for a ${s.radiator_mm} mm radiator:`, `% cases have no place for a ${s.radiator_mm} mm radiator`, () => "") : wont(c.no, "Too tall for:", "Too tall for % cases", (x) => why(x).replace(" too tall", " over"))) : ""}<p>${c.no.length ? "It fits these" : "Every case in our list"}${whilePriced([...c.yes, ...c.check], ", cheapest first")}:</p>`}${!aio && s.height_mm === null ? "" : rows([...c.yes, ...c.check], { v: (x) => pair(p, x).verdict, why, more: "Show all % cases that fit" })}<p class="more-link"><a href="/guides/will-my-cpu-cooler-fit/?cooler=${p.id}">Check it against your case, with a drawing</a></p>
    ${h2("CPUs it cools")}<p>It has the mounting parts for ${or(s.supported_sockets, "and")}. ${s.tdp_rating_w ? `The maker rates it for ${s.tdp_rating_w} W. ` : ""}${hot.length ? `It's a low cooler, so it's wrong for the most power-hungry CPUs, such as the ${nameList(hot.sort((a, b) => cpuPower(b).w - cpuPower(a).w).slice(0, 3), () => "")}.` : ""}</p>${rows(cpus.yes, { why: (x) => `${x.specs.socket}, up to about ${cpuPower(x).w} W${x.specs.cooler_included ? ", has a cooler in the box" : ""}`, more: "Show all % CPUs", n: 4 })}`;
}

function forBoard(p: Part<"motherboard">): string {
  const c = sortOut(p, SOLD("cpu")), fits = [...c.yes, ...c.check], s = p.specs;
  const boxes = sortOut(p, SOLD("case")), nBox = boxes.yes.length + boxes.check.length, ram = SOLD("ram").filter((r) => pair(p, r).verdict !== "no" && r.specs.capacity_gb >= 32);
  const gens = [...new Set(s.m2_slots.map((m) => m.pcie_gen))].sort((a, b) => b - a).map((g) => `${s.m2_slots.filter((m) => m.pcie_gen === g).length} at PCIe ${g}.0`);
  return `${h2("CPUs that fit")}<p>${count(fits.length, "processor")} in our list ${fits.length === 1 ? "fits" : "fit"} its ${termLink("socket", `${s.socket} socket`)}. ${c.check.length ? `${count(c.check.length, "of them may need", "of them may need")} a <a href="/guides/do-i-need-a-bios-update/?board=${p.id}">BIOS update</a> first. ${s.bios_flashback ? "This board can update from a USB stick without a CPU." : ""}` : "Our checker flags none of them for a BIOS update."}</p>${rows(fits, { v: (x) => pair(p, x).verdict, why: (x) => `${x.specs.cores} cores${pair(p, x).verdict === "check" ? " · may need a BIOS update first" : ""}`, more: "Show all % CPUs" })}
    ${h2("Memory that fits")}<p>Only ${termLink("memory_type", s.memory_type)}, in ${count(s.dimm_slots, "slot")}${s.max_memory_gb ? `, up to ${s.max_memory_gb} GB` : ""}. ${s.dimm_slots === 4 ? `With two sticks, use the <a href="/guides/which-ram-slots/">second and fourth slot</a> from the CPU unless the manual says otherwise. ` : ""}These 32 GB and bigger kits match:</p>${rows(ram, { why: (r) => `${r.specs.sticks} × ${r.specs.capacity_per_stick_gb} GB, ${r.specs.type}-${r.specs.speed_mts}`, more: "Show all % kits", n: 4 })}
    ${h2("SSDs and cases")}<p>It holds ${count(s.m2_slots.length, "M.2 SSD")} (${or(gens, "and")})${s.sata_ports ? ` and has ${count(s.sata_ports, "SATA port")} for older drives` : ""}. ${nBox === SOLD("case").length ? `Every case in our list takes ${an(s.form_factor)} ${s.form_factor} board.` : `${nBox} of the ${SOLD("case").length} <a href="${listPath("case")}">cases in our list</a> take ${an(s.form_factor)} ${s.form_factor} board.`}</p>`;
}

function forRam(p: Part<"ram">): string {
  const s = p.specs, b = sortOut(p, SOLD("motherboard")), fits = [...b.yes, ...b.check];
  const tight = s.height_mm === null ? [] : SOLD("cooler").filter((c) => pair(p, c).verdict === "check" && pair(p, c).issues.some((i) => i.code === "COOL-RAM")), known = SOLD("cooler").filter((c) => c.specs.ram_clearance_mm !== null).length;
  const alike = SOLD("ram").filter((r) => r.id !== p.id && r.specs.type === s.type && r.specs.capacity_gb === s.capacity_gb);
  return `${h2("Motherboards it fits")}<p>${s.type} only goes into ${s.type} boards: the slots are shaped differently, so the wrong type can't be pushed in. ${count(fits.length, "board")} in our list ${fits.length === 1 ? "takes" : "take"} this kit.</p>${rows(fits, { v: (x) => pair(p, x).verdict, why: (x) => `${x.specs.socket} · ${x.specs.form_factor}`, more: "Show all % boards" })}
    ${s.height_mm === null || !known ? "" : `${h2("Does it fit under a big cooler?")}<p>The sticks are ${num(s.height_mm)} mm tall. ${tight.length ? `They touch the fan of the ${nameList(tight, (c) => `room for ${num(c.specs.ram_clearance_mm!)} mm`)}. You may be able to raise that fan, which makes the cooler taller.` : `That's low enough for each of the ${known} coolers in our list whose maker gives a limit.`}</p>`}
    ${alike.length ? `${h2(`Other ${s.capacity_gb} GB ${s.type} kits`)}${rows(alike, { why: (r) => `${r.specs.sticks} × ${r.specs.capacity_per_stick_gb} GB, ${r.specs.speed_mts} MT/s${r.specs.cas_latency ? ` CL${r.specs.cas_latency}` : ""}${r.specs.rgb ? ", lights" : ""}`, more: "Show all % kits" })}` : ""}`;
}

function forStorage(p: Part<"storage">): string {
  const s = p.specs, alike = SOLD("storage").filter((d) => d.id !== p.id && d.specs.capacity_gb === s.capacity_gb && d.specs.type === s.type);
  const boards = SOLD("motherboard"), b = sortOut(p, boards), slow = (m: Part) => pair(p, m).issues.some((i) => i.code === "STO-GEN-DOWN");
  const fits = [...b.yes, ...b.check], full = fits.filter((m) => !slow(m));
  const nvme = s.type === "NVMe SSD";
  return `${nvme ? `${h2("Motherboards that run it at full speed")}<p>It's a PCIe ${s.pcie_gen}.0 drive. In a board with an older slot it still works, just at that slot's speed. ${b.no.length ? `It doesn't fit the ${nameList(b.no, () => "")}.` : ""}</p>${rows(full, { v: () => "yes", yes: "Full speed", why: (m) => `${m.specs.socket} · ${count(m.specs.m2_slots.length, "M.2 slot")}`, more: "Show all % boards" })}` : `${h2("What you need")}<p>A free SATA port on the motherboard and a SATA power plug from the power supply. The data cable usually comes with the motherboard, not with the drive.</p>`}
    ${alike.length ? `${h2(`Other ${s.capacity_gb >= 1000 ? `${num(s.capacity_gb / 1000)} TB` : `${s.capacity_gb} GB`} ${s.type === "HDD" ? "hard drives" : `${s.type}s`}`)}${rows(alike, { why: (d) => [d.specs.pcie_gen ? `PCIe ${d.specs.pcie_gen}.0` : "", d.specs.read_mbps ? `reads ${d.specs.read_mbps.toLocaleString("en-US")} MB/s` : ""].filter(Boolean).join(", "), more: "Show all % drives" })}` : ""}`;
}

function forFan(p: Part<"fan">): string {
  const alike = SOLD("fan").filter((f) => f.id !== p.id && f.specs.size_mm === p.specs.size_mm);
  return `${h2("How it connects")}<p>${p.specs.connector ? `Its plug: ${esc(p.specs.connector)}. ` : ""}${p.specs.pwm ? "The motherboard can change its speed, so it stays quiet until the PC gets warm." : ""} Not sure which way round a fan goes? <a href="/guides/pc-case-fan-setup/">Air comes in at the open side</a>.</p>
    ${alike.length ? `${h2(`Other ${p.specs.size_mm} mm fans`)}${rows(alike, { why: (f) => [f.specs.pack_count > 1 ? `${f.specs.pack_count} in the box` : "", f.specs.airflow_cfm ? `${f.specs.airflow_cfm} CFM` : "", f.specs.rgb ? "lights" : ""].filter(Boolean).join(", "), more: "Show all % fans" })}` : ""}`;
}
const WORKS: { [C in Category]: (p: Part<C>) => string } = { cpu: forCpu, gpu: forGpu, case: forCase, psu: forPsu, cooler: forCooler, motherboard: forBoard, ram: forRam, storage: forStorage, fan: forFan };

// ------------------------------------------------------------------ chips with their own page
/** Three cards or more make a comparison; with fewer, the part pages say it all. */
export const CHIPS = new Set([...new Set(SOLD("gpu").map(chipOf))].filter((n) => SOLD("gpu").filter((g) => chipOf(g) === n).length >= 3));
export const chipPath = (n: string): string => `${listPath("gpu")}${n.toLowerCase().replace(/ /g, "-")}/`;

// ------------------------------------------------------------------ the page
const shortUrl = (u: string) => {
  const x = new URL(u), path = x.pathname.replace(/\/$/, "");
  return x.hostname.replace(/^www\./, "") + (path.length > 44 ? `${path.slice(0, 42)}…` : path);
};
/** A blank is a blank: "not stated" and "unverified" next to each other read like a contradiction. */
const NOT_STATED = /^(Not stated|Not published|Slots not stated|\? \/ \?)$/;
const buildParts = (id: string): string[] => { const b = PRESETS.find((x) => x.id === id)!.build; return [b.cpu, b.gpu, b.motherboard, b.ram?.id, ...b.storage, b.cooler, b.psu, b.case, b.fan?.id].filter((x): x is string => !!x); };

/** Links from a part's page to the starter builds that use it. */
function usedIn(p: Part): string {
  const l = PRESETS.filter((x) => buildParts(x.id).includes(p.id));
  return l.length ? `<h2>In our starter builds</h2><ul>${l.map((x) => `<li><a href="/builds/${x.id}/">${esc(BUILD_PAGES[x.id].title)}</a></li>`).join("")}</ul>` : "";
}

/**
 * Product data for search engines, only while the page shows a current price: a price without its date is worse than none.
 * The offer is the shop's, not ours, and says how long we stand by it. STALE_SCRIPT removes it with the visible price.
 * No ratings: we have none. No offer either for a price we tried to confirm and couldn't.
 */
export function productData(p: Part): string {
  const v = shownPrice(p);
  if (v === null || p.discontinued || unconfirmedOn(p)) return "";
  const until = new Date(Date.parse(`${p.price_checked}T00:00:00Z`) + STALE_DAYS * 864e5).toISOString().slice(0, 10);
  const d = {
    "@context": "https://schema.org", "@type": "Product", name: partName(p), brand: { "@type": "Brand", name: p.brand }, category: LISTS[p.category].title, description: answer(p)[0], url: `${SITE}${partPath(p)}`,
    ...((p.specs as { part_number?: string | null }).part_number ? { mpn: (p.specs as { part_number?: string | null }).part_number } : {}),
    offers: { "@type": "Offer", price: v.toFixed(2), priceCurrency: "USD", priceValidUntil: until, url: `${SITE}${partPath(p)}`, ...(p.price_source ? { seller: { "@type": "Organization", name: p.price_source } } : {}), ...(p.in_stock === null ? {} : { availability: `https://schema.org/${p.in_stock ? "InStock" : "OutOfStock"}` }) },
  };
  return `\n  <script type="application/ld+json" data-checked="${p.price_checked}" data-stale="">${JSON.stringify(d).replace(/</g, "\\u003c")}</script>`;
}

export function partPage(p: Part): string {
  const name = partName(p), list = LISTS[p.category], lines = specLines(p), said = answer(p);
  // sizes the table above already has (a card's length, thickness and height; a case's outside size) aren't repeated
  const told = lines.map((l) => l.value).join(" ");
  const dims = Object.entries(p.dimensions ?? {}).filter(([, v]) => v != null && !new RegExp(`(^|[^\\d.])${v}( |$)`).test(told)).map(([k, v]) => `<tr><th>${esc(k.replace(/_mm$/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}</th><td>${v} mm</td></tr>`).join("");
  const marked = lines.filter((l) => l.unverified && !NOT_STATED.test(l.value)).length;
  const fast = speedOf(p), store = listingUrl(p), from = splitSources(p);
  const links = (l: string[]) => `<ul class="links">${l.map((u) => `<li><a href="${esc(u)}" rel="nofollow noopener">${esc(shortUrl(u))}</a></li>`).join("")}</ul>`;
  const shops = partLinks(p).filter((l) => !l.exact);
  const body = `
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/parts/">Parts</a> › <a href="${listPath(p.category)}">${esc(list.title)}</a></nav>
    <h1>${esc(name)}</h1>
    <div class="part-top">
      <div class="part-key">
        <p class="lead">${esc(said[0])}</p>
        ${said.slice(1).map((s) => `<p>${esc(s)}</p>`).join("")}
        ${fast ? `<p><b>How fast is it?</b> ${esc(fast.long)} Source: <a href="${esc(fast.source.url)}" rel="nofollow noopener">${esc(fast.source.name)}</a>, updated ${esc(formatDate(fast.source.updated))}.</p>` : ""}
        <div class="part-buy">${priceBlock(p)}<a class="btn primary" href="/builder/#add=${p.id}">Add to my build</a></div>
      </div>
      ${figure(draw(p))}
    </div>
    <div class="part-body">
      <section class="part-specs"><h2>Specs</h2>
        <table class="specs"><tbody>${lines.map((l) => `<tr><th>${l.term ? termLink(l.term, l.label) : esc(l.label)}</th><td>${esc(NOT_STATED.test(l.value) ? `Not published by ${p.brand}` : l.value)}${l.unverified && !NOT_STATED.test(l.value) ? ' <span class="badge-unconf" title="Not confirmed on the maker&#39;s own page">unverified</span>' : ""}</td></tr>`).join("")}${dims}</tbody></table>
        ${marked ? `<p class="note warn">The maker's own page didn't confirm ${marked === 1 ? "the value" : `${marked} values`} marked "unverified". Check ${marked === 1 ? "it" : "them"} before you buy.</p>` : ""}
        <details class="more"><summary>Where the specs come from</summary><p>The makers' own pages:</p>${links(from.maker)}${from.other.length ? `<p>Not the maker, used only for the values marked "unverified":</p>${links(from.other)}` : ""}</details>
        <p>Spotted a wrong value? <a href="${esc(reportSpecUrl(p))}" rel="noopener">Report wrong spec</a>.</p>
        <h2>Check today's price</h2>
        ${store ? `<p><a class="btn" href="${esc(store)}" rel="nofollow noopener">View at ${esc(partLinks(p)[0].store)}</a></p>` : ""}
        <p>${store ? "Or search other stores" : "Plain store searches"}, no affiliate links: ${shops.map((l) => `<a href="${esc(l.url)}" rel="nofollow noopener"${l.store === "eBay" ? ` data-ebay-dup="${esc(p.id)}"` : ""}>${esc(l.store)}</a>`).join(" · ")}</p>
      </section>
      <section class="part-works">${(WORKS[p.category] as (p: Part) => string)(p)}
        ${PRICE_NOTE}
        ${usedIn(p)}
        <p class="more-link"><a href="${listPath(p.category)}">All ${esc(list.many)}</a></p>
      </section>
    </div>`;
  return page({
    path: partPath(p), title: partTitle(p), description: describe(p, said), body, nav: "parts", ...shareArt(p.category),
    jsonld: [crumbs([["Parts", "/parts/"], [list.title, listPath(p.category)], [name, partPath(p)]])], head: productData(p),
    // discontinued / marketplace-only: kept for old links, but not for search engines (and not in sitemap.xml)
    noindex: !!p.discontinued,
  });
}
