import { useEffect } from 'react';
import { SITE } from '../data/site';
import { buildTitle } from '../data/seo';

function setMeta(selector, attr, value, create) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(create.tag);
    Object.entries(create.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

// Sets <title>, description, canonical and social tags per page (basic on-page SEO).
const DEFAULT_IMAGE = '/assets/images/hero/slide-housekeeping.jpg';

export default function Seo({ title, description, path = '/', noindex = false, jsonLd, image = DEFAULT_IMAGE }) {
  useEffect(() => {
    const full = buildTitle(title);
    const img = SITE.url + image;
    document.title = full;
    const url = SITE.url + path;
    setMeta('meta[name="description"]', 'content', description, { tag: 'meta', attrs: { name: 'description' } });
    setMeta('link[rel="canonical"]', 'href', url, { tag: 'link', attrs: { rel: 'canonical' } });
    setMeta('meta[property="og:title"]', 'content', full, { tag: 'meta', attrs: { property: 'og:title' } });
    setMeta('meta[property="og:description"]', 'content', description, { tag: 'meta', attrs: { property: 'og:description' } });
    setMeta('meta[property="og:url"]', 'content', url, { tag: 'meta', attrs: { property: 'og:url' } });
    setMeta('meta[property="og:type"]', 'content', 'website', { tag: 'meta', attrs: { property: 'og:type' } });
    setMeta('meta[property="og:site_name"]', 'content', SITE.name, { tag: 'meta', attrs: { property: 'og:site_name' } });
    setMeta('meta[property="og:locale"]', 'content', 'en_IN', { tag: 'meta', attrs: { property: 'og:locale' } });
    setMeta('meta[property="og:image"]', 'content', img, { tag: 'meta', attrs: { property: 'og:image' } });
    setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image', { tag: 'meta', attrs: { name: 'twitter:card' } });
    setMeta('meta[name="twitter:title"]', 'content', full, { tag: 'meta', attrs: { name: 'twitter:title' } });
    setMeta('meta[name="twitter:description"]', 'content', description, { tag: 'meta', attrs: { name: 'twitter:description' } });
    setMeta('meta[name="twitter:image"]', 'content', img, { tag: 'meta', attrs: { name: 'twitter:image' } });
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large,max-snippet:-1', { tag: 'meta', attrs: { name: 'robots' } });

    let ld = document.getElementById('ld-json');
    if (jsonLd) {
      if (!ld) {
        ld = document.createElement('script');
        ld.type = 'application/ld+json';
        ld.id = 'ld-json';
        document.head.appendChild(ld);
      }
      ld.textContent = JSON.stringify(jsonLd);
    } else if (ld) ld.remove();
  }, [title, description, path, noindex, jsonLd, image]);
  return null;
}
