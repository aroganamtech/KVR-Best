import { useEffect, useRef, useState } from 'react';
import { Share2, Linkedin, Facebook, Twitter, MessageCircle, Link2, Check } from 'lucide-react';
import { SITE } from '../data/site';

// Social sharing for announcements. Uses the native share sheet where available.
export default function ShareMenu({ title, id }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);
  const url = `${SITE.url}/media#${id}`;
  const enc = encodeURIComponent;

  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  async function toggle() {
    if (navigator.share) {
      try { await navigator.share({ title, url }); return; } catch { /* cancelled → fall through to menu */ }
    }
    setOpen((o) => !o);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="btn btn--outline btn--sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open}><Share2 size={15} /> Share</button>
      {open && (
        <div className="share-menu" role="menu">
          <a role="menuitem" target="_blank" rel="noopener noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`}><Linkedin size={16} /> LinkedIn</a>
          <a role="menuitem" target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}`}><Twitter size={16} /> X (Twitter)</a>
          <a role="menuitem" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`}><Facebook size={16} /> Facebook</a>
          <a role="menuitem" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${enc(title + ' ' + url)}`}><MessageCircle size={16} /> WhatsApp</a>
          <button role="menuitem" onClick={copy}>{copied ? <Check size={16} /> : <Link2 size={16} />} {copied ? 'Link copied' : 'Copy link'}</button>
        </div>
      )}
    </div>
  );
}
