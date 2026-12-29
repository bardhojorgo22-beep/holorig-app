# HoloRig

**Learn to build a PC by trying it.** HoloRig is for people building their first one. Pick real parts and watch them go
together in 3D. When something doesn't fit, you see where, read why in plain English, and fix it, before you've spent
any money.

Plan a real PC build in 3D. Pick parts, see them go into the case, and read in plain English whether everything fits.
Free, no account.

**Live site:** https://holorig-app.pages.dev

![The home page: a 3D PC next to the words Build your PC in 3D](docs/readme/home.jpg)

## What you can do

- **Pick anything.** A part that doesn't fit never blocks you. HoloRig says what's wrong, offers **Fix it for me**
  (with undo) and lets you keep going.
- **Watch it get built.** Nine steps, one part at a time, with what to do and what to look out for when you build the
  real thing.
- **Start from something.** Use a starter build, or answer a few questions and let **Build for me** choose.
- **Take it apart.** Explode the PC, tap a part and read its specs.
- **Set the mood.** Four lights to show it in: Dusk, Aurora, Ember and Studio. The case comes in white or black.
- **Take a photo.** One button turns the build into a studio picture with real shadows, reflections and light from the
  RGB strips. It's worked out on your own graphics chip and nothing is uploaded. (Browsers with WebGPU.)
- **Share it.** The link holds the whole build, so it reopens exactly as you left it. Nothing is stored on a server.

![A studio photo of a build, its RGB strips mirrored in the floor](docs/readme/photo.jpg)

| A part that doesn't fit | Step by step |
|---|---|
| ![Two problems found, with a button that puts the old CPU back](docs/readme/fix.jpg) | ![Step 7 of 9: click in the memory](docs/readme/steps.jpg) |

<p>
  <img src="docs/readme/phone.jpg" width="240" alt="The builder on a phone">
  <img src="docs/readme/phone-steps.jpg" width="240" alt="Step 5 of 9 on a phone: slide the drive into its slot on the motherboard">
</p>

## For PC shops

The free builder is for everyone. Separately, `/for-shops/` shows a PC shop the same builder with its own price list. A real
shop gets its own page with only its parts, its prices and a button that sends the finished PC to the shop:

```bash
npm run add-shop -- list.csv --id=my-shop --name="My Shop" --currency=EUR --whatsapp=<number with country code>
```

That writes `data/shops/my-shop.json`, which becomes `/shop/my-shop/`. To update prices, run it again with the newer list and
`--id`: the rest stays. Lines it can't match are listed, never guessed. Shops can also sell 32 parts that the free site doesn't
list (`data/shop-parts.json`). The plan behind it is in [docs/EARN.md](docs/EARN.md).

## Where the data comes from

- 365 parts: 325 that you can still buy new, and 40 older ones kept so that old builds still open. Specs come from the
  makers' own pages, and every part links to its sources. A spec the maker doesn't state is left empty; the few we found
  only elsewhere are shown and marked "unverified". Nothing is guessed.
- Prices are read from store pages and show the date they were checked. After 14 days a price is hidden until someone
  checks it again. eBay prices are looked up separately and never counted in the total.
- Nothing is taken from PCPartPicker.

The 3D models are generic stand-ins, resized for the parts you pick. They show how things go together, not exactly what
each product looks like. Treat the checks as a careful second opinion and confirm the important ones with the maker
before you buy.

## Run it yourself

You need Node 20 or newer.

```bash
npm ci
npm run dev        # local site
npm test           # unit tests
npm run e2e        # builds, then runs the browser tests (once: npx playwright install chromium)
npm run build      # checks the parts data, then writes the site to dist/
```

## How it's put together

| Folder | What's in it |
|---|---|
| `src/logic/` | Fit checks, repairs, prices, share links. No page code, so it's easy to test |
| `src/scene/` | The 3D PC (three.js): models, how each part goes in, cables, lighting |
| `src/pages/`, `src/ui/` | The pages and their panels, in plain TypeScript |
| `research/holorig/data/` | The parts as researched. **Add or change parts here**, then run `npm run build-data` |
| `data/parts/` | Generated from the folder above; don't edit it by hand |
| `functions/` | The eBay price lookup (Cloudflare Pages Function) |

The rules for adding a part are in `research/holorig/data/WORKER-RULES.md`. Cloudflare Pages deploys every push to
`main`; see `DEPLOY.md`.

## Credits

3D models, lighting and data credits are in [CREDITS.md](CREDITS.md). Built with [three.js](https://threejs.org) and
[Vite](https://vite.dev), with AI coding tools.
