/**
 * Sorting and filtering for the nine list pages, and the search on /parts/. The rows are in the page already; this only
 * hides and reorders them. What you chose is in the address (?socket=AM5&sort=1), so a filtered list can be linked.
 */
const form = document.querySelector<HTMLFormElement>(".pl-tools"), body = document.querySelector<HTMLTableSectionElement>(".plist tbody");
if (form && body) {
  const rows = [...body.rows], fields = [...form.querySelectorAll<HTMLSelectElement>("select:not([name=sort])")];
  const sort = form.elements.namedItem("sort") as HTMLSelectElement, only = form.elements.namedItem("priced") as HTMLInputElement;
  const out = form.querySelector("output")!, none = document.querySelector<HTMLElement>(".pl-none")!;
  const heads = [...document.querySelectorAll<HTMLElement>(".plist thead th")];
  const start = new Map(rows.map((r, i) => [r, i]));
  const name = (r: HTMLTableRowElement) => r.cells[0].textContent ?? "";
  // a price that ran out since the page was built has lost its date (scripts/content/kit.ts)
  const priced = (r: HTMLTableRowElement) => !!r.querySelector("[data-checked]");

  const params = new URLSearchParams(location.search);
  for (const f of [...fields, sort]) {
    const v = params.get(f.name);
    if (v !== null && [...f.options].some((o) => o.value === v)) f.value = v;
  }
  only.checked = params.has("priced");

  function apply(): void {
    let n = 0;
    for (const r of rows) {
      const ok = fields.every((f) => !f.value || (r.getAttribute(`data-${f.name}`) ?? "").split("|").includes(f.value)) && (!only.checked || priced(r));
      r.hidden = !ok;
      if (ok) n++;
    }
    const k = sort.value;
    const key = (r: HTMLTableRowElement) => +(r.dataset.s ?? "").split(",")[+k];
    const down = k !== "" && k !== "name" && heads[+k + 1].dataset.big === "1" ? -1 : 1;
    const by = k === "" ? (a: HTMLTableRowElement, b: HTMLTableRowElement) => start.get(a)! - start.get(b)!
      : k === "name" ? (a: HTMLTableRowElement, b: HTMLTableRowElement) => name(a).localeCompare(name(b), "en", { numeric: true })
      : (a: HTMLTableRowElement, b: HTMLTableRowElement) => down * (key(a) - key(b)) || start.get(a)! - start.get(b)!;
    body!.append(...rows.sort(by));
    heads.forEach((h, i) => {
      const on = k === "" ? i === heads.length - 1 : k === "name" ? i === 0 : i === +k + 1;
      if (on) h.setAttribute("aria-sort", down < 0 ? "descending" : "ascending"); else h.removeAttribute("aria-sort");
    });
    out.textContent = `${n === rows.length ? "" : `${n} of `}${rows.length} ${rows.length === 1 ? out.dataset.one : out.dataset.many}`;
    none.hidden = n > 0;
  }
  function remember(): void {
    const q = new URLSearchParams();
    for (const f of [...fields, sort]) if (f.value) q.set(f.name, f.value);
    if (only.checked) q.set("priced", "1");
    const s = q.toString();
    history.replaceState(null, "", location.pathname + (s ? `?${s}` : "") + location.hash);
  }
  // the column heads sort too
  heads.forEach((h, i) => {
    const v = i === 0 ? "name" : i === heads.length - 1 ? "" : String(i - 1);
    if (![...sort.options].some((o) => o.value === v)) return;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = h.textContent;
    h.replaceChildren(b);
    b.addEventListener("click", () => { sort.value = v; apply(); remember(); });
  });
  form.addEventListener("change", () => { apply(); remember(); });
  form.addEventListener("reset", () => setTimeout(() => { for (const f of [...fields, sort]) f.value = ""; only.checked = false; apply(); remember(); }));
  form.addEventListener("submit", (e) => e.preventDefault());
  apply();
}

const find = document.querySelector<HTMLFormElement>(".find"), all = document.querySelector<HTMLDetailsElement>("#all");
if (find && all) {
  const q = find.querySelector("input")!, said = document.querySelector<HTMLElement>(".find-said")!, tiles = document.querySelector<HTMLElement>(".tiles")!;
  const lists = [...all.querySelectorAll<HTMLUListElement>(".all-parts")].map((ul) => ({ ul, head: ul.previousElementSibling as HTMLElement, words: ul.dataset.words ?? "", items: [...ul.children].map((li) => ({ li: li as HTMLElement, text: squash(li.textContent ?? "") })) }));
  /** "RTX5070 ti" finds "GeForce RTX 5070 Ti": letters and digits only. */
  function squash(s: string): string { return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  let told = 0;
  const run = () => {
    const words = squash(q.value).split(" ").filter(Boolean);
    let n = 0;
    for (const l of lists) {
      let here = 0;
      for (const { li, text } of l.items) {
        const joined = text.replace(/ /g, ""); // "ti" is the start of a word, not the middle of "edition"
        const ok = words.every((w) => (w.length < 3 ? ` ${text}`.includes(` ${w}`) : joined.includes(w)) || l.words.includes(w));
        li.hidden = !ok;
        if (ok) here++;
      }
      l.ul.hidden = l.head.hidden = !here;
      n += here;
    }
    all.classList.toggle("searching", words.length > 0);
    tiles.hidden = words.length > 0;
    if (words.length) all.open = true;
    clearTimeout(told);
    told = window.setTimeout(() => { said.textContent = !words.length ? "" : n ? `${n} part${n === 1 ? "" : "s"} found` : "We don't have that part. Try a shorter word, like 5070 or B650."; }, 250);
  };
  q.value = new URLSearchParams(location.search).get("q") ?? "";
  q.addEventListener("input", run);
  find.addEventListener("submit", (e) => {
    e.preventDefault();
    run();
    history.replaceState(null, "", q.value.trim() ? `?q=${encodeURIComponent(q.value.trim())}` : location.pathname);
    const hits = lists.flatMap((l) => l.items.filter((i) => !i.li.hidden));
    if (hits.length === 1 && q.value.trim()) location.href = hits[0].li.querySelector("a")!.href;
  });
  if (q.value) run();
}

export {};
