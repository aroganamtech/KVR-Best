import Icon from './Icon';
import { SOCIAL } from '../data/site';

// Renders only the official profiles KVR BEST has configured (see client/.env.example).
export default function SocialLinks({ variant = '' }) {
  if (!SOCIAL.length) return null;
  return (
    <div className={`social ${variant ? `social--${variant}` : ''}`}>
      {SOCIAL.map((s) => (
        <a key={s.key} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`KVR Best on ${s.label}`} title={s.label}>
          <Icon name={s.key} size={17} />
        </a>
      ))}
    </div>
  );
}
