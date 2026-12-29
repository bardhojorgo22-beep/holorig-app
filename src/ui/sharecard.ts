/**
 * One picture of the build for a chat: the PC as it stands in the 3D view, its parts, the total with its date and the
 * verdict. Drawn in the browser, nothing is uploaded. Loaded when someone asks for it.
 */
import { CATEGORIES } from "../logic/types";
import { resolve, partName } from "../logic/catalog";
import { defaultPriceProvider as prices, priceBasis, priceBuild, wholeTotal } from "../logic/prices";
import { CATEGORY_INFO } from "./describe";
import { closeDialog, dialog, esc, toast } from "./dom";
import { icon } from "./icons";
import { S, verdict } from "./state";

const W = 1200, H = 675, PIC = 560;

/** What the picture says. Apart from the drawing, so a test can read it. */
export function cardText(): { name: string; rows: [string, string][]; total: string; sub: string; verdict: string } {
  const rb = resolve(S.build, S.cat), sum = priceBuild(rb, prices), total = wholeTotal(sum);
  const rows = CATEGORIES.flatMap((c): [string, string][] => sum.lines.filter((l) => l.part.category === c).map((l) => [CATEGORY_INFO[c].label, `${partName(l.part)}${l.qty > 1 ? ` x${l.qty}` : ""}`]));
  return { name: S.name || "My PC build", rows, total: total ?? "", sub: total === null ? "" : priceBasis(sum), verdict: verdict() };
}

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function drawCard(picture: string): Promise<HTMLCanvasElement> {
  const t = cardText(), cv = document.createElement("canvas"), g = cv.getContext("2d")!, font = getComputedStyle(document.body).fontFamily;
  cv.width = W;
  cv.height = H;
  g.fillStyle = "#0b0f17";
  g.fillRect(0, 0, W, H);
  // the middle of the 3D view, where the PC is
  const img = await load(picture), k = Math.max(PIC / img.width, H / img.height), sw = PIC / k, sh = H / k;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, PIC, H);
  const fade = g.createLinearGradient(PIC - 90, 0, PIC, 0);
  fade.addColorStop(0, "rgba(11,15,23,0)");
  fade.addColorStop(1, "#0b0f17");
  g.fillStyle = fade;
  g.fillRect(PIC - 90, 0, 91, H);
  const x = PIC + 24, room = W - x - 44;
  const text = (s: string, y: number, size: number, color: string | CanvasGradient, weight = 500, at = x, max = room) => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = color;
    let cut = s;
    while (cut.length > 4 && g.measureText(cut).width > max) cut = `${cut.slice(0, -2).trimEnd()}…`;
    g.fillText(cut, at, y);
  };
  text(t.name, 74, 38, "#f1f5f9", 750);
  text(t.verdict, 108, 20, S.ev.errorCount ? "#fca5a5" : S.ev.warningCount || S.ev.status === "incomplete" ? "#fcd34d" : "#6ee7b7", 600);
  const step = Math.min(46, 400 / Math.max(1, t.rows.length));
  t.rows.forEach(([label, name], i) => {
    const y = 156 + i * step;
    text(label, y, 16, "#94a3b8", 550, x, 128);
    text(name, y, 20, "#e2e8f0", 600, x + 136, room - 136);
  });
  const accent = g.createLinearGradient(x, 0, x + 260, 0);
  accent.addColorStop(0, "#5eead4");
  accent.addColorStop(1, "#a78bfa");
  if (t.total) { text(t.total, 596, 46, accent, 780); text(t.sub, 628, 16, "#94a3b8"); }
  g.textAlign = "right";
  text("HoloRig", 628, 22, "#cbd5e1", 720, W - 44, 200);
  return cv;
}

export async function shareCard(picture: string): Promise<void> {
  let blob: Blob | null = null;
  try { blob = await new Promise<Blob | null>((r) => void drawCard(picture).then((c) => c.toBlob(r, "image/png"), () => r(null))); } catch { /* said below */ }
  if (!blob) { toast("The picture couldn't be saved"); return; }
  const url = URL.createObjectURL(blob), file = new File([blob], "my-pc-build.png", { type: "image/png" }), t = cardText();
  const sheet = matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [file] });
  const d = dialog(`<h2>A picture for your chat</h2><p>Your PC, its parts and the total. Made in your browser, nothing is uploaded.</p>
    <img class="card-pic" src="${url}" width="${W}" height="${H}" alt="${esc(`${t.name}: ${t.rows.map(([, n]) => n).join(", ")}${t.total ? `. Total ${t.total}` : ""}`)}">
    <div class="row-btns"><button class="btn close" type="button">Close</button>${sheet ? `<button class="btn sheet" type="button">Send it…</button>` : ""}<a class="btn primary" href="${url}" download="my-pc-build.png">${icon("save")} Save picture</a></div>`, "wide");
  d.querySelector(".sheet")?.addEventListener("click", async () => { try { await navigator.share({ files: [file], title: t.name }); closeDialog(); } catch { /* closed the sheet */ } });
  // the picture lives as long as the dialog
  new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); setTimeout(() => URL.revokeObjectURL(url), 10_000); } }).observe(document.body, { childList: true, subtree: true });
}
