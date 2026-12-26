# Deploying HoloRig to Cloudflare Pages

HoloRig is a plain static site: `npm run build` writes everything to `dist/`. No server, no secrets.
(The optional `functions/` folder holds a mock price API for later; it needs no keys.)

## Option A: Git integration (recommended, auto-deploys on every push)

1. Sign in at https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick the GitHub repo **bardhojorgo22-beep/holorig-app** (authorize the Cloudflare GitHub app for it).
3. Build settings:
   - Framework preset: **None** (or Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variables (Production): `NODE_VERSION` = `20`, and `SITE_URL` = `https://holorig-app.pages.dev`
     (use your real address if the project name differs or once a custom domain is added).
4. **Save and Deploy.** The first build takes about a minute. The site is then at `https://<project>.pages.dev`.
5. If the address isn't `holorig-app.pages.dev`, update `SITE_URL` (step 3) and redeploy, so canonical links,
   share previews and the sitemap use the right address.

## Option B: Direct upload from this computer (wrangler)

```bash
cd ~/Projects/holorig-app
npm ci
npx wrangler login                     # opens the browser: sign in to Cloudflare
SITE_URL=https://holorig-app.pages.dev npm run build
npx wrangler pages deploy              # uses wrangler.toml (project "holorig", output dist/)
```
The first run asks to create the project "holorig": answer yes, production branch `main`.

## After the first deploy

- Open `https://<project>.pages.dev/` and `/builder/` and check the 3D loads.
- Test a share preview: paste the URL into https://www.opengraph.xyz/ or a Discord/Slack message.
- Optional: **Custom domains** tab → add your domain, then set `SITE_URL` to it and redeploy.
- Optional: submit `https://<your-site>/sitemap.xml` in Google Search Console.

## Notes
- `public/_headers` sets long caching for hashed assets and basic security headers (CSP included). The CSP must
  keep `'wasm-unsafe-eval'` in `script-src`: the 3D model decoder is WebAssembly. `e2e/headers.spec.ts` runs the
  pages with these headers, so `npm run e2e` catches a CSP that would break the live site.
- Before deploying, run `npm test` and `npm run e2e` (the e2e run needs `npx playwright install chromium` once).
- No cookies. Cloudflare Web Analytics (cookie-free; the Privacy page describes it) is off until you turn it on:
  Pages project → Metrics → Web Analytics → Enable.
- Cloudflare Pages' free plan allows commercial use, so affiliate links are fine later.
