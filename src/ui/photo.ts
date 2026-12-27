/** Photo mode's button and panel (the picture itself is scene/photo.ts). */
import type { View3D } from "../scene/view3d";
import { icon } from "./icons";
import { el, toast } from "./dom";

let panel: HTMLElement | null = null;
let shooting = false;
export const photoOpen = (): boolean => shooting;

/** Photo mode needs WebGPU on a real graphics chip. Browsers without it never see the button. */
export async function canTakePhotos(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(o?: object): Promise<{ info?: { isFallbackAdapter?: boolean } } | null> } }).gpu;
    const a = await gpu?.requestAdapter({ powerPreference: "high-performance" });
    return !!a && !a.info?.isFallbackAdapter;
  } catch { return false; }
}

export async function takePhoto(view: View3D, from: HTMLElement): Promise<void> {
  if (shooting) return;
  shooting = true;
  const stage = document.querySelector<HTMLElement>(".stage")!;
  stage.classList.add("shooting");
  if (matchMedia("(max-width: 860px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
  const box = (panel = el("div", "photo-panel"));
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Photo of your build");
  box.innerHTML = `<div class="ph-txt"><b aria-live="polite">Setting up the studio…</b><span>Real light, worked out on your own graphics chip. Nothing is uploaded.</span></div>
    <div class="ph-bar" role="progressbar" aria-label="Photo progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    <div class="ph-btns"><button class="btn primary small" type="button" data-a="save" hidden>${icon("save")} Save picture</button><button class="btn small" type="button" data-a="close">Cancel</button></div>`;
  stage.appendChild(box);
  const title = box.querySelector("b")!, bar = box.querySelector<HTMLElement>(".ph-bar")!;
  const save = box.querySelector<HTMLButtonElement>("[data-a=save]")!, close = box.querySelector<HTMLButtonElement>("[data-a=close]")!;
  close.addEventListener("click", () => view.closePhoto());
  close.focus({ preventScroll: true });

  const say = (t: string) => { if (title.textContent !== t) title.textContent = t; };
  const photo = await view.openPhoto({
    onProgress: (s, f) => {
      const p = Math.round(f * 100);
      bar.querySelector("i")!.style.width = `${p}%`;
      bar.setAttribute("aria-valuenow", String(p));
      if (s === "rendering") say(f < 0.5 ? "Taking the photo…" : "Nearly there…");
      if (s !== "done") return;
      say("Your photo is ready");
      box.classList.add("ready");
      close.textContent = "Close";
      save.hidden = false;
      if (document.activeElement === close) save.focus({ preventScroll: true });
    },
    onClosed: (failed) => {
      const had = box.contains(document.activeElement);
      box.remove();
      panel = null;
      shooting = false;
      stage.classList.remove("shooting");
      if (had) from.focus({ preventScroll: true });
      if (failed) toast("The photo didn't work on this device. The 3D view still does.");
    },
  });
  save.addEventListener("click", async () => {
    const blob = await photo?.png();
    if (!blob) return toast("The picture couldn't be saved");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my-pc-build.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  });
}
