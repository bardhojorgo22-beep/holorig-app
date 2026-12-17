/** Shared script for the prose pages (about, credits, privacy). */
import "../styles/base.css";
import { installMenu } from "../ui/dom";
installMenu();

// parts list: unpriced parts are hidden until "Show unpriced parts" is on (scripts/gen-pages.ts)
const unpriced = document.querySelector<HTMLInputElement>("#show-unpriced");
if (unpriced) {
  const apply = () => document.body.classList.toggle("show-unpriced", unpriced.checked);
  unpriced.addEventListener("change", apply);
  apply();
}
