# Google Search Console, step by step

Do this after `seo-v1` is on the live site, because the old sitemap points at the wrong address.

1. Open https://search.google.com/search-console and sign in with the Google account that should own the site.
2. **Add property** → the right-hand box, **URL prefix** → `https://holorig-app.pages.dev/` → Continue.
   (The left box, "Domain", needs DNS access to pages.dev, which only Cloudflare has.)
3. Open **HTML tag** and copy the line. The code inside `content="…"` isn't a secret.
4. Put that line in `index.html`, under `<meta charset="UTF-8">`, push it to `main` and wait for the deploy.
5. Back in Search Console, press **Verify**. Keep the line in the page afterwards, or the verification is lost.
6. **Sitemaps** (left menu) → type `sitemap.xml` → Submit. It should say "Success", sometimes only after a day.
7. **URL inspection** (top) → paste an address → **Request indexing**. Do it for `/`, `/builder/`, `/builds/`, `/guides/`
   and two or three guides. There's a daily limit, and the sitemap covers the rest.
8. Come back after a week: **Pages** shows what is indexed and why other pages aren't, **Performance** shows the searches.

Being listed can take days or weeks, and nobody can promise a position.
