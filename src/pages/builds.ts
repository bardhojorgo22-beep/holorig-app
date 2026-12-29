/**
 * /builds/: seven PCs, one live 3D view (the builder's own viewer). The page is complete without this script: every
 * build's name, price and parts are in the HTML (scripts/gen-pages.ts). This adds choosing, and the 3D once the page
 * is usable. Without 3D the picture of the chosen build stays.
 */
import "../styles/base.css";
import "../styles/builds.css";
import { buildPicture } from "../logic/pictures";
import type { Category } from "../logic/types";
import { start3d } from "../scene/lite";
import type { MoodId } from "../scene/moods";
import type { View3D } from "../scene/view3d";
import { checkGl } from "../scene/gl";
import { installMenu, startWhenIdle } from "../ui/dom";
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
let show3d: (() => void) | null = null;
let view: View3D | null = null;
let part: Category | null = null;
/** What the 3D is explaining right now, in words (the size, the airflow). */
const say = document.createElement("p");
say.id = "show-say";
say.hidden = true;
say.setAttribute("role", "status");

function choose(id: string, o: { focus?: boolean; quiet?: boolean } = {}): void {
  const t = tabs[ids.indexOf(id)];
  for (const x of tabs) { x.setAttribute("aria-selected", String(x === t)); x.tabIndex = x === t ? 0 : -1; }
  // the row scrolls sideways on phones; never scroll the page itself
  const row = t.parentElement!;
  row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: o.quiet || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (o.focus) t.focus({ preventScroll: true });
  if (id === chosen) return;
  light(null);
  turnPage(panel(chosen), panel(id), !!o.quiet);
  chosen = id;
  if (!o.quiet) history.replaceState(null, "", `#${id}`); // the back button from the builder returns to this PC
  void swapPicture(id);
  show3d?.();
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** The words and pictures of one build blend into the next in this time (ms). */
const BLEND = 500;

/** The words: the old ones fade out, then the new ones in, while the box eases to its new height. */
let turned = -1e9;
function turnPage(from: HTMLElement, to: HTMLElement, cut: boolean): void {
  const box = from.parentElement!, h0 = box.getBoundingClientRect().height;
  // fast tapping: whatever was still on its way stops here, and the box goes on from the height it has now
  const strength = Number(getComputedStyle(from).opacity), quick = performance.now() - turned < BLEND * 1.5;
  turned = performance.now();
  for (const a of box.getAnimations({ subtree: true })) a.cancel();
  for (const p of box.querySelectorAll<HTMLElement>(".out")) p.classList.remove("out");
  from.hidden = true;
  to.hidden = false;
  box.scrollTop = 0;
  if (cut) return;
  const h1 = box.getBoundingClientRect().height;
  if (!calm.matches && Math.abs(h1 - h0) > 1) box.animate([{ height: `${h0}px`, overflow: "hidden" }, { height: `${h1}px`, overflow: "hidden" }], { duration: BLEND, easing: "ease-in-out" });
  if (quick || strength < 0.95) { // tapped again before the words were back, or just after: go on from here, or they'd blink with every tap
    to.animate([{ opacity: Math.max(0.35, strength) }, { opacity: 1 }], { duration: BLEND * 0.64, easing: "ease-out" });
    return;
  }
  from.classList.add("out"); // still drawn, over the new one, but no longer there for the keyboard or a screen reader
  from.animate([{ opacity: strength }, { opacity: 0 }], { duration: BLEND * 0.36, easing: "ease-out", fill: "forwards" }).finished.then((a) => { from.classList.remove("out"); a.cancel(); }, () => {});
  to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: BLEND * 0.64, delay: BLEND * 0.3, easing: "ease-out", fill: "backwards" });
}

/** The still picture (before the 3D is there, or instead of it): load the next one first, then blend. */
async function swapPicture(id: string): Promise<void> {
  const next = new Image();
  next.src = buildPicture(id);
  pic.alt = panel(id).dataset.alt!;
  await next.decode().catch(() => {});
  if (id !== chosen) return; // another one was tapped meanwhile
  if (!stage.classList.contains("live")) {
    const old = pic.cloneNode() as HTMLImageElement;
    old.removeAttribute("id");
    old.alt = "";
    pic.after(old);
    void old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BLEND, easing: "ease-in-out", fill: "forwards" }).finished.then(() => old.remove());
  }
  pic.src = next.src;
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
  say.classList.toggle("aside", !!name); // one thing at a time under the PC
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
  const gl = await checkGl();
  if (!gl.ok) return picture("This browser has 3D turned off, so this is a picture.");
  stage.classList.add("loading");
  start3d(import.meta.env.BASE_URL); // starts with the 3D code, not after it
  const [{ View3D }, { AIRFLOW_NOTE }, { Assembly }, { moodOf }, { catalog, resolve }, { getPreset }, { evaluate }] = await Promise.all([import("../scene/view3d"), import("../scene/measure"), import("./assemble"), import("../scene/moods"), import("../logic/catalog"), import("../logic/presets"), import("../logic/compat")]);
  const cat = catalog(), build = (id: string) => getPreset(id)!.build;
  const soft = gl.soft && !params.has("low"); // no graphics chip: a still picture that costs little
  const v = new View3D({ host, low: params.get("low") === "1" || soft, soft, base: import.meta.env.BASE_URL, pinQuality: params.get("q") === "high", onPick: (c) => light(c === part ? null : c) });
  const dress = (id: string, cut = true) => {
    v.setRadiatorMount(evaluate(build(id), cat).radiator?.mount ?? null);
    v.setMood(LIGHT[id], cut);
    v.setCaseColor(panel(id).dataset.case === "black" ? "black" : "white");
  };
  v.stage.camera.zoom = 1.12; // no list of tools around it here, so the PC can fill more of the picture
  v.stage.controls.enableZoom = false; // the wheel and two fingers scroll the page
  let shown = chosen;
  dress(shown);
  await v.load(resolve(build(shown), cat));
  view = v;
  stage.dataset.shows = shown;

  /** The viewer drops a PC's shaders with its parts. The next PC needs the same ones, so hold on to each: building them again is what takes time. (Not the hand-written ones: three.js never finds those again.) */
  const held = new Set<object>();
  const holdShaders = () => { for (const p of v.stage.renderer.info.programs ?? []) if ((p as unknown as { type: string }).type !== "ShaderMaterial" && !held.has(p)) { held.add(p); p.usedTimes++; } };
  holdShaders();

  const show = new Assembly(v);
  /** For people who asked for less motion (or without a graphics chip): the last picture fades into the next PC, nothing flies. */
  const blend = async (id: string): Promise<void> => {
    const ghost = $<HTMLCanvasElement>("#show-ghost"), pen = ghost.getContext("2d", { alpha: false })!, gl = v.stage.renderer.domElement;
    v.stage.render(); // the drawing can only be read in the same moment it was made
    ghost.width = gl.width;
    ghost.height = gl.height;
    pen.drawImage(gl, 0, 0);
    ghost.hidden = false;
    dress(id);
    v.rig.sync(resolve(build(id), cat), false);
    v.stage.render();
    v.hold = true;
    for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); // the new PC is drawn before the old one starts to fade
    const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BLEND, easing: "ease-in-out", fill: "forwards" });
    await fade.finished;
    v.hold = false;
    ghost.hidden = true;
    fade.cancel();
  };
  const explain = () => {
    const size = v.sizeShown ? v.size : null;
    const lines = [size && `${size.text}, next to a 33 cl drinks can.`, v.airflowShown && AIRFLOW_NOTE].filter((x): x is string => !!x);
    say.replaceChildren(...lines.map((t) => { const s = document.createElement("span"); s.textContent = t; return s; }));
    say.hidden = !lines.length;
  };
  let busy = false;
  const swap = async () => {
    if (busy) return show.hurry(); // the one that is running ends quickly; then comes the last one tapped, the ones in between are skipped
    busy = true;
    try {
      while (chosen !== shown) {
        const id = (shown = chosen);
        const over = v.reducedMotion ? blend(id) : show.begin(moodOf(LIGHT[id]).leds[0], () => { dress(id, false); v.rig.sync(resolve(build(id), cat), false); });
        holdShaders();
        await over;
        stage.dataset.shows = id;
        explain();
      }
    } finally { busy = false; }
  };
  show3d = () => void swap();
  if (chosen !== shown) show3d(); // someone chose another one while this was loading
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
  const toggle = (id: string, text: string, press: (on: boolean) => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.id = id;
    b.textContent = text;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); light(null); press(on); explain(); });
    explode.parentElement!.insertBefore(b, $("#show-hint"));
  };
  toggle("show-size", "How big?", (on) => void v.showSize(on));
  toggle("show-air", "Airflow", (on) => v.showAirflow(on));
  // beside the PC there is room for the words; on phones they go under the picture, not over it
  const wide = matchMedia("(min-width: 900px)"), place = () => (wide.matches ? explode.parentElement!.prepend(say) : stage.after(say));
  place();
  wide.addEventListener("change", place);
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
