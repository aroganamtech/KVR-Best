// KVR Best AI Search – FRONTEND DEMO ENGINE.
//
// Answers are predefined and built ONLY from verified data already published on this site
// (data/site.js: SITE, STATS, SERVICES, SECTORS, CLIENTS, MEDIA). No network call is made.
//
// To plug in a real AI backend later, replace the body of `askAssistant` with a fetch() to
// your endpoint that returns the same shape:
//   { answer: string, bullets?: string[], links?: {to,label}[], contact?: boolean }
// The chat UI (components/AiSearch.jsx) needs no other change.
import { SITE, STATS, SERVICES, SECTORS, CLIENTS, FEATURED_CLIENTS, MEDIA } from '../data/site';

const STATES = STATS.find((s) => /states/i.test(s.label))?.value; // "12"
const YEARS = STATS[0].value; // "23+"

export const SUGGESTIONS = [
  'What services does KVR BEST offer?',
  'Which industries does KVR BEST serve?',
  'Where are KVR BEST services available?',
  'How can I contact KVR BEST?',
];

const CONTACT_LINE = `For confirmation, please contact KVR Best on ${SITE.phone} or ${SITE.email}.`;

// Words that identify each service in a question (matched against the lower-cased query).
const SERVICE_WORDS = {
  Housekeeping: ['housekeeping', 'house keeping', 'cleaning', 'cleaner', 'road sweeping', 'sweeping', 'deep cleaning'],
  'Manpower Supply': ['manpower', 'recruitment', 'staffing', 'staff supply', 'blue collar', 'blue collared', 'cnc', 'vmc', 'operators', 'workers'],
  'Landscaping & Gardening': ['landscaping', 'landscape', 'gardening', 'garden', 'horticulture', 'lawn'],
  'Electromechanical (MEP) Services': ['electromechanical', 'mep', 'electrical', 'mechanical', 'plumbing', 'hvac', 'bms', 'dg set', 'elevator', 'elevators'],
  'Specialized Services': ['specialized', 'specialised', 'disinfection', 'sanitization', 'sanitisation', 'pest', 'facade', 'façade', 'high rise', 'shampooing', 'carpet', 'payroll', 'firefighting'],
  'Township / Property Management': ['township', 'property management', 'estate management', 'tenant', 'residential'],
  'Guesthouse Management': ['guest house', 'guesthouse'],
  'Logistics Services': ['logistics', 'forklift', 'warehouse', 'inventory', 'loading', 'unloading'],
  'Hospital Management': ['hospital', 'healthcare', 'nurse', 'nurses', 'ward boy', 'ward boys', 'ward maids'],
};

const has = (q, words) => words.some((w) => (w.includes(' ') ? q.includes(w) : new RegExp(`\\b${w}s?\\b`).test(q)));

function findService(q) {
  let best = null;
  let bestLen = 0;
  for (const [title, words] of Object.entries(SERVICE_WORDS)) {
    for (const w of words) {
      if (has(q, [w]) && w.length > bestLen) { best = title; bestLen = w.length; }
    }
  }
  return best ? SERVICES.find((s) => s.title === best) : null;
}

// A specific place the visitor named (e.g. "in Pune"). Only the head-office city is verified by name.
const NOT_A_PLACE = /^(india|your|the|a|an|my|our|all|any|which|what|each|every|retail|malls?|it|offices?|hospitals?|factories|factory|buildings?|campus|campuses|manufacturing|infrastructure|general|detail|short|brief|total|case|addition|particular|terms?|order|person|writing|touch|this|that|these|those|here|there|short)$/i;
function findPlace(original) {
  const m = original.match(/\b(?:in|at|near|around|within|for)\s+([A-Za-z][A-Za-z.-]*(?:\s+[A-Z][A-Za-z.-]*)?)/);
  if (!m) return null;
  const words = m[1].trim().split(/\s+/);
  const first = words[0];
  if (NOT_A_PLACE.test(first)) return null;
  return words.filter((w) => !NOT_A_PLACE.test(w)).join(' ');
}
const isHeadOfficeCity = (p) => /^(secunderabad|hyderabad|neredmet|sree colony)/i.test(p || '');

const availabilityFacts = () => [
  `Head office: ${SITE.address}`,
  `Coverage: our teams serve clients across ${STATES} states in India.`,
  'Other cities: KVR Best has shared that offices are opening soon in other major cities (no city names have been published yet).',
];

function availability(original, q, service) {
  const place = findPlace(original);
  const svc = service ? `${service.title} is one of the services KVR Best offers.` : '';
  if (place && isHeadOfficeCity(place)) {
    return {
      answer: `${svc ? svc + ' ' : ''}Our head office is in Secunderabad, at ${SITE.address}. KVR Best serves clients across ${STATES} states in India. ${service ? 'I don’t have verified information on whether this particular service is available at a specific site, so ' : ''}${service ? CONTACT_LINE.charAt(0).toLowerCase() + CONTACT_LINE.slice(1) : CONTACT_LINE}`,
      contact: true,
    };
  }
  if (place) {
    return {
      answer: `${svc ? svc + ' ' : ''}I can’t confirm availability in ${place} from the information published on this website. What is verified is that KVR Best serves clients across ${STATES} states in India (the individual states have not been published here). ${CONTACT_LINE}`,
      bullets: availabilityFacts(),
      contact: true,
    };
  }
  return {
    answer: `${svc ? svc + ' ' : ''}Here is what is verified about where KVR Best operates. The list of individual states or cities has not been published on this website, so I can’t name them. ${CONTACT_LINE}`,
    bullets: availabilityFacts(),
    contact: true,
    links: [{ to: '/contact-us', label: 'Contact us' }],
  };
}

const INTENTS = [
  {
    id: 'greeting',
    test: (q) => /^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(q) && q.split(/\s+/).length <= 4,
    run: () => ({ answer: 'Hello! Ask me about KVR Best’s services, the industries we serve, where we operate, our clients and certifications, or how to contact us.' }),
  },
  {
    id: 'thanks',
    test: (q) => /^(thanks|thank you|ok thanks|great|cool)\b/.test(q),
    run: () => ({ answer: 'You’re welcome! If you’d like to discuss your facility with our team, you can call or email us any time.', contact: true }),
  },
  {
    id: 'contact',
    test: (q) => has(q, ['contact', 'phone', 'call', 'email', 'mail', 'reach', 'address', 'office', 'number', 'enquiry', 'inquiry', 'quote', 'quotation', 'proposal', 'talk', 'speak']) && !has(q, ['career', 'job', 'jobs', 'hr', 'recruitment']),
    run: () => ({
      answer: 'You can reach KVR Best in any of these ways. You can also tell us about your facility on the contact form, and we will connect with you by phone, email or video call.',
      bullets: [`Phone: ${SITE.phone}`, `Email: ${SITE.email}`, `Head office: ${SITE.address}`],
      contact: true,
      links: [{ to: '/contact-us', label: 'Open the contact page' }],
    }),
  },
  {
    id: 'pricing',
    test: (q) => has(q, ['price', 'pricing', 'cost', 'rate', 'rates', 'charges', 'fee', 'fees', 'budget', 'cheap', 'affordable']),
    run: () => ({
      answer: 'Pricing depends on the site and the scope of services required, and no standard rates are published. Share your requirement and our team will get back to you with a proposal.',
      contact: true,
    }),
  },
  {
    id: 'careers',
    test: (q) => has(q, ['career', 'job', 'jobs', 'hiring', 'vacancy', 'vacancies', 'opening', 'recruitment', 'resume', 'cv', 'employment', 'work for']),
    run: () => ({
      answer: 'You can see current openings and apply on the Careers page. For recruitment queries, the contact details are listed on that page.',
      links: [{ to: '/careers', label: 'View careers' }],
    }),
  },
  {
    id: 'brochure',
    test: (q) => has(q, ['brochure', 'download', 'pdf', 'company profile']),
    run: () => ({ answer: 'You can download the company brochure from the Brochure page.', links: [{ to: '/brochure', label: 'Brochure page' }] }),
  },
  {
    id: 'certs',
    test: (q) => has(q, ['iso', 'certified', 'certification', 'certifications', 'certificate', 'accreditation', 'award', 'awards', 'msme', 'recognition', 'recognised', 'quality']),
    run: () => ({
      answer: 'KVR Best’s published certifications and recognitions are:',
      bullets: [
        'ISO 9001:2015 – quality management',
        'ISO 14001:2015 – environmental management',
        'ISO 45001:2018 – occupational health and safety',
        'Named among India’s 5000 Best MSMEs in 2017 and recognised again in 2019',
        ...(MEDIA.some((m) => m.id === 'clean-india') ? ['Partner of Clean India'] : []),
      ],
      links: [{ to: '/media', label: 'See the Media page' }],
    }),
  },
  {
    id: 'clients',
    test: (q) => has(q, ['client', 'clients', 'customer', 'customers', 'reliance', 'future group', 'birla', 'lalit', 'dominos', "domino's", 'tcs', 'hindustan petroleum', 'vishal', 'parexel', 'bharathi']),
    run: () => ({
      answer: 'KVR Best is proud to serve prestigious clients across India, including:',
      bullets: FEATURED_CLIENTS.concat(['Parexel', 'Bharathi Cement']).filter((n, i, a) => a.indexOf(n) === i).filter((n) => CLIENTS.some((c) => c.name === n)),
      links: [{ to: '/clients', label: 'See all clients' }],
    }),
  },
  {
    id: 'sectors',
    test: (q) => has(q, ['industry', 'industries', 'sector', 'sectors', 'segment', 'segments', 'mall', 'malls', 'it park', 'it parks', 'manufacturing', 'infrastructure', 'who do you serve', 'who do you work']),
    run: () => ({
      answer: 'KVR Best supports sites across these sectors, from everyday cleaning to space management, with a focus on safety, security and business sustainability:',
      bullets: SECTORS.map((s) => `${s.title} – ${s.text}`).concat(['Healthcare facilities – trained ward boys and OT assistants']),
      links: [{ to: '/clients', label: 'See our clients' }],
    }),
  },
  {
    id: 'experience',
    test: (q) => has(q, ['experience', 'since', 'founded', 'established', 'history', 'how old', 'how long', 'years', 'started', 'team size', 'employees', 'people']),
    run: () => ({
      answer: `KVR Best has delivered integrated facility management services since 2003, which is ${YEARS} years of expertise. What began as a 4-member team is now a family of 5,500+ professionals across ${STATES} states.`,
      links: [{ to: '/about-us', label: 'About KVR Best' }],
    }),
  },
  {
    id: 'services',
    test: (q) => has(q, ['service', 'services', 'offer', 'offers', 'provide', 'provides', 'facility management', 'what do you do', 'what does kvr']),
    run: () => ({
      answer: 'KVR Best offers integrated facility management, including:',
      bullets: SERVICES.map((s) => s.title),
      links: [{ to: '/services', label: 'See details of each service' }],
    }),
  },
  {
    id: 'about',
    test: (q) => has(q, ['who', 'about', 'company', 'kvr', 'what is']),
    run: () => ({
      answer: `KVR Best Property Management Pvt. Ltd. (KVR Best – The IFMS Company) delivers integrated facility management services, combining deep technical knowledge with strong soft-skills capability. Our mission is to be the market leader in integrated FM services, delivered consistently and efficiently in line with each customer’s vision.`,
      links: [{ to: '/about-us', label: 'About KVR Best' }],
    }),
  },
];

const FALLBACK = {
  answer: `I don’t have verified information on that, so I’d rather not guess. ${CONTACT_LINE}`,
  contact: true,
};

function answer(question) {
  const original = question.trim();
  const q = original.toLowerCase();
  const service = findService(q);

  // Availability / location questions (optionally about a specific service or place)
  const asksWhere = has(q, ['where', 'location', 'locations', 'available', 'availability', 'area', 'areas', 'city', 'cities', 'state', 'states', 'region', 'cover', 'coverage', 'operate', 'operates', 'present', 'branch', 'branches', 'pan-india', 'pan india', 'across india', 'serve in', 'service in', 'services in', 'near me']) || (!!findPlace(original) && (!!service || has(q, ['office', 'branch', 'service', 'services', 'available', 'operate', 'work', 'presence', 'support', 'provide', 'serve', 'cover'])));
  if (asksWhere) return availability(original, q, service);

  // A specific service named
  if (service && !has(q, ['all services', 'list of services'])) {
    return {
      answer: `${service.title}: ${service.text} I don’t have further published detail such as pricing or site-specific availability, so for those please contact the team.`,
      links: [{ to: '/services', label: `See ${service.title} on the Services page` }],
      contact: true,
    };
  }

  for (const it of INTENTS) if (it.test(q)) return it.run(q);
  return FALLBACK;
}

// Async so a real backend (fetch) can replace this without changing the UI.
export async function askAssistant(question /* , history */) {
  return answer(question);
}
