/**
 * eBay listing prices, shown next to (never instead of) our dated retailer price. Builds and totals never use them.
 *
 * An expired retailer price is hidden, but the live eBay listing still shows (it is never saved: 6 h limit).
 * Pages put an empty `<div data-ebay="<part id>">` after a shown retailer price; hydrateEbay() asks /api/prices for
 * those parts after the page has painted and fills the box only when the server returned a confident match. No
 * match, an error or a local preview (no Pages Functions) leaves the box empty: never a wrong or made-up price.
 *
 * eBay API License Agreement (DECISIONS 66): eBay content is visually isolated in its own box, the box says how old
 * the listing data is ("as of 14:05"), links go to the plain item page (no tracking, no affiliate tags).
 *
 * hydrateEbay is self-contained (no imports, no outer variables) so the static part pages can inline its source.
 */
export function hydrateEbay(root: ParentNode = document): void {
  const slots = Array.from(root.querySelectorAll<HTMLElement>("[data-ebay]"));
  if (!slots.length) return;
  const h = location.hostname;
  let on = !(h === "localhost" || h === "127.0.0.1" || h === "");
  try {
    const flag = localStorage.getItem("holorig-ebay");
    if (flag === "1") on = true;
    if (flag === "0") on = false;
  } catch {
    /* storage blocked: keep the default */
  }
  if (!on) return;
  type Q = { amount: number; url: string; at: string; title?: string } | null;
  const w = window as unknown as { __ebay?: { memo: Record<string, Q>; asked: Record<string, true> } };
  const st = (w.__ebay ??= { memo: {}, asked: {} });
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const money = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const fill = () => {
    document.querySelectorAll<HTMLElement>("[data-ebay]").forEach((el) => {
      const q = st.memo[el.dataset.ebay!];
      if (!q || el.dataset.ebayShown === q.at) return;
      const at = new Date(q.at);
      if (!/^https:\/\/www\.ebay\.com\/itm\/\d+$/.test(q.url) || !(q.amount > 0) || isNaN(at.getTime()) || Date.now() - at.getTime() > 6 * 36e5) return;
      // a tab left open: the listing goes when it reaches 6 hours, and the next panel may ask again
      const before = el.className;
      setTimeout(() => {
        if (el.dataset.ebayShown !== q.at) return;
        const id = el.dataset.ebay!;
        if (st.memo[id] === q) {
          delete st.memo[id];
          delete st.asked[id];
        }
        el.className = before;
        el.innerHTML = "";
        delete el.dataset.ebayShown;
      }, at.getTime() + 6 * 36e5 - Date.now());
      const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      el.dataset.ebayShown = q.at;
      // one eBay link, not two: the plain "eBay" store-search link goes once a listing shows
      document.querySelectorAll(`[data-ebay-dup="${el.dataset.ebay}"]`).forEach((d) => d.remove());
      if (el.dataset.ebayStyle === "line") {
        el.className = "ebay-box line";
        el.innerHTML =
          `<a class="ebay-p" href="${esc(q.url)}" target="_blank" rel="noopener nofollow"${q.title ? ` title="${esc(q.title)}"` : ""}>Also on eBay: <b>${money(q.amount)}</b> <span class="ebay-at">(new, incl. shipping) · as of ${esc(time)}</span> →</a>` +
          `<span class="ebay-fine">Marketplace listing, data from eBay. Not used in the build total.</span>`;
        return;
      }
      el.className = "ebay-box";
      el.innerHTML =
        `<span class="ebay-k">Marketplace listing</span>` +
        `<a class="ebay-p" href="${esc(q.url)}" target="_blank" rel="noopener nofollow"${q.title ? ` title="${esc(q.title)}"` : ""}>eBay: ${money(q.amount)}</a>` +
        `<span class="ebay-at">· as of ${esc(time)}</span>` +
        `<span class="ebay-fine">Lowest new Buy It Now listing in the US, shipping included. Data from eBay; not used in the build total.</span>`;
    });
  };
  const ask = (ids: string[], again: boolean) => {
    ids.forEach((id) => (st.asked[id] = true));
    fetch(`/api/prices?ids=${ids.map(encodeURIComponent).join(",")}`, { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { live?: boolean; quotes?: Record<string, Q>; pending?: string[] } | null) => {
        if (!b || !b.live) return;
        const pending = b.pending || [];
        for (const id of ids) if (!pending.includes(id)) st.memo[id] = b.quotes?.[id] ?? null;
        fill();
        if (again && pending.length) setTimeout(() => ask(pending, false), 1500);
      })
      .catch(() => {
        /* no eBay price: the retailer price stands alone */
      });
  };
  fill();
  const need = [...new Set(slots.map((s) => s.dataset.ebay!))].filter((id) => !st.asked[id]);
  for (let i = 0; i < need.length; i += 12) ask(need.slice(i, i + 12), true);
}
