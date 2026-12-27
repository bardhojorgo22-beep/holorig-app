/** A one-page offer on paper (or as a PDF): the shop's name, a picture of the PC, the parts, prices and total. */
import type { OrderLine, Shop } from "../logic/shop";
import { formatDate, priceToday } from "../logic/prices";
import { el, esc } from "./dom";

export interface Offer { lines: OrderLine[]; total: string; link: string; problems: string[] }

/** Fills the sheet and opens the browser's print window. `say` translates; lines and problems come already translated. */
export async function printOffer(shop: Shop, o: Offer, picture: string | null, say: (s: string) => string): Promise<void> {
  document.querySelector("#offer")?.remove();
  const contact = [shop.whatsapp ? `WhatsApp +${shop.whatsapp}` : "", shop.email ?? "", shop.home?.replace(/^https:\/\/|\/$/g, "") ?? ""].filter(Boolean).join(" · ");
  const s = el("section", "offer", `
    <header><div><h1>${esc(shop.name)}</h1>${contact ? `<p>${esc(contact)}</p>` : ""}</div>
      <p class="when"><b>${say("PC offer")}</b><br>${esc(say(formatDate(priceToday())))}</p></header>
    ${shop.demo ? `<p class="note"><b>${say(shop.id === "try" ? "Demo: not an offer from the shop." : "Demo: not a real shop or offer.")}</b></p>` : ""}
    <p class="who">${say("Customer:")} <span></span></p>
    ${picture ? `<img src="${esc(picture)}" alt="">` : ""}
    <table><thead><tr><th>${say("Part")}</th><th>${say("Product")}</th><th>${say("Price")}</th></tr></thead>
      <tbody>${o.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${esc(l.name)}${l.qty > 1 ? ` x${l.qty}` : ""}</td><td>${esc(l.price)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="2">${say("Total")}</td><td>${esc(o.total)}</td></tr></tfoot></table>
    ${o.problems.length ? `<div class="note"><b>${say("Check before buying:")}</b><ul>${o.problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}
    <p class="small">${shop.price_note ? `${esc(shop.price_note)}. ` : ""}${say("The shop confirms the price and stock.")} ${picture ? say("The picture is a 3D model; the real parts can look different.") : ""}</p>`);
  s.id = "offer";
  s.dataset.asis = "";
  // a long list gets a smaller picture, so it still fits one A4 page
  const rows = o.lines.length + (o.problems.length ? o.problems.length + 2 : 0);
  s.style.setProperty("--photo", `${Math.max(35, 82 - 8 * Math.max(0, rows - 10))}mm`);
  document.body.append(s);
  await s.querySelector("img")?.decode().catch(() => s.querySelector("img")?.remove());
  window.print();
}
