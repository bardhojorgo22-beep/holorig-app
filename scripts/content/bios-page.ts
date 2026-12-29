/** "Do I need a BIOS update?" for any processor and board, and the boards for one processor. The verdicts are the checker's. */
import { partName } from "../../src/logic/catalog";
import { biosWords, type BiosCode, type BiosData } from "../../src/logic/bios-words";
import type { RuleId } from "../../src/logic/compat";
import { cpuPower } from "../../src/logic/power";
import { unconfirmedOn } from "../../src/logic/price-note";
import { buyable, formatDateRange, formatMoney, shownPrice } from "../../src/logic/prices";
import { speedOf } from "../../src/logic/speed";
import type { Part } from "../../src/logic/types";
import { article } from "./article";
import { byPrice, count, listPath, num, partLink, partPath, PRICE_NOTE, priceTag, shortName, SOLD, shareArt } from "./common";
import { draw, figure } from "./draw";
import { cat, esc, whileFresh } from "./kit";
import { pair } from "./pairs";
import { pic } from "./pictures";

type Cpu = Part<"cpu">; type Board = Part<"motherboard">;
export const BIOS_PATH = "/guides/do-i-need-a-bios-update/", BOARDS_9800_PATH = "/guides/motherboard-for-ryzen-7-9800x3d/";
/** The checker's rules this page puts into words. Any other rule against a pair in the same socket has to be added here first (tests/facts.test.ts). */
export const BIOS_RULES = new Set<RuleId>(["CPU-AM5-BIOS", "CPU-AM4-5000-BIOS", "CPU-LGA1700-BIOS", "CPU-LGA1851-PLUS-BIOS"]);
const VER = / ?This CPU needs BIOS (.+?) or newer on this board\.| ?The board maker's CPU list names a minimum BIOS for this CPU(?:: ([^.]+))?\./;

/** What the checker says about one pair: our letter, its sentence without the version, and the version. */
export function biosOf(c: Cpu, b: Board): { code: BiosCode; text: string; ver: string | null } {
  if (c.specs.socket !== b.specs.socket) return { code: "x", text: "", ver: null };
  const i = pair(c, b).issues.find((x) => BIOS_RULES.has(x.code as RuleId));
  if (!i) return { code: "o", text: "", ver: null };
  const m = VER.exec(i.message), ver = m ? m[1] ?? m[2] ?? null : null, text = i.message.replace(VER, "").trim();
  const code: BiosCode = i.severity === "info" ? "c" : /^(Needs a BIOS update before|Update the BIOS first)/.test(i.title) ? "b" : "m";
  return { code, text: code === "c" ? "" : text, ver };
}
const SOCKETS = ["AM5", "AM4", "LGA1851", "LGA1700"];
const flash = (b: Board) => (b.specs.bios_flashback === null ? "u" : b.specs.bios_flashback ? "y" : "n");

export function biosData(cpus: Cpu[], boards: Board[]): BiosData {
  const text: string[] = [], ver: string[] = [];
  const at = (l: string[], v: string) => { const k = l.indexOf(v); return k < 0 ? l.push(v) - 1 : k; };
  const m = cpus.map((c) => boards.map((b) => {
    const r = biosOf(c, b);
    if (r.code === "x") return "";
    return `${r.code}${r.text ? at(text, r.text) : ""}${r.ver ? `.${at(ver, r.ver)}` : ""}`;
  }).join(","));
  return { cpu: cpus.map((c) => c.specs.socket), board: boards.map((b) => b.specs.socket), m, text, ver, flash: boards.map(flash).join("") };
}

/** Families that sit in one socket, newest first, in the words on the box. */
const FAMILY: Record<string, string> = { "Ryzen 9000": "Ryzen 9000", "Ryzen 8000": "Ryzen 8000", "Ryzen 7000": "Ryzen 7000", "Ryzen 5000": "Ryzen 5000", "Ryzen 5000G": "Ryzen 5000G", "Core Ultra 200S Plus": "Core Ultra 200S Plus", "Core Ultra 200S": "Core Ultra 200S", "Core 14th Gen": "14th gen", "Core 13th Gen": "13th gen", "Core 12th Gen": "12th gen" };
export function biosTable(cpus = SOLD("cpu"), boards = SOLD("motherboard")): { socket: string; families: string[]; rows: { chipset: string; n: number; cells: { code: BiosCode | "mix"; text: string }[] }[] }[] {
  return SOCKETS.map((socket) => {
    const cs = cpus.filter((c) => c.specs.socket === socket), bs = boards.filter((b) => b.specs.socket === socket);
    const families = Object.keys(FAMILY).filter((f) => cs.some((c) => c.specs.family === f)), chipsets = [...new Set(bs.map((b) => b.specs.chipset))].sort().reverse();
    return { socket, families, rows: chipsets.map((chipset) => {
      const mine = bs.filter((b) => b.specs.chipset === chipset);
      return { chipset, n: mine.length, cells: families.map((f) => {
        const codes = new Set(mine.flatMap((b) => cs.filter((c) => c.specs.family === f).map((c) => biosOf(c, b).code)));
        if ([...codes].every((c) => c === "o")) return { code: "o" as const, text: "No" };
        if ([...codes].every((c) => c === "o" || c === "c")) return { code: "c" as const, text: "Unlikely" };
        if (codes.has("b")) return { code: "b" as const, text: "Yes, first" };
        return codes.size === 1 ? { code: "m" as const, text: "Maybe" } : { code: "mix" as const, text: "Depends on the board" };
      }) };
    }) };
  });
}

export function biosPage(): string {
  const cpus = SOLD("cpu").slice().sort((a, b) => partName(a).localeCompare(partName(b), "en", { numeric: true })), boards = SOLD("motherboard").slice().sort((a, b) => partName(a).localeCompare(partName(b), "en", { numeric: true }));
  const data = biosData(cpus, boards), i = cpus.findIndex((c) => c.id === "amd-ryzen-7-9800x3d"), j = boards.findIndex((b) => biosOf(cpus[i], b).code === "m");
  const [code, head, text] = biosWords(data, i, j, shortName(cpus[i]), shortName(boards[j]));
  const group = <P extends Cpu | Board>(l: P[], sel: number) => SOCKETS.map((s) => `<optgroup label="${s}">${l.map((p, k) => (p.specs.socket === s ? `<option value="${p.id}" data-i="${k}"${k === sel ? " selected" : ""}>${esc(shortName(p))}</option>` : "")).join("")}</optgroup>`).join("");
  const can = boards.filter((b) => flash(b) === "y"), cannot = boards.filter((b) => flash(b) === "n"), unsure = boards.filter((b) => flash(b) === "u");
  const cls = { o: "good", c: "good", m: "part", b: "bad", mix: "part", x: "bad" };
  return article({
    ...shareArt("motherboard"), path: BIOS_PATH, title: "Do I need a BIOS update for my CPU? Check your board", h1: "Do I need a BIOS update for this CPU?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: `Pick your processor and motherboard and see whether the board may need a BIOS update first, which version it needs, and how to update it without a processor.`,
    lead: "Only when the processor is newer than the board. The PC then stays black until the board's own software, the BIOS, is updated, and many boards can do that from a USB stick.",
    top: `<form class="tool" data-tool="bios" aria-label="Check a pair">
      <label>Processor<select name="cpu">${group(cpus, i)}</select></label>
      <label>Motherboard<select name="board">${group(boards, j)}</select></label>
      <div class="tool-said" role="status"><b class="v-${code === "o" || code === "c" ? "yes" : code === "x" ? "no" : "check"}">${esc(head)}</b><p>${esc(text)}</p></div>
      <script type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
    </form>
    <noscript><style>.tool select{pointer-events:none;appearance:none}</style><p class="note">Choosing a pair needs JavaScript. The tables below have the answer for every kind of board too.</p></noscript>`,
    side: `<div class="side-pic">${pic("/parts-img/motherboard.webp", 640, 427, "A motherboard, drawn in 3D", { eager: true })}</div>`,
    body: `<h2>The answer by chipset</h2>
    <p>The chipset is the name on the board's box, such as B650 or B760. "Unlikely" means the processor needs a certain BIOS version, but boards sold today usually come with it.</p>
    <div class="tables">${biosTable().map((t) => `<table class="mini"><caption>${t.socket} boards</caption><thead><tr><th>Chipset</th>${t.families.map((f) => `<th>${FAMILY[f]}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr><th>${r.chipset}</th>${r.cells.map((c) => `<td class="${cls[c.code]}">${c.text}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("")}</div>
    <h2>Three ways to get it done</h2>
    <ol>
      <li><b>Ask the shop before you pay.</b> They can tell you which BIOS the board has, and many update it for you. AMD says it may be free or cost something.</li>
      <li><b>Update without a processor.</b> ${can.length} of the ${boards.length} boards in our list can do it from a USB stick, with only the power supply connected. The steps are below.</li>
      <li><b>Put an older processor in for a moment.</b> If you have no other way and bought a boxed Ryzen, AMD lends you one: they call it a boot kit, and you send it back within 10 business days.</li>
    </ol>
    <h2>How to update from a USB stick</h2>
    <p>Every maker has its own name for it, but it's the same idea:</p>
    <ol>
      <li>On another PC, open the support page of <b>exactly your board</b> and download the newest BIOS. A file for another board can stop yours from starting.</li>
      <li>Format a USB stick as FAT32. That erases it.</li>
      <li>Unpack the download, give the BIOS file the name in the table, and copy it onto the stick, not into a folder.</li>
      <li>Connect the big 24-pin plug and the CPU power plug from the power supply. Switch the power supply on, but don't start the PC.</li>
      <li>Put the stick into the marked USB port on the back and press the button. On most boards a light blinks while it works.</li>
      <li>Wait until it's done. ASUS and Gigabyte say up to 8 minutes. Don't pull the stick or the power out before that.</li>
    </ol>
    <table class="mini wide"><thead><tr><th>Maker</th><th>Its name for it</th><th>Name of the file</th><th>The button</th></tr></thead><tbody>
      <tr><th>ASUS</th><td>USB BIOS FlashBack</td><td>The BIOSRenamer program in the download does it for you</td><td>Hold it for 3 seconds, until the light blinks three times</td></tr>
      <tr><th>MSI</th><td>Flash BIOS Button</td><td>MSI.ROM</td><td>Press it; the light flashes during the update</td></tr>
      <tr><th>Gigabyte</th><td>Q-Flash Plus</td><td>gigabyte.bin</td><td>Press it; it takes 6 to 8 minutes</td></tr>
      <tr><th>ASRock</th><td>BIOS Flashback</td><td>creative.rom</td><td>Hold it for 3 seconds; a steady green light means it didn't start</td></tr>
    </tbody></table>
    <p class="note">Your board's manual has the last word on the port and the button. On a PC that's already in use, save your BitLocker recovery key first: Windows may ask for it after the update.</p>
    <h2>Which boards can update without a processor?</h2>
    <details class="more"><summary>Yes: ${can.length} boards</summary><ul class="cols">${can.map((b) => `<li>${partLink(b, shortName(b))}</li>`).join("")}</ul></details>
    <details class="more no"><summary>No: ${cannot.length} boards</summary><ul class="cols">${cannot.map((b) => `<li>${partLink(b, shortName(b))}</li>`).join("")}</ul></details>
    ${unsure.length ? `<p>For ${unsure.map((b) => partLink(b, shortName(b))).join(", ").replace(/, ([^,]*)$/, " and $1")} the maker's page doesn't say.</p>` : ""}`,
    next: [["What is a CPU socket?", "/guides/what-is-a-cpu-socket/"], ["PC won't turn on?", "/guides/pc-wont-turn-on-or-no-display/"], ["Boards for the Ryzen 7 9800X3D", BOARDS_9800_PATH], ["All motherboards", "/parts/motherboards/"]],
    sources: [
      ["AMD: AM5 boards and processors, and when a BIOS update may be required", "https://www.amd.com/en/products/processors/chipsets/am5.html"],
      ["AMD: a new system that doesn't start, and the boot kit", "https://www.amd.com/en/resources/support-articles/faqs/RMA-BKTS.html"],
      ["Intel: BIOS updates for 600 and 700 series boards with 13th and 14th gen processors", "https://www.intel.com/content/www/us/en/support/articles/000092294/processors.html"],
      ["ASUS: how to use USB BIOS FlashBack", "https://www.asus.com/support/faq/1038568/"],
      ["MSI: BIOS guide for AMD 800-series boards (PDF)", "https://download-2.msi.com/archive/mnu_exe/mb/AMDAM5800BIOS_English.pdf"],
      ["Gigabyte: features of 800-series boards, with Q-Flash Plus (PDF)", "https://download.gigabyte.com/FileList/Manual/mb_manual_intel800-features_v2_e.pdf"],
      ["ASRock: Flashback user guide (PDF)", "https://www.asrock.com/support/QA/FlashbackSOP.pdf"],
    ],
  });
}

// ------------------------------------------------------------------ boards for one processor
export interface BoardPick { need: string; board: Board; why: string }
/** One board per need, by rule, so the page changes with the prices and never recommends what the rule doesn't. */
export function boardPicks(cpu: Cpu): BoardPick[] {
  const ok = SOLD("motherboard").filter((b) => b.specs.socket === cpu.specs.socket && buyable(b) && !unconfirmedOn(b)).sort(byPrice), out: BoardPick[] = [];
  const easy = (b: Board) => "oc".includes(biosOf(cpu, b).code) || flash(b) === "y";
  const add = (need: string, f: (b: Board) => boolean, why: (b: Board) => string) => { const b = ok.find((x) => easy(x) && f(x)); if (b) { const same = out.find((o) => o.board === b); if (same) same.need += `, and ${need.charAt(0).toLowerCase()}${need.slice(1)}`; else out.push({ need, board: b, why: why(b) }); } };
  const bios = (b: Board) => (biosOf(cpu, b).code === "m" ? "It may need a BIOS update first, but a USB stick is enough for that." : "Boards of this kind came out with this processor's generation, so it should start right away.");
  const slots = (b: Board) => `${count(b.specs.m2_slots.length, "slot")} for M.2 SSDs and ${count(b.specs.dimm_slots, "memory slot")}`;
  add("For most people", (b) => !!b.specs.wifi && b.specs.m2_slots.length >= 2 && b.specs.dimm_slots === 4, (b) => `The cheapest here with everything a gaming PC needs: ${b.specs.wifi}, ${slots(b)}. ${bios(b)}`);
  add("The cheapest", () => true, (b) => `It has ${slots(b)}. ${b.specs.wifi ? "Wi-Fi is built in." : "There's no Wi-Fi, so you need a network cable or an adapter."} ${bios(b)}`);
  add("No BIOS update needed", (b) => "oc".includes(biosOf(cpu, b).code), (b) => `${bios(b)} It has ${slots(b)}${b.specs.wifi ? `, and ${b.specs.wifi}` : ""}.`);
  add("For a very small PC", (b) => b.specs.form_factor === "Mini-ITX", (b) => `Mini-ITX, the smallest size, with ${slots(b)}. Choose a case with good airflow. ${bios(b)}`);
  return out;
}
const pickCard = (p: BoardPick) => `<li><span class="pick-need">${esc(p.need)}</span><a href="${partPath(p.board)}">${esc(partName(p.board))}</a>${priceTag(p.board)}<p>${esc(p.why)}</p></li>`;
export function boards9800Page(): string {
  const cpu = cat.get("amd-ryzen-7-9800x3d") as Cpu, boards = SOLD("motherboard").filter((b) => b.specs.socket === cpu.specs.socket).sort(byPrice);
  const picks = boardPicks(cpu), maybe = boards.filter((b) => biosOf(cpu, b).code === "m"), stuck = maybe.filter((b) => flash(b) !== "y"), first = picks[0], cooler = cpu.specs.cooler_included;
  const w = cpuPower(cpu).w, tests = speedOf(cpu);
  const priced = boards.map((b) => shownPrice(b)).filter((v): v is number => v !== null).sort((a, b) => a - b), days = boards.filter((b) => shownPrice(b) !== null).map((b) => b.price_checked!);
  return article({
    ...shareArt("motherboard"), path: BOARDS_9800_PATH, title: "Best motherboard for the Ryzen 7 9800X3D: what matters", h1: "Which motherboard for the Ryzen 7 9800X3D?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: `All ${boards.length} AM5 boards in our list for the Ryzen 7 9800X3D: size, Wi-Fi, SSD slots, dated prices, and which ones may need a BIOS update before the PC starts.`,
    lead: `Any AM5 board works, and a dearer one won't make your games faster. Pay for what you'll use, and look at the BIOS: ${maybe.length} of our ${boards.length} boards may need an update before this processor starts.`,
    side: figure(draw(first?.board ?? boards[0])),
    top: first ? whileFresh([first.board.price_checked!], `<ul class="picks">${pickCard(first)}</ul>`, "", "div") : "",
    body: `${picks.length > 1 ? whileFresh(picks.map((p) => p.board.price_checked!), `<h2>Other good choices</h2><ul class="picks">${picks.slice(1).map(pickCard).join("")}</ul>`, "", "div") : ""}
    <h2>All ${boards.length} boards</h2>
    ${priced.length > 1 ? whileFresh(days, `They cost ${formatMoney(priced[0])} to ${formatMoney(priced.at(-1)!)} when we read their prices, ${formatDateRange(days.slice().sort()[0], days.slice().sort().at(-1)!)}.`, "", "p") : ""}
    <table class="mini wide"><thead><tr><th>Board</th><th>Chipset</th><th>Size</th><th>Wi-Fi</th><th>BIOS update?</th><th class="pr">Price</th></tr></thead><tbody>${boards.map((b) => { const r = biosOf(cpu, b); return `<tr><th>${partLink(b, shortName(b))}</th><td>${b.specs.chipset}</td><td>${b.specs.form_factor}</td><td>${b.specs.wifi ?? "No"}</td><td class="${r.code === "m" ? "part" : "good"}">${r.code === "m" ? `Maybe${flash(b) === "y" ? "; a USB stick is enough" : "; needs a working CPU"}` : "Not likely"}</td><td class="pr">${priceTag(b)}</td></tr>`; }).join("")}</tbody></table>
    ${PRICE_NOTE}
    <h2>What matters</h2>
    <ul>
      <li><b>The BIOS.</b> 600-series boards (A620, B650) came out before this processor. AMD says they may need a BIOS update for Ryzen 9000. ${stuck.length ? `${count(stuck.length, "of them", "of them")} here can't update without a working processor: ${stuck.map((b) => partLink(b, shortName(b))).join(", ").replace(/, ([^,]*)$/, " and $1")}. Ask the shop first.` : "All of them here can update from a USB stick."} <a href="${BIOS_PATH}">How to update</a></li>
      <li><b>Wi-Fi.</b> Adding it later costs money and a slot. If there's no network cable near your desk, buy a board that has it.</li>
      <li><b>Size.</b> Micro-ATX boards are cheaper and fit every normal case. ATX gives you more slots, not more speed.</li>
      <li><b>SSD slots.</b> Two are enough for most people.</li>
    </ul>
    <h2>What doesn't</h2>
    <p>An X870 or X870E board has more fast USB ports and lanes. The 9800X3D uses up to ${num(w)} W, and every board here lists it as supported. ${tests ? `${tests.long} That's thanks to the processor, not the board.` : ""}</p>
    <h2>Also check</h2>
    <ul>
      <li>${cooler ? "A cooler is in the box." : `There's no cooler in the box: plan for one. <a href="/parts/cpu-coolers/?socket=AM5">Coolers for AM5</a>`}</li>
      <li>AM5 only takes DDR5 memory. Two sticks, not four. <a href="/parts/memory/?type=DDR5">DDR5 kits</a></li>
    </ul>`,
    next: [["The Ryzen 7 9800X3D itself", partPath(cpu)], ["Do I need a BIOS update?", BIOS_PATH], ["Will my CPU cooler fit?", "/guides/will-my-cpu-cooler-fit/"], ["All motherboards", listPath("motherboard")]],
    sources: [["AMD: AM5 boards and processors, and when a BIOS update may be required", "https://www.amd.com/en/products/processors/chipsets/am5.html"], ...(tests ? [[`${tests.source.name}, updated ${tests.source.updated}`, tests.source.url] as [string, string]] : [])],
  });
}
