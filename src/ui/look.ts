/**
 * How the PC is shown: the light, the case colour, RGB, sound, light or full graphics. On a wide screen these sit around
 * the 3D view. On phones and low windows they'd cover the PC, so they move into one "Look" sheet, and the PC stays in
 * sight above it while you try things.
 */
import { AIRFLOW_NOTE } from "../scene/measure";
import { MOODS, moodOf, type MoodId } from "../scene/moods";
import { esc, isMuted, setMuted, sfx, toast } from "./dom";
import { icon } from "./icons";
import { closeLayer, openLayer } from "./layers";
import { S, store, stored } from "./state";

export type Rgb = "off" | "subtle" | "full";
const RGB: Rgb[] = ["off", "subtle", "full"];
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;

const saved = stored("holorig.rgb");
export const look = {
  mood: moodOf(stored("holorig.mood")).id as MoodId,
  caseColor: (stored("holorig.case") === "black" ? "black" : "white") as "white" | "black",
  rgb: (saved === "off" || saved === "full" ? saved : "subtle") as Rgb,
};

/** Arrow keys move inside a radio group, as in every other one. */
function radios<T extends string>(group: HTMLElement, key: string, ids: T[], now: () => T, set: (v: T) => void): () => void {
  const buttons = () => [...group.querySelectorAll<HTMLButtonElement>(`[data-${key}]`)];
  const show = () => buttons().forEach((b) => { const on = b.dataset[key] === now(); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
  const pick = (v: T) => { set(v); show(); };
  group.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>(`[data-${key}]`); if (b) pick(b.dataset[key] as T); });
  group.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    pick(ids[(ids.indexOf(now()) + step + ids.length) % ids.length]);
    buttons().find((b) => b.dataset[key] === now())!.focus();
  });
  show();
  return show;
}

export function installLook(): void {
  const moods = $("#moods");
  moods.innerHTML = MOODS.map((m) => `<button type="button" role="radio" data-mood="${m.id}" aria-label="${m.name}" title="${m.name} light"><i style="--a:#${m.lamp[0].toString(16).padStart(6, "0")};--b:#${m.wall[0].toString(16).padStart(6, "0")}"></i></button>`).join("");
  radios(moods, "mood", MOODS.map((m) => m.id), () => look.mood, (id) => { look.mood = id; store("holorig.mood", id); S.view?.setMood(id); });
  radios($("#rgb-mode"), "rgb", RGB, () => look.rgb, (v) => { look.rgb = v; store("holorig.rgb", v); S.view?.setRgb(v); });
  const caseBtn = $("#case-color");
  const showCase = () => { caseBtn.dataset.color = look.caseColor; caseBtn.querySelector("span")!.textContent = look.caseColor === "white" ? "White case" : "Black case"; };
  showCase();
  caseBtn.addEventListener("click", () => { look.caseColor = look.caseColor === "white" ? "black" : "white"; store("holorig.case", look.caseColor); showCase(); S.view?.setCaseColor(look.caseColor); });
  const snd = $<HTMLButtonElement>("#sound");
  const paint = () => { snd.innerHTML = `${icon(isMuted() ? "mute" : "sound")}<span>${isMuted() ? "Sound off" : "Sound on"}</span>`; snd.setAttribute("aria-label", isMuted() ? "Turn sound on" : "Turn sound off"); };
  paint();
  snd.addEventListener("click", () => { setMuted(!isMuted()); paint(); sfx("UITap"); });
  $("#show-size").addEventListener("click", () => {
    const v = S.view, on = !v?.sizeShown;
    if (!v) { toast("The 3D view is still loading"); return; }
    if (!v.showSize(on) && on) toast("The maker of this case doesn't give its size");
    explainExtras();
  });
  $("#show-air").addEventListener("click", () => {
    if (!S.view) { toast("The 3D view is still loading"); return; }
    S.view.showAirflow(!S.view.airflowShown);
    explainExtras();
  });
  installSheet();
}

/** What the drinks can and the streaks of air show, in words. Said again when another case changes the size. */
export function explainExtras(): void {
  const v = S.view, size = v?.sizeShown ? v.size : null, say = $("#show-say");
  const html = [size && `${size.text}, next to a 33 cl drinks can.`, v?.airflowShown && AIRFLOW_NOTE].filter((x): x is string => !!x).map((t) => `<span>${esc(t)}</span>`).join(" ");
  if (say.innerHTML !== html) say.innerHTML = html;
  say.hidden = !html;
  $("#show-size").setAttribute("aria-pressed", String(!!size));
  $("#show-air").setAttribute("aria-pressed", String(!!v?.airflowShown));
}

/** Small stages: the same controls, moved into a sheet. The nodes move, so they keep their state and handlers. */
const SMALL = "(max-width: 860px), (max-height: 520px)";
function installSheet(): void {
  const open = $<HTMLButtonElement>("#look"), sheet = $("#look-sheet"), body = sheet.querySelector<HTMLElement>(".lk-body")!;
  const ids = ["#moods", "#case-color", "#rgb-mode", "#show-extras", "#show-say", "#sound", "#photo", "#reset-view", "#stage-foot"];
  const homes = ids.map((id) => { const e = $(id), mark = document.createComment(id); e.before(mark); return { e, mark }; });
  const close = () => {
    if (sheet.hidden) return;
    const inside = sheet.contains(document.activeElement);
    sheet.hidden = true;
    open.setAttribute("aria-expanded", "false");
    closeLayer("look");
    if (inside) open.focus({ preventScroll: true });
  };
  const place = () => {
    const small = matchMedia(SMALL).matches;
    open.hidden = !small;
    if (!small) close();
    for (const { e, mark } of homes) {
      if (!small) mark.after(e);
      else body.append(e);
    }
  };
  open.addEventListener("click", () => {
    if (!sheet.hidden) return close();
    sheet.hidden = false;
    open.setAttribute("aria-expanded", "true");
    openLayer("look", close);
    sheet.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  });
  sheet.querySelector(".close")!.addEventListener("click", close);
  document.addEventListener("pointerdown", (e) => { if (!sheet.hidden && !(e.target as Element).closest("#look-sheet, #look, .stage")) close(); });
  matchMedia(SMALL).addEventListener("change", place);
  place();
}
