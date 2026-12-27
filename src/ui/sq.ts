/**
 * Albanian for a shop's builder (data/shops/<id>.json: "lang": "sq"). Loaded only there.
 * The page is written in English; this swaps each text as it appears, before it is painted. A text that isn't listed
 * stays English, so nothing breaks when a sentence changes (tests/sq.test.ts checks the ones customers meet first).
 * Still English on purpose: product names, and what a maker says in its own words (quoted).
 */
const EXACT: { [en: string]: string } = {
  // frame
  "Skip to the part list": "Kalo te lista e pjesëve", ", not a real shop": ", jo dyqan i vërtetë", "Beginner": "Fillestar", "mode": "",
  "Loading the 3D parts…": "Po ngarkohen pjesët 3D…", "Compatible": "Përputhen", "White case": "Kasë e bardhë", "Black case": "Kasë e zezë",
  "Drag to spin · scroll to zoom · click a part for its specs": "Tërhiqe për ta rrotulluar · kliko një pjesë për detaje",
  "Watch it get built": "Shiko si montohet", "Explode": "Ndaj pjesët", "Assemble": "Bashko pjesët", "Photo": "Foto", "Reset view": "Rikthe pamjen",
  "Off": "Fikur", "Subtle": "Lehtë", "Full": "Plot", "3D builder by": "Ndërtuesi 3D nga", "3D model credits": "Autorët e modeleve 3D", "Low graphics": "Grafikë e ulët", "Full graphics": "Grafikë e plotë",
  // first visit
  "New to this? Start here.": "Hera e parë? Fillo këtu.", "Next": "Tjetra", "Skip": "Kapërce", "Close": "Mbyll",
  "A PC is eight parts that plug together. This one is already complete, so you can change it without starting from nothing.": "Një PC ka tetë pjesë që lidhen bashkë. Kjo është e plotë, kështu që mund ta ndryshosh pa filluar nga zeroja.",
  "Swap anything you like": "Ndrysho çfarë të duash", "Tap a part to see others. A green tick means it fits what you have.": "Prek një pjesë për të parë të tjerat. Shenja e gjelbër do të thotë që përshtatet.",
  "You can't break it": "Nuk e prish dot", "Pick something that doesn't fit and we say why, in plain words, and offer to fix it.": "Nëse zgjedh diçka që nuk përshtatet, të themi pse, thjesht, dhe të ofrojmë ta rregullojmë.",
  "See how it goes together": "Shiko si montohet", "Watch your exact PC being built, step by step. Or tell us your budget and we pick the parts.": "Shiko PC-në tënde të montohet hap pas hapi. Ose na thuaj buxhetin dhe i zgjedhim ne pjesët.",
  "How it works": "Si funksionon", "Tap a part to change it.": "Prek një pjesë për ta ndryshuar.", "The green light means everything fits.": "Drita e gjelbër do të thotë që gjithçka përputhet.",
  "Show me around": "Më trego si funksionon",
  // sections
  "Start from a build": "Fillo nga një PC gati", "Build for me": "Zgjidhe ti për mua", "Budget": "Buxheti", "1080p gaming": "Lojëra 1080p", "1440p gaming": "Lojëra 1440p", "4K gaming": "Lojëra 4K",
  "Creator": "Video dhe dizajn", "Small form factor": "PC e vogël", "Small & affordable": "E vogël dhe e lirë",
  "Compatibility": "Përputhshmëria", "Hide notes": "Fshih shënimet", "Parts": "Pjesët", ", change": ", ndrysho", "Add another drive": "Shto një disk tjetër", "+ Choose": "+ Zgjidh",
  "CPU cooler": "Ftohësi i CPU-së", "CPU Cooler": "Ftohësi i CPU-së", "Motherboard": "Motherboard", "Memory": "RAM", "Graphics card": "Karta grafike", "Storage": "Disku", "Power supply": "Ushqyesi", "Case": "Kasa", "Case fans": "Ventilatorët e kasës",
  "Processor (CPU)": "Procesori (CPU)", "Memory (RAM)": "Memoria (RAM)", "Graphics Card (GPU)": "Karta grafike (GPU)", "Storage (SSD)": "Disku (SSD)", "Power Supply (PSU)": "Ushqyesi (PSU)", "PC Case": "Kasa", "Case Fans": "Ventilatorët e kasës",
  "The brain: runs your programs and game logic.": "Truri: vë në punë programet dhe lojërat.", "Pulls heat off the CPU so it stays fast and safe.": "E ftoh CPU-në që të punojë shpejt dhe pa rrezik.",
  "The main board every other part plugs into.": "Pllaka ku lidhen të gjitha pjesët e tjera.", "Fast short-term memory for what's running right now.": "Memorie e shpejtë për programet që janë hapur tani.",
  "Draws every frame you see; matters most for games.": "Krijon çdo pamje në ekran; më e rëndësishmja për lojërat.", "Keeps your system, games and files when powered off.": "Ruan Windows-in, lojërat dhe skedarët.",
  "Turns wall power into safe power for every part.": "E kthen rrymën e prizës në rrymë të sigurt për çdo pjesë.", "Holds and protects the parts and moves cool air.": "Mban dhe mbron pjesët dhe qarkullon ajrin.", "Push cool air in and warm air out of the case.": "Fusin ajër të freskët dhe nxjerrin të ngrohtin.",
  "Air tower": "Ftohje me ajër", "Out of stock": "S'ka gjendje",
  "One of the fastest CPUs for games": "Ndër CPU-të më të shpejta për lojëra", "Among the fastest for games": "Ndër më të shpejtat për lojëra", "Very fast in games": "Shumë e shpejtë në lojëra", "Fast in games": "E shpejtë në lojëra", "Good for everyday gaming": "E mirë për lojëra të përditshme",
  "Smooth at 1080p": "E rrjedhshme në 1080p", "Smooth at 1440p": "E rrjedhshme në 1440p", "Smooth at 4K": "E rrjedhshme në 4K",
  "Liquid cooler": "Ftohje me ujë", "Show unpriced parts": "Shfaq edhe pjesët pa çmim", "RAM clearance": "Hapësira për RAM-in", "Rated for": "Deri në", "board power": "konsumi i kartës",
  "ATX 3.x power supply": "Ushqyes ATX 3.x", "Card maker's recommended PSU": "Ushqyesi që rekomandon prodhuesi i kartës", "Recommended (rounded up to 50 W)": "Rekomandohen (rrumbullakosur në 50 W)", "× 1.25 headroom": "× 1.25 rezervë",
  // don't forget
  "Don't forget": "Mos harro", "Windows, monitor, keyboard, mouse, thermal paste": "Windows, monitori, tastiera, mausi, pasta termike", "Monitor": "Monitori", "Keyboard and mouse": "Tastiera dhe mausi", "Thermal paste": "Pasta termike",
  "Not included with parts. You can install it from a USB stick; it needs a licence.": "Nuk vjen me pjesët. Instalohet nga një USB dhe kërkon licencë.", "Match it to the graphics card: 1080p, 1440p or 4K.": "Zgjidhe sipas kartës grafike: 1080p, 1440p ose 4K.",
  "Any USB ones work.": "Çdo model me USB punon.", "Goes between the CPU and its cooler. Many coolers come with some: check the box.": "Vihet mes CPU-së dhe ftohësit. Shumë ftohës e kanë në kuti: kontrolloje.",
  // fit and power
  "Fit & power": "Përmasat dhe fuqia", "Fit": "Përmasat", "Cooler height": "Lartësia e ftohësit", "Graphics card length": "Gjatësia e kartës grafike", "Graphics card slots": "Slotet e kartës grafike", "Graphics card thickness": "Trashësia e kartës grafike", "Graphics card height": "Lartësia e kartës grafike", "Power supply length": "Gjatësia e ushqyesit", "RAM under the cooler": "RAM-i nën ftohës",
  "How we estimate power": "Si e llogarisim fuqinë", "Everything else": "Të tjerat", "Estimated load": "Konsumi i vlerësuar", "I need Wi-Fi": "Më duhet Wi-Fi", "Small build (SFF) mode": "PC e vogël (SFF)", "My saved builds": "PC-të e ruajtura", "Compare builds": "Krahaso PC-të",
  "Build total": "Totali", "Total": "Totali", "Copy link": "Kopjo linkun", "Share": "Shpërnda", "Save": "Ruaj", "Cancel": "Anulo",
  // build for me
  "Tell us your budget and what the PC is for. We'll pick a complete, compatible build from our parts list and say why each part is there.": "Na thuaj buxhetin dhe për çfarë të duhet PC-ja. Zgjedhim një PC të plotë, me pjesë që përputhen, dhe të themi pse.",
  "Gaming at 1080p": "Lojëra në 1080p", "Most monitors; the most for your money.": "Për shumicën e monitorëve: më shumë për paratë e tua.", "Most monitors; the best value per dollar.": "Për shumicën e monitorëve: më shumë për paratë e tua.", "Gaming at 1440p": "Lojëra në 1440p", "Sharper, high-refresh monitors.": "Për monitorë më të qartë dhe më të shpejtë.",
  "Gaming at 4K": "Lojëra në 4K", "Big screens and the highest settings.": "Ekrane të mëdha dhe cilësia më e lartë.", "Gaming + streaming": "Lojëra + streaming", "Play and stream at the same time: more CPU cores.": "Luaj dhe transmeto njëkohësisht: më shumë bërthama.",
  "Video & photo editing": "Montazh video dhe foto", "Lots of cores, RAM and fast storage.": "Shumë bërthama, RAM dhe disk i shpejtë.", "Office & study": "Zyrë dhe shkollë", "Quiet, cheap, no graphics card needed.": "E qetë, e lirë, pa kartë grafike.",
  "Find my build": "Gjej PC-në time", "Use this build": "Përdor këtë PC", "Checking combinations…": "Po kontrollojmë kombinimet…", "In the box": "Në kuti",
  "This budget is tight for that use, so the graphics card is a class lower than we'd like. Raise the budget for a stronger card.": "Buxheti është i ngushtë për këtë përdorim, prandaj karta grafike është një klasë më poshtë. Rrite buxhetin për një kartë më të fortë.",
  "No extra cooler: the one in the CPU's box is enough for office work.": "Pa ftohës shtesë: ai në kutinë e CPU-së mjafton për zyrë.", "No extra cooler: the one in the CPU's box works, and saves money. A bigger one would be quieter.": "Pa ftohës shtesë: ai në kutinë e CPU-së punon dhe kursen para. Një më i madh do të ishte më i qetë.",
  // send, save
  "They get this list and can confirm the price and stock. You can change the text before you send it.": "Dyqani merr këtë listë dhe konfirmon çmimin dhe gjendjen. Mund ta ndryshosh tekstin para se ta dërgosh.",
  "This is a demo, so nothing is sent. In a real shop, this opens WhatsApp or e-mail with the list below.": "Kjo është demo, ndaj nuk dërgohet asgjë. Në një dyqan të vërtetë hapet WhatsApp ose e-mail me listën më poshtë.",
  "Copy this list and send it to the shop.": "Kopjoje këtë listë dhe dërgoja dyqanit.", "Copy text": "Kopjo tekstin", "Copied": "U kopjua", "Copying…": "Po kopjohet…",
  "Save this build": "Ruaj këtë PC", "Saved in this browser only. Nothing is sent anywhere.": "Ruhet vetëm në këtë shfletues. Nuk dërgohet asgjëkund.", "My builds": "PC-të e mia", "Builds you saved in this browser. Nothing is sent anywhere.": "PC-të që ke ruajtur në këtë shfletues. Nuk dërgohet asgjë.",
  "No saved builds yet. Use Save to keep one.": "Ende asnjë PC e ruajtur. Përdor Ruaj.", "Open": "Hap", "Rename": "Riemërto", "Compare…": "Krahaso…",
  "Link copied: anyone with it sees this build": "Linku u kopjua: kushdo që e ka e sheh këtë PC", "Saved. Find it under My builds": "U ruajt. E gjen te PC-të e mia", "Couldn't save: this browser blocks storage": "Nuk u ruajt: shfletuesi e bllokon ruajtjen", "Couldn't copy: select the text and copy it yourself": "Nuk u kopjua: zgjidhe tekstin dhe kopjoje vetë",
  // part panel and picker
  "Back to build": "Kthehu te PC-ja", "In this build": "Në këtë PC", "Fits the rest of this build: no problems found.": "Përputhet me pjesët e tjera: asnjë problem.", "Show all specs": "Shfaq të gjitha specifikimet", "Change": "Ndrysho", "Remove": "Hiq",
  "Specs from the maker:": "Specifikimet nga prodhuesi:", "unverified": "e pakonfirmuar", "Type": "Lloji", "Height": "Lartësia", "Sockets": "Soketet", "Fans": "Ventilatorët", "Not stated": "Nuk jepet", "Not published": "Nuk publikohet", "Yes": "Po", "No": "Jo",
  "Clear filters": "Hiq filtrat", "Speed (MT/s)": "Shpejtësia (MT/s)", "Capacity": "Kapaciteti", "Fastest first": "Më të shpejtat së pari", "Redo": "Ribëje", "Start empty": "Fillo bosh",
  "Undo (Ctrl+Z)": "Kthe mbrapsht (Ctrl+Z)", "Redo (Ctrl+Shift+Z)": "Ribëje (Ctrl+Shift+Z)", "Take every part out and choose them yourself": "Hiqi të gjitha pjesët dhe zgjidhi vetë",
  "Filters": "Filtrat", "Brand": "Marka", "Max price": "Çmimi maksimal", "Any": "Të gjitha", "Price: low to high": "Çmimi: nga më i ulëti", "Price: high to low": "Çmimi: nga më i larti", "Name": "Emri", "Performance class": "Klasa e performancës",
  "Show compatible only": "Shfaq vetëm ato që përputhen", "Fits": "Përputhet", "Won't fit": "Nuk përputhet", "Fits, with a heads-up": "Përputhet, me një vërejtje", "Pick": "Zgjidh", "Current": "E zgjedhur",
  "No parts match these filters.": "Asnjë pjesë nuk i plotëson këta filtra.",
  // fixes
  "Fix it for me": "Rregulloje automatikisht", "Keep going": "Vazhdo", "Undo": "Kthe mbrapsht", "Same price.": "I njëjti çmim.", "Swapped the power supply.": "Ushqyesi u ndryshua.",
  // the nine steps
  "Back": "Mbrapa", "Pause": "Ndalo", "Play": "Luaj", "Watch again": "Shiko sërish", "Done": "Gati",
  "Open up the case": "Hap kasën", "Put the glass somewhere soft. A tiled floor can shatter it.": "Vendose xhamin mbi diçka të butë. Në pllaka mund të thyhet.",
  "Slide in the power supply": "Fut ushqyesin", "Point its fan at a vent, and leave it unplugged from the wall until the end.": "Ktheje ventilatorin nga vrimat e ajrit dhe mos e lidh në prizë deri në fund.",
  "Screw in the motherboard": "Vidhos motherboard-in", "Many builders fit the next few parts on a table first. It's the same steps with more room.": "Shumë vetë i montojnë pjesët e tjera në tavolinë më parë. Hapat janë të njëjtë, me më shumë vend.",
  "Drop in the CPU": "Vendos CPU-në", "Never push. If it doesn't sit flat by its own weight, it's turned the wrong way.": "Mos e shty kurrë. Nëse nuk ulet vetë rrafsh, është kthyer gabim.",
  "Fit the cooler": "Monto ftohësin", "Peel off the plastic film, and use a pea-sized dot of thermal paste if none is pre-applied.": "Hiqi plastikën dhe vendos pak pastë termike, sa një kokërr bizele, nëse nuk e ka vetë.",
  "Click in the memory": "Fut RAM-in", "Open the clips, line up the notch and press both sticks down until the clips snap shut.": "Hap kapëset, përputh të çarën dhe shtypi të dy modulet derisa të kërcasin kapëset.", "With four slots, use the second and fourth from the CPU. The board's manual shows which.": "Me katër slote, përdor të dytin dhe të katërtin nga CPU-ja. Manuali i pllakës e tregon.",
  "Add the drive": "Shto diskun", "If the board has a metal cover, peel the film off its pad before putting it back.": "Nëse pllaka ka mbulesë metalike, hiqi shtresën mbrojtëse para se ta kthesh në vend.",
  "Seat the graphics card": "Vendos kartën grafike", "Plug in its power cable all the way, with no gap showing.": "Fute kabllon e rrymës deri në fund, pa asnjë hapësirë.",
  "Plug in and press the button": "Lidhe dhe ndize", "Connect the power cables, close the side panel, plug the screen into the graphics card and switch it on.": "Lidh kabllot e rrymës, mbyll panelin anësor, lidh ekranin te karta grafike dhe ndize.", "Screen stays black? Check that the cable is in the graphics card, not the motherboard.": "Ekrani mbetet i zi? Kontrollo që kablloja është te karta grafike, jo te motherboard-i.",
  // warning titles
  "CPU doesn't fit this motherboard": "CPU-ja nuk përputhet me këtë motherboard", "CPU doesn't support this memory type": "CPU-ja nuk e mbështet këtë lloj RAM-i", "Wrong memory type for this board": "Lloj i gabuar RAM-i për këtë pllakë", "Too many memory sticks": "Shumë module RAM",
  "More memory than the board supports": "Më shumë RAM sesa mban pllaka", "More memory than the CPU supports": "Më shumë RAM sesa mban CPU-ja", "Two kits instead of one": "Dy komplete RAM në vend të një kompleti", "Four sticks run slower": "Katër module punojnë më ngadalë", "Turn on EXPO/XMP for the full speed": "Aktivizo EXPO/XMP për shpejtësinë e plotë",
  "Cooler doesn't fit this CPU socket": "Ftohësi nuk përputhet me soketin e CPU-së", "Cooler is too tall for the case": "Ftohësi është shumë i lartë për kasën", "Cooler fits, but only just": "Ftohësi hyn, por mezi", "Cooler may struggle at full boost": "Ftohësi mund të mos mjaftojë në ngarkesë të plotë", "This CPU doesn't come with a cooler": "Kjo CPU nuk vjen me ftohës", "Uses the boxed cooler": "Përdor ftohësin e kutisë", "RAM is taller than the cooler's clearance": "RAM-i është më i lartë se hapësira nën ftohës", "No room for this radiator": "Nuk ka vend për këtë radiator",
  "Graphics card is too long for the case": "Karta grafike është shumë e gjatë për kasën", "Graphics card is too thick for the case": "Karta grafike është shumë e trashë për kasën", "Graphics card is too tall for the case": "Karta grafike është shumë e lartë për kasën", "Graphics card fits, but it's tight": "Karta grafike hyn, por ngushtë", "Motherboard doesn't fit this case": "Motherboard-i nuk hyn në këtë kasë",
  "Power supply is too weak": "Ushqyesi është shumë i dobët", "Not much power headroom": "Pak rezervë fuqie", "Below the card maker's PSU size": "Nën fuqinë që rekomandon prodhuesi i kartës", "Not enough PCIe power cables": "S'ka mjaft kabllo rryme PCIe", "Power supply doesn't fit this case": "Ushqyesi nuk hyn në këtë kasë", "Power supply is too long for the case": "Ushqyesi është shumë i gjatë për kasën", "Much bigger power supply than needed": "Ushqyes shumë më i madh sesa duhet", "An ATX 3.x PSU is recommended": "Rekomandohet ushqyes ATX 3.x", "Use the 16-pin adapter from the box": "Përdor adaptorin 16-pin të kutisë", "Seat the 16-pin plug fully": "Fute kabllon 16-pin deri në fund", "Little room for PSU cables": "Pak vend për kabllot e ushqyesit",
  "More M.2 drives than slots": "Më shumë disqe M.2 sesa slote", "Not enough SATA ports": "S'ka mjaft porta SATA", "Board has no Wi-Fi": "Pllaka nuk ka Wi-Fi", "No display output": "S'ka dalje për ekranin", "More fans than fan positions": "Më shumë ventilatorë sesa vende",
  "This board may need a BIOS update": "Kjo pllakë mund të kërkojë përditësim BIOS-i", "May need a BIOS update": "Mund të kërkojë përditësim BIOS-i", "Update the BIOS first": "Përditëso BIOS-in më parë", "Check the BIOS version for this CPU": "Kontrollo versionin e BIOS-it për këtë CPU", "Windows 11: turn on TPM if needed": "Windows 11: aktivizo TPM nëse duhet",
  "Rough guide: the CPU may hold this card back": "Orientim: CPU-ja mund ta kufizojë këtë kartë", "Rough guide: the card is the weaker part": "Orientim: karta grafike është pjesa më e dobët",
  "Front USB-C port won't work": "Porta USB-C përpara nuk do të punojë", "Use separate cables for each 8-pin plug": "Përdor kabllo të veçantë për çdo lidhës 8-pin", "XMP-only kit on AMD": "RAM vetëm me XMP në AMD", "PSU can't power this card's 16-pin plug": "Ushqyesi nuk e furnizon dot lidhësin 16-pin të kartës",
  "Needs an SFX-to-ATX bracket": "Duhet mbajtëse SFX në ATX", "BIOS Flashback: you can update without a CPU": "BIOS Flashback: përditësohet edhe pa CPU", "No BIOS Flashback on this board": "Kjo pllakë s'ka BIOS Flashback", "Update the BIOS for this CPU's stability fix": "Përditëso BIOS-in për stabilitetin e kësaj CPU-je",
  "Low-profile cooler on a high-power CPU": "Ftohës i ulët për një CPU të fuqishme", "Small board, high-power CPU": "Pllakë e vogël, CPU e fuqishme", "Drive is too long for the M.2 slots": "Disku është shumë i gjatë për slotet M.2", "Fewer PCIe lanes with Ryzen 8000": "Më pak linja PCIe me Ryzen 8000",
  "A620 boards: EXPO only on some models": "Pllakat A620: EXPO vetëm në disa modele", "Front radiator: tubes at the bottom": "Radiatori përpara: tubat poshtë", "May need a BIOS update for Ryzen 5000": "Mund të kërkojë përditësim BIOS-i për Ryzen 5000", 'Not enough 3.5" drive bays': 'S\'ka mjaft vende për disqe 3.5"',
  // extras
  "Extras": "Shtesa", "Extra": "Shtesë", "Not part of the compatibility check.": "Nuk kontrollohen për përputhshmëri.",
  // the printed offer, demo links
  "Demo: not an offer from the shop.": "Demo: jo ofertë nga dyqani.",
  ", made from a price list": ", nga një listë çmimesh",
  "Print offer": "Printo ofertën",
  "PC offer": "Ofertë për PC",
  "Demo: not a real shop or offer.": "Demo: jo dyqan apo ofertë e vërtetë.",
  "Customer:": "Klienti:",
  "Product": "Produkti",
  "Part": "Pjesa",
  "Price": "Çmimi",
  "Check before buying:": "Kontrollo para blerjes:",
  "The shop confirms the price and stock.": "Çmimin dhe gjendjen i konfirmon dyqani.",
  "The picture is a 3D model; the real parts can look different.": "Fotoja është një model 3D; pjesët e vërteta mund të duken ndryshe.",
  // why it matters, and what to do
  "Windows 11 setup checks for it.": "Instalimi i Windows 11 e kontrollon.",
  "If setup complains, enable fTPM/PTT in the BIOS.": "Nëse instalimi jep gabim, aktivizo fTPM/PTT në BIOS.",
  "We placed it in the best spot in 3D.": "E vendosëm në vendin më të mirë në 3D.",
  "Follow the orientation above.": "Ndiq pozicionin e mësipërm.",
  "Pick an AIO with a smaller radiator, an air cooler, or a case that takes it.": "Zgjidh një ftohës me ujë me radiator më të vogël, një ftohës me ajër ose një kasë që e pranon.",
  "Ask the shop to update it, or pick a board with BIOS Flashback.": "Kërkoji dyqanit ta përditësojë, ose zgjidh një pllakë me BIOS Flashback.",
  "Put the BIOS file on a USB stick, plug it into the marked port and press the Flashback button.": "Vendos skedarin e BIOS-it në një USB, fute në portën e shënuar dhe shtyp butonin Flashback.",
  "Use M.2 drives instead, or a case with more bays.": "Përdor disqe M.2, ose një kasë me më shumë vende.",
  "Use fewer fans (the case may already include some).": "Përdor më pak ventilatorë (kasa mund t'i ketë disa vetë).",
  "Check the PSU includes a bracket, or buy one.": "Kontrollo nëse ushqyesi e ka mbajtësen, ose bli një.",
  "A shorter (or fully modular) PSU is easier.": "Më lehtë me një ushqyes më të shkurtër (ose plotësisht modular).",
  "Fine if you don't need it; otherwise pick a board with a USB-C header.": "S'ka problem nëse nuk të duhet; përndryshe zgjidh një pllakë me lidhës USB-C.",
  "A slightly shorter cooler is safer.": "Një ftohës pak më i ulët është më i sigurt.",
  "Optional: add a tower cooler.": "Sipas dëshirës: shto një ftohës kullë.",
  "Pick a bigger cooler for sustained heavy work.": "Zgjidh një ftohës më të madh për punë të rënda e të gjata.",
  "Check the BIOS version (shops often list it) or update it first.": "Kontrollo versionin e BIOS-it (pyet dyqanin) ose përditësoje më parë.",
  "If the PC doesn't start, update the BIOS. This board has BIOS Flashback, so you can do it from a USB stick without a working CPU.": "Nëse PC-ja nuk ndizet, përditëso BIOS-in. Kjo pllakë ka BIOS Flashback, ndaj bëhet nga një USB edhe pa një CPU që punon.",
  "Update the BIOS before installing the CPU, or pick an 800-series board (B850, X870).": "Përditëso BIOS-in para se të vendosësh CPU-në, ose zgjidh një pllakë të serisë 800 (B850, X870).",
  "Update the BIOS before installing the CPU.": "Përditëso BIOS-in para se të vendosësh CPU-në.",
  "Fine for most builds; for many drives or a fast GPU, pick a Ryzen 7000/9000.": "Mjafton për shumicën; për shumë disqe ose një kartë të shpejtë zgjidh Ryzen 7000/9000.",
  "Install the board maker's latest BIOS (with microcode 0x12B or newer) before you use the PC.": "Instalo BIOS-in më të ri të prodhuesit (me mikrokod 0x12B ose më të ri) para se ta përdorësh PC-në.",
  "Nothing to do.": "Nuk ke nevojë të bësh asgjë.",
  "Pick a lower-power CPU or a bigger cooler if the case allows.": "Zgjidh një CPU që harxhon më pak, ose një ftohës më të madh nëse e lejon kasa.",
  "Good case airflow helps.": "Ndihmon një kasë me ajrosje të mirë.",
  "Only matters if you plan to use that slot or port.": "Ka rëndësi vetëm nëse do ta përdorësh atë slot ose portë.",
  "A stronger CPU, or save on the card.": "Një CPU më e fortë, ose kurse te karta.",
  "Move budget from the CPU to the card.": "Kalo një pjesë të buxhetit nga CPU-ja te karta.",
  "Pick a power supply with a native 12V-2x6 cable.": "Zgjidh një ushqyes me kabllo 12V-2x6.",
  "Check it again after cable management.": "Kontrolloje sërish pasi të rregullosh kabllot.",
  "Run one cable per plug.": "Një kabllo për çdo lidhës.",
  "Check the board supports EXPO, or pick a B650/B850 board.": "Kontrollo nëse pllaka mbështet EXPO, ose zgjidh një B650/B850.",
  "Prefer a kit with EXPO.": "Më mirë një RAM me EXPO.",
  "One BIOS setting: EXPO (AMD) or XMP (Intel).": "Një cilësim në BIOS: EXPO (AMD) ose XMP (Intel).",
  "Nothing to do: you'd only notice when copying very large files.": "Nuk ke nevojë të bësh asgjë: vihet re vetëm kur kopjon skedarë shumë të mëdhenj.",
  "Use fewer, bigger drives, or a board with more M.2 slots.": "Përdor më pak disqe, por më të mëdha, ose një pllakë me më shumë slote M.2.",
  "The radiator has to be screwed to a fan mount of its size.": "Radiatori vidhoset në një vend ventilatorësh me të njëjtën madhësi.",
  "The radiator needs a mount of its size.": "Radiatorit i duhet një vend me madhësinë e tij.",
  "Air collects at the highest point; if that's the pump, it gets noisy.": "Ajri mblidhet në pikën më të lartë; nëse aty është pompa, bën zhurmë.",
  "A BIOS update normally needs a CPU the old BIOS already supports.": "Zakonisht përditësimi i BIOS-it kërkon një CPU që BIOS-i i vjetër e njeh.",
  "Each drive needs a bay or mount.": "Çdo disk kërkon vendin e vet.",
  "a CPU": "CPU", "a motherboard": "motherboard", "memory (RAM)": "RAM", "a storage drive": "disk", "a power supply": "ushqyes", "a case": "kasë", "a CPU cooler": "ftohës CPU-je", "a graphics card": "kartë grafike",
  "A PC needs all of these to run.": "PC-së i duhen të gjitha këto që të punojë.", "Pick them in the list.": "Zgjidhi te lista.",
  "The extra fans have nowhere to go.": "Ventilatorët shtesë s'kanë ku vendosen.",
  "The card won't fit between the slot and the front of the case.": "Karta nuk hyn mes slotit dhe pjesës së përparme të kasës.",
  "The card's cooler won't fit.": "Ftohësi i kartës nuk hyn.",
  "The screw holes and the size don't match.": "Vrimat e vidave dhe madhësia nuk përputhen.",
  "It's physically too big for the PSU bay.": "Është më i madh se vendi i ushqyesit.",
  "The screw holes are in different places.": "Vrimat e vidave janë në vende të tjera.",
  "Cables need room to bend out of the PSU.": "Kabllove u duhet vend për t'u përkulur.",
  "It won't fit in the PSU bay.": "Nuk hyn në vendin e ushqyesit.",
  "The port connects to the board through that header.": "Porta lidhet me pllakën përmes atij lidhësi.",
  "The side panel won't close.": "Paneli anësor nuk mbyllet.",
  "Very tight: the panel may press on the fan.": "Shumë ngushtë: paneli mund ta shtypë ventilatorin.",
  "It can't be mounted on this CPU.": "Nuk montohet dot mbi këtë CPU.",
  "A CPU can't run without a cooler.": "CPU-ja nuk punon dot pa ftohës.",
  "Boxed coolers are basic.": "Ftohësit që vijnë në kuti janë të thjeshtë.",
  "An undersized cooler runs loud and the CPU boosts less.": "Një ftohës i vogël bën zhurmë dhe CPU-ja punon më ngadalë.",
  "An old BIOS won't start with a Ryzen 5000 CPU.": "Me një BIOS të vjetër PC-ja nuk ndizet me Ryzen 5000.",
  "With an older BIOS the PC won't start with this CPU.": "Me një BIOS më të vjetër PC-ja nuk ndizet me këtë CPU.",
  "Ryzen 8000 chips have fewer PCIe lanes than Ryzen 7000/9000.": "Ryzen 8000 ka më pak linja PCIe se Ryzen 7000/9000.",
  "Without the update, these CPUs can become unstable over time.": "Pa përditësimin, këto CPU mund të bëhen të paqëndrueshme me kalimin e kohës.",
  "Boards with an older BIOS won't start with this CPU.": "Pllakat me BIOS më të vjetër nuk ndizen me këtë CPU.",
  "A CPU only fits a board with the same socket; it won't go in at all.": "CPU-ja hyn vetëm në një pllakë me të njëjtin soket; ndryshe nuk futet fare.",
  "PCIe is backward compatible.": "PCIe punon edhe me versionet më të vjetra.",
  "Small coolers can't move that much heat.": "Ftohësit e vegjël nuk e largojnë dot aq nxehtësi.",
  "The power circuitry has less cooling.": "Qarku i energjisë ftohet më pak.",
  "The board shares lanes between them.": "Pllaka i ndan linjat mes tyre.",
  "Balanced parts give the best value.": "Pjesët e balancuara ia vlejnë më shumë.",
  "The PC can shut down under load or not start.": "PC-ja mund të fiket në ngarkesë ose të mos ndizet.",
  "Makers size this for power spikes and a typical system.": "Prodhuesit e llogarisin për kulmet e konsumit dhe një PC të zakonshme.",
  "You pay for watts you won't use.": "Paguan për vat që nuk i përdor.",
  "Graphics cards spike above their rating, and PSUs run best well below their limit.": "Kartat grafike kanë kulme mbi vlerën e tyre, dhe ushqyesit punojnë më mirë larg kufirit.",
  "The card won't get enough power to start.": "Karta nuk merr mjaft energji për t'u ndezur.",
  "A half-seated 16-pin plug can overheat.": "Një lidhës 16-pin i futur përgjysmë mund të mbinxehet.",
  "Without every plug connected, the card won't start.": "Nëse nuk lidhen të gjitha kabllot, karta nuk ndizet.",
  "Seasonic recommends separate PCIe cables for cards above 225 W.": "Seasonic rekomandon kabllo PCIe të veçanta për kartat mbi 225 W.",
  "Without EXPO the kit runs at the CPU's official speed.": "Pa EXPO, RAM-i punon me shpejtësinë zyrtare të CPU-së.",
  "The speed profile may not load cleanly on the other platform.": "Profili i shpejtësisë mund të mos punojë mirë në platformën tjetër.",
  "New memory starts at a safe default speed.": "RAM-i i ri nis me një shpejtësi të sigurt, më të ulët.",
  "The CPU's memory controller can't use it.": "CPU-ja nuk e përdor dot.",
  "The sticks won't physically go in.": "Modulet nuk hyjnë fare në slot.",
  "PCIe is backward compatible; the slot sets the speed.": "PCIe punon edhe me versionet më të vjetra; shpejtësinë e cakton sloti.",
  "Each M.2 drive needs its own slot.": "Çdo disk M.2 kërkon slotin e vet.",
  "There's no screw point that far out.": "S'ka vrimë vide aq larg.",
  "The maker's page didn't confirm one of the specs behind this. Check it before you buy.": "Faqja e prodhuesit nuk konfirmon një nga këto vlera. Verifikoje para se të blesh.",
  "Why it matters:": "Pse ka rëndësi:",
  "How to fix:": "Si rregullohet:",
  "Why, and what to do": "Pse, dhe çfarë të bësh",
  "Fix it: one click": "Rregulloje me një klik",
  "Swap the power supply": "Ndrysho ushqyesin",
  "Keep mine": "Mbaj timin",
  "You can keep building and come back to this.": "Mund të vazhdosh dhe t'i kthehesh më vonë.",
  "Size": "Madhësia",
  "Interface": "Lidhja",
  "Search": "Kërko",
  "Nothing here fits the parts you already picked. Turn off “Show compatible only” to see everything.": "Asgjë këtu nuk përputhet me pjesët që ke zgjedhur. Çaktivizo “Shfaq vetëm ato që përputhen” për t'i parë të gjitha.",
  // warnings, explained
  "Windows 11 needs TPM 2.0 and Secure Boot. All AM4, AM5, LGA1700 and LGA1851 boards have firmware TPM (AMD fTPM / Intel PTT), which may need turning on in the BIOS.": "Windows 11 kërkon TPM 2.0 dhe Secure Boot. Të gjitha pllakat AM4, AM5, LGA1700 dhe LGA1851 e kanë TPM-në (AMD fTPM / Intel PTT), por mund të duhet ta aktivizosh në BIOS.",
  "Push the 16-pin plug in all the way until it clicks, with no gap.": "Shtype kabllon 16-pin derisa të kërcasë, pa asnjë hapësirë.",
  "The board maker's CPU list names a minimum BIOS for this CPU. Boards sold today almost always ship with it.": "Lista e prodhuesit të pllakës kërkon një version minimal BIOS-i për këtë CPU. Pllakat që shiten sot pothuajse gjithmonë e kanë.",
  "The case's front USB-C port needs a USB-C front header, and this board has none.": "Porta USB-C përpara në kasë kërkon një lidhës USB-C që kjo pllakë nuk e ka.",
  "The CPU is in a much higher class than the graphics card. For gaming, a stronger card usually helps more. A rough guide, not a benchmark.": "CPU-ja është e një klase shumë më të lartë se karta grafike. Për lojëra, zakonisht ndihmon më shumë një kartë më e fortë. Orientim, jo matje.",
  "This graphics card is in a much higher class than the CPU. In CPU-heavy games the CPU may limit it. A rough guide, not a benchmark: check real reviews for your games.": "Karta grafike është e një klase shumë më të lartë se CPU-ja. Në disa lojëra CPU-ja mund ta kufizojë. Orientim, jo matje: shiko teste të vërteta për lojërat e tua.",
  "Most XMP kits work on AMD, but EXPO kits are tested for it.": "Shumica e RAM-eve me XMP punojnë në AMD, por ato me EXPO janë testuar për të.",
  "An SFX power supply in a case built for ATX units needs an adapter bracket (often in the PSU's box).": "Një ushqyes SFX në një kasë për ATX kërkon një mbajtëse përshtatëse (shpesh vjen në kutinë e ushqyesit).",
  "This board has BIOS Flashback, so you can update it from a USB stick without a compatible CPU.": "Kjo pllakë ka BIOS Flashback, ndaj përditësohet nga një USB edhe pa një CPU që përputhet.",
  "This board has no BIOS Flashback. You'd need an older supported CPU, or a shop, to update it, unless it already ships with a new BIOS.": "Kjo pllakë s'ka BIOS Flashback. Për ta përditësuar duhet një CPU më e vjetër ose ndihma e dyqanit, nëse nuk vjen tashmë me BIOS të ri.",
  "Core Ultra 200S Plus CPUs need an updated BIOS on 800-series boards (released from about March 2026).": "CPU-të Core Ultra 200S Plus kërkojnë BIOS të përditësuar në pllakat e serisë 800 (nga rreth marsi 2026).",
  "Small boards have smaller VRMs. Expect higher temperatures at full power.": "Pllakat e vogla e kanë qarkun e energjisë më të vogël. Prit temperatura më të larta në ngarkesë të plotë.",
  "Mount it with the tubes at the bottom, and don't make the pump the highest point of the loop.": "Montoje me tubat poshtë dhe mos e lër pompën në pikën më të lartë.",
  "Some M.2 slots and full graphics-card bandwidth aren't available with Ryzen 8000 APUs on this board. Check the manual.": "Me Ryzen 8000, disa slote M.2 dhe shpejtësia e plotë e kartës grafike nuk janë të disponueshme në këtë pllakë. Shiko manualin.",
  "The board maker lists a minimum BIOS for this CPU.": "Prodhuesi i pllakës kërkon një version minimal BIOS-i për këtë CPU.",
};

const CLASS: { [en: string]: string } = { entry: "bazë", "mid-range": "mesatare", "high-end": "e lartë", flagship: "më e larta", solid: "e mirë", budget: "ekonomike" };
const PLACE: { [en: string]: string } = { top: "sipër", front: "përpara", side: "anash", bottom: "poshtë", rear: "mbrapa" };
const PART: { [en: string]: string } = { PSU: "Ushqyesi", Cooler: "Ftohësi", GPU: "Karta grafike", Card: "Karta grafike" };
/** "motherboard, case and power supply" with each category's Albanian name. */
const cats = (s: string) => s.split(/, | and /).map((x) => sq(x[0].toUpperCase() + x.slice(1))).map((x) => (/^(CPU|RAM|SSD)/.test(x) ? x : x.toLowerCase())).join(", ").replace(/, (?=[^,]*$)/, " dhe ");
const limit = (s: string) => s.replace(/^up to (\S+) mm long$/, "deri $1 mm e gjatë").replace(/^(\d+) slots thick at most$/, "deri $1 slote e trashë").replace(/^air coolers up to (\S+) mm tall$/, "ftohës me ajër deri $1 mm").replace(/^radiators up to (\d+) mm$/, "radiatorë deri $1 mm").replace(/^no radiator mounts$/, "pa vend për radiator").replace(/^(.+) boards$/, "pllaka $1");
/** Months as formatDate writes them. */
const MONTH: { [en: string]: string } = { Jan: "janar", Feb: "shkurt", Mar: "mars", Apr: "prill", May: "maj", Jun: "qershor", Jul: "korrik", Aug: "gusht", Sep: "shtator", Oct: "tetor", Nov: "nëntor", Dec: "dhjetor" };
const date = (s: string) => s.replace(/^(\w{3}) (\d+), (\d{4})$/, (_, m: string, d: string, y: string) => `${d} ${MONTH[m] ?? m} ${y}`);

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+) of (\d+)$/, (a, b) => `${a} nga ${b}`], [/^Step (\d+) of (\d+)\.$/, (a, b) => `Hapi ${a} nga ${b}.`],
  [/^Show (\d+) notes? \(nothing to fix\)$/, (n) => `Shfaq ${n} shënim${n === "1" ? "" : "e"} (asgjë për të rregulluar)`],
  [/^Prices from (.+), updated (\w{3} \d+, \d{4})\.(.*)$/, (s, d, rest) => `Çmimet nga ${s}, përditësuar më ${date(d)}.${rest}`],
  [/^Press “Send to (.+)”\. The shop confirms the price and stock\.$/, (s) => `Shtyp “Dërgo te ${s}”. Dyqani konfirmon çmimin dhe gjendjen.`],
  [/^Send to (.+)$/, (s) => `Dërgo te ${s}`], [/^Send this PC to (.+)$/, (s) => `Dërgo këtë PC te ${s}`],
  [/^(\d+) problems? to fix(?: · (\d+) heads-ups?)?$/, (n, w) => `${n} problem${n === "1" ? "" : "e"} për të rregulluar${w ? ` · ${w} vërejtje` : ""}`],
  [/^(\d+) parts? to go(?: · (\d+) heads-ups?)?$/, (n, w) => `Edhe ${n} pjesë${w ? ` · ${w} vërejtje` : ""}`], [/^Compatible · (\d+) heads-ups?$/, (n) => `Përputhen · ${n} vërejtje`],
  [/^Add (?!to\b)(.+)$/, (x) => `Shto: ${sq(x)}`], [/^Choose (.+)$/, (x) => `Zgjidh: ${sq(x.charAt(0).toUpperCase() + x.slice(1)).toLowerCase().replace("cpu", "CPU").replace("ram", "RAM")}`],
  [/^(\d+) parts?$/, (n) => `${n} pjesë`], [/^(\d+) parts? · (\d+) that don't fit hidden$/, (n, h) => `${n} pjesë · ${h} që nuk përputhen janë fshehur`],
  [/^([\d.]+) mm spare$/, (n) => `${n} mm të lira`], [/^(\d+) slots? spare$/, (n) => `${n} slote të lira`], [/^([\d.]+) mm tall$/, (n) => `${n} mm i lartë`],
  [/^PSU (\d+) W · recommended (\d+) W\+$/, (a, b) => `Ushqyesi ${a} W · rekomandohen ${b} W+`],
  [/^Heads-up: (.+)$/, (x) => `Vërejtje: ${sq(x)}`], [/^Won't fit: (.+)$/, (x) => `Nuk përputhet: ${sq(x)}`], [/^(.+) \(unconfirmed spec\)$/, (x) => `${sq(x)} (e pakonfirmuar)`],
  
  [/^([\d.]+) \/ ([\d.]+) mm max$/, (a, b) => `${a} / ${b} mm maksimumi`], [/^(\d+) \/ (\d+) slots max$/, (a, b) => `${a} / ${b} slote maksimumi`], [/^Cooler ≤ (\d+) mm$/, (n) => `Ftohësi ≤ ${n} mm`],
  [/^Tower air cooler, ([\d.]+) mm tall$/, (n) => `Ftohës me ajër, ${n} mm i lartë`], [/^Board, memory and basics (\d+) W, (\d+) drives? (\d+) W$/, (a, n, w) => `Pllaka, RAM-i e të tjera ${a} W, ${n} disk${n === "1" ? "" : "qe"} ${w} W`],
  [/^Values marked “unverified” weren't confirmed on the maker's page.*$/, () => "Vlerat “e pakonfirmuar” nuk u gjetën në faqen e prodhuesit. Kontrolloji para se të blesh."],
  // why it matters, what to do, the fix bar and the picker
  [/^([A-Z][a-z]{2} \d{1,2}, \d{4})$/, (d) => date(d)],
  [/^(?:PSU (\d+) W · )?recommended (\d+) W\+$/, (p, n) => `${p ? `Ushqyesi ${p} W · ` : ""}rekomandohen ${n} W+`],
  [/^(Check the BIOS version .+? first\.|Update the BIOS before installing the CPU.*?\.) (This board .+)$/, (a, b) => `${sq(a)} ${sq(b)}`],
  [/^Pick a card under ([\d.]+) mm, or a bigger case\.$/, (n) => `Zgjidh një kartë nën ${n} mm, ose një kasë më të madhe.`],
  [/^Pick a card of (\d+) slots or less\.$/, (n) => `Zgjidh një kartë deri në ${n} slote.`],
  [/^Pick an? (.+) board, or a bigger case\.$/, (x) => `Zgjidh një pllakë ${x.replaceAll(" or ", " ose ")}, ose një kasë më të madhe.`],
  [/^Pick an? (.+) power supply\.$/, (x) => `Zgjidh një ushqyes ${x.replaceAll(" or ", " ose ")}.`],
  [/^Pick at least a (\d+) W power supply\.$/, (n) => `Zgjidh një ushqyes të paktën ${n} W.`],
  [/^Pick a PSU under ([\d.]+) mm\.$/, (n) => `Zgjidh një ushqyes nën ${n} mm.`],
  [/^Pick a cooler under ([\d.]+) mm, or a wider case\.$/, (n) => `Zgjidh një ftohës nën ${n} mm, ose një kasë më të gjerë.`],
  [/^Pick a cooler that lists (\S+)\.$/, (x) => `Zgjidh një ftohës që mbështet ${x}.`],
  [/^Pick a motherboard with the (\S+) socket, or a CPU for (\S+)\.$/, (a, b) => `Zgjidh një motherboard me soketin ${a}, ose një CPU për ${b}.`],
  [/^A (\d+) W unit is enough\.$/, (n) => `Mjafton një prej ${n} W.`],
  [/^Pick a power supply with at least (\d+) PCIe 8-pin cables?\.$/, (n) => `Zgjidh një ushqyes me të paktën ${n} kabllo PCIe 8-pin.`],
  [/^Pick a (DDR\d) kit\.$/, (x) => `Zgjidh një RAM ${x}.`],
  [/^Pick an M\.2 (\S+) drive\.$/, (x) => `Zgjidh një disk M.2 ${x}.`],
  [/^and (\d+) more$/, (n) => (n === "1" ? "dhe 1 tjetër" : `dhe ${n} të tjera`)],
  [/^Changing the (.+) fixes (?:all of it|it)$/, (x) => `Rregullohet duke ndryshuar: ${cats(x)}`],
  [/^Fixed\. New (.+)\.$/, (x) => `U rregullua. Të reja: ${cats(x)}.`],
  [/^((?:Adds|Saves|Same price)[^.]*(?:\.\d+[^.]*)?\.) (Keeps your .+)$/, (a, b) => `${sq(a)} ${sq(b)}`],
  [/^Keeps your (.+)\.$/, (x) => `Nuk preket: ${cats(x)}.`],
  [/^(.+ \(\d+ W.*\)) clears this\.$/, (x) => `Zgjidhja: ${x}.`],
  [/^Filters \((\d+)\)$/, (n) => `Filtrat (${n})`],
  [/^Next: (.+)$/, (x) => `Tjetra: ${cats(x)}`],
  [/^in (M2.*|M\.2.*)$/, (x) => `në ${x}`],
  [/^Put back my old (.+)$/, () => "Kthe pjesën e mëparshme"],
  [/^Use (.+) that fits$/, (x) => `Zgjidh ${cats(x)} që përputhet`],
  [/^Change the (.+) instead$/, (x) => `Ndrysho më mirë: ${cats(x)}`],
  [/^Change (.+)$/, (x) => `Ndrysho: ${cats(x)}`],
  [/^Search (.+)…$/, (x) => `Kërko ${cats(x)}…`],
  [/^(\d+) parts? · (\d+) won't fit this build \(you can still pick them\)$/, (n, h) => `${n} pjesë · ${h} nuk përputhen (mund t'i zgjedhësh gjithsesi)`],
  [/^(\S+) board, your CPU is (\S+)$/, (a, b) => `Pllakë ${a}, CPU-ja jote është ${b}`], [/^(\S+) CPU, your board is (\S+)$/, (a, b) => `CPU ${a}, pllaka jote është ${b}`],
  [/^(\S+) memory, your board takes (\S+)$/, (a, b) => `RAM ${a}, pllaka jote pranon ${b}`], [/^(\S+) board, your memory is (\S+)$/, (a, b) => `Pllakë ${a}, RAM-i yt është ${b}`],
  [/^Your case: (.+)$/, (x) => `Kasa jote: ${x.split(" · ").map(limit).join(" · ")}`],
  // warnings, explained (tests/sq.test.ts replays every swap in the demo shop)
  [/^([\s\S]+?) The board maker says: ("[\s\S]+")$/, (x, q) => `${sq(x)} Prodhuesi i pllakës thotë (anglisht): ${q}`],
  [/^([\s\S]+?) The maker's page didn't confirm one of the specs this check uses, so treat it as a strong warning and check before you buy\.$/, (x) => `${sq(x)} Faqja e prodhuesit nuk konfirmon një nga vlerat e këtij kontrolli, ndaj verifikoje para se të blesh.`],
  [/^This kit runs above the CPU's official (\S+)\. Turn on its EXPO\/XMP profile in the BIOS to reach (\d+) MT\/s\. The rated speed isn't guaranteed\.$/, (a, b) => `Ky RAM është më i shpejtë se ${a}, shpejtësia zyrtare e CPU-së. Aktivizo profilin EXPO/XMP në BIOS për të arritur ${b} MT/s. Kjo shpejtësi nuk është e garantuar.`],
  [/^The (.+) comes with (.+)\. Fine for normal use; a bigger cooler runs quieter\.$/, (c, k) => `${c} vjen me ${k}. Mjafton për përdorim normal; një ftohës më i madh është më i qetë.`],
  [/^The (.+) uses the (\S+) socket, but the (.+) has (\S+)\. Different sockets are physically different\.$/, (c, a, m, b) => `${c} përdor soketin ${a}, por ${m} ka ${b}. Soketet e ndryshme nuk hyjnë te njëri-tjetri.`],
  [/^Radiator goes at the (top|front|side|bottom|rear)$/, (p) => `Radiatori vendoset ${PLACE[p]}`],
  [/^Fits at: ([a-z, ]+)\.( Top mount is usually best\.)?$/, (p, top) => `Hyn: ${p.split(", ").map((x) => PLACE[x] ?? x).join(", ")}.${top ? " Zakonisht sipër është më mirë." : ""}`],
  [/^This kit is (DDR\d), but the (.+) takes (DDR\d)\. DDR4 and DDR5 don't fit each other's slots\.$/, (a, m, b) => `Ky RAM është ${a}, por ${m} përdor ${b}. DDR4 dhe DDR5 nuk hyjnë në slotet e njëri-tjetrit.`],
  [/^The (.+) supports (.+), not (DDR\d)\.$/, (c, a, b) => `${c} mbështet ${a}, jo ${b}.`],
  [/^(?:Card r|R)uns at PCIe ([\d.]+)( speed)?$/, (g) => `Punon me shpejtësinë PCIe ${g}`],
  [/^The card is PCIe ([\d.]+) and the board's graphics slot is PCIe ([\d.]+)\. It works, with a small difference at most\.$/, (a, b) => `Karta është PCIe ${a}, kurse sloti i pllakës PCIe ${b}. Punon, me një ndryshim shumë të vogël.`],
  [/^This card draws (\d+) W\. Use a separate PSU cable for each 8-pin plug( on the adapter)?; don't use both ends of one daisy-chained cable\.$/, (w, a) => `Kjo kartë harxhon ${w} W. Përdor një kabllo të veçantë për çdo lidhës 8-pin${a ? " të adaptorit" : ""}, jo dy skajet e së njëjtës kabllo.`],
  [/^(\d+) W for a ~(\d+) W load\. Fine, but it costs more and runs at low load\.$/, (a, b) => `${a} W për një konsum ~${b} W. S'ka problem, por kushton më shumë.`],
  [/^The case takes (.+) power supplies; this one is (.+)\.$/, (a, b) => `Kasa pranon ushqyes ${a.replace(" or ", " ose ")}; ky është ${b}.`],
  [/^(PSU|Cooler|GPU|Card) ([\d.]+) mm \/ case max ([\d.]+) mm: too (long|tall|wide|thick) by ([\d.]+) mm\.$/, (k, a, b, _w, d) => `${PART[k]} ${a} mm / kasa maksimumi ${b} mm: ${d} mm më shumë.`],
  [/^(PSU|Cooler|GPU|Card) ([\d.]+) mm \/ case max ([\d.]+) mm = ([\d.]+) mm spare( for cables)?\.$/, (k, a, b, d, c) => `${PART[k]} ${a} mm / kasa maksimumi ${b} mm = ${d} mm të lira${c ? " për kabllot" : ""}.`],
  [/^Still needed: (.+)\.$/, (l) => `Duhen edhe: ${l.split(", ").map((x) => sq(x)).join(", ")}.`],
  [/^The (.+) has no built-in graphics, and there's no graphics card\.$/, (c) => `${c} nuk ka grafikë të integruar dhe s'ka kartë grafike.`],
  [/^The (.+) has no cooler in the box\. Add one\.$/, (c) => `${c} nuk ka ftohës në kuti. Shto një.`],
  [/^(.+)'s maker recommends an? (\d+) W power supply; this one is (\d+) W\.$/, (c, a, b) => `Për ${c} prodhuesi rekomandon ushqyes ${a} W; ky është ${b} W.`],
  [/^Estimated load ~(\d+) W \(CPU (\d+) W(?: \+ Graphics card (\d+) W)? \+ Everything else (\d+) W\), but the PSU is (\d+) W\.$/, (t, c, g, e, p) => `Konsumi i vlerësuar ~${t} W (CPU ${c} W${g ? ` + karta grafike ${g} W` : ""} + të tjerat ${e} W), por ushqyesi është ${p} W.`],
  [/^Estimated load ~(\d+) W × ([\d.]+) headroom = (\d+) W recommended; this PSU is (\d+) W\.$/, (a, x, b, p) => `Konsumi i vlerësuar ~${a} W × ${x} rezervë = rekomandohen ${b} W; ky ushqyes është ${p} W.`],
  [/^No native 16-pin cable, and (\d+) 8-pin cables? where the adapter needs (\d+)\.$/, (a, b) => `S'ka kabllo 16-pin, dhe ka ${a} kabllo 8-pin kur adaptorit i duhen ${b}.`],
  [/^(\S+) board; the case takes (.+)\.$/, (a, b) => `Pllaka është ${a}; kasa pranon ${b}.`],
  [/^The (.+) is a Gen(\d) drive in a Gen(\d) slot \((.+)\)\. It works, at Gen\d speed\.$/, (d, a, b, s) => `${d} është disk Gen${a} në një slot Gen${b} (${s}). Punon, me shpejtësinë Gen${b}.`],
  [/^Intel says every 13th and 14th gen desktop Core CPU, including the (.+), needs a BIOS with microcode 0x12B or newer to prevent the "Vmin Shift" instability\.$/, (c) => `Intel thotë se çdo CPU Core e gjeneratës 13 dhe 14, edhe ${c}, kërkon BIOS me mikrokod 0x12B ose më të ri, për të shmangur paqëndrueshmërinë.`],
  [/^The card needs (\d+) PCIe plugs? \((.+)\); the PSU has (\d+)\.$/, (a, x, b) => `Kartës i duhen ${a} lidhës PCIe (${x}); ushqyesi ka ${b}.`],
  [/^A low-profile cooler on a CPU that can draw ~(\d+) W will run hot and loud\.$/, (w) => `Një ftohës i ulët për një CPU që harxhon deri ~${w} W nxehet dhe bën zhurmë.`],
  [/^The (.+) is M\.2 (\d+); the free slots take (.+)\.$/, (d, a, b) => `${d} është M.2 ${a}; slotet e lira pranojnë ${b}.`],
  [/^The case has no mount for an? (\d+) mm radiator(?: \(it takes (.+)\))?\.$/, (n, x) => `Kasa s'ka vend për radiator ${n} mm${x ? ` (pranon: ${x.replace(/\b(top|front|side|bottom|rear)\b/g, (p) => PLACE[p])})` : ""}.`],
  [/^(\d+) case fans? \+ (\d+) on the radiator; the case has (\d+) fan positions?\.$/, (a, r, n) => `${a} ventilatorë të kasës + ${r} në radiator; kasa ka vend për ${n}.`],
  [/^The cooler supports (.+), not (\S+)\.$/, (a, b) => `Ftohësi mbështet ${a}, jo ${b}.`],
  [/^AMD says A620 supports memory overclocking \(EXPO\) only on select boards\. This (\d+) MT\/s kit may run at (\d+) MT\/s\.$/, (a, b) => `AMD thotë se A620 e mbështet EXPO-n vetëm në disa pllaka. Ky RAM ${a} MT/s mund të punojë me ${b} MT/s.`],
  [/^(\S+) boards made before Ryzen 5000 came out may need a BIOS update first\.$/, (a) => `Pllakat ${a} të prodhuara para Ryzen 5000 mund të kërkojnë përditësim BIOS-i më parë.`],
  [/^(\S+) boards came out before (Ryzen \d+) CPUs\. AMD says 600-series boards may need a BIOS update for them\. Check the board's CPU support list for the minimum BIOS\.$/, (a, c) => `Pllakat ${a} dolën para CPU-ve ${c}. AMD thotë se seria 600 mund të kërkojë përditësim BIOS-i. Shiko listën e CPU-ve te prodhuesi i pllakës.`],
  [/^(\d+) M\.2 drives?, but the board has (\d+) usable M\.2 slots?\.$/, (a, b) => `${a} disqe M.2, por pllaka ka ${b} slot${b === "1" ? "" : "e"} M.2.`],
  [/^The card takes ([\d.]+) slots \((\d+)\); the case has (\d+) expansion slots\.$/, (a, _n, b) => `Karta zë ${a} slote; kasa ka ${b}.`],
  [/^(\d+) 3\.5" drives?; the case has (\d+) 3\.5" bays?\.$/, (a, b) => `${a} disk${a === "1" ? "" : "qe"} 3.5"; kasa ka ${b} vende.`],
  [/^The cooler is rated (\d+) W; the CPU can draw ~(\d+) W\. Cooler ratings aren't standardised, so treat this as a rough guide\.$/, (a, b) => `Ftohësi është deri ${a} W; CPU-ja harxhon deri ~${b} W. Këto vlera nuk janë standarde, ndaj merri si orientim.`],
  [/^(\S+) switches off (.+)$/, (a, b) => `${a} çaktivizon ${b}`], [/^With a drive in (\S+), (.+) (?:is|are) disabled\.$/, (a, b) => `Me një disk në ${a}, çaktivizohet: ${b}.`],
  [/^Swapped in (.+)$/, (x) => `U zgjodh ${x}`], [/^(.+) build loaded.*$/, (x) => `U hap: ${sq(x)}`], [/^Opened “(.+)”$/, (x) => `U hap “${x}”`],
  [/^Adds (.+)\.$/, (x) => `Shton ${x}.`], [/^Saves (.+)\.$/, (x) => `Kursen ${x}.`],
  // reasons in "Build for me"
  [/^An? (entry|mid-range|high-end|flagship|solid|budget) CPU that keeps up with the graphics card in games(; the extra 3D V-Cache helps a lot in games)?\.$/, (c, x) => `CPU e klasës ${CLASS[c]} që i përgjigjet kartës grafike në lojëra${x ? "; 3D V-Cache ndihmon shumë në lojëra" : ""}.`],
  [/^The strongest card in our list that fits your budget for (.+): (.+) class with (\d+) GB of video memory\.$/, (u, c, g) => `Karta më e fortë që hyn në buxhetin tënd${u === "gaming" ? "" : ` për ${u}`}: klasë ${CLASS[c] ?? c}, me ${g} GB memorie video.`],
  [/^(\d+) GB of video memory speeds up previews, effects and GPU encoding\.$/, (g) => `${g} GB memorie video i përshpejton efektet dhe eksportimin.`],
  [/^The best-priced (\S+) board that fits this CPU \((\S+)\), with (\d+) M\.2 slots? for fast drives( and Wi-Fi)?\.$/, (s, c, n, w) => `Pllaka ${s} më e lirë që përputhet me këtë CPU (${c}), me ${n} slot${n === "1" ? "" : "e"} M.2 për disqe të shpejta${w ? " dhe Wi-Fi" : ""}.`],
  [/^(\d+) GB \((\d+) sticks, so both memory channels are used\): (.+)\.$/, (g, n, x) => `${g} GB (${n} module): ${/games/.test(x) ? "sasia e duhur për lojërat sot" : /editing/.test(x) ? "skedarët e mëdhenj duan shumë RAM" : "mjafton për shumë skeda të hapura"}.`],
  [/^([\d.]+ [GT]B) NVMe SSD: fast loading(, with room for a good game library)?\.$/, (s, x) => `SSD NVMe ${s}: hapet shpejt${x ? ", me vend për shumë lojëra" : ""}.`],
  [/^A (\d+) mm liquid cooler: this CPU can draw ~(\d+) W at full boost\.$/, (r, w) => `Ftohje me ujë ${r} mm: kjo CPU harxhon deri ~${w} W.`],
  [/^Quieter and cooler than a stock fan(?:, rated for (\d+) W)?, and it fits the case\.$/, (w) => `Më i qetë dhe më i mirë se ftohësi i kutisë${w ? `, deri ${w} W` : ""}, dhe hyn në kasë.`],
  [/^(\d+) W covers the ~(\d+) W this build can draw with healthy headroom(, with a native 16-pin cable for the card)?\.$/, (a, b, c) => `${a} W mjaftojnë për ~${b} W që harxhon kjo PC, me rezervë${c ? ", dhe ka kabllo 16-pin për kartën" : ""}.`],
  [/^Fits everything: .* for the lowest price that does\.$/, () => "Nxë të gjitha pjesët, me çmimin më të ulët."],
  [/^Plenty for office work, with built-in graphics so you don't need a graphics card(, and a cooler in the box)?\.$/, (x) => `Mjafton për zyrë, me grafikë të integruar, pa pasur nevojë për kartë grafike${x ? ", dhe me ftohës në kuti" : ""}.`],
  [/^(\d+) cores(?: \/ (\d+) threads)?: (.+)\.$/, (c, t, x) => `${c} bërthama${t ? ` / ${t} threads` : ""}: ${/exports/.test(x) ? "eksportimi shpejtohet me më shumë bërthama" : "mjaft për lojë dhe transmetim njëkohësisht"}.`],
  [/^Picked from what (.+) sells, at its own prices\. A rough guide, not a benchmark\.$/, (s) => `Zgjedhur nga pjesët që shet ${s}, me çmimet e tij. Orientim, jo matje.`],
  [/^Nothing compatible fits (.+) with the parts we have prices for\.$/, (x) => `Asnjë PC e plotë nuk hyn në ${x}.`], [/^The cheapest working build for this is about ([^.]+?)\.( .*)?$/, (x) => `PC-ja më e lirë për këtë kushton rreth ${x}.`], [/^Try (.+)$/, (x) => `Provo ${x}`],
  // steps
  [/^Take the side panel off the (.+) and lay it flat\. Every other part goes inside\.$/, (x) => `Hiqe panelin anësor të ${x} dhe shtrije. Pjesët e tjera hyjnë brenda.`],
  [/^The (.+) turns wall power into what the parts need\. Slide it into its bay and screw it to the back of the case\.$/, (x) => `${x} u jep rrymë pjesëve. Fute në vendin e vet dhe vidhose mbrapa kasës.`],
  [/^Everything plugs into the (.+)\. Line its ports up with the opening at the back, then add the screws\.$/, (x) => `Gjithçka lidhet te ${x}. Përputhi portat me hapësirën mbrapa, pastaj vidhose.`],
  [/^The (.+) is the brain\. Lift the socket lever, match the small gold triangle, set it down and close the lever\.$/, (x) => `${x} është truri. Ngri levën e soketit, përputh trekëndëshin e artë, vendose dhe mbyll levën.`],
  [/^The (.+) keeps the CPU from overheating\. Lower it straight onto the CPU and tighten the screws a little at a time, corner to corner\.$/, (x) => `${x} nuk e lë CPU-në të nxehet. Vendose drejt mbi CPU dhe shtrëngoji vidat pak nga pak, në kryq.`],
  [/^The (.+) holds Windows and your games\. Slide it into the M\.2 slot at an angle, press it flat and hold it with its screw\.$/, (x) => `${x} mban Windows-in dhe lojërat. Fute pjerrtas në slotin M.2, shtype poshtë dhe vidhose.`],
  [/^The (.+) draws your games\. Push it into the top long slot until the latch clicks, then screw it to the case\.$/, (x) => `${x} krijon pamjen e lojërave. Fute në slotin e gjatë sipër derisa të kërcasë, pastaj vidhose te kasa.`],
];

/** One text in Albanian, or the text itself when it isn't listed. */
export function sq(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return text;
  if (Object.hasOwn(EXACT, t)) return text.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a: string, z: string) => a + EXACT[t] + z);
  for (const [re, to] of PATTERNS) {
    const m = re.exec(t);
    if (m) return to(...m.slice(1));
  }
  return text;
}

const ATTRS = ["aria-label", "title", "placeholder"];
function text(n: Text): void {
  if (n.parentElement?.closest("script, style, textarea, [data-asis]")) return;
  const now = n.data, to = sq(now);
  if (to !== now) n.data = to;
}
function tree(root: Node): void {
  if (root instanceof Text) return text(root);
  if (!(root instanceof Element)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) text(w.currentNode as Text);
  for (const e of [root, ...root.querySelectorAll("[aria-label], [title], [placeholder]")]) for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (v && sq(v) !== v) e.setAttribute(a, sq(v));
  }
}
/** Translate the page now and whatever is added to it later. */
export function translatePage(): void {
  document.documentElement.lang = "sq";
  tree(document.body);
  new MutationObserver((list) => {
    for (const m of list) m.type === "characterData" ? text(m.target as Text) : m.addedNodes.forEach(tree);
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
