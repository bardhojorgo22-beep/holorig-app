/** Shared script for every static page: parts, lists, guides, builds, about, credits, privacy. The pages work without it. */
import "../styles/base.css";
import "../styles/pages.css";
import { installMenu } from "../ui/dom";
installMenu();

// a part's eBay listing price, after the page has painted; other pages don't download it
if (document.querySelector("[data-ebay]")) void import("../logic/ebay").then((m) => m.hydrateEbay());

// parts list: unpriced parts are hidden until "Show unpriced parts" is on (scripts/gen-pages.ts)
const unpriced = document.querySelector<HTMLInputElement>("#show-unpriced");
if (unpriced) {
  const apply = () => document.body.classList.toggle("show-unpriced", unpriced.checked);
  unpriced.addEventListener("change", apply);
  apply();
}
