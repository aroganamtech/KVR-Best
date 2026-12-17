import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, Phone } from 'lucide-react';
import Seo from '../components/Seo';
import Reveal from '../components/Reveal';
import ServiceIcon from '../components/ServiceIcon';
import SmartImg from '../components/SmartImg';

import { SERVICES, SITE } from '../data/site';
import { SERVICE_DETAILS, slug } from '../data/services';
import { serviceMeta, ORG_ID } from '../data/seo';

export default function ServiceDetail() {
  const { slug: param } = useParams();
  const s = SERVICES.find((x) => slug(x.title) === param);
  if (!s) return <Navigate to="/services" replace />;
  const d = SERVICE_DETAILS[s.title];
  const meta = serviceMeta(s);
  const others = SERVICES.filter((x) => x.title !== s.title);

  return (
    <>
      <Seo {...meta} jsonLd={{
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'Service', name: s.title, serviceType: s.title, description: d.overview, url: SITE.url + meta.path, provider: { '@id': ORG_ID }, areaServed: { '@type': 'Country', name: 'India' } },
          { '@type': 'BreadcrumbList', itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE.url + '/' },
            { '@type': 'ListItem', position: 2, name: 'Services', item: SITE.url + '/services' },
            { '@type': 'ListItem', position: 3, name: s.title, item: SITE.url + meta.path },
          ] },
        ],
      }} />
      <section className="page-head">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link> <span>/</span> <Link to="/services">Services</Link> <span>/</span> <span aria-current="page">{s.title}</span>
          </nav>
          <h1>{s.title}</h1>
        </div>
      </section>

      <section className="section">
        <div className="container sd">
          <Reveal className="sd__photo">
            <SmartImg src={s.photo} alt={s.title} width="900" height="600" fallback={<ServiceIcon service={s} />} />
          </Reveal>
          <Reveal delay={100} className="sd__body">
            <span className="eyebrow">About this service</span>
            <p className="svc__lead">{d.overview}</p>
            <h4 className="sd__h">Services we provide</h4>
            <ul className="checklist">{d.provides.map((f) => <li key={f}><Check size={16} /> {f}</li>)}</ul>
            <div className="sd__actions">
              <Link to="/contact-us" className="btn btn--primary">Enquire now <ArrowRight size={18} /></Link>
              <a href={SITE.phoneHref} className="btn btn--outline"><Phone size={18} /> {SITE.phone}</a>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section section--white">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Explore more</span>
            <h2 className="h2">Other KVR Best services</h2>
          </Reveal>
          <div className="sd__more">
            {others.map((o) => <Link key={o.title} to={`/services/${slug(o.title)}`} className="sd__chip">{o.title} <ArrowRight size={14} /></Link>)}
          </div>
        </div>
      </section>
    </>
  );
}
