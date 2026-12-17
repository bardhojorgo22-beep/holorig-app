# Credits

HoloRig is built on other people's generous work. Thank you.

## 3D models

The PC parts are 3D models from Sketchfab, each under the
[Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) license (CC-BY 4.0).
They come from the HoloRig AR Lens (`Assets/Models/`), which prepared them as follows.

Every model was **modified: decimated, logos removed, re-textured**. In detail:
- unseen geometry was cut (desk scene, case internals, hidden stickers) and the meshes were welded and simplified;
- textures were resized to 1024 px (512 px or less for small parts) and normal / occlusion maps dropped;
- every brand logo and brand text was painted out of the textures, or its mesh removed;
- surfaces were re-coloured for HoloRig's Light (white case) and Dark looks;
- the models were re-oriented and re-scaled to HoloRig's desk-model layout.

On this website the models are also re-coloured and scaled at runtime to stand in for the part you pick
(card length, RAM stick count, cooler type, case size). They are generic stand-ins, not the exact product.

| HoloRig part | Model | Author | Link | License | Changes |
|---|---|---|---|---|---|
| Case (`PCCase.glb`, `CaseSidePanel.glb`) | Gaming Desktop PC | Yolala3d | https://sketchfab.com/3d-models/d1d8282c9916438091f11aeb28787b66 | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: tower shell and glass only; desk, monitors, peripherals, internals, PSU shroud, decal fans and all brand decals removed; decimated |
| Graphics card (`GPU.glb`) | MSI RTX 3080 Graphics card | Kaif.3D | https://sketchfab.com/3d-models/e5c384afae914d548a591f722e1878fc | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: exploded layers closed into one card; brand wordmarks, fan-hub logos and chip label painted out; heatsink darkened; decimated |
| Motherboard (`Motherboard.glb`) | X570 Prime motherboard [HQ PBR] | Igor.Jop | https://sketchfab.com/3d-models/25b3659935774b1e9d73d8954be065d8 | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: white covers re-textured dark; underside label and marks painted out; decimated |
| CPU cooler (`CPUCooler.glb`) | CPU Cooler | Fochdog (bazyaev08) | https://sketchfab.com/3d-models/672a0a74a98c452a862016bee99f3579 | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: fins darkened; decimated; fan added (below) |
| Case and cooler fans (`Fan.glb`) | Lian Li UNI FAN SL120 RGB BLACK | DIEKO | https://sketchfab.com/3d-models/5abd0d8e89ea4241b7216f4b6d5a2ca4 | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: hub logo mesh removed; colours baked to a small atlas; decimated |
| Memory (`RAM.glb`) | Random access memory (RAM) DDR3 | CommunicationNode (Starven38) | https://sketchfab.com/3d-models/d2715d60f139421eb6028efd5153fdaf | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: blue PCB re-coloured near black; decimated; heat spreader and RGB bar are HoloRig's own geometry |
| Storage (`Storage.glb`) | M.2 NVME SSD Samsung 990 Pro 1TB | lime.ball.animations | https://sketchfab.com/3d-models/41b7bfda7eab40f8b13330913fd66fc2 | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: both labels (brand, product name, certification marks) painted plain black |
| CPU (`CPU.glb`), power supply (`PSU.glb`) | Computer Components | crimsonfalcon | https://sketchfab.com/3d-models/4daeb72925d140809bdfd51634a1908e | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) | modified: CPU and PSU taken from the pack; CPU marking painted out, IHS darkened; PSU re-textured gunmetal, QC stickers removed, re-oriented (fan grille up) and scaled; the modular-connector sockets and the label plate are HoloRig's own overlays |

The case lid, mesh front panel, PSU shroud, cables, RAM heat spreaders, ARGB strips, AIO radiator and pump,
and the 2.5" drive are HoloRig's own code-built geometry.

## Parts data

**TechFuelHQ PC Builder Parts Dataset** v2.4.0 by Lowell K. Wood IV, TechFuel HQ —
https://techfuelhq.com/data/pc-part-prices-2026/ — licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Changes: converted to HoloRig's schema (field names, normalised form factors and chipsets), reference prices kept
with their dates; one row with an unresolved model left out; LGA1700 memory support widened to DDR4 + DDR5 and
"has graphics" derived from the model name; GPU power connectors, board PSU recommendations and case radiator
support added from manufacturer pages.

Hand-added parts (CPU coolers, case fans, a DDR4 motherboard and DDR4 kits) use specifications from each
manufacturer's own product page, linked in every row's `source_url`. Product names belong to their owners;
HoloRig shows no brand logos or product photos and is not affiliated with any manufacturer or store.

HoloRig does not use PCPartPicker data or any dataset scraped from it.

## Lighting

**Studio Small 09** HDRI by Sergej Majboroda, [Poly Haven](https://polyhaven.com/a/studio_small_09) —
[CC0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain). Used at 1k resolution.

## Everything else

Code, interaction design, UI, icons and sounds were made for HoloRig (sounds and much of the 3D scene code come
from the HoloRig AR Lens). Built with [three.js](https://threejs.org/) (MIT) and [Vite](https://vite.dev/) (MIT).
