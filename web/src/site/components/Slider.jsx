import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import SmartImg from './SmartImg';
import { SLIDES } from '../data/site';

const INTERVAL = 6000;

// Home-page banner slider: autoplay, arrows, dots, swipe, keyboard; pauses on hover/focus/hidden tab.
export default function Slider() {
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
      className="slider"
      aria-roledescription="carousel"
      aria-label="KVR Best highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={onKey}
    >
      <div className="slider__stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {SLIDES.map((s, k) => (
          <figure
            key={s.src}
            className={`slide ${k === i ? 'is-active' : ''}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${k + 1} of ${n}`}
            aria-hidden={k !== i}
          >
            <SmartImg
              src={s.src}
              alt={s.alt}
              width="1920"
              height="680"
              loading={k === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable="false"
              fallback={<div className="slide__fallback"><span className="eyebrow">KVR Best</span><b>{s.alt}</b></div>}
            />
          </figure>
        ))}
        <button className="slider__arrow slider__arrow--prev" onClick={() => go(-1)} aria-label="Previous slide"><ChevronLeft size={26} /></button>
        <button className="slider__arrow slider__arrow--next" onClick={() => go(1)} aria-label="Next slide"><ChevronRight size={26} /></button>
      </div>
      <div className="slider__bar">
        <div className="slider__dots" role="tablist" aria-label="Choose slide">
          {SLIDES.map((s, k) => (
            <button key={s.src} role="tab" aria-selected={k === i} aria-label={`Go to slide ${k + 1}`} className={k === i ? 'is-active' : ''} onClick={() => setI(k)} />
          ))}
        </div>
        <button className="slider__pp" onClick={() => setUserPaused((p) => !p)} aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}>
          {userPaused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
      <div className="sr-only" aria-live="polite">{`Slide ${i + 1} of ${n}: ${SLIDES[i].alt}`}</div>
    </section>
  );
}
