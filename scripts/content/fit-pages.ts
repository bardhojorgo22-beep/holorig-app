/**
 * "Will my graphics card fit my case?" and the same for CPU coolers: two selects for any pair, and below them the whole
 * answer as text, so the pages say everything without a script. Every verdict comes from the builder's own checker.
 */
import { RAD_FAN_MM } from "../../src/logic/compat";
import { partName } from "../../src/logic/catalog";
import { coolerLimit } from "../../src/logic/compat";
import { fitDrawing, fitHeight, fitWords, type FitData, type FitKind, type FitPair } from "../../src/logic/fit-words";
import { getPreset } from "../../src/logic/presets";
import type { Part } from "../../src/logic/types";
import { article } from "./article";
import { chipOf, count, num, or, partLink, shortName, SOLD, shareArt } from "./common";
import { cat, esc } from "./kit";
import { pair, reason } from "./pairs";

type Case = Part<"case">;
const CASES = SOLD("case").slice().sort((a, b) => partName(a).localeCompare(partName(b)));
export const CARD_FIT_PATH = "/guides/will-my-graphics-card-fit/", COOLER_FIT_PATH = "/guides/will-my-cpu-cooler-fit/";

/** The checker's verdict on one pair, as a letter and, where the length doesn't explain it, a sentence. */
export function fitOf(part: Part<"gpu"> | Part<"cooler">, c: Case): FitPair {
  const p = pair(part, c), r = reason(p), card = part.category === "gpu", kind: FitKind = card ? "card" : "cooler";
  const mm = card ? (part as Part<"gpu">).specs.length_mm : (part as Part<"cooler">).specs.type === "aio" ? null : (part as Part<"cooler">).specs.height_mm;
  const max = card ? c.specs.max_gpu_length_mm : (part as Part<"cooler">).specs.type === "aio" ? null : coolerLimit(c, mm);
  const base = { kind, part: shortName(part), case: shortName(c), mm, max };
  if (p.verdict === "no") {
    const length = p.issues.find((i) => i.severity === "error" && (i.code === "CASE-GPU-LEN" || i.code === "COOL-HEIGHT"));
    if (length) return { ...base, code: "l" };
    return { ...base, code: "n", note: r!.code === "AIO-FIT" ? r!.message : `But ${r!.title.replace(/^Graphics card is/, "it's")}. ${r!.message}`.replace(/case\. Card/, "case: card") };
  }
  const place = p.issues.find((i) => i.code === "AIO-POSITION");
  if (p.verdict === "check") return { ...base, code: "t", ...((r!.code === "CASE-GPU-LEN" || r!.code === "COOL-HEIGHT") && (card || (mm ?? 0) <= (c.specs.max_cooler_height_mm ?? 0)) ? {} : { note: `${r!.title}. ${r!.message}` }) };
  if (p.verdict === "unknown" || (!place && (mm === null || max === null))) return { ...base, code: "u" };
  return { ...base, code: "y", ...(place ? { note: `${place.title}.` } : {}) };
}

function toolData(kind: FitKind, parts: (Part<"gpu"> | Part<"cooler">)[]): FitData {
  const notes: string[] = [], at: Record<string, number> = {};
  const codes = parts.map((p, i) => CASES.map((c, j) => {
    const x = fitOf(p, c);
    if (x.note) { let k = notes.indexOf(x.note); if (k < 0) k = notes.push(x.note) - 1; at[`${i}.${j}`] = k; }
    return x.code;
  }).join(""));
  return { kind, codes, notes, at };
}
const opt = (p: Part, mm: number | null, sel: boolean, unit = "") => `<option value="${p.id}"${mm === null ? "" : ` data-mm="${mm}"`}${sel ? " selected" : ""}>${esc(shortName(p))}${unit}</option>`;
function tool(kind: FitKind, parts: (Part<"gpu"> | Part<"cooler">)[], groups: [string, number[]][], first: [Part, Case]): string {
  const now = fitOf(first[0] as Part<"gpu">, first[1]), [head, text] = fitWords(now), name = kind === "card" ? "card" : "cooler";
  const mm = (p: Part) => (kind === "card" ? (p as Part<"gpu">).specs.length_mm : (p as Part<"cooler">).specs.height_mm);
  const max = (c: Case) => (kind === "card" ? c.specs.max_gpu_length_mm : c.specs.max_cooler_height_mm);
  return `<form class="tool" data-tool="fit" aria-label="Check a pair">
      <label>${kind === "card" ? "Graphics card" : "CPU cooler"}<select name="${name}">${groups.map(([g, idx]) => `<optgroup label="${esc(g)}">${idx.map((i) => opt(parts[i], mm(parts[i]), parts[i].id === first[0].id).replace("<option ", `<option data-i="${i}" `)).join("")}</optgroup>`).join("")}</select></label>
      <label>Case<select name="case">${CASES.map((c, j) => opt(c, max(c), c.id === first[1].id).replace("<option ", `<option data-i="${j}" `)).join("")}</select></label>
      <div class="tool-said" role="status"><b class="v-${{ y: "yes", t: "check", l: "no", n: "no", u: "unknown" }[now.code]}">${esc(head)}</b><p>${esc(text)}</p></div>
      <script type="application/json">${JSON.stringify(toolData(kind, parts)).replace(/</g, "\\u003c")}</script>
    </form>
    <noscript><style>.tool select{pointer-events:none;appearance:none}</style><p class="note">Choosing a pair needs JavaScript. The lists below have every answer too.</p></noscript>`;
}
const drawing = (p: FitPair) => `<figure class="draw" data-draw><svg viewBox="0 0 380 ${fitHeight(p.kind)}" class="dw" role="img" aria-label="Drawing of the pair, to scale">${fitDrawing(p)}</svg><figcaption>Drawn to scale. ${p.kind === "card" ? "The dark line on the left is the back of the case." : "Seen from above: the motherboard is on the left, the side panel on the right."}</figcaption></figure>`;
const names = (l: Part[], why: (p: Part) => string = () => "") => l.map((p) => `${partLink(p, shortName(p))}${why(p) ? ` (${esc(why(p))})` : ""}`).join(", ");
const why = (p: FitPair) => (p.code === "l" ? `${num(p.mm! - p.max!)} mm over` : p.code === "n" ? (/too thick/.test(p.note ?? "") ? "too thick" : /too tall/.test(p.note ?? "") ? "too tall" : "no place") : "");

/** The numbers the page states, so a test can hold the text against them. */
export function cardFacts() {
  const cards = SOLD("gpu").filter((g) => g.specs.length_mm !== null);
  const bad = CASES.map((c) => ({ c, no: cards.filter((g) => "ln".includes(fitOf(g, c).code)) })).filter((x) => x.no.length).sort((a, b) => b.no.length - a.no.length || a.c.specs.max_gpu_length_mm! - b.c.specs.max_gpu_length_mm!);
  const lens = cards.map((g) => g.specs.length_mm!).sort((a, b) => a - b), limits = CASES.map((c) => c.specs.max_gpu_length_mm).filter((v): v is number => v !== null).sort((a, b) => a - b);
  return { cards, bad, pairs: cards.length * CASES.length, no: bad.reduce((a, x) => a + x.no.length, 0), shortest: lens[0], longest: lens.at(-1)!, lowest: limits[0], highest: limits.at(-1)!, everywhere: limits[0] };
}
export function cardFitPage(): string {
  const F = cardFacts(), start = getPreset("1440p")!.build, card = cat.get(start.gpu!) as Part<"gpu">, box = cat.get(start.case!) as Case;
  const chips = [...new Set(F.cards.map(chipOf))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const groups = chips.map((n) => [n, F.cards.map((g, i) => (chipOf(g) === n ? i : -1)).filter((i) => i >= 0)] as [string, number[]]);
  const clear = CASES.filter((c) => !F.bad.some((x) => x.c === c)), free = F.cards.filter((g) => !F.bad.some((x) => x.no.includes(g)));
  const stuck = F.cards.filter((g) => !free.includes(g)).sort((a, b) => b.specs.length_mm! - a.specs.length_mm!);
  const short = stuck.filter((g) => g.specs.length_mm! <= F.lowest);
  const rad = Math.min(...SOLD("cooler").map((c) => c.specs.radiator_thickness_mm).filter((v): v is number => !!v));
  return article({
    ...shareArt("case"), path: CARD_FIT_PATH, title: "Will my graphics card fit in my case? Check any pair", h1: "Will this graphics card fit my case?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: `Pick your graphics card and your case and see it drawn to scale. ${F.cards.length} cards and ${CASES.length} cases, from the makers' own sizes: only ${F.bad.length} cases turn some cards away.`,
    lead: `Nearly always, yes: of our ${CASES.length} cases, ${clear.length} take every card we list. Only ${F.bad.length}, most of them small, turn some cards away.`,
    top: tool("card", F.cards, groups, [card, box]), side: drawing(fitOf(card, box)),
    body: `<h2>The cases that turn cards away</h2>
    <p>Compare one number with one number: the card's length with the longest card the case takes. Every card up to ${num(F.lowest)} mm fits every case here by length.</p>
    <table class="mini wide"><thead><tr><th>Case</th><th>Takes cards up to</th><th>Cards that fit</th><th>Cards that don't</th></tr></thead><tbody>${F.bad.map(({ c, no }) => `<tr><th>${partLink(c, shortName(c))}</th><td>${num(c.specs.max_gpu_length_mm!)} mm</td><td class="part">${F.cards.length - no.length}&nbsp;of&nbsp;${F.cards.length}</td><td class="full"><details class="more tight"><summary>${count(no.length, "card")}: ${esc(or([...new Set(no.map(chipOf))], "and"))}</summary>${names(no, (g) => why(fitOf(g as Part<"gpu">, c)))}</details></td></tr>`).join("")}</tbody></table>
    <details class="more"><summary>The ${clear.length} cases that take every card</summary><ul class="cols">${clear.map((c) => `<li>${partLink(c, shortName(c))}${c.specs.max_gpu_length_mm ? `: ${num(c.specs.max_gpu_length_mm)} mm` : ""}</li>`).join("")}</ul></details>
    <h2>Cards to check first</h2>
    <p>${count(free.length, "card")} of ${F.cards.length} fit everywhere. The other ${stuck.length} are refused by at least one case.${short.length ? ` For ${count(short.length, "card")} that isn't because of the length: they are too thick or too tall for the ${esc(or([...new Set(short.flatMap((g) => F.bad.filter((x) => x.no.includes(g)).map((x) => shortName(x.c))))], "and"))}.` : ""}</p>
    <details class="more"><summary>${stuck.length} cards, the longest first</summary><ul class="cols">${stuck.map((g) => `<li>${partLink(g, shortName(g))}: ${num(g.specs.length_mm!)} mm</li>`).join("")}</ul></details>
    <h2>Three things the number doesn't tell you</h2>
    <ul>
      <li><b>A radiator at the front takes room away.</b> A liquid cooler's radiator and its fans are at least ${rad + RAD_FAN_MM} mm thick together, and the card loses that much.</li>
      <li><b>Thickness counts too.</b> Big cards are three slots thick or more. Very small cases have a limit there as well; our checker knows it for the ones that publish it.</li>
      <li><b>Leave room for the power cable.</b> It plugs into the long edge of most cards and mustn't be bent hard against the side panel.</li>
    </ul>`,
    next: [["Which power supply for which card?", "/guides/which-power-supply-for-my-graphics-card/"], ["PC case sizes", "/guides/pc-case-sizes/"], ["All graphics cards", "/parts/graphics-cards/"], ["All cases", "/parts/cases/"]],
  });
}

export function coolerFacts() {
  const all = SOLD("cooler"), air = all.filter((c) => c.specs.type === "air" && c.specs.height_mm !== null), aio = all.filter((c) => c.specs.type === "aio");
  const no = (k: Part<"cooler">) => CASES.filter((c) => "ln".includes(fitOf(k, c).code));
  const rows = air.map((k) => ({ k, no: no(k) })).sort((a, b) => b.k.specs.height_mm! - a.k.specs.height_mm!);
  const sizes = [...new Set(aio.map((k) => k.specs.radiator_mm!))].sort((a, b) => a - b).map((mm) => ({ mm, no: no(aio.find((k) => k.specs.radiator_mm === mm)!), models: aio.filter((k) => k.specs.radiator_mm === mm) }));
  return { air, aio, rows, sizes, pairs: air.length * CASES.length, failed: rows.reduce((a, r) => a + r.no.length, 0) };
}
export function coolerFitPage(): string {
  const F = coolerFacts(), parts = [...F.air, ...F.aio, ...SOLD("cooler").filter((c) => c.specs.type === "air" && c.specs.height_mm === null)];
  const start = getPreset("1440p")!.build, first = cat.get(start.cooler!) as Part<"cooler">, box = cat.get(start.case!) as Case;
  const idx = (f: (c: Part<"cooler">) => boolean) => parts.map((p, i) => (f(p) ? i : -1)).filter((i) => i >= 0);
  const groups: [string, number[]][] = [["Air coolers", idx((c) => c.specs.type === "air")], ["Liquid coolers", idx((c) => c.specs.type === "aio")]];
  const low = CASES.filter((c) => c.specs.max_cooler_height_mm !== null).sort((a, b) => a.specs.max_cooler_height_mm! - b.specs.max_cooler_height_mm!);
  const tall = F.rows[0], towers = F.rows.filter((r) => !r.k.specs.low_profile), usual = towers.filter((r) => r.k.specs.height_mm! < 160), worst = Math.max(...usual.map((r) => r.no.length));
  const boxed = SOLD("cpu").filter((c) => c.specs.cooler_included), bare = SOLD("cpu").filter((c) => c.specs.cooler_included === false);
  const byCooler = [...new Set(boxed.map((c) => c.specs.cooler_name ?? "A basic cooler"))].map((n) => ({ n, l: boxed.filter((c) => (c.specs.cooler_name ?? "A basic cooler") === n) }));
  return article({
    ...shareArt("cooler"), path: COOLER_FIT_PATH, title: "Will my CPU cooler fit in my case? Check any pair", h1: "Will this CPU cooler fit my case?", nav: "guides", crumbs: [["Guides", "/guides/"]], updated: "2026-12-29", main: "wide",
    description: `Pick your CPU cooler and your case and see it drawn to scale. ${F.air.length + F.aio.length} coolers and ${CASES.length} cases, from the makers' own sizes, and which CPUs come with a cooler.`,
    lead: `Compare the cooler's height with the tallest cooler your case takes. A normal tower (up to 159 mm) fits all but ${worst} of our ${CASES.length} cases; the biggest ones, ${num(tall.k.specs.height_mm!)} mm tall, miss out on ${tall.no.length}.`.replace("up to 159", `up to ${num(Math.max(...usual.map((r) => r.k.specs.height_mm!)))}`),
    top: tool("cooler", parts, groups, [first, box]), side: drawing(fitOf(first, box)),
    body: `<h2>Every air cooler, the tallest first</h2>
    <table class="mini wide"><thead><tr><th>Cooler</th><th>Height</th><th>Cases it fits</th><th>Too tall for</th></tr></thead><tbody>${F.rows.map(({ k, no }) => `<tr><th>${partLink(k, shortName(k))}</th><td>${num(k.specs.height_mm!)} mm</td><td class="${no.length ? "part" : "good"}">${CASES.length - no.length} of ${CASES.length}</td><td>${no.length ? `<details class="more tight"><summary>${count(no.length, "case")}</summary>${names(no, (c) => `${num((c as Case).specs.max_cooler_height_mm!)} mm`)}</details>` : "None"}</td></tr>`).join("")}</tbody></table>
    <h2>Cases with a low limit</h2>
    <p>These take the shortest coolers. In the first few you need a flat one, made for small PCs.</p>
    <ul class="cols">${low.slice(0, 12).map((c) => `<li>${partLink(c, shortName(c))}: ${num(c.specs.max_cooler_height_mm!)} mm</li>`).join("")}</ul>
    <h2>Liquid coolers need a place for the radiator</h2>
    <p>Height doesn't matter for these. The case needs holes for a radiator of that size, usually at the top or at the front.</p>
    <table class="mini"><thead><tr><th>Radiator</th><th>Cases with a place for it</th><th>Coolers in our list</th></tr></thead><tbody>${F.sizes.map((s) => `<tr><th>${s.mm}&nbsp;mm</th><td class="part">${CASES.length - s.no.length}&nbsp;of&nbsp;${CASES.length}</td><td>${names(s.models)}</td></tr>`).join("")}</tbody></table>
    <h2 id="in-the-box">Which CPUs come with a cooler?</h2>
    <p>${boxed.length} of the ${boxed.length + bare.length} processors in our list have one in the box. It's enough for normal use, and small enough for most cases. The other ${bare.length} need a cooler of their own.</p>
    <ul>${byCooler.map((x) => `<li><b>${esc(x.n)}</b>: ${names(x.l)}</li>`).join("")}</ul>
    <details class="more"><summary>The ${bare.length} without a cooler</summary><p>${names(bare)}</p></details>
    <h2>If it's too tall</h2>
    <ul>
      <li>Pick a shorter tower. Between 150 and 160 mm there are many good ones.</li>
      <li>Tall memory can push a cooler's fan up by a few millimetres. If it's already close, choose low sticks.</li>
      <li>A side panel that bulges or has to be forced is a sign to stop: it presses on the processor.</li>
    </ul>`,
    next: [["Air cooler or liquid cooler?", "/guides/air-cooler-vs-aio/"], ["How to apply thermal paste", "/guides/how-to-apply-thermal-paste/"], ["All CPU coolers", "/parts/cpu-coolers/"], ["All cases", "/parts/cases/"]],
  });
}
