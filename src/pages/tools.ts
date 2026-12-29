/** The small tools on guide pages. Each page already holds an example and the full answer as text; this answers any pair. */
import { fitDrawing, fitWords, type FitCode, type FitData, type FitKind, type FitPair } from "../logic/fit-words";
import { biosWords, type BiosData } from "../logic/bios-words";

const WORD: Record<string, string> = { y: "yes", t: "check", l: "no", n: "no", u: "unknown", x: "no", o: "yes", c: "yes", m: "check", b: "check" };
for (const form of document.querySelectorAll<HTMLFormElement>(".tool")) {
  const [a, b] = form.querySelectorAll("select"), said = form.querySelector<HTMLElement>(".tool-said")!;
  const data = JSON.parse(form.querySelector('script[type="application/json"]')!.textContent!);
  const svg = document.querySelector<SVGSVGElement>("[data-draw] svg"), draw = document.querySelector<HTMLElement>("[data-draw]");
  const pick = (s: HTMLSelectElement) => s.selectedOptions[0];
  const mm = (o: HTMLOptionElement) => (o.dataset.mm ? +o.dataset.mm : null);

  const show = () => {
    const x = pick(a), y = pick(b), i = +x.dataset.i!, j = +y.dataset.i!;
    let code: string, head: string, text: string;
    if (form.dataset.tool === "fit") {
      const d = data as FitData;
      code = d.codes[i][j];
      const liquid = d.kind === "cooler" && !x.dataset.mm;
      const p: FitPair = { kind: d.kind as FitKind, code: code as FitCode, part: x.text, case: y.text, mm: mm(x), max: liquid ? null : mm(y), note: d.notes[d.at[`${i}.${j}`]] };
      [head, text] = fitWords(p);
      const inner = fitDrawing(p);
      if (draw && svg) { draw.classList.toggle("off", !inner); if (inner) svg.innerHTML = inner; }
    } else [code, head, text] = biosWords(data as BiosData, i, j, x.text, y.text);
    const h = said.querySelector("b")!;
    h.className = `v-${WORD[code]}`;
    h.textContent = head;
    said.querySelector("p")!.textContent = text;
  };
  const params = new URLSearchParams(location.search);
  let asked = false;
  for (const s of [a, b]) { const v = params.get(s.name); if (v && [...s.options].some((o) => o.value === v)) { s.value = v; asked = true; } }
  form.addEventListener("change", () => { show(); history.replaceState(null, "", `?${a.name}=${a.value}&${b.name}=${b.value}`); });
  form.addEventListener("submit", (e) => e.preventDefault());
  // a browser that restored an older choice, or a link that names a pair
  if (asked || a.value !== a.querySelector<HTMLOptionElement>("option[selected]")?.value || b.value !== b.querySelector<HTMLOptionElement>("option[selected]")?.value) show();
}
