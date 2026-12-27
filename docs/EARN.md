# How HoloRig could earn money

Written 27 December 2026. Nothing here is guaranteed: HoloRig has earned nothing so far, and no shop has been asked yet.

## The short version

**Sell the builder to PC shops.** It's the only option that doesn't need lots of visitors or approval from an American
company. One paying shop is the first real proof.

| Way | What it needs | My view |
|---|---|---|
| A builder for PC shops | Talking to shops | Start here |
| Affiliate links | Many visitors, and a programme that accepts you | Later. eBay already said no (Albania) |
| Ads | Very many visitors | Not now: it would make the site worse for very little |

## What's ready

- `/for-shops/` (English) and `/for-shops/sq/` (Albanian): what it is, and a tool where a shop pastes its own prices.
- `/shop/demo/` and `/shop/demo-sq/`: a demo shop in English, and one in Albanian with prices in lek. Both are clearly
  marked as demos with example prices.
- `npm run add-shop`: turns a real price list into that shop's own page in about a minute.
- It works inside the shop's website or as a link for Instagram and WhatsApp.

## Weak points to be honest about

- The Albanian version covers what customers normally see. Only what board makers say themselves stays in English. I wrote it
  and nobody has checked it yet: **please read it before you show it to a shop.**
- Shops can choose from 397 parts (365 on the free site and 32 only for shops). A shop will sell some we don't have, and each new part needs its real specs.
- Prices change when you run the command again, or by themselves if the shop keeps them in a Google Sheet (below). I tested
  that with made-up sheets, not yet with a real one.
- It takes no payments. The shop confirms the order itself.

## Let the shop change its own prices

1. The shop makes a Google Sheet with three columns: product, price, stock. **Nothing private in it** (no buying prices):
   anyone with the address can open a published sheet.
2. In the sheet: File, Share, Publish to web, choose that one tab and "Comma-separated values (.csv)", then Publish.
3. Add the address it shows to the command: `npm run add-shop -- list.csv ... --sheet="<address>"`.

The page then reads the sheet when someone opens it, at most about five minutes old. If the sheet can't be read, or suddenly
has under 60% of the saved products, customers see the last saved prices with their real date.

## What others charge

PC-builder apps for Shopify, read on 27 December 2026. None of the three lists a 3D view.

| App | Price a month | Reviews |
|---|---|---|
| [Lærke](https://apps.shopify.com/pc-builder-2) | €17.70 to €92.20, plus 0.5–5% of orders | 0 |
| [Miracle PC Builder](https://apps.shopify.com/pc-builder-mw) | free, or €9.30 | 1 |
| [NetSource Configurator](https://apps.shopify.com/netsource-configurator-1) | €18.62 to €74.50 | 0 |

So few reviews could mean few shops pay for this at all. That's why talking to real shops comes before building more.

**A price to try (my suggestion, not tested):** the first shop gets one month free in return for honest feedback, then
€20 to €30 a month including price updates. Raise it once two or three shops are happy.

## What only you can do

1. **Pick a public contact.** A separate e-mail address or WhatsApp Business number, not your private one. Tell me and
   it goes on the page (`data/contact.json`).
2. **List 10 shops** that build PCs. Small ones that sell through Instagram or WhatsApp are the best fit.
3. **Show it in person if you can,** on your phone, with three of the shop's own products already in it.
4. **Ask before you sell:** "How do customers order a custom PC today?" If it already works well for them, move on.
5. **Before taking money,** ask an accountant what you need to register. I can't tell you that reliably.
6. **Search Console** (`docs/SEARCH-CONSOLE.md`) and **Cloudflare Web Analytics** (Pages project, Metrics, Enable), so you
   can see whether anyone comes.

## Messages to use

Not sent to anyone. Change them so they sound like you. **The demo links in them only work after this branch is merged into
`main`.** Open them yourself before you send anything.

**Albanian**

> Përshëndetje! Jam Joani. Kam bërë një ndërtues PC-je në 3D ku klienti zgjedh pjesët që shisni ju, me çmimet tuaja, dhe
> ju dërgon listën e plotë në WhatsApp. Ja një demo: https://holorig-app.pages.dev/shop/demo-sq/
> A mund t'jua tregoj 5 minuta me disa nga produktet tuaja? Muaji i parë është falas.

**English**

> Hi, I'm Joani. I made a 3D PC builder where your customers pick from the parts you sell, at your prices, and send you
> the finished list on WhatsApp. Here's a demo: https://holorig-app.pages.dev/shop/demo/
> Could I show you for 5 minutes with a few of your own products? The first month is free.

**A demo with their own prices:** on `/for-shops/` (or `/for-shops/sq/`) paste some of the shop's products and prices, press
"Copy a demo link" and send it. They open it on their phone and see their own shop in 3D. It is always marked as a demo and
has no contact details in it. Ask before you use a shop's name and prices.

**On the shop's own website:** this one line shows their builder (with their own id in place of `demo-sq`). It only works on
`https://` websites. On an old `http://` site the box stays empty, so give that shop the link instead.

```html
<iframe src="https://holorig-app.pages.dev/shop/demo-sq/" title="PC builder" style="width:100%;height:850px;border:0" allow="web-share; clipboard-write"></iframe>
```

**Extras:** a shop can also offer a monitor, Windows or its assembly fee. On `/for-shops/`, tick them under the products we
don't know. For a real shop page, put them in a small file, one `name;price` per line, and add `--extras=extras.csv` to `add-shop`.

**The clips:** two 28-second videos are in `C:\Users\HP\Videos\HoloRig`. The look matches, but they were filmed before the
latest wording and the new three-step guide, so film them again before sending them.

## How to know if it works

Ask 10 shops. If at least one uses it for a month and wants to keep it, carry on. If none does, write down why; that tells
us what to change, or to stop.

## Affiliate links, later

- **Amazon** pays 2.5% on PC parts in the US
  ([rates](https://affiliate-program.amazon.com/help/node/topic/GRXPHT8U84RAYDXZ)): about $12 on a $500 card. I found no
  official page that says whether Albania is accepted. Amazon also has rules on showing its prices.
- **Newegg, Corsair and NZXT** have programmes, but I found conflicting rates and nothing about Albania.
- If one accepts you, tell me. The About and Privacy pages have to change before any such link goes live.

## Getting paid

For card payments from abroad, [Polar](https://polar.sh/docs/merchant-of-record/supported-countries) lists Albania as
supported for sellers. For local shops, a bank transfer or cash with an invoice is simpler. Check the rules in step 5
first.
