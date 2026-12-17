import SmartImg from './SmartImg';
import { IMAGES } from '../data/site';

// Uses the real KVR BEST logo (saved by `npm run images`); falls back to a monogram if it is missing.
// On the dark footer the logo sits on a white tile so its navy artwork stays legible.
function Monogram({ light }) {
  return (
    <span className="brand">
      <svg className="brand__mark" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="14" fill={light ? '#fff' : '#0b1f33'} />
        <path d="M19 15v34M19 32l17-17M19 32l17 17" fill="none" stroke={light ? '#0b1f33' : '#fff'} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="47" cy="32" r="5" fill="#f2a33a" />
      </svg>
      <span className="brand__text">
        <span className="brand__name" style={light ? { color: '#fff' } : null}>KVR BEST</span>
        <span className="brand__tag">The IFMS Company</span>
      </span>
    </span>
  );
}

export default function Logo({ light = false, swap = false }) {
  if (swap) {
    // Header over the home hero: white logo while transparent, original logo once the header turns white.
    return (
      <span className="brand brand--swap">
        <SmartImg src={IMAGES.logo} alt="KVR Best – The IFMS Company" className="brand__img brand__img--dark" width="99" height="80" fallback={<Monogram light={light} />} />
        <img src={IMAGES.logoLight} alt="" aria-hidden="true" className="brand__img brand__img--light" width="99" height="80" />
      </span>
    );
  }
  return (
    <span className={`brand ${light ? 'brand--tile' : ''}`}>
      <SmartImg src={IMAGES.logo} alt="KVR Best – The IFMS Company" className="brand__img" width="99" height="80" fallback={<Monogram light={light} />} />
    </span>
  );
}
