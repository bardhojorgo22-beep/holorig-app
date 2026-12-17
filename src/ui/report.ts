/**
 * "Report wrong spec": opens a pre-filled report. Uses e-mail when VITE_REPORT_EMAIL is set at build time,
 * otherwise a pre-filled GitHub issue on the public repo (no personal address is published by default).
 */
import { partName } from "../logic/catalog";
import type { Part } from "../logic/types";

const REPO = "https://github.com/bardhojorgo22-beep/holorig-app";
const EMAIL = (import.meta.env?.VITE_REPORT_EMAIL as string | undefined) || "";

export function reportSpecUrl(p: Part): string {
  const title = `Wrong spec: ${partName(p)} (${p.id})`;
  const body = `Part: ${partName(p)}\nId: ${p.id}\nOur source: ${p.source_url}\n\nWhich value is wrong, and what should it be?\n\nLink to the maker's page that shows the right value:\n`;
  if (EMAIL) return `mailto:${EMAIL}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  return `${REPO}/issues/new?labels=spec-report&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
