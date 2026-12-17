import { Link } from 'react-router-dom';
import { ArrowRight, Heart, Target, Handshake, RefreshCw } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import SmartImg from '../components/SmartImg';
import { LEADERS, STATS, IMAGES } from '../data/site';

const initials = (n) => n.split(' ').map((p) => p[0]).slice(0, 2).join('');

export default function About() {
  return (
    <>
      <Seo {...PAGE_META['/about-us']} />
      <PageHead title="About Us" intro="Since 2003, KVR Best has grown from a 4-member team into a family of 5,500+ professionals across 12 states, with offices opening soon in other major cities." />

      <section className="section">
        <div className="container split">
          <Reveal>
            <span className="eyebrow">Our approach</span>
            <h2 className="h2">A customer-centric approach</h2>
            <p className="lead"><b>KVR Best – The IFMS Company.</b> IFMS stands for Integrated Facility Management Services. Since 2003 we have built the skills and expertise to provide a complete range of integrated FM solutions from our headquarters in Hyderabad.</p>
            <p className="lead">KVR Best is focused on making people’s personal and professional lives more comfortable and convenient.</p>
            <p style={{ color: 'var(--muted)' }}>Our goal is to consistently exceed our clients’ expectations. We partner in their growth by understanding their future plans and supporting their expansion as a strategic partner.</p>
            <p style={{ color: 'var(--muted)' }}>We keep evolving, adopting new strategies so that our services stay aligned with each client’s organisational direction.</p>
          </Reveal>
          <Reveal delay={120}>
            <SmartImg className="photo" src={IMAGES.aboutBanner} alt="KVR Best leadership team" width="1240" height="642" loading="lazy" fallback={null} />
          </Reveal>
        </div>
        <div className="container" style={{ marginTop: 56 }}>
          <div className="grid grid--4">
            {[
              [Heart, 'Customer first', 'Making everyday working lives comfortable and convenient.'],
              [Target, 'Exceed expectations', 'A standard we set ourselves on every site.'],
              [Handshake, 'Strategic partner', 'Supporting your growth and expansion plans.'],
              [RefreshCw, 'Always evolving', 'New strategies aligned to your direction.'],
            ].map(([I, t, d], i) => (
              <Reveal key={t} delay={i * 80} className="card card--hover">
                <div className="icon-tile"><I size={24} /></div>
                <h3 style={{ fontSize: 18 }}>{t}</h3>
                <p style={{ fontSize: 14.5 }}>{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section--tight">
        <div className="container">
          <div className="stats__grid" style={{ boxShadow: 'var(--shadow-sm)' }}>
            {STATS.map((s) => <div className="stat" key={s.label}><b>{s.value}</b><strong>{s.label}</strong><small>{s.note}</small></div>)}
          </div>
        </div>
      </section>

      <section className="section section--dark" style={{ marginTop: 64 }}>
        <div className="container mission">
          <Reveal>
            <span className="eyebrow">Vision &amp; mission</span>
            <h2 className="h2">Service that comes from a team of specialists</h2>
            <p className="lead">KVR Best – The IFMS Company: our mission is to be the market leader in integrated FM services, delivered consistently and efficiently in line with each customer’s vision. Commitment at every level of our team is how we keep our customers satisfied.</p>
          </Reveal>
          <Reveal delay={120} className="mission__vals">
            {['Committed', 'Consistent', 'Convenient'].map((v, i) => <div key={v}><span className="num">0{i + 1}</span><b>{v}</b></div>)}
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Leadership</span>
            <h2 className="h2">The leadership behind KVR Best</h2>
          </Reveal>
          <div className="grid grid--3 grid--leaders">
            {LEADERS.map((l, i) => (
              <Reveal key={l.name} delay={(i % 3) * 80} className="card leader">
                <SmartImg className="avatar avatar--photo" src={l.photo} alt={l.name} width="72" height="72" loading="lazy" fallback={<div className="avatar" aria-hidden="true">{initials(l.name)}</div>} />
                <div><h3>{l.name}</h3><div className="role">{l.role}</div></div>
                {l.bio.map((p, j) => <p key={j} style={{ fontSize: 15 }}>{p}</p>)}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section--tight">
        <div className="container">
          <div className="cta">
            <div><h2>Let’s talk about your facility</h2><p>Share your requirement and we will propose an integrated facility management approach for your site.</p></div>
            <Link to="/contact-us" className="btn btn--primary">Contact us <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
