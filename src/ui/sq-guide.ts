/**
 * Albanian for "Build for me" (used by ui/sq.ts). A reason is often two or three sentences in one text, so each sentence
 * has its own entry here and a text is translated when every sentence in it is known.
 */
const n1 = (n: string, one: string, many: string) => `${n} ${n === "1" ? one : many}`;
type Say = (text: string) => string;
type Rule = [RegExp, (sq: Say, ...m: string[]) => string];

export const GUIDE_EXACT: { [en: string]: string } = {
};

const SENTENCES: Rule[] = [
  // the CPU
  [/^(\d+) cores are plenty for office work and study\.$/, (_, n) => `${n} bërthama mjaftojnë plotësisht për zyrë dhe shkollë.`],
  [/^(\d+) cores: enough to play and stream at the same time\.$/, (_, n) => `${n} bërthama: mjaft për të luajtur dhe transmetuar njëkohësisht.`],
  [/^(\d+) cores: exports and renders finish sooner with more of them\.$/, (_, n) => `${n} bërthama: sa më shumë të ketë, aq më shpejt mbaron eksportimi.`],
  [/^(\d+) cores, enough for games\.$/, (_, n) => `${n} bërthama, mjaft për lojëra.`],
  [/^(\d+) cores, enough for games with this graphics card\.$/, (_, n) => `${n} bërthama, mjaft për lojëra me këtë kartë grafike.`],
  [/^(.+), with (\d+) cores\.$/, (sq, s, n) => `${sq(s)}, me ${n} bërthama.`],
  [/^The graphics card could do a bit more with a faster CPU\.$/, () => "Me një CPU më të shpejtë, karta grafike do të jepte pak më shumë."],
  [/^It has graphics built in, so you don't need a graphics card\.$/, () => "Ka grafikë të integruar, ndaj nuk të duhet kartë grafike."],
  [/^It can also show a picture without your graphics card, which helps if you ever have to find a fault\.$/, () => "Jep pamje edhe pa kartën tënde grafike, gjë që ndihmon nëse duhet gjetur një defekt."],
  // the graphics card
  [/^(Smooth at \S+), with (\d+) GB of video memory\.$/, (sq, s, n) => `${sq(s)}, me ${n} GB memorie video.`],
  [/^It has (\d+) GB of video memory\.$/, (_, n) => `Ka ${n} GB memorie video.`],
  [/^(\d+) GB of video memory helps with previews, effects and exports\.$/, (_, n) => `${n} GB memorie video ndihmojnë te efektet dhe eksportimi.`],
  [/^The cheapest (.+) in our list\.$/, (_, x) => `${x} më e lirë në listën tonë.`],
  // the board
  [/^The right socket for this CPU \((\S+)\), with room for (\d+) fast drives?\.$/, (_, s, n) => `Ka soketin e duhur për këtë CPU (${s}) dhe vend për ${n1(n, "disk të shpejtë", "disqe të shpejta")}.`],
  [/^Wi-Fi is built in\.$/, () => "Wi-Fi është i integruar."],
  [/^No Wi-Fi: use a network cable or add an adapter\.$/, () => "Pa Wi-Fi: përdor kabllo rrjeti ose shto një adaptor."],
  // memory
  [/^(\d+) GB is plenty, even with lots of browser tabs open\.$/, (_, n) => `${n} GB mjaftojnë, edhe me shumë skeda të hapura.`],
  [/^(\d+) GB, because big photo and video projects fill memory fast\.$/, (_, n) => `${n} GB, sepse projektet e mëdha me foto dhe video e mbushin shpejt RAM-in.`],
  [/^(\d+) GB is a comfortable amount for new games\.$/, (_, n) => `${n} GB mjaftojnë mirë për lojërat e reja.`],
  [/^(\d+) GB is enough to start with\.$/, (_, n) => `${n} GB mjaftojnë për fillim.`],
  [/^If you upgrade one thing later, make it this\.$/, () => "Nëse më vonë përmirëson vetëm një gjë, le të jetë kjo."],
  [/^DDR4 saves about (.+) over DDR5 today\.$/, (_, x) => `Sot DDR4 kushton rreth ${x} më pak se DDR5.`],
  [/^The catch: there are no newer CPUs for this board\.$/, () => "E meta: për këtë pllakë nuk dalin më CPU të reja."],
  // the drive
  [/^([\d.]+ [GT]B): Windows, your programs and documents\.$/, (_, s) => `${s}: Windows, programet dhe dokumentet.`],
  [/^([\d.]+ [GT]B): room for footage and projects, on a fast drive\.$/, (_, s) => `${s}: vend për video dhe projekte, në një disk të shpejtë.`],
  [/^([\d.]+ [GT]B): room for a big game library\.$/, (_, s) => `${s}: vend për shumë lojëra.`],
  [/^([\d.]+ [GT]B): Windows and a good number of games\.$/, (_, s) => `${s}: Windows dhe mjaft lojëra.`],
  [/^([\d.]+ [GT]B): Windows and a few big games\.$/, (_, s) => `${s}: Windows dhe disa lojëra të mëdha.`],
  [/^You can add a second drive later\.$/, () => "Më vonë mund të shtosh një disk të dytë."],
  // the cooler
  [/^This CPU can use up to (\d+) W, so it gets a (\d+) mm liquid cooler\.$/, (_, w, r) => `Kjo CPU harxhon deri ${w} W, prandaj ka ftohje me ujë ${r} mm.`],
  [/^Bigger and quieter than the cooler that comes with the CPU\.$/, () => "Më i madh dhe më i qetë se ftohësi që vjen me CPU-në."],
  [/^This CPU comes without a cooler, so you need one\.$/, () => "Kjo CPU vjen pa ftohës, ndaj duhet një."],
  [/^It's bigger than it has to be, so it can stay quiet\.$/, () => "Është më i madh sesa duhet, ndaj punon qetë."],
  [/^It comes with the CPU, does the job and costs nothing extra\.$/, () => "Vjen me CPU-në, e bën punën dhe nuk kushton asgjë më shumë."],
  [/^A bigger one would be quieter\.$/, () => "Një më i madh do të ishte më i qetë."],
  // the power supply
  [/^The parts use about (\d+) W at most and this gives (\d+) W, so there's room to spare\.$/, (_, a, b) => `Pjesët harxhojnë rreth ${a} W në maksimum dhe ky jep ${b} W, pra ka rezervë.`],
  [/^That counts (\d+) W for your graphics card\.$/, (_, n) => `Këtu janë llogaritur ${n} W për kartën tënde grafike.`],
  [/^The graphics card's maker asks for (\d+) W\.$/, (_, n) => `Prodhuesi i kartës grafike kërkon ${n} W.`],
  [/^The test lab Cybenetics gives it an A for noise\.$/, () => "Laboratori Cybenetics i jep notën A për zhurmën."],
  // the case
  [/^Room for the ([\d.]+) mm graphics card and everything else here\.$/, (_, n) => `Ka vend për kartën grafike ${n} mm dhe për gjithçka tjetër.`],
  [/^There's room for a graphics card if you ever want one\.$/, () => "Ka vend për kartë grafike, nëse e do më vonë."],
  [/^Takes graphics cards up to ([\d.]+) mm long\.$/, (_, n) => `Pranon karta grafike deri ${n} mm të gjata.`],
  [/^(\d+) litres: smaller than a normal tower, and it still takes normal parts\.$/, (_, n) => `${n} litra: më e vogël se një kasë e zakonshme, por pranon pjesë normale.`],
  [/^(\d+) fans? comes? with it\.$/, (_, n) => `Vjen me ${n1(n, "ventilator", "ventilatorë")}.`],
  // where the budget shows
  [/^This isn't a (\S+) PC yet: its graphics card is smooth at (\S+)\.$/, (_, a, b) => `Kjo nuk është ende PC për ${a}: karta grafike është e rrjedhshme në ${b}.`],
  [/^A PC for (\S+) starts at about (.+) today\.$/, (_, a, x) => `Sot një PC për ${a} nis nga rreth ${x}.`],
  [/^To stay on budget it uses the cooler that comes with the CPU, (\d+) GB of memory and a (\d+) GB drive\.$/, (_, a, b) => `Për të mos kaluar buxhetin, përdor ftohësin që vjen me CPU-në, ${a} GB RAM dhe një disk ${b} GB.`],
  [/^All three are easy to upgrade later\.$/, () => "Të treja ndërrohen lehtë më vonë."],
  [/^(\d+) GB of memory keeps it on budget\.$/, (_, n) => `Me ${n} GB RAM mbetet brenda buxhetit.`],
  [/^More memory is the first thing to add later\.$/, () => "Më vonë, shto së pari RAM."],
  [/^For long 4K videos, 64 GB of memory would be better\.$/, () => "Për video të gjata 4K, 64 GB RAM do të ishin më mirë."],
  // what you get
  [/^New games at (\S+), smooth at high settings$/, (_, r) => `Lojërat e reja në ${r}, të rrjedhshme me cilësi të lartë`],
  [/^(\d+) cores for playing and streaming together$/, (_, n) => `${n} bërthama për të luajtur dhe transmetuar njëkohësisht`],
  [/^(\d+) cores for exports and renders$/, (_, n) => `${n} bërthama për eksportim`],
  [/^Quick with documents, browsing, calls and video$/, () => "E shpejtë për dokumente, internet, thirrje dhe video"],
  [/^Ready for your own graphics card$/, () => "Gati për kartën tënde grafike"],
  [/^(\d+) GB of memory and ([\d.]+ [GT]B) of storage$/, (_, a, b) => `${a} GB RAM dhe ${b} disk`],
  [/^(\d+) GB of memory$/, (_, a) => `${a} GB RAM`],
  [/^Wi-Fi built in$/, () => "Wi-Fi i integruar"],
  [/^No Wi-Fi: it needs a network cable or an adapter$/, () => "Pa Wi-Fi: duhet kabllo rrjeti ose adaptor"],
  // one build next to another
  [/^([\d.]+ [GT]B) of memory instead of ([\d.]+ [GT]B)$/, (_, a, b) => `${a} RAM në vend të ${b}`],
  [/^([\d.]+ [GT]B) of storage instead of ([\d.]+ [GT]B)$/, (_, a, b) => `Disk ${a} në vend të ${b}`],
  [/^(.+) instead of (.+)$/, (_, a, b) => `${a} në vend të ${b}`],
];

/** The Albanian text, or null when any sentence in it is unknown. */
export function guideText(text: string, sq: Say): string | null {
  const out: string[] = [];
  for (const s of text.split(/(?<=[.?!]) (?=[A-Z0-9])/)) {
    const hit = SENTENCES.find(([re]) => re.test(s));
    if (!hit) return null;
    out.push(hit[1](sq, ...hit[0].exec(s)!.slice(1)));
  }
  return out.join(" ");
}
