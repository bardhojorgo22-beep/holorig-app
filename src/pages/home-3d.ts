/** The PC on the home page: the starter build, slowly turning. Loaded by home.ts when the page has nothing else to do. */
import { catalog, resolve } from "../logic/catalog";
import { starterBuild } from "../logic/presets";
import { start3d } from "../scene/lite";
import { softwareGl } from "../ui/dom";

export async function hero(host: HTMLElement): Promise<void> {
  const q = new URLSearchParams(location.search);
  start3d(import.meta.env.BASE_URL); // starts with the 3D code, not after it
  const { View3D } = await import("../scene/view3d");
  const soft = softwareGl && !q.has("low"); // no graphics chip: a still picture that costs little
  if (soft) document.body.classList.add("low");
  const view = new View3D({ host, low: q.get("low") === "1" || soft, soft, hero: true, base: import.meta.env.BASE_URL, pinQuality: q.get("q") === "high" });
  const cat = catalog();
  await view.load(resolve(starterBuild(cat), cat));
  (window as unknown as Record<string, unknown>).holorig = { view };
}
