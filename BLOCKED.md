# Blocked — needs Joani

1. ~~**Cloudflare sign-in / first deploy.**~~ Done: the Cloudflare Git integration is set up and every push to `main` deploys the live site.
2. **Cloudflare Web Analytics.** The Privacy page says we use it (cookie-free). Turn it on in the Cloudflare
   dashboard: Pages project → Metrics → Web Analytics → Enable (Cloudflare injects the beacon itself). The CSP in
   `public/_headers` already allows `static.cloudflareinsights.com` and `cloudflareinsights.com`. Until it's on, the
   site simply has no analytics.
3. **"Report wrong spec" e-mail (optional).** Reports go to a pre-filled GitHub issue by default. To use e-mail instead,
   pick a public address (not a personal one) and build with `VITE_REPORT_EMAIL=you@example.com npm run build`, or
   set it as a build variable in the Pages project.
4. **eBay prices: the production site doesn't see the keys yet** (checked 2026-12-18 22:00 after deploy `373de5c`).
   The code is live and works with the keys locally (207 of 252 parts matched), but
   `https://holorig-app.pages.dev/api/prices?ids=kingston-nv3-1tb` answers `"source":"mock"`, which happens only
   when `EBAY_CLIENT_ID` or `EBAY_CLIENT_SECRET` is missing from the function's environment. Please check:
   1. dash.cloudflare.com → Workers & Pages → **holorig-app** (the Pages project, not a Worker) → Settings →
      **Variables and Secrets**.
   2. Both names exist exactly as `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET` (capitals, underscores, no spaces), type
      **Secret**, under the **Production** environment (the dropdown at the top of that page; Preview is separate).
   3. Then Deployments → the latest production deployment → ⋯ → **Retry deployment** (secrets only reach new
      deployments).
   4. Check: open `https://holorig-app.pages.dev/api/prices?ids=kingston-nv3-1tb` (add `&x=1`, `&x=2`… to skip the
      5-minute cache). It should say `"source":"ebay-browse"` and show a price.
   Optional later, only if traffic grows: a KV namespace bound as **`EBAY_CACHE`** (Settings → Bindings → KV) shares
   one 6-hour cache worldwide. And one skim of the current eBay API License Agreement, since our reading is of the
   2018 PDF (DECISIONS 66).
5. **Amazon Associates / affiliate links.** Apply when ready. `/affiliate/` (disclosure) is built but not linked and
   not in the sitemap; link it from the footer and Privacy page on the day affiliate links go live.
