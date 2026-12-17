// Approved company knowledge base for the on-site assistant (frontend-only demo).
// The assistant answers only from this content. Edit here to change what it knows.

export const KB = [
  {
    keys: ['who', 'about', 'company', 'kvr', 'since', 'history', 'founded', 'started', 'experience', 'years'],
    a: 'KVR Best Property Management Pvt. Ltd. (KVR Best – The IFMS Company) has offered integrated Facility Management services since 2003, with deep technical and soft-skills expertise. What began as a 4-member team is now a family of 5,500+ members across 12 states.',
  },
  {
    keys: ['service', 'services', 'offer', 'provide', 'housekeeping', 'cleaning', 'manpower', 'staff', 'recruitment', 'landscape', 'landscaping', 'garden', 'gardening', 'mep', 'electromechanical', 'electrical', 'plumbing', 'specialized', 'township', 'property', 'guesthouse', 'guest', 'logistics', 'warehouse', 'hospital', 'healthcare', 'payroll', 'pest'],
    a: 'Our services are Housekeeping, Manpower Supply, Landscaping & Gardening, Electromechanical (MEP) Services, Specialized Services, Township / Property Management, Guesthouse Management, Logistics Services and Hospital Management.',
  },
  {
    keys: ['sector', 'industry', 'mall', 'retail', 'it park', 'manufacturing', 'infra', 'infrastructure', 'site', 'hub', 'serve', 'serving'],
    a: 'We support retail malls, IT parks, manufacturing hubs and large infrastructure projects — from cleaning to space management, with a focus on safety, security and business sustainability.',
  },
  {
    keys: ['client', 'clients', 'customer', 'customers', 'reliance', 'future', 'birla', 'lalit', 'dominos', 'tcs', 'hindustan', 'petroleum', 'vishal', 'parexel', 'bharathi'],
    a: 'Our clients include Reliance Retail (Reliance Digital, Trends, Smart), Future Group, Aditya Birla Group, The Lalit, Domino\'s, TCS, Hindustan Petroleum, Vishal Mega Mart, Bharathi Cement, Parexel and many more across India.',
  },
  {
    keys: ['iso', 'certified', 'certification', 'certificate', 'quality', 'safety', 'environment', 'award', 'msme', 'recognition'],
    a: 'KVR Best holds ISO 9001:2015 (quality), ISO 14001:2015 (environment) and ISO 45001:2018 (occupational health & safety), and was named among India\'s 5000 Best MSMEs in 2017 and 2019.',
  },
  {
    keys: ['vision', 'mission', 'value', 'values', 'committed', 'consistent', 'convenient'],
    a: 'Our mission is to be the market leader by providing integrated FM services consistently and efficiently, aligned with the customer\'s vision. We are Committed, Consistent and Convenient.',
  },
  {
    keys: ['leader', 'leadership', 'ceo', 'md', 'director', 'management', 'team', 'head'],
    a: 'Our leadership team: Tirumala Rau K (MD / CEO), Muddu Krishna K (Director – Business Development), Nitish Raju (Director – Key Accounts) and Prakash Padava (Head – Operations).',
  },
  {
    keys: ['contact', 'phone', 'call', 'email', 'mail', 'address', 'office', 'location', 'where', 'reach', 'hyderabad', 'secunderabad', 'neredmet'],
    a: 'You can reach us on +91 96667 77043 or reachus@kvrbest.com. Our office is at Road No. 3, Sree Colony, Near Neredmet X Road, Secunderabad – 500056.',
  },
  {
    keys: ['career', 'careers', 'job', 'jobs', 'hiring', 'vacancy', 'vacancies', 'opening', 'openings', 'apply', 'recruitment', 'hr', 'resume', 'cv'],
    a: 'You can see current openings and apply with your CV on our Careers page. For recruitment queries, call us on +91 96667 77043 (Monday to Saturday) or write to srinivas.hr@kbpmpl.com.',
  },
  {
    keys: ['brochure', 'download', 'profile', 'pdf', 'company profile'],
    a: 'You can download our company brochure from the Brochure page — we ask for your name, email, mobile number and company so our team can follow up.',
  },
  {
    keys: ['quote', 'pricing', 'price', 'cost', 'rate', 'proposal', 'requirement', 'enquiry', 'inquiry'],
    a: 'Pricing depends on the site and scope of services. Share your requirement and our team will get back to you with a proposal.',
  },
];

export const KB_TEXT = KB.map((e) => '- ' + e.a).join('\n');

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'do', 'does', 'you', 'your', 'we', 'i', 'to', 'of', 'in', 'for', 'and', 'or', 'on', 'can', 'what', 'how', 'me', 'my', 'it', 'with', 'about', 'any', 'have', 'has']);

export function answerFromKB(question) {
  const q = (question || '').toLowerCase();
  const words = q.split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
  let best = null;
  let bestScore = 0;
  for (const e of KB) {
    let score = 0;
    for (const k of e.keys) {
      if (k.includes(' ') ? q.includes(k) : words.includes(k)) score += k.length > 4 ? 2 : 1;
    }
    if (score > bestScore) {
      best = e;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best.a : null;
}

export const GREETING = /^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/i;
