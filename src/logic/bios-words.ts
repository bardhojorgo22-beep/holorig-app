/**
 * "Does this board need a BIOS update for this processor?" in words. Like fit-words.ts: the page is written with it, its
 * script uses it for every other pair, and the verdict itself comes from the builder's checker (scripts/content/bios-page.ts).
 * No imports: the page downloads no parts data.
 */
export interface BiosData {
  /** Socket of each processor and each board, in the order of the lists. */
  cpu: string[]; board: string[];
  /** For each processor one entry per board, separated by commas: a letter, the number of its sentence, "." and the number of its BIOS version. "" = other socket. */
  m: string[];
  text: string[];
  ver: string[];
  /** One letter per board: can it update without a processor? y, n, or u for unknown. */
  flash: string;
}
/** o works from the first BIOS, c works with the BIOS boards ship with today, m may need an update, b update it first, x other socket. */
export type BiosCode = "o" | "c" | "m" | "b" | "x";
export const BIOS_HEAD: Record<BiosCode, string> = { o: "No update needed.", c: "Almost certainly not.", m: "Maybe: it depends on how old the board in the box is.", b: "Yes, update it first.", x: "These two don't fit together." };
const FLASH: Record<string, string> = {
  y: "This board can update from a USB stick without a working processor.",
  n: "This board can't update without a working processor, so have the shop do it if it's needed.",
  u: "We don't know whether this board can update without a processor. Look for a Flashback button on its maker's page.",
};

export function biosWords(d: BiosData, i: number, j: number, cpu: string, board: string): [BiosCode, string, string] {
  if (d.cpu[i] !== d.board[j]) return ["x", BIOS_HEAD.x, `The ${cpu} needs an ${d.cpu[i]} board, and the ${board} has the ${d.board[j]} socket.`];
  const e = d.m[i].split(",")[j], code = e[0] as BiosCode, [t, v] = e.slice(1).split(".");
  const ver = v ? `This processor needs BIOS ${d.ver[+v]} or newer on this board.` : "";
  if (code === "o") return [code, BIOS_HEAD.o, "The board came out with or after this processor, so it knows it from the start."];
  if (code === "c") return [code, BIOS_HEAD.c, `${ver} Boards sold today usually come with it. If the PC doesn't start, that's the first thing to check. ${FLASH[d.flash[j]]}`.trim()];
  return [code, BIOS_HEAD[code], [d.text[+t], ver, "Ask the shop which BIOS the board has.", FLASH[d.flash[j]]].filter(Boolean).join(" ")];
}
