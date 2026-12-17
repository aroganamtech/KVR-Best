import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin } from 'lucide-react';
import Logo from './Logo';
import SocialLinks from './SocialLinks';
import { NAV, SITE, GOOGLE } from '../data/site';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Logo light />
            <p className="tagline">Integrated facility management since 2003 — committed, consistent and convenient, across 12 states.</p>
            <SocialLinks variant="footer" />
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              {NAV.map((n) => <li key={n.to}><Link to={n.to}>{n.label}</Link></li>)}
              <li><Link to="/brochure">Download Brochure</Link></li>
            </ul>
          </div>
          <div>
            <h4>Services</h4>
            <ul>
              <li><Link to="/services">Housekeeping</Link></li>
              <li><Link to="/services">Manpower Supply</Link></li>
              <li><Link to="/services">Electromechanical (MEP) Services</Link></li>
              <li><Link to="/services">Logistics Services</Link></li>
              <li><Link to="/services">All services →</Link></li>
            </ul>
          </div>
          <div>
            <h4>Head office</h4>
            <ul>
              <li style={{ display: 'flex', gap: 10 }}><MapPin size={18} style={{ flex: 'none', marginTop: 4 }} /> <span>{SITE.address}</span></li>
              <li><a href={`mailto:${SITE.email}`} style={{ display: 'flex', gap: 10 }}><Mail size={18} /> {SITE.email}</a></li>
              <li><a href={SITE.phoneHref} style={{ display: 'flex', gap: 10 }}><Phone size={18} /> {SITE.phone}</a></li>
              {GOOGLE.profile && <li><a href={GOOGLE.profile} target="_blank" rel="noopener noreferrer">View on Google →</a></li>}
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {SITE.legal} All rights reserved.</span>
          <span>Digital Partner <a href="https://innovexa.in/" target="_blank" rel="noopener noreferrer" className="footer__credit">innovexa</a></span>
        </div>
      </div>
    </footer>
  );
}
