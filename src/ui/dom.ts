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
      a = new Audio(`${import.meta.env.BASE_URL}sfx/${name}.wav`);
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
  const b = document.querySelector<HTMLButtonElement>(".menu-btn");
  const nav = document.querySelector<HTMLElement>(".site-nav");
  b?.addEventListener("click", () => {
    const open = nav?.classList.toggle("open");
    b.setAttribute("aria-expanded", String(!!open));
  });
}
