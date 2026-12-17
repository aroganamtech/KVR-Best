import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Mail, Phone, Menu, X, Download } from 'lucide-react';
import Logo from './Logo';
import SocialLinks from './SocialLinks';
import { NAV, SITE } from '../data/site';

export default function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const [scrolled, setScrolled] = useState(false); // moved off the very top
  const [pastHero, setPastHero] = useState(false); // scrolled beyond the full-screen hero
  useEffect(() => setOpen(false), [pathname]);

  // Home only: the header floats transparently over the hero, then turns solid white once the hero is behind it.
  useEffect(() => {
    if (!isHome) { setScrolled(false); setPastHero(false); return undefined; }
    let raf = 0;
    const measure = () => {
      raf = 0;
      const hero = document.getElementById('home-hero');
      const bar = document.querySelector('.site-head .header');
      const limit = (hero ? hero.offsetHeight : window.innerHeight) - (bar ? bar.offsetHeight : 46);
      setScrolled(window.scrollY > 8);
      setPastHero(window.scrollY >= limit);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [isHome]);

  const cls = ['site-head', isHome && 'site-head--overlay', isHome && scrolled && 'is-scrolled', (!isHome || pastHero || open) && 'is-solid'].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <div className="topbar">
        <div className="container">
          <div className="topbar__contact">
            <a href={`mailto:${SITE.email}`}><Mail size={15} /> {SITE.email}</a>
            <a href={SITE.phoneHref}><Phone size={15} /> {SITE.phone}</a>
          </div>
          <SocialLinks />
        </div>
      </div>
      <header className="header">
        <div className="container">
          <Link to="/" aria-label="KVR Best – home"><Logo swap={isHome} /></Link>
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>{n.label}</NavLink>
            ))}
          </nav>
          <div className="header__cta">
            <Link to="/brochure" className="btn btn--outline btn--sm"><Download size={16} /> Brochure</Link>
            <Link to="/contact-us" className="btn btn--primary btn--sm">Get in touch</Link>
            <button className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="mobile-nav" aria-label="Mobile">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>{n.label}</NavLink>
            ))}
            <NavLink to="/brochure" className={({ isActive }) => (isActive ? 'active' : '')}>Download Brochure</NavLink>
          </nav>
        )}
      </header>
    </div>
  );
}
