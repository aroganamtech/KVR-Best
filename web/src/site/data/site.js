const e = import.meta.env;

export const SITE = {
  name: 'KVR Best',
  legal: 'KVR Best Property Management Pvt. Ltd.',
  tagline: 'The IFMS Company',
  url: 'https://kvrbest.com',
  email: 'reachus@kvrbest.com',
  phone: '+91 96667 77043',
  phoneHref: 'tel:+919666777043',
  hrEmail: 'srinivas.hr@kbpmpl.com',
  careerEmail: 'career@kvrbest.com',
  address: 'Road No. 3, Sree Colony, Near Neredmet X Road, Secunderabad – 500056',
  mapQuery: 'Road No. 3, Sree Colony, Neredmet X Road, Secunderabad 500056',
};

// Official profile links – supplied by KVR BEST via client/.env (empty = hidden)
export const SOCIAL = [
  { key: 'linkedin', label: 'LinkedIn', url: e.VITE_LINKEDIN_URL },
  { key: 'facebook', label: 'Facebook', url: e.VITE_FACEBOOK_URL },
  { key: 'instagram', label: 'Instagram', url: e.VITE_INSTAGRAM_URL },
  { key: 'youtube', label: 'YouTube', url: e.VITE_YOUTUBE_URL },
  { key: 'x', label: 'X (Twitter)', url: e.VITE_X_URL },
].filter((s) => s.url);

export const GOOGLE = {
  profile: e.VITE_GBP_URL || '',
  reviews: e.VITE_GOOGLE_REVIEWS_URL || '',
  // Verified office pin (Google Maps place: KVR BEST PROPERTY MANAGEMENT PVT LTD, Secunderabad 500056)
  mapEmbed: 'https://www.google.com/maps?q=17.4800489,78.5360749&z=17&output=embed',
  mapOpen: 'https://www.google.com/maps/place/KVR+BEST+PROPERTY+MANAGEMENT+PVT+LTD/@17.4800489,78.5360749,17z/data=!3m1!4b1!4m6!3m5!1s0x3bcb9b0005100edf:0x8745aaf60d0082ff!8m2!3d17.4800489!4d78.5360749!16s%2Fg%2F11x0dqdnmp',
};


export const NAV = [
  { to: '/', label: 'Home' },
  { to: '/about-us', label: 'About Us' },
  { to: '/services', label: 'Services' },
  { to: '/clients', label: 'Clients' },
  { to: '/media', label: 'Media' },
  { to: '/careers', label: 'Careers' },
  { to: '/contact-us', label: 'Contact Us' },
];

export const STATS = [
  { value: '23+', label: 'Years of Expertise', note: 'Since 2003' },
  { value: '5,500+', label: 'Team members', note: 'Trained, on-site' },
  { value: '12', label: 'States covered', note: 'Pan-India delivery' },
  { value: '3', label: 'ISO certifications', note: '9001 · 14001 · 45001' },
];

const IMG = '/assets/images';
export const IMAGES = {
  logo: `${IMG}/logo.png`,
  logoLight: `${IMG}/logo-light.png`,
  iso: `${IMG}/KVR-Best-Recertified-to-Health-Safety.png`,
  career: `${IMG}/carrer-img.jpg`,
  contact: `${IMG}/contact-img.jpg`,
  aboutBanner: `${IMG}/about-us-banner.jpg`,
  servicesBanner: `${IMG}/services-banner.jpg`,
  servicesPhoto: `${IMG}/services/service-img.jpg`,
};

// Real banners from kvrbest.com (1920x680, saved by `npm run images`).
export const SLIDES = [
  { src: `${IMG}/slider/slider-1.jpg`, alt: 'Leadership message from Tirumala Rau K, Chief Executive Officer: creating leaders who can operate successfully in a global environment' },
  { src: `${IMG}/slider/slider-2w.jpg`, alt: 'Retail store housekeeping: we keep stores ready for business' },
  { src: `${IMG}/slider/slider-3.jpg`, alt: 'Leadership message from Muddu Krishna K, Director: we ensure sustainability with innovation and technology' },
  { src: `${IMG}/slider/slider-5.jpg`, alt: 'Leadership message from the Director: retain top customers and nurture those relationships over time' },
  { src: `${IMG}/slider/slider-6w.jpg`, alt: 'Modern open-plan office: forecasting a facility’s upcoming needs and requirements' },
  { src: `${IMG}/slider/slider-7.jpg`, alt: 'Leadership message from Prakash Padava, Head Operations: keeping premises safe and secure' },
  { src: `${IMG}/slider/slider-8w.jpg`, alt: 'Landscaped courtyard: gardening and home maintenance done right' },
];

// Full-screen home hero: exactly five slides, one per headline service. Photos are real stock
// photographs from Pexels (see README / hand-over notes for the photo IDs), stored in /assets/images/hero.
const H = `${IMG}/hero`;
const HERO_ROUTES = {
  housekeeping: 'housekeeping',
  mep: 'electromechanical-mep-services',
  manpower: 'manpower-supply',
  landscaping: 'landscaping-and-gardening',
  township: 'township-property-management',
};
const slide = (id, name, pos, posM, title, text, alt) => ({
  id, image: `${H}/slide-${name}.jpg`, mobile: `${H}/slide-${name}-m.jpg`, pos, posM, title, text, alt,
  cta: { label: 'Explore service', to: `/services/${HERO_ROUTES[id]}` },
});
export const HERO_SLIDES = [
  slide('housekeeping', 'housekeeping', '50% 50%', '50% 50%', 'Housekeeping',
    'Professional cleaning and hygiene teams that keep every premises spotless, safe and ready for business.',
    'Housekeeping team in uniform and gloves mopping, vacuuming and sanitising desks in a modern corporate office'),
  slide('mep', 'mep', '55% 45%', '50% 50%', 'Electromechanical (MEP) Services',
    'Skilled technicians for preventive maintenance and reliable day-to-day operation of building systems.',
    'Electrician servicing an electrical control panel'),
  slide('manpower', 'manpower', '50% 50%', '50% 50%', 'Manpower Supply',
    'Trained, verified and supervised people, supplied on time and managed to your standard.',
    'Team of workers in blue uniforms and safety helmets walking through an industrial facility'),
  slide('landscaping', 'landscaping', '55% 50%', '50% 50%', 'Landscaping & Gardening',
    'Well-kept lawns, gardens and green spaces that keep your campus welcoming all year round.',
    'Gardener in uniform trimming a manicured park lawn'),
  { ...slide('township', 'township', '50% 50%', '50% 50%', 'Township Management',
    'Complete township and property management: maintenance, security, utilities and resident services in one place.',
    'High-rise residential blocks surrounded by lush green trees under a clear blue sky') },
];

export const SECTORS = [
  { icon: 'Store', title: 'Retail malls', photo: `${IMG}/industries/retail-malls.jpg`, text: 'High-footfall cleaning, security support and space management.' },
  { icon: 'Building2', title: 'IT parks', photo: `${IMG}/industries/it-parks.jpg`, text: 'Round-the-clock facility upkeep for corporate campuses.' },
  { icon: 'Factory', title: 'Manufacturing hubs', photo: `${IMG}/industries/manufacturing-hubs.jpg`, text: 'Plant housekeeping, safety support and technical upkeep.' },
  { icon: 'Construction', title: 'Infrastructure projects', photo: `${IMG}/industries/infrastructure-projects.jpg`, text: 'Site services for large, long-running project locations.' },
];

export const SERVICES = [
  { icon: 'SprayCan', title: 'Housekeeping', photo: `${IMG}/services/photos/svc-housekeeping.jpg`, text: 'Mechanized housekeeping focused on Total Quality Management, with custom-fit services to suit each client’s requirements.' },
  { icon: 'Wrench', title: 'Electromechanical (MEP) Services', photo: `${IMG}/services/photos/svc-electromechanical-mep.jpg`, text: 'Full-service solutions for mechanical, electrical and plumbing requirements, including O&M of all types of equipment and machinery.' },
  { icon: 'Users', title: 'Manpower Supply', photo: `${IMG}/services/photos/svc-manpower.jpg`, text: 'Quality personnel for your projects, with complete recruitment solutions and staff sourced and supplied throughout India.' },
  { icon: 'Trees', title: 'Landscaping & Gardening', photo: `${IMG}/services/photos/svc-landscaping-gardening.jpg`, text: 'A full range of landscape and garden maintenance and development services.' },
  { icon: 'Building2', title: 'Township / Property Management', photo: `${IMG}/services/photos/svc-township.jpg`, text: 'A supportive environment for residential and commercial users, with a range of high-quality lifestyle services for residents.' },
  { icon: 'ShieldCheck', title: 'Specialized Services', photo: `${IMG}/services/photos/svc-specialized.jpg`, text: 'Professional services delivered with a high level of skill and experience for niche client requirements.' },
  { icon: 'BedDouble', title: 'Guesthouse Management', photo: `${IMG}/services/photos/svc-guesthouse.jpg`, text: 'A comfortable stay and a delightful experience for guests, supported by professional housekeeping and pantry staff.' },
  { icon: 'Truck', title: 'Logistics Services', photo: `${IMG}/services/photos/svc-logistics.jpg`, text: 'Planning, implementing and controlling the movement and storage of goods, services or information within a supply chain.' },
  { icon: 'Stethoscope', title: 'Hospital Management', photo: `${IMG}/services/photos/svc-hospital.jpg`, text: 'Healthcare facilities management that keeps service requests handled efficiently so medical facilities run without interruption.' },
];

export const CLIENTS = [
  { name: 'Reliance Retail', logo: `${IMG}/clients/Reliance.png`, sector: 'Retail Industry' },
  { name: 'Future Group', logo: `${IMG}/clients/future-group.jpg`, sector: 'Retail Industry' },
  { name: 'Vishal Mega Mart', logo: `${IMG}/clients/vishal-mega-mart.jpg`, sector: 'Retail Industry' },
  { name: 'Unlimited', logo: `${IMG}/clients/unilimited.jpg`, sector: 'Retail Industry' },
  { name: 'Mom and Me', logo: `${IMG}/clients/mom-and-me.jpg`, sector: 'Retail Industry' },
  { name: 'Khimji Jewellers', logo: `${IMG}/clients/khimji-jewellers.png`, sector: 'Jewellery Retail' },
  { name: 'Zomato', logo: `${IMG}/clients/zomato.png`, sector: 'Food Delivery' },
  { name: 'Lenskart', logo: `${IMG}/clients/lenskart.png`, sector: 'Eyewear Retail' },
  { name: 'Vision Express', logo: `${IMG}/clients/vision-express.png`, sector: 'Eyewear Retail' },
  { name: 'Snitch', logo: `${IMG}/clients/snitch.png`, sector: 'Fashion Retail' },
  { name: 'Connplex Cinemas', logo: `${IMG}/clients/connplex-cinemas.png`, sector: 'Entertainment' },
  { name: 'Carnival Cinemas', logo: `${IMG}/clients/carnival-cinemas.png`, sector: 'Entertainment' },
  { name: "Domino's", logo: `${IMG}/clients/dominos.jpg`, sector: 'Food & Beverage' },
  { name: 'The Lalit', logo: `${IMG}/clients/the-lalit.png`, sector: 'Hospitality' },
  { name: 'Aditya Birla Group', logo: `${IMG}/clients/aditya-birla-group.png`, sector: 'Conglomerate' },
  { name: 'TCS', logo: `${IMG}/clients/tcs.jpg`, sector: 'IT Services' },
  { name: 'Parexel', logo: `${IMG}/clients/parexel.jpg`, sector: 'Life Sciences' },
  { name: 'Hindustan Petroleum', logo: `${IMG}/clients/Hp.png`, sector: 'Petroleum Products' },
  { name: 'Bharathi Cement', logo: `${IMG}/clients/bharathi-cement.jpg`, sector: 'Manufacturing' },
  { name: 'VR', logo: `${IMG}/clients/vr.jpg`, sector: 'Real Estate' },
  { name: 'Zepto', logo: `${IMG}/clients/zepto.svg`, sector: 'Quick Commerce' },
  { name: 'Blinkit', logo: `${IMG}/clients/blinkit.svg`, sector: 'Quick Commerce' },
  { name: 'Big Basket', logo: `${IMG}/clients/bigbasket.png`, sector: 'Online Grocery' },
  { name: 'Landmark Group', logo: `${IMG}/clients/landmark-group.png`, sector: 'Retail Industry' },
  { name: 'Rungta Mines', logo: `${IMG}/clients/sr-rungta-group.png`, sector: 'Mining Industry' },
  { name: 'Highland Agro', logo: `${IMG}/clients/highland-group.png`, sector: 'Agro Industry' },
];

export const FEATURED_CLIENTS = ['Reliance Retail', 'Future Group', 'Aditya Birla Group', 'The Lalit', "Domino's", 'Hindustan Petroleum', 'TCS', 'Vishal Mega Mart'];

export const LEADERS = [
  {
    name: 'Tirumala Rau K', photo: `${IMG}/Tirumala-Rau.jpg`,
    role: 'MD / Chief Executive Officer',
    bio: [
      'A self-proclaimed entrepreneur whose vision and leadership encouraged young professionals to bring an idea to a sustainable business today spanning across India.',
      'KVR Best has grown significantly into one of India’s most reliable FM partners. KVR Best – The IFMS Company was created with a vision to provide integrated solutions pan India with state-of-the-art Facility Management services.',
    ],
  },
  {
    name: 'Muddu Krishna K', photo: `${IMG}/Maddu-Krishna.jpg`,
    role: 'Director – Business Development',
    bio: [
      'Facilities management is the set of tools and services that support the functionality, safety and sustainability of buildings, grounds, infrastructure and real estate.',
      'It includes lease management (administration and accounting), emergency management and business continuity.',
    ],
  },
  {
    name: 'Nitish Raju', photo: `${IMG}/Nithish-Raju.jpg`,
    role: 'Director – Key Accounts',
    bio: [
      'A civil engineer turned key account director, his day-to-day duties range from sales closing and relationship nurturing to strategy planning and cross-functional leadership.',
      'He leads a team responsible for accounting entries, labour and utility rate development, billings, budgeting and forecasting, purchasing, payables, receivables and general accounting.',
    ],
  },
  {
    name: 'Prakash Padava', photo: `${IMG}/Prakash-Padava.jpg`,
    role: 'Head – Operations',
    bio: [
      'Working for over a decade in the organisation, he brings a sense of professional work culture.',
      'He manages operations across India — IT parks, retail outlets and commercial malls — builds multi-location strategies, drives energy efficiency and cost-effectiveness, and recruits and trains site managers at project locations.',
    ],
  },
];

export const MEDIA = [
  {
    id: 'iso-45001', img: `${IMG}/KVR-Best-Recertified-to-Health-Safety.png`,
    tag: 'Certification',
    title: 'KVR Best certified in Health & Safety',
    text: 'The ISO 45001:2018 standard recognises the maintenance of occupational safety and effective health and safety risk assessments — identifying hazards, removing or reducing risk, implementing safety measures and procedures, and informing and training staff on them.',
  },
  {
    id: 'iso-14001', img: `${IMG}/KVR-Best-Environmental-Management-Systems.png`,
    tag: 'Certification',
    title: 'KVR Best recertified to Environmental Management Systems',
    text: 'KVR Best has been awarded ISO 14001:2015 for best practices and a framework that helps organisations achieve their environmental goals through consistent monitoring, regular review, analysis and improvement of environmental performance.',
  },
  {
    id: 'iso-9001', img: `${IMG}/KVR-Best-has-been-recertified-to-ISO-9001-2015.png`,
    tag: 'Certification',
    title: 'KVR Best recertified to ISO 9001:2015',
    text: 'Recertified for its quality management systems. The standard validates and outlines requirements, requires an organisation to show its capacity to regularly fulfil customer and regulatory requirements, and promotes customer satisfaction through continual improvement. ISO 9001:2015 is general and applies to any business regardless of form or size.',
  },
  {
    id: 'india-5000-2017', img: `${IMG}/KVR-Best-has-been-named-one-of-India's-5000-BEST-MSME-in-2017.png`,
    tag: 'Award',
    title: 'Named one of India’s 5000 Best MSMEs in 2017',
    text: 'INDIA 5000 is a study group established and coordinated by Benchmark Trust that researches and recognises the finest 5000 MSMEs in terms of quality output, and presents the INDIA 5000 Business Awards to businesspeople and young entrepreneurs.',
  },
  {
    id: 'india-5000-2019', img: `${IMG}/KVR-Best-has-been-named-one-of-India's-5000-BEST-MSME-in-2019.png`,
    tag: 'Award',
    title: 'Recognised again among India’s 5000 Best MSMEs in 2019',
    text: 'INDIA 5000 uses a sophisticated selection method to pick firms and individuals for the INDIA 5000 Business Awards. KVR Best was recognised again in 2019.',
  },
  {
    id: 'clean-india', img: `${IMG}/KVR-Best-Patner-with-Clean-India-Purlire.png`,
    tag: 'Partnership',
    title: 'KVR Best is a partner of Clean India',
    text: 'The Indian cleaning industry’s single largest venue for presenting goods and procedures for cleaning and hygiene — and a resource for learning about creative and emerging technology for commercial, municipal, industrial and residential environments.',
  },
];

export const DEPARTMENTS = ['General Enquiry', 'Manager', 'Investor', 'Director', 'Accounts', 'Human Resource', 'Business Development'];
