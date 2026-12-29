# Google Search Console, step by step

Do this after `seo-v1` is on the live site, because the old sitemap points at the wrong address.

1. Open https://search.google.com/search-console and sign in with the Google account that should own the site.
2. **Add property** → the right-hand box, **URL prefix** → `https://holorig-app.pages.dev/` → Continue.
   (The left box, "Domain", needs DNS access to pages.dev, which only Cloudflare has.)
3. Open **HTML tag** and copy the line. The code inside `content="…"` isn't a secret.
4. Put that line in `index.html`, under `<meta charset="UTF-8">`, push it to `main` and wait for the deploy.
5. Back in Search Console, press **Verify**. Keep the line in the page afterwards, or the verification is lost.
6. **Sitemaps** (left menu) → type `sitemap.xml` → Submit. It should say "Success", sometimes only after a day.
7. **URL inspection** (top) → paste an address → **Request indexing**. There's a daily limit, and the sitemap covers the
   rest, so start with the pages that answer a question people type:
   `/`, `/guides/will-my-graphics-card-fit/`, `/guides/which-power-supply-for-my-graphics-card/`,
   `/guides/do-i-need-a-bios-update/`, `/guides/what-does-a-gaming-pc-cost/`, `/builds/1500/`, `/parts/graphics-cards/`.
8. Check one part page in https://search.google.com/test/rich-results . Pages with a current price should show "Product
   snippets" without errors. A price older than 14 days leaves the page and its data together, so refresh prices first.
9. Come back after a week: **Pages** shows what is indexed and why other pages aren't, **Performance** shows the searches.

Being listed can take days or weeks, and nobody can promise a position.
