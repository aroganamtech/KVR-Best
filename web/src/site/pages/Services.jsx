import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import ServiceIcon from '../components/ServiceIcon';
import SmartImg from '../components/SmartImg';
import { SERVICES, SITE } from '../data/site';
import { slug } from '../data/services';

export default function Services() {
  return (
    <>
      <Seo {...PAGE_META['/services']} jsonLd={{
        '@context': 'https://schema.org',
        '@graph': [{ '@type': 'ItemList', name: 'KVR Best services', itemListElement: SERVICES.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.title, url: `${SITE.url}/services/${slug(x.title)}` })) }],
      }} />
      <PageHead title="Services" intro="Integrated facility management solutions from KVR Best: from housekeeping and MEP services to manpower supply, township, guesthouse, logistics and hospital management." />

      <section className="section section--white">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">What we do</span>
            <h2 className="h2">Our full range of services</h2>
          </Reveal>
          <div className="grid grid--3">
            {SERVICES.map((s, i) => (
              <Reveal key={s.title} delay={(i % 3) * 70} className="card card--hover card--photo">
                <Link className="card__link" to={`/services/${slug(s.title)}`} aria-label={`${s.title} – read more`} />
                <div className="card__photo">
                  <SmartImg src={s.photo} alt={s.title} loading="lazy" width="900" height="600" fallback={<ServiceIcon service={s} />} />
                </div>
                <div className="card__body">
                  <h3 style={{ fontSize: 18 }}>{s.title}</h3>
                  <p style={{ fontSize: 14.5 }}>{s.text}</p>
                  <span className="card__more btn btn--outline btn--sm">Read More <ArrowRight size={14} /></span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section--tight">
        <div className="container">
          <div className="cta">
            <div><h2>Talk to our team of professionals</h2><p>Tell us about your site and requirements, and we will recommend the right service mix.</p></div>
            <Link to="/contact-us" className="btn btn--primary">Request a proposal <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
