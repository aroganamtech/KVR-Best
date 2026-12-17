import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import SmartImg from '../components/SmartImg';
import { CLIENTS } from '../data/site';

const mono = (n) => n.split(/[\s']+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export default function Clients() {
  return (
    <>
      <Seo {...PAGE_META['/clients']} />
      <PageHead title="Clients" intro="From national retail chains to IT services, energy and manufacturing, organisations across India rely on KVR Best to keep their facilities running well." />
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <span className="eyebrow">Some of the clients who take our services</span>
            <h2 className="h2">Trusted by leading names across retail, hospitality, IT and industry</h2>
            <p className="lead">Consistent, integrated facility services, from single outlets to large campuses.</p>
          </Reveal>
          <div className="grid grid--4">
            {CLIENTS.map((c, i) => (
              <Reveal key={c.name} delay={(i % 4) * 60} className="card card--hover client-card client-card--logo">
                <span className="client-logo">
                  {c.logo
                    ? <SmartImg src={c.logo} alt={`${c.name} logo`} loading="lazy" fallback={<span className="mono" aria-hidden="true">{mono(c.name)}</span>} />
                    : <span className="mono" aria-hidden="true">{mono(c.name)}</span>}
                </span>
                <div><b>{c.name}</b><small>{c.sector}</small></div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
