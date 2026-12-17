import { MapPin, Phone, Mail, Star, ExternalLink } from 'lucide-react';
import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import Reveal from '../components/Reveal';
import SmartImg from '../components/SmartImg';
import ContactForm from '../components/ContactForm';
import SocialLinks from '../components/SocialLinks';
import { SITE, GOOGLE, IMAGES } from '../data/site';

const BRANCH_OFFICES = ['Andhra Pradesh', 'Karnataka', 'Maharashtra', 'Goa', 'Punjab', 'Odisha', 'Kerala', 'Uttar Pradesh', 'Jharkhand', 'Delhi', 'Telangana'];

export default function Contact() {
  return (
    <>
      <Seo {...PAGE_META['/contact-us']} />
      <PageHead title="Contact Us" intro="Tell us about your facility and requirements. Our team will connect with you by phone, email or video call to understand what you need." />
      <section className="section">
        <div className="container contact-grid">
          <Reveal>
            <span className="eyebrow">Let’s connect</span>
            <h2 className="h2">Talk to our team</h2>
            <div className="info-list">
              <div className="info"><div className="icon-tile"><Phone size={22} /></div><div><small>Call</small><a href={SITE.phoneHref}><b>{SITE.phone}</b></a></div></div>
              <div className="info"><div className="icon-tile"><Mail size={22} /></div><div><small>Email</small><a href={`mailto:${SITE.email}`}><b>{SITE.email}</b></a></div></div>
              <div className="info"><div className="icon-tile"><MapPin size={22} /></div><div><small>Head office</small><b style={{ fontWeight: 600 }}>{SITE.address}</b></div></div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 22 }}>
              {GOOGLE.profile && <a className="btn btn--outline btn--sm" href={GOOGLE.profile} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> View on Google</a>}
              {GOOGLE.reviews && <a className="btn btn--primary btn--sm" href={GOOGLE.reviews} target="_blank" rel="noopener noreferrer"><Star size={15} /> Write a Google review</a>}
            </div>
            <SocialLinks variant="light" />
            <SmartImg className="photo photo--side" src={IMAGES.contact} alt="Glass atrium of a modern building" width="550" height="351" loading="lazy" fallback={null} />
          </Reveal>
          <Reveal delay={120} className="form-card"><ContactForm /></Reveal>
        </div>
      </section>

      <section className="section section--white branch" aria-labelledby="branch-title">
        <div className="container">
          <Reveal>
            <div className="section-head" style={{ textAlign: 'center', marginBottom: 36 }}>
              <span className="eyebrow">Our presence</span>
              <h2 className="h2" id="branch-title" style={{ textTransform: 'uppercase', letterSpacing: '.04em' }}>Branch Offices At</h2>
            </div>
            <ul className="branch-grid">
              {BRANCH_OFFICES.map((b) => (
                <li key={b} className="branch-card"><span className="icon-tile"><MapPin size={20} /></span><b>{b}</b></li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="section--tight" style={{ paddingBottom: 96 }}>
        <div className="container">
          <div className="map-wrap">
            <iframe className="map" title="KVR Best head office on Google Maps" src={GOOGLE.mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
            <a className="btn btn--dark btn--sm" href={GOOGLE.mapOpen} target="_blank" rel="noopener noreferrer"><MapPin size={15} /> Open in Google Maps</a>
          </div>
        </div>
      </section>
    </>
  );
}
