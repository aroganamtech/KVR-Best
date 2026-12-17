import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import ShareMenu from '../components/ShareMenu';
import SmartImg from '../components/SmartImg';
import { MEDIA } from '../data/site';

export default function Media() {
  return (
    <>
      <Seo {...PAGE_META['/media']} />
      <PageHead title="Media" crumb="Media" intro="Certifications, recognition and partnerships that reflect KVR Best’s commitment to quality, safety and environmental responsibility." />
      <section className="section">
        <div className="container">
          <div className="grid grid--3">
            {MEDIA.map((m, i) => (
              <Reveal as="article" id={m.id} key={m.id} delay={(i % 3) * 80} className="card card--hover news">
                {m.img && <div className="cert"><SmartImg src={m.img} alt={m.title} width="507" height="400" loading="lazy" fallback={null} /></div>}
                <div><span className={`tag ${m.tag === 'Certification' ? 'tag--teal' : ''}`}>{m.tag}</span></div>
                <h3 style={{ fontSize: 22 }}>{m.title}</h3>
                <p>{m.text}</p>
                <div className="news__foot"><span className="hint">Announcement</span><ShareMenu id={m.id} title={m.title} /></div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
