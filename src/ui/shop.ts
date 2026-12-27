/** What changes on a shop's page: its name on top, its prices, and "Send to the shop" instead of links to stores. */
import { currentShop, mailUrl, orderText, whatsappUrl, type OrderLine } from "../logic/shop";
import { formatDate, formatMoney } from "../logic/prices";
import { dialog, el, esc } from "./dom";
import { icon } from "./icons";
import { printOffer } from "./offer";

const SHOP = currentShop();
/** The shop's language, for text that isn't on the page (the order message). */
let say = (s: string): string => s;

const picked = new Set<number>();
/** What the customer ticked, as order lines, and what it adds up to. */
export const extraLines = (): OrderLine[] => [...picked].sort((a, b) => a - b).map((i) => ({ label: "Extra", name: SHOP!.extras![i].name, qty: 1, price: formatMoney(SHOP!.extras![i].price) }));
export const extraTotal = (): number => [...picked].reduce((n, i) => n + SHOP!.extras![i].price, 0);
/** The tick list under the parts. */
export function showExtras(changed: () => void): void {
  if (!SHOP?.extras) return;
  const box = el("div", "extras", `<h2>Extras</h2><p>Not part of the compatibility check.</p>${SHOP.extras.map((e, i) => `<label class="opt"><input type="checkbox" value="${i}"><span data-asis>${esc(e.name)}</span><b data-asis>${esc(formatMoney(e.price))}</b></label>`).join("")}`);
  document.querySelector("#part-list")!.after(box);
  box.addEventListener("change", (ev) => {
    const c = ev.target as HTMLInputElement;
    if (c.checked) picked.add(+c.value); else picked.delete(+c.value);
    changed();
  });
}

/** Header, title and buttons. `order` is asked for the message when the button is pressed. */
export function shopChrome(order: () => { lines: OrderLine[]; total: string; link: string; problems: string[] }, copy: (t: string, done: string) => void, picture: () => string | null): void {
  if (!SHOP) return;
  document.body.classList.add("shop");
  if (SHOP.lang === "sq") void import("./sq").then((m) => { say = m.sq; m.translatePage(); document.title = `Ndërto PC-në tënde | ${SHOP.name}`; }).catch(() => { /* a bad connection: the page stays in English */ });
  else document.title = `Build your PC | ${SHOP.name}`;
  const brand = document.querySelector<HTMLAnchorElement>(".site-header .brand")!;
  brand.textContent = SHOP.name;
  brand.dataset.asis = ""; // a name is never translated
  if (SHOP.home) brand.href = SHOP.home; else brand.removeAttribute("href");
  document.querySelector(".site-nav")?.remove();
  document.querySelector(".site-header .menu-btn")?.remove();
  if (SHOP.demo) document.querySelector(".header-spacer")!.insertAdjacentHTML("beforebegin", `<span class="demo-tag">Demo<span class="hide-sm">${SHOP.id === "try" ? ", made from a price list" : ", not a real shop"}</span></span>`);
  document.querySelector(".stage-foot")!.insertAdjacentHTML("afterbegin", `<a href="/" target="_blank" rel="noopener"><span class="by">3D builder by </span>HoloRig</a>`);
  document.querySelector("#export")?.remove(); // made for Reddit posts
  if (SHOP.id === "try") document.querySelector<HTMLElement>("#copy-link")!.hidden = true; // the prices are only in this browser: nobody else could open the link
  const actions = document.querySelector(".total .actions")!;
  const send = el("button", "btn primary send", `${icon("check")} Send to ${esc(SHOP.name)}`);
  send.setAttribute("type", "button");
  actions.before(send);
  actions.querySelector(".primary")?.classList.remove("primary");
  send.addEventListener("click", () => {
    const o = order();
    if (SHOP.id === "try") o.link = "";
    o.lines = o.lines.map((l) => ({ ...l, label: say(l.label), price: say(l.price) }));
    o.problems = o.problems.map(say);
    const msg = orderText(SHOP, o.lines, o.total, o.link, o.problems);
    // a shop's own website can listen for this and put the parts in its cart
    if (window.parent !== window) window.parent.postMessage({ type: "holorig:build", shop: SHOP.id, total: o.total, link: o.link, parts: o.lines }, "*");
    const wa = whatsappUrl(SHOP, msg), mail = mailUrl(SHOP, msg);
    const d = dialog(`<h2>Send this PC to ${esc(SHOP.name)}</h2>
      <p>${wa || mail ? "They get this list and can confirm the price and stock. You can change the text before you send it." : SHOP.demo ? "This is a demo, so nothing is sent. In a real shop, this opens WhatsApp or e-mail with the list below." : "Copy this list and send it to the shop."}</p>
      <textarea readonly aria-label="Your PC as a message">${esc(msg)}</textarea>
      <div class="row-btns"><button class="btn close">Close</button><button class="btn copy">${icon("text")} Copy text</button><button class="btn print">Print offer</button>
      ${mail ? `<a class="btn" href="${esc(mail)}">E-mail</a>` : ""}${wa ? `<a class="btn primary" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>`);
    d.querySelector(".copy")!.addEventListener("click", () => copy(msg, "Copied"));
    d.querySelector(".print")!.addEventListener("click", () => void printOffer(SHOP, o, picture(), say));
  });
}

/** The line under the total. */
export const shopPriceLine = (): string => `Prices from ${esc(SHOP!.name)}, updated ${esc(formatDate(SHOP!.updated))}.${SHOP!.price_note ? ` ${esc(SHOP!.price_note)}.` : ""}`;

/** /shop/try/ without a price list, or a shop file we can't read. */
export function shopMissing(): void {
  document.querySelector("main")!.innerHTML = `<div class="shop-missing"><h1>No price list yet</h1><p>Paste your price list first, then your own builder opens here.</p><p><a class="btn primary" href="/for-shops/#try">Add a price list</a></p></div>`;
}
