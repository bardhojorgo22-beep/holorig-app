/**
 * /builds/: seven PCs, one live 3D view (the builder's own viewer). The page is complete without this script: every
 * build's name, price and parts are in the HTML (scripts/gen-pages.ts). This adds choosing, and the 3D once the page
 * is usable. Without 3D the picture of the chosen build stays.
 */
import "../styles/base.css";
import "../styles/builds.css";
import { buildPicture } from "../logic/pictures";
import type { Category } from "../logic/types";
import { litePack, wantsLite } from "../scene/lite";
import type { MoodId } from "../scene/moods";
import type { View3D } from "../scene/view3d";
import { installMenu, softwareGl, startWhenIdle, webglAvailable } from "../ui/dom";
import { icon } from "../ui/icons";

installMenu();

/** Each PC gets its own light, so the next one never looks like the last. In the order of the row (cheapest first). */
const LIGHT: Record<string, MoodId> = { budget: "aurora", "sff-value": "ember", "1080p": "dusk", sff: "aurora", "1440p": "dusk", "4k": "ember", workstation: "aurora" };

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const stage = $("#show-stage"), host = $("#show-canvas"), pic = $<HTMLImageElement>("#show-pic"), note = $("#show-note"), spot = $("#show-spot"), explode = $<HTMLButtonElement>("#show-explode");
const tabs = [...document.querySelectorAll<HTMLButtonElement>("#show-pick [role=tab]")];
const ids = tabs.map((t) => t.dataset.build!);
const panel = (id: string) => $(`#build-${id}`);
const params = new URLSearchParams(location.search);

let chosen = tabs.find((t) => t.getAttribute("aria-selected") === "true")!.dataset.build!;
/** Puts the chosen build in the 3D view; set once that has loaded. */
let show3d: ((id: string) => void) | null = null;
let view: View3D | null = null;
let part: Category | null = null;

function choose(id: string, o: { focus?: boolean; quiet?: boolean } = {}): void {
  const t = tabs[ids.indexOf(id)];
  for (const x of tabs) { x.setAttribute("aria-selected", String(x === t)); x.tabIndex = x === t ? 0 : -1; }
  // the row scrolls sideways on phones; never scroll the page itself
  const row = t.parentElement!;
  row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: o.quiet || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (o.focus) t.focus({ preventScroll: true });
  if (id === chosen) return;
  panel(chosen).hidden = true;
  panel(id).hidden = false;
  chosen = id;
  if (!o.quiet) history.replaceState(null, "", `#${id}`); // the back button from the builder returns to this PC
  pic.src = buildPicture(id);
  pic.alt = panel(id).dataset.alt!;
  light(null);
  show3d?.(id);
}

/** Light one part up in the PC and in the list, with its name on the picture. */
function light(c: Category | null): void {
  part = c;
  let name = "";
  for (const b of panel(chosen).querySelectorAll<HTMLButtonElement>(".pt")) {
    const on = b.dataset.cat === c;
    b.setAttribute("aria-pressed", String(on));
    if (on && !name) name = b.lastChild!.textContent!;
  }
  if (c && !name) c = part = null; // a part this build doesn't list, such as the case's own fans
  spot.textContent = name;
  spot.hidden = !name;
  stage.parentElement!.classList.toggle("near", !!name); // the PC comes closer, so the words over it step aside
  view?.select(c);
  view?.focus(c);
}

for (const t of tabs) t.addEventListener("click", () => choose(t.dataset.build!));
$("#show-pick").addEventListener("keydown", (e) => {
  const at = ids.indexOf(chosen), n = ids.length;
  const to = { ArrowRight: (at + 1) % n, ArrowLeft: (at + n - 1) % n, Home: 0, End: n - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  choose(ids[to], { focus: true });
});
$("#show-panels").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".pt");
  if (!b) return;
  light(part === b.dataset.cat ? null : (b.dataset.cat as Category));
  // phones: the list is under the PC, so go up to see the part
  if (part && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ behavior: "smooth", block: "start" });
});
const fromHash = () => { const id = location.hash.slice(1); if (ids.includes(id)) choose(id, { quiet: true }); };
choose(chosen, { quiet: true }); // brings its place in the row into view
fromHash();
addEventListener("hashchange", fromHash);

/** On wide screens the words and the details lie over the picture: centre the PC in the space between them. */
function centre(): void {
  if (!view) return;
  const s = stage.getBoundingClientRect(), p = $("#show-panels").getBoundingClientRect(), w = $("#show-words").getBoundingClientRect();
  const over = (r: DOMRect) => r.top < s.bottom - 40 && r.bottom > s.top + 40;
  const right = over(p) ? p.left : s.right, left = over(w) ? w.right : s.left;
  view.setViewOffset((s.right - right - (left - s.left)) / 2 / s.width);
}

function picture(why: string): void {
  stage.classList.remove("live", "loading");
  note.textContent = why;
  note.hidden = false;
}

async function boot3d(): Promise<void> {
  if (!webglAvailable()) return picture("This browser has 3D turned off, so this is a picture.");
  stage.classList.add("loading");
  if (wantsLite()) void litePack(import.meta.env.BASE_URL); // starts with the 3D code, not after it
  const [{ View3D }, { catalog, resolve }, { getPreset }, { evaluate }] = await Promise.all([import("../scene/view3d"), import("../logic/catalog"), import("../logic/presets"), import("../logic/compat")]);
  const cat = catalog(), build = (id: string) => getPreset(id)!.build;
  const soft = softwareGl && !params.has("low"); // no graphics chip: a still picture that costs little
  const v = new View3D({ host, low: params.get("low") === "1" || soft, soft, base: import.meta.env.BASE_URL, pinQuality: params.get("q") === "high", onPick: (c) => light(c === part ? null : c) });
  const dress = (id: string, first = false) => {
    v.setRadiatorMount(evaluate(build(id), cat).radiator?.mount ?? null);
    v.setMood(LIGHT[id], first);
    v.setCaseColor(panel(id).dataset.case === "black" ? "black" : "white");
  };
  v.stage.camera.zoom = 1.12; // no list of tools around it here, so the PC can fill more of the picture
  v.stage.controls.enableZoom = false; // the wheel and two fingers scroll the page
  let shown = chosen;
  dress(shown, true);
  await v.load(resolve(build(shown), cat));
  view = v;
  show3d = (id) => { shown = id; dress(id); v.sync(resolve(build(id), cat)); };
  if (chosen !== shown) show3d(chosen); // someone chose another one while this was loading
  centre();
  new ResizeObserver(centre).observe(stage);
  explode.innerHTML = `${icon("explode")} Explode`;
  explode.hidden = false;
  explode.addEventListener("click", () => {
    light(null);
    const on = v.toggleExplode();
    explode.innerHTML = `${icon(on ? "assemble" : "explode")} ${on ? "Put together" : "Explode"}`;
    explode.setAttribute("aria-pressed", String(on));
  });
  for (const b of document.querySelectorAll<HTMLButtonElement>(".pt")) b.disabled = false;
  stage.classList.replace("loading", "live");
  pic.setAttribute("aria-hidden", "true");
  const hint = $("#show-hint");
  hint.hidden = false;
  host.addEventListener("pointerdown", () => (hint.hidden = true), { once: true });
  (window as unknown as Record<string, unknown>).holorig = { view: v };
}
startWhenIdle(() => {
  boot3d().catch((e) => {
    console.warn("3D view:", e);
    host.replaceChildren();
    picture("The 3D view couldn't load, so this is a picture.");
  }).finally(() => (document.body.dataset.ready = "1"));
});
