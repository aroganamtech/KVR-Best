import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, ArrowRight, Download } from 'lucide-react';
import { HERO_SLIDES as SLIDES } from '../data/site';

const INTERVAL = 7000;

// Home-page full-screen hero. 100vh, cross-fading backgrounds, copy over a dark brand overlay.
// The fixed header (see Header.jsx) sits transparently on top of it.
export default function HeroSlider() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const reduce = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const touch = useRef(null);
  const n = SLIDES.length;
  const go = useCallback((k) => setI((p) => (p + k + n) % n), [n]);

  useEffect(() => {
    if (paused || userPaused || reduce.current) return;
    const t = setInterval(() => { if (!document.hidden) go(1); }, INTERVAL);
    return () => clearInterval(t);
  }, [paused, userPaused, go, i]);

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
  };
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  return (
    <section
      id="home-hero"
      className="hs"
      aria-roledescription="carousel"
      aria-label="KVR Best highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={onKey}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {SLIDES.map((s, k) => {
        const Heading = k === 0 ? 'h1' : 'h2';
        const active = k === i;
        return (
          <div
            key={s.id}
            className={`hs__slide ${active ? 'is-active' : ''}`}
            style={{ '--pos': s.pos, '--pos-m': s.posM }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${k + 1} of ${n}`}
            aria-hidden={!active}
          >
            <picture>
              <source media="(max-width: 700px)" srcSet={s.mobile} />
              <img src={s.image} alt={s.alt || ''} width="1920" height="1080" sizes="100vw" loading={k === 0 ? 'eager' : 'lazy'} fetchpriority={k === 0 ? 'high' : undefined} decoding="async" draggable="false" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </picture>
            <div className="hs__shade" />
            <div className="hs__content">
              <div className="container">
                <div className="hs__copy">
                  {s.badge && <span className="hero__badge"><i><ShieldCheck size={14} /></i> {s.badge}</span>}
                  {s.quote ? (
                    <>
                      <Heading className="hs__title hs__title--quote"><span aria-hidden="true" className="hs__qm">“</span>{s.quote}</Heading>
                      <div className="hs__by">
                        <img src={s.by.photo} alt="" width="56" height="56" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        <span><b>{s.by.name}</b><small>{s.by.role}</small></span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Heading className="hs__title">{Array.isArray(s.title) ? <>{s.title[0]} <em>{s.title[1]}</em></> : s.title}</Heading>
                      {s.text && <p className="hs__text">{s.text}</p>}
                    </>
                  )}
                  <div className="hs__actions">
                    <Link to={s.cta.to} className="btn btn--primary" tabIndex={active ? 0 : -1}>{s.cta.label} <ArrowRight size={18} /></Link>
                    {s.cta2 && <Link to={s.cta2.to} className="btn btn--ghost" tabIndex={active ? 0 : -1}><Download size={18} /> {s.cta2.label}</Link>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <button className="hs__arrow hs__arrow--prev" onClick={() => go(-1)} aria-label="Previous slide"><ChevronLeft size={26} /></button>
      <button className="hs__arrow hs__arrow--next" onClick={() => go(1)} aria-label="Next slide"><ChevronRight size={26} /></button>
      <div className="hs__bar">
        <div className="slider__dots" role="tablist" aria-label="Choose slide">
          {SLIDES.map((s, k) => (
            <button key={s.id} role="tab" aria-selected={k === i} aria-label={`Go to slide ${k + 1}`} className={k === i ? 'is-active' : ''} onClick={() => setI(k)} />
          ))}
        </div>
        <button className="slider__pp" onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}>
          {userPaused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </section>
  );
}
