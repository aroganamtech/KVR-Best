import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Download, Briefcase, Award } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import Reveal from '../components/Reveal';
import Icon from '../components/Icon';
import ContactForm from '../components/ContactForm';
import HeroSlider from '../components/HeroSlider';
import ServiceIcon from '../components/ServiceIcon';
import SmartImg from '../components/SmartImg';
import FaqList from '../components/FaqList';
import { FAQS } from '../data/faqs';
import { STATS, SECTORS, SERVICES, CLIENTS, IMAGES, SITE } from '../data/site';

const BUSINESS = {
  '@type': 'LocalBusiness',
  name: 'KVR Best – The IFMS Company',
  legalName: SITE.legal,
  url: SITE.url,
  telephone: SITE.phone,
  email: SITE.email,
  foundingDate: '2003',
  address: { '@type': 'PostalAddress', streetAddress: 'Road No. 3, Sree Colony, Near Neredmet X Road', addressLocality: 'Secunderabad', postalCode: '500056', addressCountry: 'IN' },
};

const LD = {
  '@context': 'https://schema.org',
  '@graph': [
    BUSINESS,
    { '@type': 'FAQPage', mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ],
};

export default function Home() {
  const logos = CLIENTS.filter((c) => c.logo);
  const marquee = [...logos, ...logos];
  return (
    <>
      <Seo {...PAGE_META['/']} jsonLd={LD} />

      {/* FULL-SCREEN HERO */}
      <HeroSlider />

      {/* STATS */}
      <section className="stats" aria-label="KVR Best at a glance">
        <div className="container">
          <div className="stats__grid">
            {STATS.map((s) => (
              <div className="stat" key={s.label}>
                <b>{s.value}</b><strong>{s.label}</strong><small>{s.note}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRUSTED BY */}
      <section className="trusted" aria-label="Clients">
        <div className="container"><p className="trusted__label">Trusted by prestigious clients across India</p></div>
        <div className="marquee"><div className="marquee__track">{marquee.map((c, i) => (
          <span className="logo-chip" key={i} aria-hidden={i >= logos.length}>
            <SmartImg src={c.logo} alt={i < logos.length ? c.name : ''} loading="lazy" fallback={<b>{c.name}</b>} />
          </span>
        ))}</div></div>
      </section>

      {/* ABOUT */}
      <section className="section">
        <div className="container split">
          <Reveal className="panel-visual">
            <svg className="big" viewBox="0 0 64 64" aria-hidden="true"><path d="M19 15v34M19 32l17-17M19 32l17 17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <blockquote>From a 4-member team to a family of 5,500+ across 12 states.</blockquote>
            <cite>The KVR Best story</cite>
          </Reveal>
          <Reveal delay={120}>
            <span className="eyebrow">About us</span>
            <h2 className="h2">Integrated facility management, backed by technical and people expertise</h2>
            <p className="lead">Since 2003, KVR Best Property Management Pvt. Ltd. has delivered integrated facility management services, combining deep technical knowledge with strong soft-skills capability. We are proud to serve prestigious clients including Reliance Retail Ltd, Future Group, Aditya Birla Group, The Lalit and Domino’s, among many others.</p>
            <ul className="checklist">
              <li><Check size={20} /> A customer-centric approach focused on exceeding expectations</li>
              <li><Check size={20} /> A strategic partner in your growth and expansion</li>
              <li><Check size={20} /> Continuous improvement through new strategies and technology</li>
            </ul>
            <Link to="/about-us" className="btn btn--dark">Read more <ArrowRight size={18} /></Link>
          </Reveal>
        </div>
      </section>

      {/* SECTORS */}
      <section className="section section--white">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Who we serve</span>
            <h2 className="h2">Built around the sites we serve</h2>
            <p className="lead">Facility management is a set of procedures and guidelines that support the safety, security and business sustainability of a site. We apply them across retail malls, IT parks, manufacturing hubs and large infrastructure projects, from everyday cleaning to space management.</p>
          </Reveal>
          <div className="grid grid--4">
            {SECTORS.map((s, i) => (
              <Reveal key={s.title} delay={i * 80} className="card card--hover card--photo sector">
                <div className="card__photo">
                  <SmartImg src={s.photo} alt={s.title} loading="lazy" width="900" height="600" fallback={<div className="icon-tile" style={{ margin: 24 }}><Icon name={s.icon} size={26} /></div>} />
                </div>
                <div className="card__body">
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* SERVICES PREVIEW */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head section-head--row">
            <div>
              <span className="eyebrow">Services</span>
              <h2 className="h2" style={{ marginBottom: 0 }}>End-to-end integrated facility management</h2>
            </div>
            <Link to="/services" className="link-arrow">View all services <ArrowRight size={18} /></Link>
          </Reveal>
          <div className="grid grid--3">
            {SERVICES.map((s, i) => (
              <Reveal key={s.title} delay={(i % 3) * 70} className="card card--hover card--photo">
                <div className="card__photo">
                  <SmartImg src={s.photo} alt={s.title} loading="lazy" width="900" height="600" fallback={<ServiceIcon service={s} />} />
                </div>
                <div className="card__body">
                  <h3 style={{ fontSize: 18 }}>{s.title}</h3>
                  <p style={{ fontSize: 14.5 }}>{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* VISION */}
      <section className="section section--dark">
        <div className="container mission">
          <Reveal>
            <span className="eyebrow">Vision &amp; mission</span>
            <h2 className="h2">Service that comes from a team of specialists</h2>
            <p className="lead">Our mission is to be the market leader in integrated FM services, delivered consistently and efficiently in line with each customer’s vision. Commitment at every level of our team is how we keep our customers satisfied.</p>
          </Reveal>
          <Reveal delay={120} className="mission__vals">
            {['Committed', 'Consistent', 'Convenient'].map((v, i) => (
              <div key={v}><span className="num">0{i + 1}</span><b>{v}</b></div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ANNOUNCEMENT */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head section-head--row">
            <div>
              <span className="eyebrow">Media</span>
              <h2 className="h2" style={{ marginBottom: 0 }}>Latest announcement</h2>
            </div>
            <Link to="/media" className="link-arrow">All announcements <ArrowRight size={18} /></Link>
          </Reveal>
          <Reveal className="feature">
            <div className="feature__art feature__art--img">
              <SmartImg src={IMAGES.iso} alt="KVR Best ISO 45001:2018 certificate" loading="lazy" fallback={<div className="seal"><div><b>ISO</b><small>45001:2018</small></div></div>} />
            </div>
            <div className="feature__body">
              <span className="tag">Announcement</span>
              <h3 style={{ fontSize: 32, marginBottom: 16 }}>KVR Best certified in Health &amp; Safety</h3>
              <p style={{ color: 'var(--muted)' }}>KVR Best holds ISO 45001:2018 certification for occupational health and safety. The standard calls for effective risk assessments that identify hazards, remove or reduce risk, put the right safety measures and procedures in place, and keep staff informed and trained on them.</p>
              <Link to="/media" className="link-arrow">Read more <ArrowUpRight size={18} /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* CAREERS CTA */}
      <section className="section--tight">
        <div className="container">
          <Reveal className="cta">
            <div>
              <h2>Build your career with KVR Best</h2>
              <p>We are always looking for talented people to join our growing team across India. Explore the current openings and apply with your CV in minutes.</p>
            </div>
            <Link to="/careers" className="btn btn--primary"><Briefcase size={18} /> View openings</Link>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="section section--white" id="faq">
        <div className="container">
          <Reveal className="section-head" style={{ textAlign: 'center' }}>
            <span className="eyebrow">FAQ</span>
            <h2 className="h2">Frequently asked questions</h2>
            <p className="lead" style={{ margin: '0 auto' }}>Quick answers about KVR Best and our facility management services. Can’t find what you need? <Link to="/contact-us" style={{ color: 'var(--teal)', fontWeight: 700 }}>Contact us</Link>.</p>
          </Reveal>
          <Reveal><FaqList items={FAQS} /></Reveal>
        </div>
      </section>

      {/* CONTACT */}
      <section className="section">
        <div className="container contact-grid">
          <Reveal>
            <span className="eyebrow">Contact</span>
            <h2 className="h2">Let’s discuss your requirements</h2>
            <p className="lead">Tell us about your facility and we will connect with you by phone, email or video call to understand what you need. Call or email us today.</p>
            <div className="info-list">
              <div className="info"><div className="icon-tile"><Award size={22} /></div><div><small>Call</small><a href={SITE.phoneHref}><b>{SITE.phone}</b></a></div></div>
              <div className="info"><div className="icon-tile"><ArrowUpRight size={22} /></div><div><small>Email</small><a href={`mailto:${SITE.email}`}><b>{SITE.email}</b></a></div></div>
            </div>
          </Reveal>
          <Reveal delay={120} className="form-card"><ContactForm /></Reveal>
        </div>
      </section>
    </>
  );
}
