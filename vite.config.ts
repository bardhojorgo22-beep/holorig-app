import { defineConfig, Plugin } from "vite";
import { resolve, join } from "node:path";
import { existsSync, readdirSync, readFileSync } from "node:fs";

/**
 * Plain static multi-page build in dist/ (works on Cloudflare Pages or any static host).
 * SITE_URL (env) is the public origin used in canonical links, Open Graph tags and the sitemap.
 */
const SITE_URL = (process.env.SITE_URL || "https://holorig-app.pages.dev").replace(/\/$/, "");
const PAGES = [
  { path: "/", file: "index.html", priority: "1.0" },
  { path: "/builder/", file: "builder/index.html", priority: "0.9" },
  { path: "/about/", file: "about/index.html", priority: "0.5" },
  { path: "/credits/", file: "credits/index.html", priority: "0.4" },
  { path: "/privacy/", file: "privacy/index.html", priority: "0.3" },
];
/** Built but not in the sitemap (noindex part pages are added below). /affiliate/ is gone: public/_redirects sends it to /about/#links. */
const UNLISTED: { path: string; file: string }[] = existsSync(join(import.meta.dirname, "404.html")) ? [{ path: "/404.html", file: "404.html" }] : [];
const readJson = (f: string) => (existsSync(join(import.meta.dirname, f)) ? JSON.parse(readFileSync(join(import.meta.dirname, f), "utf8")) : null);
/** When each generated page last really changed (scripts/gen-pages.ts). Pages without a known date get no <lastmod>. */
const DATES: Record<string, string> = readJson("parts/dates.json") ?? {};
/** Numbers and names the hand-written pages quote from the data, as %PART_COUNT% and so on (scripts/gen-pages.ts). */
const FACTS: Record<string, string> = readJson("parts/facts.json") ?? {};
// Generated pages (scripts/gen-pages.ts): every folder with an index.html in parts/, guides/ and builds/, at any depth.
// Pages in parts/unlisted.json (discontinued parts, which carry noindex) are built but left out of the sitemap.
const PART_IDS = new Set(readdirSync(join(import.meta.dirname, "data/parts")).flatMap((f) => (readJson(`data/parts/${f}`) as { id: string }[]).map((p) => p.id)));
const NOINDEX = new Set<string>(readJson("parts/unlisted.json") ?? []);
const addPages = (dir: string, priority: (path: string) => string): void => {
  if (!existsSync(join(import.meta.dirname, dir))) return;
  for (const d of readdirSync(join(import.meta.dirname, dir), { withFileTypes: true })) {
    if (d.isDirectory()) addPages(`${dir}/${d.name}`, priority);
    else if (d.name === "index.html") {
      const page = { path: `/${dir}/`, file: `${dir}/index.html` };
      if (NOINDEX.has(page.path)) UNLISTED.push(page);
      else PAGES.push({ ...page, priority: priority(page.path) });
    }
  }
};
// lists, guides, builds and tools answer a question; one part's page is the detail behind them
addPages("builds", () => "0.8");
addPages("guides", (p) => (p === "/guides/" ? "0.7" : "0.8"));
addPages("parts", (p) => (PART_IDS.has(p.split("/")[2]) ? "0.5" : "0.7"));

// PC shops: the page for shop owners is listed, the shops' own builders (noindex) are not
if (existsSync(join(import.meta.dirname, "for-shops/index.html"))) PAGES.push({ path: "/for-shops/", file: "for-shops/index.html", priority: "0.6" }, { path: "/for-shops/sq/", file: "for-shops/sq/index.html", priority: "0.6" });
if (existsSync(join(import.meta.dirname, "shop"))) for (const d of readdirSync(join(import.meta.dirname, "shop"))) UNLISTED.push({ path: `/shop/${d}/`, file: `shop/${d}/index.html` });

function seo(): Plugin {
  return {
    name: "holorig-seo",
    transformIndexHtml(html) {
      // theme before first paint (no flash): saved choice, else the system setting. See installThemeToggle (src/ui/dom.ts).
      const theme = `<script>try{var t=localStorage.getItem("holorig.theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}</script>`;
      return html.replace(/%([A-Z_]+)%/g, (all, k: string) => FACTS[k] ?? all).replaceAll("%SITE_URL%", SITE_URL).replace(/<head>/i, `<head>\n  ${theme}`);
    },
    generateBundle() {
      const urls = PAGES.map((p) => `  <url><loc>${SITE_URL}${p.path}</loc>${DATES[p.path] ? `<lastmod>${DATES[p.path]}</lastmod>` : ""}<priority>${p.priority}</priority></url>`).join("\n");
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n` });
    },
  };
}

export default defineConfig({
  appType: "mpa", // unknown addresses are a 404 locally too
  plugins: [seo()],
  build: {
    outDir: "dist",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    // the repo is public anyway; source maps make errors readable and satisfy Lighthouse best practices
    sourcemap: true,
    rollupOptions: {
      input: Object.fromEntries([...PAGES, ...UNLISTED].map((p) => [p.file.replace(/\/?index\.html$/, "").replace(/\//g, "_") || "home", resolve(import.meta.dirname, p.file)])),
      output: {
        // photo mode (three's WebGPU build and the path tracer) must stay out of what every 3D visitor downloads, so
        // the shared three.js code is claimed first (e2e/photo.spec.ts checks it)
        codeSplitting: {
          groups: [
            { name: "three", test: /node_modules[\\/]three[\\/](?!build[\\/]three\.(webgpu|tsl))/, priority: 3 },
            { name: "photo", test: /node_modules[\\/](three-gpu-pathtracer|three-mesh-bvh|three)[\\/]/, priority: 2 },
            // the links into Build for me: home has them, and must not download the catalog for it. A group of its own,
            // because the catalog's group takes along whatever its files import
            { name: "guide-link", test: /[\\/]src[\\/]logic[\\/]guide-link\.ts/, priority: 4 },
            // the glossary (menu, tooltips), the eBay box, the links into Build for me and the words of the small tools are used on static pages too, which must not download the catalog
            { name: "catalog", test: /[\\/]data[\\/]parts[\\/]|[\\/]src[\\/]logic[\\/](?!(glossary|ebay|guide-link|fit-words|bios-words)\.ts)/, priority: 1 },
          ],
        },
      },
    },
  },
  server: { port: 5173 },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60_000 }, // the budget sweeps take a while on a busy machine
} as never);
