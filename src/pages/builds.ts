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
let show3d: ((id: string, wasLit: boolean) => void) | null = null;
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
  // what is on screen now has to be kept before anything changes (the light on a part, the camera)
  const wasLit = part !== null;
  light(null, true);
  turnPage(panel(chosen), panel(id), !!o.quiet);
  chosen = id;
  if (!o.quiet) history.replaceState(null, "", `#${id}`); // the back button from the builder returns to this PC
  void swapPicture(id);
  show3d?.(id, wasLit);
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** One build blends into the next in this time (ms). */
const BLEND = 500;

/** The words: the old ones fade out, then the new ones in, while the box eases to its new height. */
function turnPage(from: HTMLElement, to: HTMLElement, cut: boolean): void {
  const box = from.parentElement!, h0 = box.getBoundingClientRect().height;
  // fast tapping: whatever was still on its way stops here, and the box goes on from the height it has now
  const strength = Number(getComputedStyle(from).opacity);
  for (const a of box.getAnimations({ subtree: true })) a.cancel();
  for (const p of box.querySelectorAll<HTMLElement>(".out")) p.classList.remove("out");
  from.hidden = true;
  to.hidden = false;
  box.scrollTop = 0;
  if (cut) return;
  const h1 = box.getBoundingClientRect().height;
  if (!calm.matches && Math.abs(h1 - h0) > 1) box.animate([{ height: `${h0}px`, overflow: "hidden" }, { height: `${h1}px`, overflow: "hidden" }], { duration: BLEND, easing: "ease-in-out" });
  if (strength < 0.95) { // tapped again before the words were back: go on from here, or they'd stay away until the tapping stops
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

/** Light one part up in the PC and in the list, with its name on the picture. `still`: leave the PC itself alone. */
function light(c: Category | null, still = false): void {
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
  if (still) return;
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
  const dress = (id: string) => {
    v.setRadiatorMount(evaluate(build(id), cat).radiator?.mount ?? null);
    v.setMood(LIGHT[id], true);
    v.setCaseColor(panel(id).dataset.case === "black" ? "black" : "white");
  };
  v.stage.camera.zoom = 1.12; // no list of tools around it here, so the PC can fill more of the picture
  v.stage.controls.enableZoom = false; // the wheel and two fingers scroll the page
  let shown = chosen;
  dress(shown);
  await v.load(resolve(build(shown), cat));
  view = v;
  stage.dataset.shows = shown;

  /**
   * The next PC is built and drawn out of sight, behind a copy of the last picture; then that copy fades away. Case,
   * parts and light blend as one, nothing is ever half there, and the camera stays where the visitor turned it.
   */
  const ghost = $<HTMLCanvasElement>("#show-ghost"), pen = ghost.getContext("2d", { alpha: false })!, gl = v.stage.renderer.domElement;
  let fade: Animation | null = null, lit = false, busy = false;
  const keepPicture = () => {
    v.stage.render(); // the drawing can only be read in the same moment it was made
    if (ghost.width !== gl.width || ghost.height !== gl.height) { ghost.width = gl.width; ghost.height = gl.height; }
    pen.drawImage(gl, 0, 0);
    ghost.hidden = false;
  };
  /** The viewer drops a PC's shaders with its parts. The next PC needs the same ones, so hold on to each: building them again is what takes time. (Not the hand-written ones: three.js never finds those again.) */
  const held = new Set<object>();
  const holdShaders = () => { for (const p of v.stage.renderer.info.programs ?? []) if ((p as unknown as { type: string }).type !== "ShaderMaterial" && !held.has(p)) { held.add(p); p.usedTimes++; } };
  holdShaders();
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const swap = async () => {
    if (busy) return; // the loop below picks up the last one tapped; the ones in between are skipped
    busy = true;
    try {
      while (chosen !== shown) {
        if (fade) { // tapped during a blend: that one ends quickly first, so the picture never jumps
          fade.updatePlaybackRate(4);
          await fade.finished;
        }
        keepPicture();
        shown = chosen;
        dress(shown);
        v.rig.sync(resolve(build(shown), cat), false);
        v.select(null);
        if (lit && !v.rig.isExploded()) { // it was close to one part: step back to the whole PC, from the same side
          const c = v.stage.controls, cam = v.stage.camera, side = cam.position.clone().sub(c.target).normalize();
          c.target.set(0, -0.5, 0);
          cam.position.copy(c.target).addScaledVector(side, v.stage.distanceFor(20));
          v.focus(null);
        }
        lit = false;
        v.stage.render(); // everything slow happens here, while the copy covers it
        holdShaders();
        await frame();
        const now = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BLEND, easing: "ease-in-out", fill: "forwards" });
        fade = now;
        const id = shown;
        void now.finished.then(() => { ghost.hidden = true; now.cancel(); fade = null; stage.dataset.shows = id; });
      }
    } finally { busy = false; }
  };
  // turning the PC during a blend: get the old picture, with its old angle, out of the way
  host.addEventListener("pointermove", (e) => { if (e.buttons) fade?.updatePlaybackRate(4); });
  show3d = (_id, wasLit) => { lit ||= wasLit; void swap(); };
  if (chosen !== shown) show3d(chosen, false); // someone chose another one while this was loading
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
