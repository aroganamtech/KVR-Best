// Detailed content for each service on the Services page (frontend-only, no backend).
// Source: the KVR BEST company brochure (service descriptions and "Services we provide" lists).
// Keys match the service titles in data/site.js (SERVICES).
export const slug = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const SERVICE_DETAILS = {
  "Housekeeping": {
    overview: "Our cleaning services, which include mechanized housekeeping, concentrate on Total Quality Management to keep the client’s facility immaculate from all fronts, with custom-fit services designed around each client’s requirements.",
    provides: ["Mechanized House Keeping", "Mechanized Road Sweeping", "Shop Floor Cleaning", "Deep Cleaning", "Specialized Cleaning"],
  },
  "Manpower Supply": {
    overview: "We provide quality personnel for the fields of expertise that you need for your projects to be completed. This includes complete recruitment solutions, sourcing and supplying quality staff throughout India.",
    provides: ["Blue Collared Workers – Unskilled / Semiskilled", "ITI / Diploma / Engineering Graduates", "10th / 12th pass Shop Floor / Production Helpers", "CNC / VMC Operators"],
  },
  "Landscaping & Gardening": {
    overview: "We provide a full range of maintenance and development services that enable you to achieve a stunning and thriving landscape garden.",
    provides: ["Lawn Plantation & Maintenance", "Green House Development", "Horticulture / Floriculture", "Periodic Manuring and Nutrition", "Periodic Pesticide Treatment", "Maintenance of Indoor Plants", "Fountains / Waterfalls / Water body development", "Soft Landscaping"],
  },
  "Electromechanical (MEP) Services": {
    overview: "We offer full-service solutions for all your Mechanical, Electrical & Plumbing requirements, which includes O&M of all types of equipment and machinery.",
    provides: ["Mechanical and electrical maintenance (PPM & repair)", "Energy Management (consultancy, projects, design)", "BMS and Lighting Control systems", "Helpdesk services (including CMMS)", "AHU / HVAC / Air Conditioning – O&M", "LT & HT systems", "DG Set – O&M", "Elevators – O&M", "Plumbing Services"],
  },
  "Specialized Services": {
    overview: "We provide professional services with a high level of skill and experience for the various niche requirements of clients.",
    provides: ["Payroll Outsourced Processing", "Disinfection & Sanitization", "Pest Control", "Firefighting Equipment O&M", "Façade Cleaning", "High rise Cleaning", "Carpet / Upholstery Shampooing", "Chair Shampooing"],
  },
  "Township / Property Management": {
    overview: "We aim to create a uniquely supportive business environment to attract and serve residential and commercial users, and to deliver a range of high-quality lifestyle services for residents.",
    provides: ["One Roof Service Solutions", "Macro level monitoring on daily basis", "Planning Various Events and Promotions", "Water Distribution Management", "Pest & Rodent Control", "O & M of STP / ETP Plants", "Liaising with local govt authorities, politicians etc.", "Tenant Management / Visitor Management / Estate Management", "Civil Maintenance, Electrical, Plumbing, Carpentry & Painting"],
  },
  "Guesthouse Management": {
    overview: "We give assurance of a comfortable stay and a delightful experience to all the guests visiting the guest house. Our professional staff, who work in the housekeeping and pantry sections, fulfil the guests’ needs and requirements.",
    provides: ["Administration and Upkeep of the Premises", "Guest Relationship Management", "Food & Beverage Services", "Linen & Laundry Management", "Repair and Maintenance", "Pest Control"],
  },
  "Logistics Services": {
    overview: "We plan, implement and control the movement and storage of goods, services or information within a supply chain and between the points of origin and consumption.",
    provides: ["Material Loading & Unloading", "Material Movement", "Forklift Operations", "Store Management & Operations", "Inventory Management", "Material Data Management", "JIT Supplies"],
  },
  "Hospital Management": {
    overview: "Healthcare facilities management is vital for medical facilities, to ensure service requests are provided efficiently and quickly so that operations are maintained without intermission. Effective hospitals and healthcare facilities are crucial to fulfil the needs of people.",
    provides: ["Nurses / Ward Boys & Ward Maids", "Housekeeping & Security", "Payroll Management", "Pest & Rodent Control", "O & M of STP / ETP / WTP Plants", "Visitor Management / Property Management", "Civil Maintenance, Electrical, Plumbing, Carpentry & Painting"],
  },
};
