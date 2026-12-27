/** Saved builds in localStorage (this browser only; never sent anywhere). */
import type { Build } from "./types";
import { copyBuild } from "./types";
import { currentShop } from "./shop";

export interface SavedBuild {
  id: string;
  name: string;
  build: Build;
  savedAt: string;
}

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

export function saveBuild(name: string, build: Build, kv: KV | null = store()): SavedBuild | null {
  if (!kv) return null;
  const all = listSaved(kv);
  const entry: SavedBuild = {
    id: Math.random().toString(36).slice(2, 10),
    name: name.trim().slice(0, 60) || "My build",
    build: copyBuild(build),
    savedAt: new Date().toISOString(),
  };
  kv.setItem(KEY, JSON.stringify([entry, ...all].slice(0, 30)));
  return entry;
}

export function deleteSaved(id: string, kv: KV | null = store()): void {
  if (!kv) return;
  kv.setItem(KEY, JSON.stringify(listSaved(kv).filter((s) => s.id !== id)));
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
  kv.setItem(KEY, JSON.stringify(all));
  return true;
}
