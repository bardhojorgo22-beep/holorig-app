/** Shared script for every static page: parts, lists, guides, builds, about, credits, privacy. The pages work without it. */
import "../styles/base.css";
import "../styles/pages.css";
import { installMenu } from "../ui/dom";
installMenu();

// a part's eBay listing price, after the page has painted; other pages don't download it
if (document.querySelector("[data-ebay]")) void import("../logic/ebay").then((m) => m.hydrateEbay());

// sorting, filters and the parts search: only the list pages download them
if (document.querySelector(".tool")) void import("./tools");
if (document.querySelector(".pl-tools, .find")) void import("./parts-list");
