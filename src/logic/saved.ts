/** Saved builds in localStorage (this browser only; never sent anywhere). */
import type { Build } from "./types";
import { copyBuild } from "./types";
import { currentShop } from "./shop";

export interface SavedBuild {
  id: string;
  name: string;
  build: Build;
  savedAt: string;
  /** Put aside by the page itself, when something else took the place of your build. */
  auto?: boolean;
}
/** More than anyone needs; at the limit we say so instead of dropping the oldest. */
export const MAX_SAVED = 100;
/** Builds the page put aside by itself: only the last few. */
const MAX_AUTO = 3;

const KEY = "holorig.builds.v1";
/** Each shop's page remembers its own last build. */
const LAST = "holorig.last.v1" + (currentShop() ? `.${currentShop()!.id}` : "");

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function store(): KV | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function listSaved(kv: KV | null = store()): SavedBuild[] {
  if (!kv) return [];
  try {
    const v = JSON.parse(kv.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => x && x.id && x.build) : [];
  } catch {
    return [];
  }
}

/** Null when it couldn't be kept: the list is full (see savedFull) or the browser refuses. */
export function saveBuild(name: string, build: Build, kv: KV | null = store(), auto = false): SavedBuild | null {
  if (!kv) return null;
  let all = listSaved(kv);
  if (auto) { const mine = all.filter((s) => s.auto); all = all.filter((s) => !mine.slice(MAX_AUTO - 1).includes(s)); }
  if (all.length >= MAX_SAVED) return null;
  const entry: SavedBuild = {
    id: Math.random().toString(36).slice(2, 10),
    name: name.trim().slice(0, 60) || "My build",
    build: copyBuild(build),
    savedAt: new Date().toISOString(),
    ...(auto ? { auto: true } : {}),
  };
  return write([entry, ...all], kv) ? entry : null;
}
export const savedFull = (kv: KV | null = store()): boolean => listSaved(kv).length >= MAX_SAVED;

function write(all: SavedBuild[], kv: KV): boolean {
  try { kv.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; /* storage full */ }
}

const text = (b: Build): string => JSON.stringify(Object.entries(b).sort(([p], [q]) => (p < q ? -1 : 1)));
export const sameBuild = (a: Build, b: Build): boolean => text(a) === text(b);
/** Keep a build that's about to be replaced, unless it's already in the list. True when it was put aside now. */
export function putAside(build: Build, name: string, kv: KV | null = store()): boolean {
  if (listSaved(kv).some((s) => sameBuild(s.build, build))) return false;
  return !!saveBuild(name, build, kv, true);
}

/** Takes one out and returns a way to put it back in its old place. */
export function deleteSaved(id: string, kv: KV | null = store()): () => void {
  if (!kv) return () => {};
  const all = listSaved(kv), at = all.findIndex((s) => s.id === id);
  if (at < 0) return () => {};
  write(all.filter((s) => s.id !== id), kv);
  return () => { const now = listSaved(kv); now.splice(Math.min(at, now.length), 0, all[at]); write(now, kv); };
}

export function rememberLast(build: Build, kv: KV | null = store()): void {
  try {
    kv?.setItem(LAST, JSON.stringify(build));
  } catch {
    /* storage full or blocked: ignore */
  }
}

export function lastBuild(kv: KV | null = store()): Build | null {
  try {
    const v = kv ? JSON.parse(kv.getItem(LAST) || "null") : null;
    return v && typeof v === "object" && Array.isArray(v.storage) ? (v as Build) : null;
  } catch {
    return null;
  }
}

export function renameSaved(id: string, name: string, kv: KV | null = store()): boolean {
  if (!kv) return false;
  const clean = name.trim().slice(0, 60);
  if (!clean) return false;
  const all = listSaved(kv);
  const s = all.find((x) => x.id === id);
  if (!s) return false;
  s.name = clean;
  delete s.auto; // it matters to someone now
  return write(all, kv);
}
