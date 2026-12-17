// Single source of truth for per-page SEO metadata.
// Used at runtime by <Seo /> (via each page) AND at build time by scripts/seo-postbuild.mjs,
// which writes the same tags into static HTML so crawlers that do not run JavaScript still see them.
// Only facts already published on this website are used here.
import { SITE, SERVICES } from './site';
import { SERVICE_DETAILS, slug } from './services';

export const buildTitle = (title) =>
  title ? `${title} | ${SITE.name} – ${SITE.tagline}` : `${SITE.name} – ${SITE.tagline} | Integrated Facility Management Services in India`;

const trim = (t, n = 158) => {
  const s = t.replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–-]$/, '') + '…';
};

export const PAGE_META = {
  '/': { path: '/', description: 'KVR Best – The IFMS Company: integrated facility management since 2003. Housekeeping, manpower, MEP, logistics and more for malls, IT parks and industry across India.' },
  '/about-us': { title: 'About Us', path: '/about-us', description: 'KVR Best grew from a 4-member team to 5,500+ people across 12 states. Meet our leadership and our customer-centric approach to integrated facility management.' },
  '/services': { title: 'Services', path: '/services', description: 'KVR Best services: housekeeping, electromechanical (MEP), manpower supply, landscaping, township management, guesthouse, logistics, hospital and specialized services.' },
  '/clients': { title: 'Clients', path: '/clients', description: 'Organisations that rely on KVR Best for facility management, including Reliance Retail, Future Group, Aditya Birla Group, The Lalit, Domino’s, TCS and Hindustan Petroleum.' },
  '/media': { title: 'Media', path: '/media', description: 'Announcements from KVR Best: ISO 45001, ISO 14001 and ISO 9001 certifications, India 5000 Best MSME recognition and our Clean India partnership.' },
  '/careers': { title: 'Careers', path: '/careers', description: 'Join KVR Best – The IFMS Company. See current job openings in facility management and apply with your CV.' },
  '/contact-us': { title: 'Contact Us', path: '/contact-us', description: 'Contact KVR Best – The IFMS Company. Call +91 96667 77043, email reachus@kvrbest.com or visit us at Road No. 3, Sree Colony, Near Neredmet X Road, Secunderabad.' },
  '/brochure': { title: 'Download Brochure', path: '/brochure', description: 'Download the KVR Best company brochure to learn about our integrated facility management services. Share a few details and the download starts immediately.' },
  '/privacy-policy': { title: 'Privacy Policy', path: '/privacy-policy', description: 'How KVR Best collects, uses and protects personal information submitted through this website.' },
  '/terms-and-conditions': { title: 'Terms & Conditions', path: '/terms-and-conditions', description: 'Terms and conditions for using the KVR Best website.' },
};

export const serviceMeta = (s) => ({
  title: s.title,
  path: `/services/${slug(s.title)}`,
  description: trim(`${s.title} by KVR Best (The IFMS Company). ${SERVICE_DETAILS[s.title].overview}`),
});

// Every public, indexable URL (used for sitemap.xml and static head generation).
export const ALL_PAGES = [
  ...Object.values(PAGE_META),
  ...SERVICES.map(serviceMeta),
];

export const ORG_ID = `${SITE.url}/#organization`;
