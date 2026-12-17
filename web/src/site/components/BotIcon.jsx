// Friendly robot/headset mark for the floating chatbot (inline SVG, transparent background).
export default function BotIcon({ size = 40, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false" {...rest}>
      <defs>
        <linearGradient id="botGrad" x1="8" y1="8" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2f6fd0" />
          <stop offset="1" stopColor="#0d3b7a" />
        </linearGradient>
      </defs>
      <g stroke="url(#botGrad)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M20 17v-5M44 17v-5" />
        <circle cx="20" cy="9" r="3" fill="#fff" />
        <circle cx="44" cy="9" r="3" fill="#fff" />
      </g>
      <rect x="4" y="28" width="7" height="15" rx="3.5" fill="url(#botGrad)" />
      <rect x="53" y="28" width="7" height="15" rx="3.5" fill="url(#botGrad)" />
      <path d="M17 49 12 59l13-7z" fill="url(#botGrad)" />
      <rect x="9" y="16" width="46" height="38" rx="17" fill="url(#botGrad)" />
      <rect x="14.5" y="21.5" width="35" height="27" rx="12.5" fill="#fff" />
      <path d="M22.5 34c2.2-3 5.3-3 7.5 0M34 34c2.2-3 5.3-3 7.5 0M27.5 41.5c2.7 3 6.3 3 9 0" stroke="#0d3b7a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}
