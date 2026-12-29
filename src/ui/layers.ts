/**
 * What's open on top of the page (a dialog, the parts list, a part's panel, the step-by-step build), newest last.
 * Back on a phone closes the top one instead of leaving the page, and Escape does the same.
 *
 * Each open layer has one entry in the browser's history. Closing a layer with its own button leaves its entry behind
 * (taking it out is asynchronous and would race with the build's own address updates); the next layer uses it again, and
 * Back passes over a left-over entry in one press.
 */
interface Layer { id: string; close: () => void }
const open: Layer[] = [];

interface Mark { layers: number }
const mark = (): number | null => { const n = (history.state as Mark | null)?.layers; return typeof n === "number" ? n : null; };
/** Entries we know we're on top of: after a reload the browser still has them. */
let depth = 0;
let ready = false;

function install(): void {
  if (ready) return;
  ready = true;
  depth = mark() ?? 0;
  if (mark() === null) history.replaceState({ ...(history.state as object | null), layers: 0 }, "");
  addEventListener("popstate", () => {
    const n = mark();
    if (n === null) { depth = 0; history.replaceState({ layers: 0 }, ""); return; } // someone followed a link to another build
    const back = n < depth, here = address;
    depth = n;
    if (!back) return;
    // the entry underneath still has the address from before: keep showing the build that's on screen
    if (here && here !== location.href) history.replaceState(history.state, "", here);
    let closed = false;
    while (open.length > n) { closed = true; const l = open.pop()!; l.close(); }
    if (!closed) history.back();
  });
}

let address = "";
/** Change the page's address without a new history entry (the build lives in it). */
export function setAddress(url: string): void {
  install();
  history.replaceState(history.state, "", url);
  address = location.href;
}

/** Call when something opens. `close` must take it off the page; it may call closeLayer itself. */
export function openLayer(id: string, close: () => void): void {
  install();
  closeLayer(id);
  open.push({ id, close });
  if (open.length <= depth) return;
  address = location.href;
  depth = open.length;
  try { history.pushState({ layers: depth }, ""); } catch { /* too many entries: Back leaves, as it used to */ }
}

/** Call when it closes, however that happened. */
export function closeLayer(id: string): void {
  const i = open.findIndex((l) => l.id === id);
  if (i >= 0) open.splice(i, 1);
}

export const isOpen = (id?: string): boolean => (id ? open.some((l) => l.id === id) : open.length > 0);
/** Escape: closes the top layer. False when nothing is open. */
export function closeTop(): boolean {
  const l = open.at(-1);
  if (!l) return false;
  closeLayer(l.id);
  l.close();
  return true;
}
