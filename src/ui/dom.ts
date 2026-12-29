/** Tiny DOM helpers, sounds, toasts, click ripple and beginner-mode tooltips. */
import { explain } from "../logic/glossary";
import { closeLayer, openLayer } from "./layers";

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/** A word the beginner mode explains. In a list of rows it's a span; where it stands alone (`own`), a button Tab can reach. */
export function term(text: string, key?: string, own = false): string {
  if (!key || !explain(key)) return esc(text);
  return own ? `<button type="button" class="term" data-term="${key}">${esc(text)}</button>` : `<span class="term" data-term="${key}">${esc(text)}</span>`;
}

// ------------------------------------------------------------------ sound
const SFX: Record<string, HTMLAudioElement> = {};
let muted = false;
try {
  muted = localStorage.getItem("holorig.muted") === "1";
} catch {
  /* ignore */
}
export function sfx(name: "SnapClick" | "SwapWhoosh" | "ExplodeWhoosh" | "UITap" | "WarningTone"): void {
  if (muted) return;
  try {
    let a = SFX[name];
    if (!a) {
      a = new Audio(`${import.meta.env.BASE_URL}sfx/${name}.mp3`);
      a.volume = name === "UITap" ? 0.35 : 0.55;
      SFX[name] = a;
    }
    a.currentTime = 0;
    void a.play().catch(() => {});
  } catch {
    /* ignore */
  }
}
export function isMuted(): boolean {
  return muted;
}
export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem("holorig.muted", m ? "1" : "0");
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------------ layout and motion
/** One column with the 3D view on top: phones, and tablets held upright. Same query as in builder.css. */
export const STACKED = "(max-width: 599px), (max-width: 860px) and (orientation: portrait)";
export const stacked = (): boolean => matchMedia(STACKED).matches;
export const calm = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** For scrollTo and scrollIntoView, which don't look at the visitor's motion setting by themselves. */
export const smooth = (): ScrollBehavior => (calm() ? "auto" : "smooth");

// ------------------------------------------------------------------ toast
let toastTimer = 0;
/** A short message at the bottom, read out by screen readers. With a button (Undo) it stays longer. */
export function toast(msg: string, action?: { label: string; run: () => void }): void {
  let host = document.querySelector<HTMLElement>("#toasts");
  if (!host) { host = el("div"); host.id = "toasts"; host.setAttribute("role", "status"); document.body.appendChild(host); }
  const t = el("div", "toast", `<span>${esc(msg)}</span>`);
  host.replaceChildren(t);
  const gone = () => t.remove();
  const start = () => { clearTimeout(toastTimer); toastTimer = window.setTimeout(gone, action ? 8000 : Math.max(2400, msg.length * 65)); };
  if (action) {
    const b = el("button", "btn small", esc(action.label));
    b.type = "button";
    b.addEventListener("click", () => { gone(); action.run(); });
    t.append(b);
    for (const on of ["pointerenter", "focusin"]) t.addEventListener(on, () => clearTimeout(toastTimer));
    for (const off of ["pointerleave", "focusout"]) t.addEventListener(off, start);
  }
  start();
}

/** Say something to screen readers only. Several sentences stay apart, so a shop's page can translate each. */
export function announce(...msg: string[]): void {
  const r = document.querySelector<HTMLElement>("#say");
  const box = r ?? el("div", "sr-only"), html = msg.map((m) => `<span>${esc(m)}</span>`).join(" ");
  if (r) { r.innerHTML = html; return; }
  // the first time: a region that appears with its text already in it isn't read out
  box.id = "say";
  box.setAttribute("aria-live", "polite");
  document.body.appendChild(box);
  setTimeout(() => { if (!box.innerHTML) box.innerHTML = html; }, 80);
}

// ------------------------------------------------------------------ click pulse on every .btn / .row / .prow
export function installRipple(): void {
  document.addEventListener("pointerdown", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(".btn, .fix-btn, .prow, .fchip");
    if (!t) return;
    t.classList.add("pulse");
    const r = t.getBoundingClientRect();
    const s = Math.max(r.width, r.height);
    const rip = el("span", "ripple");
    rip.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    t.appendChild(rip);
    setTimeout(() => rip.remove(), 600);
  });
}

// ------------------------------------------------------------------ beginner tooltips
/**
 * Beginner mode: a dotted word explains itself on hover, on a tap and on keyboard focus. On a touch screen the tap
 * belongs to the word alone, so it doesn't also open whatever the word sits in.
 */
export function installTips(): void {
  let tip: HTMLElement | null = null, from: HTMLElement | null = null;
  const hide = () => {
    tip?.remove();
    from?.removeAttribute("aria-describedby");
    tip = from = null;
  };
  const show = (t: HTMLElement) => {
    if (!document.body.classList.contains("beginner")) return;
    const text = explain(t.dataset.term || "");
    if (!text) return;
    hide();
    tip = el("div", "tip", `<b>${esc(t.textContent || "")}</b> <span>${esc(text)}</span>`);
    tip.id = "tip";
    tip.setAttribute("role", "tooltip");
    from = t;
    t.setAttribute("aria-describedby", "tip");
    document.body.appendChild(tip);
    const r = t.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const x = Math.min(window.innerWidth - tr.width - 8, Math.max(8, r.left + r.width / 2 - tr.width / 2));
    const y = r.top - tr.height - 8 < 8 ? r.bottom + 8 : r.top - tr.height - 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  };
  const termAt = (e: Event) => (e.target as Element).closest?.<HTMLElement>(".term") ?? null;
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const t = termAt(e);
    if (t) show(t);
    else if (!from?.matches(":focus-visible")) hide();
  });
  let touch = false;
  document.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; if (!termAt(e)) hide(); }, true);
  document.addEventListener("click", (e) => {
    const t = termAt(e);
    if (!t || !document.body.classList.contains("beginner") || !(touch || t.tagName === "BUTTON")) return;
    e.preventDefault();
    e.stopPropagation();
    if (from === t && touch) hide(); else show(t);
  }, true);
  document.addEventListener("focusin", (e) => { const t = termAt(e); if (t?.matches(":focus-visible")) show(t); else if (!touch) hide(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && tip) { hide(); e.stopPropagation(); } }, true);
  document.addEventListener("scroll", hide, true);
}

/** Mobile menu toggle in the site header. */
export function installMenu(): void {
  installThemeToggle();
  const b = document.querySelector<HTMLButtonElement>(".menu-btn");
  const nav = document.querySelector<HTMLElement>(".site-nav");
  if (!b || !nav) return;
  const set = (on: boolean) => { nav.classList.toggle("open", on); b.setAttribute("aria-expanded", String(on)); };
  const isOpen = () => nav.classList.contains("open");
  // focus goes into the menu, so the next Tab is its second link and not something on the page behind it
  b.addEventListener("click", () => { set(!isOpen()); if (isOpen()) nav.querySelector<HTMLElement>("a")?.focus({ preventScroll: true }); });
  const beside = (e: Event) => { if (isOpen() && !nav.contains(e.target as Node) && !b.contains(e.target as Node)) set(false); };
  document.addEventListener("pointerdown", beside);
  document.addEventListener("focusin", beside);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { set(false); b.focus(); e.stopPropagation(); } }, true);
}

// ------------------------------------------------------------------ dialogs
const FOCUSABLE = "button, [href], input, select, textarea, summary, [tabindex]:not([tabindex='-1'])";
const reachable = (d: ParentNode): HTMLElement[] => [...d.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => !x.hasAttribute("disabled") && x.tabIndex >= 0 && x.getClientRects().length > 0);
/** Keep Tab inside `d` while it's open. A message with a button (Undo) counts as part of it. */
export function trapFocus(d: HTMLElement): void {
  const onTab = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !d.isConnected || !d.getClientRects().length) return;
    const own = reachable(d), said = [...document.querySelectorAll("#toasts")].flatMap(reachable), all = [...own, ...said], at = document.activeElement as HTMLElement;
    if (!all.length || !(d.contains(at) || said.includes(at))) return;
    const i = all.indexOf(at), to = all[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + all.length) % all.length];
    // from a heading that only has the focus to be read out, the browser goes on to what comes after (or before) it
    const way = e.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    if (i < 0 && own.some((x) => at.compareDocumentPosition(x) & way)) return;
    // inside the dialog the browser's own order is right; only the ends are ours
    if (i >= 0 && d.contains(at) && d.contains(to) && Math.abs(all.indexOf(to) - i) === 1) return;
    e.preventDefault();
    to.focus();
  };
  document.addEventListener("keydown", onTab);
  new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); document.removeEventListener("keydown", onTab); } }).observe(document.body, { childList: true });
}
/** The page under a modal can't be reached while it's open: not by Tab, not by a screen reader, not by scrolling. */
export function holdPage(): void {
  const on = !!document.querySelector(".dialog, .picker");
  document.documentElement.classList.toggle("modal-open", on);
  for (const e of document.querySelectorAll<HTMLElement>("body > header, body > main, body > .skip")) e.inert = on;
  const pk = document.querySelector<HTMLElement>(".picker");
  if (pk) pk.inert = !!document.querySelector(".dialog");
}

let dialogReturn: HTMLElement | null = null;
const again = (e: HTMLElement | null) => { if (e?.isConnected) e.focus({ preventScroll: true }); };

export function closeDialog(): void {
  const d = document.querySelector<HTMLElement>(".dialog");
  if (!d) return;
  d.remove();
  document.querySelector(".scrim.for-dialog")?.remove();
  closeLayer("dialog");
  holdPage();
  again(dialogReturn);
  dialogReturn = null;
}

/** A modal dialog: closes on Escape, Back, the scrim, or any .close button. Focus moves in and back. */
export function dialog(html: string, cls = ""): HTMLElement {
  const open = !!document.querySelector(".dialog"), ret = open ? dialogReturn : (document.activeElement as HTMLElement | null);
  closeDialog();
  dialogReturn = ret;
  const scrim = el("div", "scrim for-dialog");
  scrim.addEventListener("click", closeDialog);
  const d = el("div", `dialog glass ${cls}`.trim(), html);
  d.setAttribute("role", "dialog");
  d.setAttribute("aria-modal", "true");
  d.tabIndex = -1;
  const h = d.querySelector("h2");
  if (h) { h.id ||= `dlg-${Math.random().toString(36).slice(2, 7)}`; d.setAttribute("aria-labelledby", h.id); }
  document.body.append(scrim, d);
  d.querySelectorAll(".close").forEach((b) => b.addEventListener("click", closeDialog));
  trapFocus(d);
  openLayer("dialog", closeDialog);
  holdPage();
  setTimeout(() => (d.querySelector<HTMLElement>("[autofocus]") ?? (matchMedia("(pointer: coarse)").matches ? d : d.querySelector<HTMLElement>("input:not([type=range]), select, textarea, .primary, button:not(.term)")) ?? d).focus(), 30);
  return d;
}

// ------------------------------------------------------------------ WebGL support (checked before three.js loads)
/** True when the browser draws 3D on the processor (no working graphics driver). Known after webglAvailable(). */
export let softwareGl = false;
export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
    softwareGl = !!dbg && /swiftshader|llvmpipe|software|softpipe|basic render/i.test(String(gl!.getParameter(dbg.UNMASKED_RENDERER_WEBGL)));
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Run `fn` after the page has loaded and the browser is idle (or after 1.5 s at the latest). */
export function startWhenIdle(fn: () => void): void {
  const go = () => ("requestIdleCallback" in window ? requestIdleCallback(() => fn(), { timeout: 1500 }) : setTimeout(fn, 200));
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
}

// ------------------------------------------------------------------ light / dark theme
const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>`;

/** A sun/moon button in the header. The choice is saved in this browser; until then the system setting decides. */
export function installThemeToggle(): void {
  const header = document.querySelector(".site-header");
  if (!header || header.querySelector(".theme-btn")) return;
  const root = document.documentElement;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn small ghost theme-btn";
  // a phone's address bar follows the header
  const bar = document.querySelector('meta[name="theme-color"]'), dark = bar?.getAttribute("content") ?? "#07090e";
  const paint = () => {
    const light = root.dataset.theme === "light";
    b.innerHTML = light ? MOON : SUN;
    b.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    b.title = b.getAttribute("aria-label")!;
    bar?.setAttribute("content", light ? "#ffffff" : dark);
  };
  b.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try {
      localStorage.setItem("holorig.theme", root.dataset.theme);
    } catch {
      /* private mode: the choice lasts for this page */
    }
    paint();
  });
  paint();
  header.insertBefore(b, header.querySelector(".menu-btn"));
}
