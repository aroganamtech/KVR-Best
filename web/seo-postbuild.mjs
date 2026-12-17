// Post-build SEO step (no extra packages): writes static, route-specific <head> tags into dist so
// crawlers and link-preview bots that do NOT run JavaScript still see the right title, description,
// canonical, Open Graph / Twitter tags and JSON-LD. Also generates dist/sitemap.xml.
// React still renders the page exactly as before; nothing in the app, chatbot or forms is touched.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const tmp = resolve(root, 'node_modules/.seo-tmp.mjs');
await build({
  stdin: { contents: "export * from './src/site/data/seo.js'; export * from './src/site/data/site.js'; export { FAQS } from './src/site/data/faqs.js';", resolveDir: root, loader: 'js' },
  bundle: true, format: 'esm', platform: 'node', outfile: tmp, logLevel: 'silent',
  define: { 'import.meta.env': '{}' },
});
const m = await import(pathToFileURL(tmp).href + '?t=' + Date.now());
rmSync(tmp, { force: true });
const { ALL_PAGES, buildTitle, SITE } = m;

const esc = (t) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const dist = resolve(root, 'dist');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const IMG = SITE.url + '/assets/images/hero/slide-housekeeping.jpg';

const crumbs = (p) => p.path === '/' ? null : {
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
    ...(p.path.startsWith('/services/') ? [{ '@type': 'ListItem', position: 2, name: 'Services', item: SITE.url + '/services' }] : []),
    { '@type': 'ListItem', position: p.path.startsWith('/services/') ? 3 : 2, name: p.title, item: SITE.url + p.path },
  ],
};

function render(p) {
  const title = buildTitle(p.title), url = SITE.url + (p.path === '/' ? '/' : p.path);
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(p.description)}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(p.description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(p.description)}$2`);
  const extra = [];
  if (p.path === '/') extra.push({ '@type': 'FAQPage', mainEntity: m.FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  const bc = crumbs(p); if (bc) extra.push(bc);
  if (p.path.startsWith('/services/')) extra.push({ '@type': 'Service', name: p.title, serviceType: p.title, description: p.description, url, provider: { '@id': `${SITE.url}/#organization` }, areaServed: { '@type': 'Country', name: 'India' } });
  if (extra.length) out = out.replace('</head>', `    <script type="application/ld+json" id="ld-json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': extra })}</script>\n  </head>`);
  return out;
}

for (const p of ALL_PAGES) {
  const out = render(p);
  if (p.path === '/') { writeFileSync(resolve(dist, 'index.html'), out); continue; }
  const dir = resolve(dist, p.path.slice(1));
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), out);
}


// /admin is a real folder in dist, so it opens directly on any static host (Hostinger etc.) even if the
// server has no rewrite rules. It is kept out of search engines and out of the sitemap.
{
  const dir = resolve(dist, 'admin');
  mkdirSync(dir, { recursive: true });
  const adminHtml = html
    .replace(/<title>[\s\S]*?<\/title>/, '<title>Admin | KVR Best</title>')
    .replace(/(<meta name="robots" content=")[^"]*(")/, '$1noindex,nofollow$2')
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${SITE.url}/admin$2`);
  writeFileSync(resolve(dir, 'index.html'), adminHtml);
}

const today = new Date().toISOString().slice(0, 10);
const prio = (p) => (p === '/' ? '1.0' : p === '/services' || p === '/contact-us' ? '0.9' : p.startsWith('/services/') ? '0.8' : /privacy|terms/.test(p) ? '0.2' : '0.7');
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  ALL_PAGES.map((p) => `  <url>\n    <loc>${SITE.url}${p.path === '/' ? '/' : p.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${prio(p.path)}</priority>\n  </url>`).join('\n') + '\n</urlset>\n';
writeFileSync(resolve(dist, 'sitemap.xml'), xml);
console.log(`SEO postbuild: ${ALL_PAGES.length} pages, sitemap.xml written`);
