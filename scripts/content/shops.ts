/** The PC-shop pages: /shop/<id>/ (the builder with a shop's parts and prices) and /for-shops/ in two languages. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fullCatalog, partName } from "../../src/logic/catalog";
import { buildPicture } from "../../src/logic/pictures";
import { parseShop, type Shop } from "../../src/logic/shop";
import type { Part } from "../../src/logic/types";
import { esc, page, SITE } from "./kit";

const ROOT = join(import.meta.dirname, "../..");
/** Parts only shops get: they travel inside the shop pages, never in the free site's lists or code. */
const SHOP_ONLY = JSON.parse(readFileSync(join(ROOT, "data/shop-parts.json"), "utf8")) as Part[];
const shopCat = fullCatalog(SHOP_ONLY);
const shopPartsTag = (list: Part[]) => (list.length ? `<script type="application/json" id="shop-parts">${JSON.stringify(list).replace(/</g, "\\u003c")}</script>\n  ` : "");
/**
 * A shop's builder is builder/index.html with the shop's data inside it (src/logic/shop.ts). Shown inside a shop's own
 * site, the browser may block storage: then settings are kept in memory for the visit.
 */
const MEMORY_STORE = `<script>(function(){try{localStorage.getItem("x")}catch(e){var m={};Object.defineProperty(window,"localStorage",{value:{getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]}}})}})()</script>`;
export function shopPage(id: string, data: Partial<Shop> & { try?: boolean }): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  let html = readFileSync(join(ROOT, "builder/index.html"), "utf8");
  const put = (from: RegExp, to: string) => { if (!from.test(html)) throw new Error(`builder/index.html changed: ${from}`); html = html.replace(from, () => to); };
  put(/<link rel="canonical"[^>]*>/, `<meta name="robots" content="noindex">\n  ${MEMORY_STORE}`);
  // What WhatsApp and the browser tab show: the shop and its language, not HoloRig. /shop/try/ is shared by every demo link.
  const sq = data.lang === "sq", name = data.name ? esc(data.name) : "";
  const title = data.try ? "PC builder in 3D | Ndërtues PC-je në 3D" : sq ? `Ndërto PC-në tënde në 3D | ${name}` : `Build your PC in 3D | ${name}`;
  const about = data.try ? "A demo with your shop's prices. Demo me çmimet e dyqanit tuaj."
    : sq ? "Zgjidh pjesët, shiko PC-në në 3D dhe kontrollo nëse pjesët përputhen." : "Pick your parts, see the PC in 3D and check that everything fits.";
  put(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  for (const k of ['name="description"', 'property="og:description"', 'name="twitter:description"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${about}">`);
  for (const k of ['property="og:title"', 'name="twitter:title"']) put(new RegExp(`<meta ${k} content="[^"]*">`), `<meta ${k} content="${title}">`);
  put(/<meta property="og:site_name" content="[^"]*">/, `<meta property="og:site_name" content="${name || "HoloRig"}">`);
  html = html.replaceAll("%SITE_URL%/builder/", `%SITE_URL%/shop/${id}/`);
  put(/ {2}<script type="module"/, `  ${shopPartsTag(SHOP_ONLY.filter((p) => data.try || data.live || data.parts?.[p.id]))}<script type="application/json" id="shop-data">${json}</script>\n  <script type="module"`);
  return html;
}
export const SHOPS = readdirSync(join(ROOT, "data/shops")).filter((f) => f.endsWith(".json")).map((f) => {
  const shop = parseShop(JSON.parse(readFileSync(join(ROOT, "data/shops", f), "utf8")));
  if (!shop || `${shop.id}.json` !== f || shop.id === "try") throw new Error(`data/shops/${f} is not a valid shop file`);
  const unknown = Object.keys(shop.parts).filter((p) => !shopCat.get(p));
  if (unknown.length) throw new Error(`data/shops/${f}: unknown parts ${unknown.join(", ")}`);
  return shop;
});

/** How a shop reaches us. Empty until Joani picks a public address (docs/EARN.md); then the page shows it. */
const CONTACT = JSON.parse(readFileSync(join(ROOT, "data/contact.json"), "utf8")) as { email: string | null; whatsapp: string | null };
/** The "try it with your own prices" form, in English or Albanian (src/pages/for-shops.ts runs both). */
function tryForm(demoId: string, sq: boolean): string {
  const demo = SHOPS.find((s) => s.id === demoId)!, w = (en: string, al: string) => (sq ? al : en), on = (yes: boolean) => (yes ? " selected" : "");
  const example = ["cpu", "cooler", "motherboard", "ram", "gpu", "storage", "psu", "case"].flatMap((c) => Object.keys(demo.parts).map((id) => shopCat.get(id)!).filter((p) => p.category === c).slice(0, 6)).map((p) => `${partName(p)}\t${demo.parts[p.id].price}`).join("\n");
  return `<form id="try-form">
      <label>${w("Price list", "Lista e çmimeve")}<textarea id="try-list" required spellcheck="false" placeholder="AMD Ryzen 5 9600X    ${w("199.99", "20.000")}&#10;Corsair RM850e    ${w("129.99", "13.000")}"></textarea></label>
      <label>${w("Or choose an Excel or CSV file", "Ose zgjidhni një skedar Excel ose CSV")}<input id="try-file" type="file" accept=".xlsx,.csv,.txt,.tsv,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>
      <label>${w("Shop name", "Emri i dyqanit")}<input id="try-name" maxlength="60" autocomplete="organization" placeholder="${w("My shop", "Dyqani im")}"></label>
      <details><summary>${w("More choices: currency, language, WhatsApp", "Më shumë: monedha, gjuha, WhatsApp")}</summary><div class="two"><label>${w("Currency", "Monedha")}<select id="try-currency"><option value="EUR">Euro (€)</option><option value="ALL"${on(sq)}>${w("Lek (ALL)", "Lekë (ALL)")}</option><option value="USD">${w("US dollar ($)", "Dollar ($)")}</option><option value="GBP">${w("Pound (£)", "Paund (£)")}</option></select></label>
      <label>${w("WhatsApp (optional)", "WhatsApp (jo e detyrueshme)")}<input id="try-phone" inputmode="tel" autocomplete="tel" maxlength="30" placeholder="355 6X XXX XXXX"></label>
      <label>${w("Your customers read", "Gjuha e klientëve")}<select id="try-lang"><option value="en">${w("English", "Anglisht")}</option><option value="sq"${on(sq)}>${w("Albanian (Shqip)", "Shqip")}</option></select></label></div></details>
      <div class="row"><button class="btn primary" type="submit">${w("Make my builder", "Krijoni ndërtuesin tuaj")}</button><button class="btn" type="button" id="try-example" data-currency="${demo.currency}">${w("Use an example list", "Përdorni një listë shembull")}</button></div>
    </form>
    <div id="try-out" aria-live="polite"></div>
    ${shopPartsTag(SHOP_ONLY)}<pre id="example-list" hidden>${esc(example)}</pre>`;
}
/** The page for shop owners. One layout, two languages; `w(English, Albanian)`. */
const ALTERNATE = `\n  <link rel="alternate" hreflang="en" href="${SITE}/for-shops/">\n  <link rel="alternate" hreflang="sq" href="${SITE}/for-shops/sq/">`;
export function forShops(sq: boolean): string {
  const w = (en: string, al: string) => (sq ? al : en), L = sq ? "sq" : "en", demo = sq ? "/shop/demo-sq/" : "/shop/demo/";
  const ways = [CONTACT.whatsapp ? `<a class="btn primary" href="https://wa.me/${esc(CONTACT.whatsapp)}">WhatsApp</a>` : "", CONTACT.email ? `<a class="btn" href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>` : ""].join(" ").trim();
  const whole = (s: string) => s.replace(/(PC|e)-(?=\p{L})/gu, "$1\u2011"); // "PC-në" and "e-mail" stay on one line
  const step = (n: number, title: string, text: string, alt: string) => `<li><img src="/shop-img/${L}-${n}.jpg" width="780" height="900" loading="lazy" alt="${alt}"><b>${n}. ${whole(title)}</b><span>${whole(text)}</span></li>`;
  const ask = (q: string, a: string) => `<details><summary>${q}</summary><p>${a}</p></details>`;
  return page({
    path: sq ? "/for-shops/sq/" : "/for-shops/", lang: L, head: ALTERNATE, script: "/src/pages/for-shops.ts",
    plain: { other: sq ? "/for-shops/" : "/for-shops/sq/", otherName: w("Shqip", "English"), privacy: w("Privacy", "Privatësia (anglisht)") },
    title: w("3D PC builder for your computer shop | HoloRig", "Ndërtues PC-je në 3D për dyqanin tuaj | HoloRig"),
    description: w("Customers build a PC from the parts you sell, in 3D, and send you the order on WhatsApp or e-mail.", "Klientët ndërtojnë një PC në 3D me pjesët që shisni ju dhe ju dërgojnë porosinë në WhatsApp ose e-mail."),
    body: `<h1>${w("A 3D PC builder for your shop", "Ndërtues PC-je në 3D për dyqanin tuaj")}</h1>
    <p class="lead">${w("Your customers build a PC from the parts you sell and send you the order on WhatsApp.", "Klientët ndërtojnë një PC me pjesët që shisni ju dhe ju dërgojnë porosinë në WhatsApp.")}</p>
    <p><a class="btn primary big" href="${demo}">${w("Try the demo shop", "Provoni dyqanin demo")}</a></p>
    <a class="shop-shot" href="${demo}"><img src="${buildPicture("1440p")}" width="1200" height="630" alt="${w("A PC in the 3D builder", "Një PC në ndërtuesin 3D")}"></a>
    <h2>${w("How it works", "Si funksionon")}</h2>
    <ol class="shop-steps">
      ${step(1, w("You give your price list", "Jepni listën e çmimeve"), w("An Excel file or a few lines of text is enough.", "Mjafton një skedar Excel ose disa rreshta tekst."), w("A price list", "Një listë çmimesh"))}
      ${step(2, w("The customer builds a PC", "Klienti ndërton PC-në"), w("With your parts and your prices. If something doesn't fit, they see why and how to fix it.", "Me pjesët dhe çmimet tuaja. Nëse diçka nuk përshtatet, i tregon pse dhe si rregullohet."), w("The 3D builder on a phone", "Ndërtuesi 3D në telefon"))}
      ${step(3, w("You get the whole order", "Ju merrni porosinë e plotë"), w("On WhatsApp or by e-mail. You confirm the price and stock, and take payment as you do now.", "Në WhatsApp ose me e-mail. Ju konfirmoni çmimin dhe gjendjen, dhe pagesën e merrni si zakonisht."), w("The finished order as a message", "Porosia e gatshme si mesazh"))}
    </ol>
    <h2 id="try">${w("Try it with your own prices", "Provojeni me çmimet tuaja")}</h2>
    <p>${w("Paste some lines from your price list, or choose the file. It stays in this browser: we don't receive it.", "Ngjisni disa rreshta nga lista juaj e çmimeve, ose zgjidhni skedarin. Lista mbetet në këtë shfletues: ne nuk e marrim.")}</p>
    ${tryForm(sq ? "demo-sq" : "demo", sq)}
    <h2>${w("Questions", "Pyetje")}</h2>
    <div class="shop-faq">
      ${ask(w("What if you don't have a product I sell?", "Po nëse shisni diçka që nuk e kemi?"), w(`We have sizes and specs for ${shopCat.all().length} parts. Anything else has to be added before customers can pick it.`, `Kemi përmasat dhe specifikimet e ${shopCat.all().length} pjesëve. Pjesët e tjera duhen shtuar para se t'i zgjedhin klientët.`))}
      ${ask(w("Can I sell a monitor, Windows or assembly too?", "Shisni edhe gjërat e tjera?"), w("Yes. The customer adds them as extras, in the same order and total.", "Po. Ofroni monitorin, Windows-in ose montimin si shtesë. Hyjnë në të njëjtin total dhe në të njëjtën porosi."))}
      ${ask(w("What if the customer knows nothing about PCs?", "Po nëse klienti nuk di shumë për PC-të?"), w("They give a budget and the builder suggests a PC from the parts you sell.", "Jep buxhetin dhe ndërtuesi sugjeron një PC nga pjesët që shisni ju."))}
      ${ask(w("Does it take payments?", "A merr pagesa?"), w("No. The order goes from your customer straight to you, not to us. You can also print it as an offer.", "Jo. Porosia shkon nga klienti direkt te ju, jo te ne. Mund ta printoni edhe si ofertë."))}
      ${ask(w("Are these photos of the real products?", "A janë foto të produkteve?"), w("No. They are 3D lookalikes with the right sizes.", "Jo. Janë modele 3D të ngjashme, me përmasat e duhura."))}
      ${ask(w("Can it go on my website?", "A mund ta vendos në faqen time?"), w("Yes, with one line of code, if your address starts with https://. Or share it as a link on Instagram and WhatsApp.", "Po, me një rresht kodi, nëse adresa juaj fillon me https://. Ose shpërndajeni si link në Instagram dhe WhatsApp."))}
    </div>
    ${ways ? `<h2>${w("Want it for your shop?", "E doni për dyqanin tuaj?")}</h2><p>${ways}</p>` : ""}`,
  });
}
