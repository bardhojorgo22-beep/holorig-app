/** Tiny DOM helpers, sounds, toasts, click ripple and beginner-mode tooltips. */
import { explain } from "../logic/glossary";

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/** A span the beginner mode explains on hover. */
export function term(text: string, key?: string): string {
  return key && explain(key) ? `<span class="term" data-term="${key}">${esc(text)}</span>` : esc(text);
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

// ------------------------------------------------------------------ toast
let toastTimer = 0;
export function toast(msg: string): void {
  document.querySelector(".toast")?.remove();
  const t = el("div", "toast", esc(msg));
  t.setAttribute("role", "status");
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), 2200);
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
export function installTips(): void {
  let tip: HTMLElement | null = null;
  const hide = () => {
    tip?.remove();
    tip = null;
  };
  const show = (t: HTMLElement) => {
    if (!document.body.classList.contains("beginner")) return;
    const text = explain(t.dataset.term || "");
    if (!text) return;
    hide();
    tip = el("div", "tip", `<b>${esc(t.textContent || "")}</b> — ${esc(text)}`);
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    const r = t.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    const x = Math.min(window.innerWidth - tr.width - 8, Math.max(8, r.left + r.width / 2 - tr.width / 2));
    const y = r.top - tr.height - 8 < 8 ? r.bottom + 8 : r.top - tr.height - 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  };
  document.addEventListener("pointerover", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(".term");
    if (t) show(t);
    else hide();
  });
  document.addEventListener("focusin", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(".term");
    if (t) show(t);
  });
  document.addEventListener("scroll", hide, true);
}

/** Mobile menu toggle in the site header. */
export function installMenu(): void {
  installThemeToggle();
  const b = document.querySelector<HTMLButtonElement>(".menu-btn");
  const nav = document.querySelector<HTMLElement>(".site-nav");
  b?.addEventListener("click", () => {
    const open = nav?.classList.toggle("open");
    b.setAttribute("aria-expanded", String(!!open));
  });
}

// ------------------------------------------------------------------ dialogs
export function closeDialog(): void {
  document.querySelector(".dialog")?.remove();
  if (!document.querySelector(".picker")) document.querySelector(".scrim")?.remove();
  dialogReturn?.focus();
  dialogReturn = null;
}
let dialogReturn: HTMLElement | null = null;

/** A modal dialog: closes on Escape (handled by the page), the scrim, or any .close button. Focus moves in and back. */
export function dialog(html: string, cls = ""): HTMLElement {
  const ret = (document.activeElement as HTMLElement | null) ?? null;
  closeDialog();
  dialogReturn = ret;
  const scrim = el("div", "scrim");
  scrim.addEventListener("click", closeDialog);
  const d = el("div", `dialog glass ${cls}`.trim(), html);
  d.setAttribute("role", "dialog");
  d.setAttribute("aria-modal", "true");
  const h = d.querySelector("h2");
  if (h) { h.id ||= `dlg-${Math.random().toString(36).slice(2, 7)}`; d.setAttribute("aria-labelledby", h.id); }
  document.body.append(scrim, d);
  d.querySelectorAll(".close").forEach((b) => b.addEventListener("click", closeDialog));
  // keep Tab inside the dialog
  d.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = [...d.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  setTimeout(() => (d.querySelector<HTMLElement>("[autofocus], input, select, textarea, .primary, button") ?? d).focus(), 30);
  return d;
}

// ------------------------------------------------------------------ WebGL support (checked before three.js loads)
/** True if the browser can make a WebGL 2 context. Checked first so a device without it gets the fallback quietly. */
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
  const paint = () => {
    const light = root.dataset.theme === "light";
    b.innerHTML = light ? MOON : SUN;
    b.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    b.title = b.getAttribute("aria-label")!;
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
